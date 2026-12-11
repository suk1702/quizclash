"use client";
import { standings, xpForSet } from "./game/night";
import { playerStats } from "./game/scoring";
import type { MatchState } from "./game/session";
import { recordMatch } from "./progress";
import { markSeen } from "./seen";

/** Quiz-night sets already credited (matchId -> XP), so re-renders never award XP twice. */
const credited = new Map<string, number>();

/** Awards XP and records seen questions for every finished quiz-night round not yet credited. */
export function creditNightSets(s: MatchState) {
  const me = s.players.find((p) => p.id === s.selfId);
  for (const r of s.results) {
    if (credited.has(r.matchId)) continue;
    const rank = standings(s.players, [r]).find((row) => row.player.id === s.selfId)?.rank ?? s.players.length - 1;
    const xp = xpForSet(playerStats(s.selfId, r.history, r.questions), rank, s.players.length);
    credited.set(r.matchId, xp);
    recordMatch(r.topicId, xp, rank === 0, me?.uid ?? null);
    markSeen(
      r.topicId,
      r.questions.slice(0, r.history.length).map((q) => q.id),
      me?.uid ?? null,
    );
  }
}

export function creditedXp(matchIds: string[]): number {
  return matchIds.reduce((sum, id) => sum + (credited.get(id) ?? 0), 0);
}
