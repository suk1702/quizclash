import { playerStats, totalScore, type PlayerStats, type RoundAnswers } from "./scoring.ts";
import { TOTAL_ROUNDS, type PlayerInfo, type Question } from "./types.ts";

export interface SetLike {
  questions: Question[];
  history: RoundAnswers[];
}

export interface Standing {
  player: PlayerInfo;
  /** Points per set, in order. */
  perSet: number[];
  total: number;
  /** 0-based rank; tied players share a rank. */
  rank: number;
}

/** Ranks scores high to low; equal scores share a rank (1, 1, 3...). */
export function rankOf(scores: number[]): number[] {
  return scores.map((s) => scores.filter((o) => o > s).length);
}

/** Running leaderboard over finished sets plus (optionally) the set in progress. */
export function standings(players: PlayerInfo[], sets: SetLike[]): Standing[] {
  const rows = players.map((player) => {
    const perSet = sets.map((r) => totalScore(player.id, r.history, r.questions));
    return { player, perSet, total: perSet.reduce((a, b) => a + b, 0), rank: 0 };
  });
  const ranks = rankOf(rows.map((r) => r.total));
  rows.forEach((r, i) => (r.rank = ranks[i]));
  return rows.sort((a, b) => a.rank - b.rank);
}

/** Every answer a player gave across sets, for accuracy and fastest-answer stats. */
export function nightStats(playerId: string, sets: SetLike[]): PlayerStats {
  const all = sets.map((r) => playerStats(playerId, r.history, r.questions));
  const correct = all.reduce((a, s) => a + s.correct, 0);
  const answered = all.reduce((a, s) => a + s.answered, 0);
  const fastest = all.map((s) => s.fastestMs).filter((x): x is number => x !== null);
  return {
    score: all.reduce((a, s) => a + s.score, 0),
    correct,
    answered,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    fastestMs: fastest.length ? Math.min(...fastest) : null,
  };
}

export const PLACE_BONUS = [100, 50, 25];

/**
 * XP for one quiz-night round: points + 20 for playing + a placing bonus
 * (1st 100, 2nd 50, 3rd 25; last place gets none unless everyone tied) + 50 for a perfect round.
 */
export function xpForSet(stats: PlayerStats, rank: number, playerCount: number): number {
  const last = playerCount > 1 && rank === playerCount - 1;
  const bonus = last && rank > 0 ? 0 : (PLACE_BONUS[rank] ?? 0);
  const perfect = stats.answered === TOTAL_ROUNDS && stats.correct === TOTAL_ROUNDS ? 50 : 0;
  return Math.max(0, stats.score) + 20 + bonus + perfect;
}

/** Applies a sudden-death result: the winner takes 1st alone, the other tied players drop to 2nd. */
export function applySudden(rows: Standing[], sudden: { players: string[]; winner: string | null } | null): Standing[] {
  if (!sudden?.winner) return rows;
  return rows
    .map((r) => (r.rank === 0 && r.player.id !== sudden.winner ? { ...r, rank: 1 } : r))
    .sort((a, b) => a.rank - b.rank);
}
