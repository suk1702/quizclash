import type { Msg, MsgOf, Outgoing, SuddenResult } from "./protocol.ts";
import type { Transport } from "../realtime/transport.ts";
import { suddenWinner, type RoundAnswers } from "./scoring.ts";
import { powerBlockReason, timeLimitFor, usedPowers, type PowerUse } from "./powers.ts";
import { standings } from "./night.ts";
import { BOT_FOR_DIFFICULTY, makeBotPlayer, planBotPowers } from "./bot.ts";
import { mergeSeen, pickMatchQuestions, recentSeen, shuffleOptions, type SeenMap } from "./selection.ts";
import { TOPICS, getTopic, type TagMix } from "../data/topics.ts";
import {
  DEFAULT_NIGHT_SETS,
  GRACE_MS,
  INTRO_MS,
  MAX_PLAYERS,
  NIGHT_SET_OPTIONS,
  PICK_MS,
  QUESTION_MS,
  REVEAL_MS,
  SUDDEN_ROUNDS,
  TOTAL_ROUNDS,
  WRONG_PENALTY,
  type Answer,
  type GameMode,
  type MatchDifficulty,
  type PlayerInfo,
  type PowerId,
  type Question,
  type Role,
} from "./types.ts";

export type Phase = "connecting" | "lobby" | "picking" | "playing" | "finished" | "full" | "error";

/** One finished 7-question round (a whole duel, or one round of a quiz night). */
export interface SetResult {
  matchId: string;
  topicId: string;
  questions: Question[];
  history: RoundAnswers[];
}

export interface MatchState {
  selfId: string;
  role: Role;
  mode: GameMode;
  topicId: string;
  difficulty: MatchDifficulty;
  hostId: string | null;
  /** Host first, then guests in the order they joined. */
  players: PlayerInfo[];
  phase: Phase;
  matchId: string | null;
  questions: Question[];
  round: number;
  /** `now()` timestamp at which the current question's timer starts (after the intro card). */
  roundStartAt: number;
  revealed: boolean;
  /** Answers received so far this question (drives "answered" indicators). */
  pending: Record<string, Answer>;
  /** Authoritative answers per completed question, as revealed by the host. */
  history: RoundAnswers[];
  /** Power-ups used so far on the current question. */
  powerLog: PowerUse[];
  /**
   * Sudden death: set when the game ends in a tie for first. Questions from
   * index TOTAL_ROUNDS on are tie-break questions only `players` answer.
   */
  sudden: SuddenResult | null;
  /** Quiz night: how many 7-question rounds ("sets") the night has. Duel: 1. */
  sets: number;
  /** Index of the current set. */
  set: number;
  /** Quiz night: who picks the topic for the current set (null while waiting for the host). */
  pickerId: string | null;
  /** `now()` timestamp when the picker runs out of time. */
  pickDeadline: number;
  /** Finished sets, oldest first. */
  results: SetResult[];
  /** Quiz night: players who left mid-game (they stay on the leaderboard). */
  left: string[];
  /** Duel: id of the player who left mid-match, if any. */
  forfeitBy: string | null;
  /** Set when a guest asks the host for a rematch. */
  rematchRequested: boolean;
  /** Every other player disconnected after the game ended. */
  peerLeft: boolean;
  error: string | null;
}

export interface SessionOptions {
  transport: Transport;
  self: PlayerInfo;
  role: Role;
  topicId: string;
  /** Host only (guests learn it from the lobby). Defaults to "duel". */
  mode?: GameMode;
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

/** Picks one question per round (avoiding repeats, balancing tags) and shuffles each one's options. */
export function buildMatchQuestions(
  pool: Question[],
  difficulty: MatchDifficulty = "mixed",
  seen: SeenMap[] = [],
  random: () => number = Math.random,
  mix?: TagMix,
): Question[] {
  const penalty = difficulty === "negative" ? WRONG_PENALTY : undefined;
  return pickMatchQuestions(pool, difficulty, seen, random, mix).map((q) => ({ ...shuffleOptions(q, random), ...(penalty ? { penalty } : {}) }));
}

/**
 * One player's view of a game. The host is authoritative: it picks questions,
 * starts rounds, collects answers and broadcasts the reveal. Every client runs
 * the same reducer on the same messages, so scores agree everywhere.
 *
 * A duel is one 7-question set between two players. A quiz night is several
 * sets for up to six players; before each set, the next player in turn picks
 * the topic. The host also plays any bots added to a quiz night.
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
  /** Host: what each guest has already seen (sent by the guest). */
  private peerSeen = new Map<string, SeenMap>();
  /** Host: questions played in this room, treated as seen by everyone. */
  private playedHere: SeenMap = {};
  /** Guest: whether we've sent our seen list to the host. */
  private seenSent = false;
  /** Host: a set is being prepared (questions loading). */
  private starting = false;

