import type { Msg, MsgOf, Outgoing } from "./protocol.ts";
import type { Transport } from "../realtime/transport.ts";
import type { RoundAnswers } from "./scoring.ts";
import { mergeSeen, pickMatchQuestions, recentSeen, shuffleOptions, type SeenMap } from "./selection.ts";
import {
  GRACE_MS,
  INTRO_MS,
  QUESTION_MS,
  REVEAL_MS,
  TOTAL_ROUNDS,
  type Answer,
  type MatchDifficulty,
  type PlayerInfo,
  type Question,
  type Role,
} from "./types.ts";

export type Phase = "connecting" | "lobby" | "playing" | "finished" | "full" | "error";

export interface MatchState {
  selfId: string;
  role: Role;
  topicId: string;
  difficulty: MatchDifficulty;
  hostId: string | null;
  /** [host, guest] once known. */
  players: PlayerInfo[];
  phase: Phase;
  matchId: string | null;
  questions: Question[];
  round: number;
  /** `now()` timestamp at which the current question's timer starts (after the intro card). */
  roundStartAt: number;
  revealed: boolean;
  /** Answers received so far this round (drives "answered" indicators). */
  pending: Record<string, Answer>;
  /** Authoritative answers per completed round, as revealed by the host. */
  history: RoundAnswers[];
  /** Id of the player who left mid-match, if any. */
  forfeitBy: string | null;
  /** Set when the guest asks the host for a rematch. */
  rematchRequested: boolean;
  /** The opponent disconnected after the match ended. */
  peerLeft: boolean;
  error: string | null;
}

export interface SessionOptions {
  transport: Transport;
  self: PlayerInfo;
  role: Role;
  topicId: string;
  /** Host only (guests learn it from the lobby). Defaults to "mixed". */
  difficulty?: MatchDifficulty;
  /** Host only: returns the pool to draw questions from. */
  loadQuestions?: (topicId: string) => Promise<Question[]>;
  /** Questions this player has already seen for a topic (to avoid repeats). */
  getSeen?: (topicId: string) => SeenMap;
  now?: () => number;
  random?: () => number;
}

const newId = () => Math.random().toString(36).slice(2, 10);

/** Picks one question per round (avoiding repeats) and shuffles each one's options. */
export function buildMatchQuestions(
  pool: Question[],
  difficulty: MatchDifficulty = "mixed",
  seen: SeenMap[] = [],
  random: () => number = Math.random,
): Question[] {
  return pickMatchQuestions(pool, difficulty, seen, random).map((q) => shuffleOptions(q, random));
}

/**
 * One player's view of a match. The host is authoritative: it picks questions,
 * starts rounds, collects both answers and broadcasts the reveal. Every client
 * runs the same reducer on the same messages, so scores agree everywhere.
 */
export class MatchSession {
  private state: MatchState;
  private listeners = new Set<() => void>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private unsub: (() => void) | null = null;
  private selfTimeout: ReturnType<typeof setTimeout> | null = null;
  private hostDeadline: ReturnType<typeof setTimeout> | null = null;
  private now: () => number;
  private random: () => number;
  private closed = false;
  /** Host: what the current guest has already seen (sent by the guest). */
  private guestSeen: SeenMap = {};
  /** Host: questions played in this room, treated as seen by both players. */
  private playedHere: SeenMap = {};
  /** Guest: topic we last sent our seen list for. */
  private seenSentFor: string | null = null;

  private opts: SessionOptions;

  constructor(opts: SessionOptions) {
    this.opts = opts;
    this.now = opts.now ?? (() => performance.now());
    this.random = opts.random ?? Math.random;
    const isHost = opts.role === "host";
    this.state = {
      selfId: opts.self.id,
      role: opts.role,
      topicId: opts.topicId,
      difficulty: opts.difficulty ?? "mixed",
      hostId: isHost ? opts.self.id : null,
      players: isHost ? [opts.self] : [],
      phase: "connecting",
      matchId: null,
      questions: [],
      round: 0,
      roundStartAt: 0,
      revealed: false,
      pending: {},
      history: [],
      forfeitBy: null,
      rematchRequested: false,
      peerLeft: false,
      error: null,
    };
  }

