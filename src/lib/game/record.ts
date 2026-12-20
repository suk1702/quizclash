// Finished games as compact records, for match history, the friends leaderboard and badges.
// Pure functions only (no storage), so they can be unit-tested.
import { applySudden, nightStats, standings } from "./night.ts";
import { playerStats, totalScore } from "./scoring.ts";
import type { MatchState } from "./session.ts";
import { TOTAL_ROUNDS, type PlayerInfo } from "./types.ts";

export type RecordMode = "bot" | "friend" | "night";

export interface RecordPlayer {
  /** Stable identity: the Supabase user id, or `name:<nickname>` / `bot:<name>` without one. */
  key: string;
  name: string;
  bot: boolean;
  score: number;
  correct: number;
  answered: number;
  fastestMs: number | null;
  /** 0-based finishing place; tied players share a place. */
  place: number;
  /** Power-ups used in the whole game. */
  powers: number;
  /** Most correct answers in a row. */
  streak: number;
}

export interface GameRecord {
  /** Same for every player of the game, so friends' copies can be matched up. */
  id: string;
  mode: RecordMode;
  /** One topic for a duel; one per round for a quiz night. */
  topics: string[];
  difficulty: string;
  /** Epoch ms. */
  playedAt: number;
  players: RecordPlayer[];
  /** Key of the player who saved this copy. */
  selfKey: string;
  /** Decided (or still tied) after sudden death. */
  sudden: boolean;
  /** Someone left before the end. */
  forfeit: boolean;
}

export function playerKey(p: Pick<PlayerInfo, "name" | "uid" | "isBot">): string {
  if (p.isBot) return `bot:${p.name}`;
  return p.uid ? p.uid : `name:${p.name.trim().toLowerCase()}`;
}

/** Gives same-named players without an account distinct keys within one game. */
function uniqueKeys(players: RecordPlayer[], selfIndex: number): string {
  const seen = new Map<string, number>();
  players.forEach((p) => {
    const n = seen.get(p.key) ?? 0;
    seen.set(p.key, n + 1);
    if (n > 0) p.key = `${p.key}#${n + 1}`;
  });
  return players[selfIndex]?.key ?? "";
}

/** Most correct answers in a row across the given sets (main rounds only). */
function bestStreak(playerId: string, sets: { history: MatchState["history"]; questions: MatchState["questions"] }[]): number {
  let best = 0;
  let run = 0;
  for (const set of sets) {
    set.history.slice(0, TOTAL_ROUNDS).forEach((round, i) => {
      const a = round[playerId];
      if (a && a.choice !== null && a.choice === set.questions[i]?.answer) best = Math.max(best, ++run);
      else run = 0;
    });
  }
  return best;
}

function powerCount(playerId: string, sets: { history: MatchState["history"] }[]): number {
  return sets.reduce((n, set) => n + set.history.reduce((m, round) => m + (round[playerId]?.powers?.length ?? 0), 0), 0);
}

/** Record for a finished 1v1 (friend or bot) match, from the saving player's point of view. */
export function duelRecord(s: MatchState, now = Date.now()): GameRecord {
  const scores = s.players.map((p) => totalScore(p.id, s.history, s.questions));
  const left = s.forfeitBy ?? null;
  const players: RecordPlayer[] = s.players.map((p, i) => {
    const st = playerStats(p.id, s.history, s.questions);
    const other = scores[1 - i] ?? 0;
    let place: number;
    if (left) place = p.id === left ? 1 : 0;
    else if (s.sudden?.winner) place = p.id === s.sudden.winner ? 0 : 1;
    else place = scores[i] >= other ? 0 : 1;
    return {
      key: playerKey(p),
      name: p.name,
      bot: Boolean(p.isBot),
      score: st.score,
      correct: st.correct,
      answered: st.answered,
      fastestMs: st.fastestMs,
      place,
      powers: powerCount(p.id, [s]),
      streak: bestStreak(p.id, [s]),
    };
  });
  const selfKey = uniqueKeys(players, s.players.findIndex((p) => p.id === s.selfId));
  return {
    id: s.matchId ?? `game-${now}`,
    mode: s.players.some((p) => p.isBot) ? "bot" : "friend",
    topics: [s.topicId],
    difficulty: s.difficulty,
    playedAt: now,
    players,
    selfKey,
    sudden: Boolean(s.sudden),
    forfeit: Boolean(left),
  };
}