  private opts: SessionOptions;

  constructor(opts: SessionOptions) {
    this.opts = opts;
    this.now = opts.now ?? (() => performance.now());
    this.random = opts.random ?? Math.random;
    const isHost = opts.role === "host";
    const mode = opts.mode ?? "duel";
    this.state = {
      selfId: opts.self.id,
      role: opts.role,
      mode,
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
      powerLog: [],
      sudden: null,
      sets: mode === "night" ? DEFAULT_NIGHT_SETS : 1,
      set: 0,
      pickerId: null,
      pickDeadline: 0,
      results: [],
      left: [],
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
  get isNight() {
    return this.state.mode === "night";
  }
  /** Duel: the other player. */
  opponent(): PlayerInfo | undefined {
    return this.state.players.find((p) => p.id !== this.state.selfId);
  }
  private active(): PlayerInfo[] {
    return this.state.players.filter((p) => !this.state.left.includes(p.id));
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

  /** Host: begin the game from the lobby, or play again after it ended. */
  async startMatch() {
    if (!this.isHost || this.starting) return;
    const s = this.state;
    if (s.phase !== "lobby" && s.phase !== "finished") return;
    if (!this.isNight) {
      if (s.players.length < 2 || s.peerLeft) return;
      await this.startSet(s.topicId, 0);
      return;
    }
    // Quiz night: drop players who left, then the first picker chooses a topic.
    if (s.left.length) {
      this.set({ players: s.players.filter((p) => !s.left.includes(p.id)), left: [], peerLeft: false });
      this.broadcastLobby();
    }
    if (this.state.players.length < 2) return;
    this.beginPick(0);
  }

  answer(choice: number | null) {
    const s = this.state;
    if (s.phase !== "playing" || s.revealed || !s.matchId || s.pending[s.selfId]) return;
    if (!this.answersThisRound(s.selfId)) return;
    const elapsed = this.now() - s.roundStartAt;
    if (elapsed < 0 && choice !== null) return; // still on the intro card
    const limit = timeLimitFor(s.selfId, s.powerLog);
    if (choice !== null && elapsed > limit) choice = null; // frozen out
    const ms = choice === null ? limit : Math.round(Math.min(limit, Math.max(0, elapsed)));
    this.broadcast({ t: "answer", matchId: s.matchId, round: s.round, answer: { choice, ms } });
  }

  /** Negative points: skip the question for 0 points (recorded with the real time, unlike a timeout). */
  pass() {
    const s = this.state;
    if (s.phase !== "playing" || s.revealed || !s.matchId || s.pending[s.selfId]) return;
    if (!this.answersThisRound(s.selfId)) return;
    const elapsed = this.now() - s.roundStartAt;
    const limit = timeLimitFor(s.selfId, s.powerLog);
    if (elapsed < 0 || elapsed >= limit) return;
    this.broadcast({ t: "answer", matchId: s.matchId, round: s.round, answer: { choice: null, ms: Math.round(elapsed) } });
  }

  /** Use a power-up on the current (hard) question, before answering it. */
  usePower(power: PowerId) {
    const s = this.state;
    if (s.phase !== "playing" || s.revealed || !s.matchId || s.pending[s.selfId]) return;
    const elapsed = this.now() - s.roundStartAt;
    if (elapsed < 0 || elapsed > timeLimitFor(s.selfId, s.powerLog)) return;
    if (powerBlockReason(power, s.selfId, s.questions[s.round], s.round, s.history, s.powerLog)) return;
    this.broadcast({ t: "power", matchId: s.matchId, round: s.round, power, atMs: Math.round(elapsed) });
  }

  /** Whether `id` answers the current question (in sudden death, only the tied players do). */
  answersThisRound(id: string): boolean {
    const s = this.state;
    if (s.round < TOTAL_ROUNDS) return true;
    return Boolean(s.sudden?.players.includes(id));
  }

  requestRematch() {
    if (this.isHost) void this.startMatch();
    else this.send({ t: "rematch" });
  }

  /** Quiz night: the current picker chooses the next topic. */
  chooseTopic(topicId: string) {
    const s = this.state;
    if (s.phase !== "picking" || s.pickerId !== s.selfId) return;
    if (this.isHost) void this.onChoose(s.selfId, s.set, topicId);
    else if (s.hostId) this.send({ t: "choose", set: s.set, topicId, to: s.hostId });
  }

  /** Host, quiz night lobby: number of 7-question rounds. */
  setSets(n: number) {
    if (!this.isHost || !this.isNight || this.state.phase !== "lobby" || !NIGHT_SET_OPTIONS.includes(n)) return;
    this.set({ sets: n });
    this.broadcastLobby();
  }

  /** Host, quiz night lobby: fill an empty seat with a bot. */
  addBot() {
    const s = this.state;
    if (!this.isHost || !this.isNight || s.phase !== "lobby" || s.players.length >= MAX_PLAYERS.night) return;
    let bot = makeBotPlayer(this.random);
    for (let i = 0; i < 10 && s.players.some((p) => p.name === bot.name); i++) bot = makeBotPlayer(this.random);
    if (s.players.some((p) => p.name === bot.name)) bot = { ...bot, name: `${bot.name} ${s.players.length}` };
    this.set({ players: [...s.players, bot] });
    this.broadcastLobby();
  }

  /** Host, quiz night lobby: remove a bot. */
  removeBot(id: string) {
    const s = this.state;
    if (!this.isHost || s.phase !== "lobby" || !s.players.some((p) => p.id === id && p.isBot)) return;
    this.set({ players: s.players.filter((p) => p.id !== id) });
    this.broadcastLobby();
  }

  // ---- messaging ----

  private send(msg: Outgoing) {
    if (this.closed) return;
    this.opts.transport.send({ ...msg, from: this.opts.self.id } as Msg);
  }
  /** Send to peers and apply locally (`from` lets the host speak for its bots). */
  private broadcast(msg: Outgoing, from = this.opts.self.id) {
    if (this.closed) return;
    this.opts.transport.send({ ...msg, from } as Msg);
    this.receive({ ...msg, from } as Msg);
  }
  private broadcastLobby() {
    const { topicId, difficulty, players, mode, sets } = this.state;
    this.send({ t: "lobby", hostId: this.opts.self.id, topicId, difficulty, players, mode, sets });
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
        if (this.isHost && m.from !== this.state.selfId && this.state.players.some((p) => p.id === m.from)) {
          const entries = Array.isArray(m.entries) ? m.entries : [];
          this.peerSeen.set(
            m.from,
            Object.fromEntries(entries.filter((e) => typeof e[0] === "string" && typeof e[1] === "number")),
          );
        }
        return;
      case "full":
        if (!this.isHost) this.set({ phase: "full" });
        return;
      case "pick":
        return this.onPick(m);
      case "choose":
        if (this.isHost) void this.onChoose(m.from, m.set, m.topicId);
        return;
      case "start":
        return this.onStart(m);
      case "round":
        return this.onRound(m);
      case "answer":
        return this.onAnswer(m);
      case "reveal":
        return this.onReveal(m);
      case "power":
        return this.onPower(m);
      case "sudden":
        return this.onSudden(m);
      case "end":
        return this.onEnd(m);
      case "rematch":
        if (this.isHost && this.state.phase === "finished") this.set({ rematchRequested: true });
        return;
      case "bye":
        return this.onBye(m.from);
    }
  }

  private onHello(m: MsgOf<"hello">) {
    if (m.from === this.state.selfId) return;
    const s = this.state;
    if (this.isHost) {
      if (m.role === "host") return; // two hosts can't share a room
      if (s.players.some((p) => p.id === m.from)) {
        // Reconnect (or a duplicate hello): just resend the lobby.
        if (s.left.includes(m.from)) this.set({ left: s.left.filter((id) => id !== m.from) });
        this.broadcastLobby();
        return;
      }
      if (s.phase !== "lobby" || s.players.length >= MAX_PLAYERS[s.mode]) {
        this.send({ t: "full", to: m.from });
        return;
      }
      this.peerSeen.delete(m.from);
      this.set({ players: [...s.players, m.player] });
      this.broadcastLobby();
    } else if (m.role === "host") {
      // Host arrived after us (or reconnected): introduce ourselves.
      this.send({ t: "hello", player: this.opts.self, role: "guest", to: m.from });
    }
  }

  private onLobby(m: MsgOf<"lobby">) {
    if (this.isHost) return;
    if (!m.players.some((p) => p.id === this.state.selfId)) return; // not for us
    const phase = this.state.phase;
    this.set({
      hostId: m.hostId,
      topicId: m.topicId,
      difficulty: m.difficulty ?? "mixed",
      players: m.players,
      mode: m.mode ?? "duel",
      sets: m.sets ?? 1,
      left: this.state.left.filter((id) => m.players.some((p) => p.id === id)),
      phase: phase === "connecting" || phase === "full" ? "lobby" : phase,
    });
    if (!this.seenSent) {
      this.seenSent = true;
      // Ids are unique across topics, so one merged list covers every topic.
      const all = mergeSeen(...TOPICS.map((t) => this.opts.getSeen?.(t.id) ?? {}));
      this.send({ t: "seen", topicId: "*", entries: recentSeen(all, 800), to: m.hostId });
    }
  }

  // ---- quiz night: topic picking ----

  /** Host: who picks set `set`. Players take turns in join order, skipping anyone who left. */
  private pickerFor(set: number): PlayerInfo | undefined {
    const { players, left } = this.state;
    for (let k = 0; k < players.length; k++) {
      const p = players[(set + k) % players.length];
      if (!left.includes(p.id)) return p;
    }
    return undefined;
  }

  private beginPick(set: number) {
    const picker = this.pickerFor(set);
    if (!picker) return;
    this.broadcast({ t: "pick", set, pickerId: picker.id, deadlineMs: PICK_MS });
    // Bots pick after a short pause; humans get PICK_MS before a random topic is chosen for them.
    const wait = picker.isBot ? 1500 + this.random() * 1500 : PICK_MS + GRACE_MS;
    this.later(() => this.autoChoose(set), wait);
  }

  /** Host: choose a topic for the picker (bot, absent or out of time), preferring ones not yet played. */
  private autoChoose(set: number) {
    const s = this.state;
    if (s.phase !== "picking" || s.set !== set || this.starting) return;
    const played = new Set(s.results.map((r) => r.topicId));
    const fresh = TOPICS.filter((t) => !played.has(t.id));
    const options = fresh.length ? fresh : TOPICS;
    const topic = options[Math.floor(this.random() * options.length)];
    void this.startSet(topic.id, set);
  }

  private onPick(m: MsgOf<"pick">) {
    if (!this.isHost && m.from !== this.state.hostId) return;
    this.clearTimers();
    this.set({
      phase: "picking",
      set: m.set,
      pickerId: m.pickerId,
      pickDeadline: this.now() + m.deadlineMs,
      // A new night starts from scratch.
      ...(m.set === 0
        ? { results: [], left: [], matchId: null, questions: [], history: [], peerLeft: false, sudden: null }
        : {}),
      rematchRequested: false,
      forfeitBy: null,
      error: null,
    });
  }

  private async onChoose(from: string, set: number, topicId: string) {
    const s = this.state;
    if (s.phase !== "picking" || s.set !== set || from !== s.pickerId) return;
    if (!TOPICS.some((t) => t.id === topicId)) return;
    await this.startSet(topicId, set);
  }

  // ---- sets and questions ----

  /** Host: pick questions for one 7-question set and start it. */
  private async startSet(topicId: string, set: number) {
    if (!this.isHost || this.starting) return;
    this.starting = true;
    try {
      const pool = this.opts.loadQuestions ? await this.opts.loadQuestions(topicId) : [];
      if (this.closed) return;
      const { difficulty } = this.state;
      const seen = [
        mergeSeen(this.opts.getSeen?.(topicId) ?? {}, this.playedHere),
        ...this.active()
          .filter((p) => p.id !== this.state.selfId && !p.isBot)
          .map((p) => mergeSeen(this.peerSeen.get(p.id) ?? {}, this.playedHere)),
      ];
      const questions = buildMatchQuestions(pool, difficulty, seen, this.random, getTopic(topicId).mix);
      if (questions.length < TOTAL_ROUNDS) {
        this.set({ error: "Not enough questions for this topic." });
        return;
      }
      const now = Date.now();
      for (const q of questions) this.playedHere[q.id] = now;
      const matchId = newId();
      this.broadcast({ t: "start", matchId, topicId, difficulty, questions, set });
      this.later(() => this.broadcast({ t: "round", matchId, round: 0 }), 400);
    } finally {
      this.starting = false;
    }
  }

  private onStart(m: MsgOf<"start">) {
    if (!this.isHost && m.from !== this.state.hostId) return;
    this.clearTimers();
    const set = m.set ?? 0;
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
      powerLog: [],
      sudden: null,
      set,
      pickerId: null,
      results: set === 0 ? [] : this.state.results,
      forfeitBy: null,
      rematchRequested: false,
      error: null,
    });
  }