  // ---- external store API (useSyncExternalStore) ----
  getState = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  private set(patch: Partial<MatchState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of [...this.listeners]) fn();
  }

  get self() {
    return this.opts.self;
  }
  get isHost() {
    return this.opts.role === "host";
  }
  opponent(): PlayerInfo | undefined {
    return this.state.players.find((p) => p.id !== this.state.selfId);
  }

  async connect() {
    this.unsub = this.opts.transport.subscribe((m) => this.receive(m));
    try {
      await this.opts.transport.ready;
    } catch (e) {
      this.set({ phase: "error", error: e instanceof Error ? e.message : "Could not connect to the room." });
      return;
    }
    if (this.closed) return;
    this.set({ phase: this.state.phase === "connecting" ? "lobby" : this.state.phase });
    this.send({ t: "hello", player: this.opts.self, role: this.opts.role });
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.clearTimers();
    this.unsub?.();
    this.opts.transport.close();
    this.listeners.clear();
  }

  // ---- player actions ----

  /** Host: begin a new match (also used for rematches). */
  async startMatch() {
    if (!this.isHost || this.state.players.length < 2 || this.state.peerLeft) return;
    const pool = this.opts.loadQuestions ? await this.opts.loadQuestions(this.state.topicId) : [];
    if (pool.length < TOTAL_ROUNDS) {
      this.set({ error: "Not enough questions for this topic." });
      return;
    }
    const { topicId, difficulty } = this.state;
    const mine = mergeSeen(this.opts.getSeen?.(topicId) ?? {}, this.playedHere);
    const theirs = mergeSeen(this.guestSeen, this.playedHere);
    const questions = buildMatchQuestions(pool, difficulty, [mine, theirs], this.random);
    if (questions.length < TOTAL_ROUNDS) {
      this.set({ error: "Not enough questions for this topic." });
      return;
    }
    const now = Date.now();
    for (const q of questions) this.playedHere[q.id] = now;
    const matchId = newId();
    this.broadcast({ t: "start", matchId, topicId, difficulty, questions });
    this.later(() => this.broadcast({ t: "round", matchId, round: 0 }), 400);
  }

  answer(choice: number | null) {
    const s = this.state;
    if (s.phase !== "playing" || s.revealed || !s.matchId || s.pending[s.selfId]) return;
    const elapsed = this.now() - s.roundStartAt;
    if (elapsed < 0 && choice !== null) return; // still on the intro card
    const ms = choice === null ? QUESTION_MS : Math.round(Math.min(QUESTION_MS, Math.max(0, elapsed)));
    this.broadcast({ t: "answer", matchId: s.matchId, round: s.round, answer: { choice, ms } });
  }

  requestRematch() {
    if (this.isHost) void this.startMatch();
    else this.send({ t: "rematch" });
  }

  // ---- messaging ----

  private send(msg: Outgoing) {
    if (this.closed) return;
    this.opts.transport.send({ ...msg, from: this.opts.self.id } as Msg);
  }
  /** Send to peers and apply locally. */
  private broadcast(msg: Outgoing) {
    this.send(msg);
    this.receive({ ...msg, from: this.opts.self.id } as Msg);
  }

  private receive(m: Msg) {
    if (this.closed) return;
    if (m.to && m.to !== this.state.selfId) return;
    switch (m.t) {
      case "hello":
        return this.onHello(m);
      case "lobby":
        return this.onLobby(m);
      case "seen":
        if (this.isHost && m.from === this.opponent()?.id && m.topicId === this.state.topicId) {
          this.guestSeen = Object.fromEntries(m.entries.filter((e) => typeof e[0] === "string" && typeof e[1] === "number"));
        }
        return;
      case "full":
        if (!this.isHost) this.set({ phase: "full" });
        return;
      case "start":
        return this.onStart(m);
      case "round":
        return this.onRound(m);
      case "answer":
        return this.onAnswer(m);
      case "reveal":
        return this.onReveal(m);
      case "end":
        if (m.matchId === this.state.matchId) this.finish(null);
        return;
      case "rematch":
        if (this.isHost && this.state.phase === "finished") this.set({ rematchRequested: true });
        return;
      case "bye":
        return this.onBye(m.from);
    }
  }

  private onHello(m: MsgOf<"hello">) {
    if (m.from === this.state.selfId) return;
    if (this.isHost) {
      if (m.role === "host") return; // two hosts can't share a room
      const guest = this.opponent();
      if (guest && guest.id !== m.from) {
        this.send({ t: "full", to: m.from });
        return;
      }
      if (!guest && this.state.phase !== "lobby") {
        this.send({ t: "full", to: m.from });
        return;
      }
      if (guest?.id !== m.from) {
        this.guestSeen = {};
        this.playedHere = {};
      }
      const players = [this.opts.self, m.player];
      this.set({ players });
      const { topicId, difficulty } = this.state;
      this.send({ t: "lobby", hostId: this.opts.self.id, topicId, difficulty, players });
    } else if (m.role === "host") {
      // Host arrived after us (or reconnected): introduce ourselves.
      this.send({ t: "hello", player: this.opts.self, role: "guest", to: m.from });
    }
  }

  private onLobby(m: MsgOf<"lobby">) {
    if (this.isHost) return;
    if (!m.players.some((p) => p.id === this.state.selfId)) return; // not for us
    this.set({
      hostId: m.hostId,
      topicId: m.topicId,
      difficulty: m.difficulty ?? "mixed",
      players: m.players,
      phase: this.state.phase === "connecting" || this.state.phase === "full" ? "lobby" : this.state.phase,
    });
    if (this.seenSentFor !== m.topicId) {
      this.seenSentFor = m.topicId;
      const entries = recentSeen(this.opts.getSeen?.(m.topicId) ?? {});
      this.send({ t: "seen", topicId: m.topicId, entries, to: m.hostId });
    }
  }

  private onStart(m: MsgOf<"start">) {
    if (!this.isHost && m.from !== this.state.hostId) return;
    this.clearTimers();
    this.set({
      phase: "playing",
      matchId: m.matchId,
      topicId: m.topicId,
      difficulty: m.difficulty ?? this.state.difficulty,
      questions: m.questions,
      round: 0,
      roundStartAt: this.now() + INTRO_MS + 400,
      revealed: false,
      pending: {},
      history: [],
      forfeitBy: null,
      rematchRequested: false,
      error: null,
    });
  }

  private onRound(m: MsgOf<"round">) {
    if (m.matchId !== this.state.matchId) return;
    const roundStartAt = this.now() + INTRO_MS;
    this.set({ round: m.round, roundStartAt, revealed: false, pending: {} });

    // Auto-submit a timeout for ourselves if we never answer.
    this.selfTimeout = this.later(() => this.answer(null), INTRO_MS + QUESTION_MS + 50);
    if (this.isHost) {
      this.hostDeadline = this.later(() => this.reveal(), INTRO_MS + QUESTION_MS + GRACE_MS);
    }
  }

  private onAnswer(m: MsgOf<"answer">) {
    const s = this.state;
    if (m.matchId !== s.matchId || m.round !== s.round || s.revealed || s.pending[m.from]) return;
    if (!s.players.some((p) => p.id === m.from)) return;
    const pending = { ...s.pending, [m.from]: m.answer };
    this.set({ pending });
    if (m.from === s.selfId) this.cancel(this.selfTimeout);
    if (this.isHost && s.players.every((p) => pending[p.id])) this.reveal();
  }

  /** Host: lock in the round and tell everyone. */
  private reveal() {
    const s = this.state;
    if (!this.isHost || s.revealed || s.phase !== "playing" || !s.matchId) return;
    const answers: Record<string, Answer> = {};
    for (const p of s.players) answers[p.id] = s.pending[p.id] ?? { choice: null, ms: QUESTION_MS };
    const matchId = s.matchId;
    const round = s.round;
    this.broadcast({ t: "reveal", matchId, round, answers });
    this.later(() => {
      if (this.state.matchId !== matchId || this.state.phase !== "playing") return;
      if (round + 1 < TOTAL_ROUNDS) this.broadcast({ t: "round", matchId, round: round + 1 });
      else this.broadcast({ t: "end", matchId });
    }, REVEAL_MS);
  }

  private onReveal(m: MsgOf<"reveal">) {
    const s = this.state;
    if (m.matchId !== s.matchId || m.round !== s.round || s.revealed) return;
    this.cancel(this.selfTimeout);
    this.cancel(this.hostDeadline);
    const history = [...s.history];
    history[m.round] = m.answers;
    this.set({ revealed: true, pending: { ...s.pending, ...m.answers }, history });
  }

  private onBye(from: string) {
    const s = this.state;
    if (from === s.selfId || !s.players.some((p) => p.id === from)) return;
    if (s.phase === "playing") {
      this.finish(from);
    } else if (s.phase === "finished") {
      this.set({ peerLeft: true, rematchRequested: false });
    } else if (this.isHost && s.phase === "lobby") {
      this.set({ players: [this.opts.self] });
    } else if (!this.isHost && from === s.hostId && s.phase === "lobby") {
      this.set({ players: s.players.filter((p) => p.id !== from) });
    }
  }

  private finish(forfeitBy: string | null) {
    this.clearTimers();
    this.set({ phase: "finished", forfeitBy });
  }

  // ---- timers ----
  private later(fn: () => void, ms: number) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.closed) fn();
    }, ms);
    this.timers.add(id);
    return id;
  }
  private cancel(id: ReturnType<typeof setTimeout> | null) {
    if (id === null) return;
    clearTimeout(id);
    this.timers.delete(id);
  }
  private clearTimers() {
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    this.selfTimeout = null;
    this.hostDeadline = null;
  }
}