/** Record for a finished quiz night (all rounds together). */
export function nightRecord(s: MatchState, now = Date.now()): GameRecord {
  const rows = applySudden(standings(s.players, s.results), s.sudden);
  const players: RecordPlayer[] = rows.map((r) => {
    const st = nightStats(r.player.id, s.results);
    return {
      key: playerKey(r.player),
      name: r.player.name,
      bot: Boolean(r.player.isBot),
      score: r.total,
      correct: st.correct,
      answered: st.answered,
      fastestMs: st.fastestMs,
      place: r.rank,
      powers: powerCount(r.player.id, s.results),
      streak: bestStreak(r.player.id, s.results),
    };
  });
  const selfKey = uniqueKeys(players, rows.findIndex((r) => r.player.id === s.selfId));
  return {
    // Every player sees the same first-round match id, so their copies line up.
    id: `night-${s.results[0]?.matchId ?? s.matchId}`,
    mode: "night",
    topics: s.results.map((r) => r.topicId),
    difficulty: s.difficulty,
    playedAt: now,
    players,
    selfKey,
    sudden: Boolean(s.sudden),
    forfeit: s.left.length > 0,
  };
}

export function isWin(r: GameRecord, key: string): boolean {
  const me = r.players.find((p) => p.key === key);
  return Boolean(me && me.place === 0 && r.players.some((p) => p.key !== key && p.place > 0));
}

/** Keeps one copy of each game (the newest wins on clashes) and sorts newest first. */
export function mergeRecords(...lists: GameRecord[][]): GameRecord[] {
  const byId = new Map<string, GameRecord>();
  for (const r of lists.flat()) {
    if (!r || !r.id || !Array.isArray(r.players)) continue;
    const old = byId.get(r.id);
    if (!old || r.playedAt > old.playedAt) byId.set(r.id, r);
  }
  return [...byId.values()].sort((a, b) => b.playedAt - a.playedAt);
}

export interface LeaderRow {
  key: string;
  name: string;
  games: number;
  wins: number;
  winRate: number;
  accuracy: number;
  fastestMs: number | null;
  bestScore: number;
}

/**
 * Leaderboard over games between real people (bot practice doesn't count).
 * With a topic, only 1v1 games in that topic count; quiz nights cover several
 * topics, so they only count in the overall table.
 */
export function leaderboard(records: GameRecord[], topicId?: string): LeaderRow[] {
  const rows = new Map<string, LeaderRow & { correct: number; answered: number }>();
  for (const r of records) {
    if (r.mode === "bot") continue;
    if (topicId && (r.mode === "night" || r.topics[0] !== topicId)) continue;
    for (const p of r.players) {
      if (p.bot) continue;
      // Records are newest first, so a player's first row carries their current name.
      const row = rows.get(p.key) ?? {
        key: p.key,
        name: p.name,
        games: 0,
        wins: 0,
        winRate: 0,
        accuracy: 0,
        fastestMs: null,
        bestScore: 0,
        correct: 0,
        answered: 0,
      };
      row.games++;
      if (isWin(r, p.key)) row.wins++;
      row.correct += p.correct;
      row.answered += p.answered;
      if (p.fastestMs !== null) row.fastestMs = row.fastestMs === null ? p.fastestMs : Math.min(row.fastestMs, p.fastestMs);
      if (r.mode !== "night") row.bestScore = Math.max(row.bestScore, p.score);
      rows.set(p.key, row);
    }
  }
  return [...rows.values()]
    .map(({ correct, answered, ...row }) => ({
      ...row,
      winRate: row.games ? Math.round((row.wins / row.games) * 100) : 0,
      accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    }))
    .sort((a, b) => b.wins - a.wins || b.winRate - a.winRate || b.accuracy - a.accuracy || b.games - a.games);
}