  private onRound(m: MsgOf<"round">) {
    if (m.matchId !== this.state.matchId || this.state.phase !== "playing") return;
    const roundStartAt = this.now() + INTRO_MS;
    this.set({ round: m.round, roundStartAt, revealed: false, pending: {}, powerLog: [] });

    // Auto-submit a timeout for ourselves if we never answer.
    this.selfTimeout = this.later(() => this.answer(null), INTRO_MS + QUESTION_MS + 50);
    if (this.isHost) {
      this.hostDeadline = this.later(() => this.reveal(), INTRO_MS + QUESTION_MS + GRACE_MS);
      if (this.isNight) this.playBots(m.matchId, m.round);
    }
  }

  /** Host, quiz night: answer for each bot after a skill-based delay. */
  private playBots(matchId: string, round: number) {
    const q = this.state.questions[round];
    if (!q) return;
    const skill = BOT_FOR_DIFFICULTY[this.state.difficulty];
    for (const bot of this.active().filter((p) => p.isBot && this.answersThisRound(p.id))) {
      const ms = Math.round(Math.min(QUESTION_MS - 300, skill.minMs + this.random() * (skill.maxMs - skill.minMs)));
      const used = usedPowers(bot.id, this.state.history, []);
      const plan = planBotPowers(q, round, used, skill.accuracy, ms, this.random);
      for (const use of plan.uses) {
        this.later(() => {
          const s = this.state;
          if (s.matchId !== matchId || s.round !== round || s.revealed || s.pending[bot.id]) return;
          if (powerBlockReason(use.power, bot.id, q, round, s.history, s.powerLog)) return;
          this.broadcast({ t: "power", matchId, round, power: use.power, atMs: use.atMs }, bot.id);
        }, INTRO_MS + use.atMs);
      }
      this.later(() => {
        const s = this.state;
        if (s.matchId !== matchId || s.round !== round || s.revealed) return;
        this.broadcast({ t: "answer", matchId, round, answer: { choice: plan.choice, ms } }, bot.id);
      }, INTRO_MS + ms);
    }
  }

