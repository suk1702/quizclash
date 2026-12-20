import type { RoundAnswers } from "./scoring.ts";
import { FREEZE_MS, QUESTION_MS, TOTAL_ROUNDS, type PowerId, type Question } from "./types.ts";

/** One use of a power-up during the current question. `atMs` is time since the question started. */
export interface PowerUse {
  from: string;
  power: PowerId;
  atMs: number;
}

export const POWER_INFO: Record<PowerId, { icon: string; label: string; help: string }> = {
  fifty: { icon: "🌓", label: "50:50", help: "Removes two wrong answers (just for you)" },
  double: { icon: "✖️2", label: "Double", help: "Doubles your points on this question" },
  freeze: { icon: "❄️", label: "Freeze", help: "Takes 3 seconds off everyone else's timer" },
};

/** Power-ups a player has already used in this set: earlier questions plus the current one. */
export function usedPowers(playerId: string, history: RoundAnswers[], live: PowerUse[]): Set<PowerId> {
  const used = new Set<PowerId>();
  for (const round of history) for (const p of round?.[playerId]?.powers ?? []) used.add(p);
  for (const u of live) if (u.from === playerId) used.add(u.power);
  return used;
}

/**
 * Why `power` can't be used right now, or null if it can. The same rule runs on
 * every client and on the host, so they agree on what counts.
 */
export function powerBlockReason(
  power: PowerId,
  playerId: string,
  question: Question | undefined,
  round: number,
  history: RoundAnswers[],
  live: PowerUse[],
): string | null {
  if (!question || round >= TOTAL_ROUNDS) return "Not now";
  if (question.difficulty !== "hard") return "Hard questions only";
  if (usedPowers(playerId, history, live).has(power)) return "Already used";
  if (power === "double" && round === TOTAL_ROUNDS - 1) return "Not on the double-points round";
  return null;
}

/**
 * How long `playerId` has to answer this question: 10 seconds, minus 3 for each
 * Freeze someone else used, but always at least 1 second after that Freeze landed.
 */
export function timeLimitFor(playerId: string, live: PowerUse[]): number {
  let limit = QUESTION_MS;
  const freezes = live.filter((u) => u.power === "freeze" && u.from !== playerId).sort((a, b) => a.atMs - b.atMs);
  for (const f of freezes) limit = Math.min(limit, Math.max(limit - FREEZE_MS, f.atMs + 1000));
  return limit;
}

/** Which two wrong options 50:50 hides for this player (stable, so a refresh shows the same). */
export function fiftyHidden(question: Question, playerId: string): number[] {
  const wrong = question.options.map((_, i) => i).filter((i) => i !== question.answer);
  let h = 0;
  for (const c of question.id + playerId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const keep = wrong[h % wrong.length];
  return wrong.filter((i) => i !== keep);
}