  private onAnswer(m: MsgOf<"answer">) {
    const s = this.state;
    if (m.matchId !== s.matchId || m.round !== s.round || s.revealed || s.pending[m.from]) return;
    if (!s.players.some((p) => p.id === m.from) || !this.answersThisRound(m.from)) return;
    const pending = { ...s.pending, [m.from]: m.answer };
    this.set({ pending });
    if (m.from === s.selfId) this.cancel(this.selfTimeout);
    this.maybeReveal();
  }

  /** Host: reveal as soon as everyone still playing has answered. */
  private maybeReveal() {
    const s = this.state;
    if (!this.isHost || s.phase !== "playing" || s.revealed) return;
    if (this.active().filter((p) => this.answersThisRound(p.id)).every((p) => s.pending[p.id])) this.reveal();
  }

  /** Host: lock in the question and tell everyone. */
  private reveal() {
    const s = this.state;
    if (!this.isHost || s.revealed || s.phase !== "playing" || !s.matchId) return;
    const answers: Record<string, Answer> = {};
    for (const p of s.players) {
      const limit = timeLimitFor(p.id, s.powerLog);
      let a: Answer = s.pending[p.id] ?? { choice: null, ms: limit };
      if (a.choice !== null && a.ms > limit) a = { choice: null, ms: limit }; // frozen out
      const powers = s.powerLog.filter((u) => u.from === p.id).map((u) => u.power);
      answers[p.id] = powers.length ? { ...a, powers } : { choice: a.choice, ms: a.ms };
    }
    const matchId = s.matchId;
    const round = s.round;
    this.broadcast({ t: "reveal", matchId, round, answers });
    this.later(() => {
      if (this.state.matchId !== matchId || this.state.phase !== "playing") return;
      if (round + 1 < TOTAL_ROUNDS) this.broadcast({ t: "round", matchId, round: round + 1 });
      else void this.afterRound(matchId, round);
    }, REVEAL_MS);
  }

  /** Host, after the 7th question or a sudden-death question: end, or play (more) sudden death. */
  private async afterRound(matchId: string, round: number) {
    const s = this.state;
    if (round >= TOTAL_ROUNDS && s.sudden) {
      const winner = suddenWinner(s.history, s.questions, s.sudden.players);
      if (winner || round + 1 >= TOTAL_ROUNDS + SUDDEN_ROUNDS) {
        this.broadcast({ t: "end", matchId, sudden: { players: s.sudden.players, winner } });
      } else {
        await this.startSudden(matchId, round + 1, s.sudden.players);
      }
      return;
    }
    const tied = this.tiedForFirst();
    if (tied.length >= 2) await this.startSudden(matchId, TOTAL_ROUNDS, tied);
    else this.broadcast({ t: "end", matchId });
  }

  /** Host: players still here who share the top total, if this is the game's last set. */
  private tiedForFirst(): string[] {
    const s = this.state;
    const active = this.active();
    if (active.length < 2 || (this.isNight && s.set + 1 < s.sets)) return [];
    const table = standings(active, [...s.results, { questions: s.questions, history: s.history }]);
    return table.filter((r) => r.rank === 0).map((r) => r.player.id);
  }

  /** Host: pick a hard question this room hasn't played yet and start sudden-death round `round`. */
  private async startSudden(matchId: string, round: number, players: string[]) {
    const s = this.state;
    const pool = this.opts.loadQuestions ? await this.opts.loadQuestions(s.topicId) : [];
    if (this.closed || this.state.matchId !== matchId) return;
    const usedIds = new Set(this.state.questions.map((q) => q.id));
    const fresh = pool.filter((q) => !usedIds.has(q.id) && !(q.id in this.playedHere));
    const candidates = [
      fresh.filter((q) => q.difficulty === "hard"),
      fresh,
      pool.filter((q) => !usedIds.has(q.id)),
    ].find((c) => c.length);
    if (!candidates) {
      this.broadcast({ t: "end", matchId, sudden: { players, winner: null } });
      return;
    }
    const question = shuffleOptions(candidates[Math.floor(this.random() * candidates.length)], this.random);
    this.playedHere[question.id] = Date.now();
    this.broadcast({ t: "sudden", matchId, round, question, players });
    this.later(() => this.broadcast({ t: "round", matchId, round }), 400);
  }

  private onSudden(m: MsgOf<"sudden">) {
    const s = this.state;
    if ((!this.isHost && m.from !== s.hostId) || m.matchId !== s.matchId || s.phase !== "playing") return;
    const questions = s.questions.slice(0, m.round);
    questions[m.round] = m.question;
    this.set({ questions, sudden: { players: m.players, winner: null } });
  }

  private onPower(m: MsgOf<"power">) {
    const s = this.state;
    if (m.matchId !== s.matchId || m.round !== s.round || s.revealed || s.pending[m.from]) return;
    if (!s.players.some((p) => p.id === m.from)) return;
    if (powerBlockReason(m.power, m.from, s.questions[s.round], s.round, s.history, s.powerLog)) return;
    const atMs = Math.max(0, Math.min(QUESTION_MS, Math.round(m.atMs)));
    const powerLog = [...s.powerLog, { from: m.from, power: m.power, atMs }];
    this.set({ powerLog });
    // Someone froze us: time out at our new, earlier limit.
    if (m.power === "freeze" && m.from !== s.selfId && !s.pending[s.selfId]) {
      const left = s.roundStartAt + timeLimitFor(s.selfId, powerLog) - this.now();
      const { matchId, round } = s;
      this.later(() => {
        if (this.state.matchId === matchId && this.state.round === round) this.answer(null);
      }, Math.max(0, left) + 50);
    }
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

  private onEnd(m: MsgOf<"end">) {
    const s = this.state;
    if (m.matchId !== s.matchId || s.phase !== "playing" || !s.matchId) return;
    const results = [...s.results, { matchId: s.matchId, topicId: s.topicId, questions: s.questions, history: s.history }];
    const more = this.isNight && s.set + 1 < s.sets && this.active().length >= 2 && !m.sudden;
    this.clearTimers();
    if (more) {
      this.set({ phase: "picking", results, pickerId: null });
      if (this.isHost) this.beginPick(s.set + 1);
    } else {
      this.set({ phase: "finished", results, forfeitBy: null, sudden: m.sudden ?? null });
    }
  }

  private onBye(from: string) {
    const s = this.state;
    if (from === s.selfId || !s.players.some((p) => p.id === from)) return;
    if (!this.isNight) return this.onDuelBye(from);

    if (!this.isHost && from === s.hostId) {
      if (s.phase === "finished") this.set({ peerLeft: true, left: [...s.left, from] });
      else {
        this.clearTimers();
        this.set({ phase: "error", error: "The host left, so the quiz night has ended." });
      }
      return;
    }
    if (s.phase === "lobby") {
      if (this.isHost) {
        this.peerSeen.delete(from);
        this.set({ players: s.players.filter((p) => p.id !== from) });
        this.broadcastLobby();
      }
      return;
    }
    if (s.left.includes(from)) return;
    const left = [...s.left, from];
    const othersActive = s.players.some((p) => p.id !== s.selfId && !left.includes(p.id));
    this.set({ left, peerLeft: s.phase === "finished" && !othersActive });
    if (!this.isHost) return;
    if (!othersActive && (s.phase === "playing" || s.phase === "picking")) {
      // Everyone else has gone: end the night with the scores so far.
      const partial =
        s.phase === "playing" && s.matchId && s.history.length
          ? [{ matchId: s.matchId, topicId: s.topicId, questions: s.questions.slice(0, s.history.length), history: s.history }]
          : [];
      this.clearTimers();
      this.set({ phase: "finished", results: [...s.results, ...partial], peerLeft: true });
      return;
    }
    if (s.phase === "playing") this.maybeReveal();
    if (s.phase === "picking" && s.pickerId === from) this.later(() => this.autoChoose(s.set), 800);
  }

  private onDuelBye(from: string) {
    const s = this.state;
    if (s.phase === "playing") {
      this.finish(from);
    } else if (s.phase === "finished") {
      this.set({ peerLeft: true, rematchRequested: false });
    } else if (this.isHost && s.phase === "lobby") {
      this.peerSeen.delete(from);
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
