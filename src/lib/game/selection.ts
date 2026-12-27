import { TOTAL_ROUNDS, type Difficulty, type MatchDifficulty, type Question } from "./types.ts";
import type { TagMix } from "../data/topics.ts";

/** Question id -> last time (epoch ms) a player saw it. */
export type SeenMap = Record<string, number>;

/** "Mixed" ramps up: rounds 1-2 easy, 3-5 medium, 6-7 hard (round 7 is the double-points round). */
export const MIXED_PLAN: Difficulty[] = ["easy", "easy", "medium", "medium", "medium", "hard", "hard"];

/** Negative points: no easy questions. Rounds 1–3 medium, 4–7 hard. */
export const NEGATIVE_PLAN: Difficulty[] = ["medium", "medium", "medium", "hard", "hard", "hard", "hard"];

export function roundPlan(difficulty: MatchDifficulty): Difficulty[] {
  if (difficulty === "mixed") return MIXED_PLAN;
  if (difficulty === "negative") return NEGATIVE_PLAN;
  return Array.from({ length: TOTAL_ROUNDS }, () => difficulty);
}

const FALLBACK: Record<Difficulty, Difficulty[]> = {
  easy: ["easy", "medium", "hard"],
  medium: ["medium", "easy", "hard"],
  hard: ["hard", "medium", "easy"],
};

export function shuffle<T>(arr: readonly T[], random: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Chooses one question per round so that nobody repeats a question until they
 * have seen the whole pool for that difficulty:
 *   1. questions no player has seen come first,
 *   2. then questions only some players have seen,
 *   3. then the ones seen longest ago.
 * Ties are broken randomly. If a difficulty runs dry, the nearest one is used.
 *
 * With a `mix`, each round is also assigned a tag group (e.g. 6 Bollywood + 1
 * Hollywood, in random positions). A round takes a question from its group if
 * there is one at any difficulty, otherwise any question.
 */
export function pickMatchQuestions(
  pool: readonly Question[],
  difficulty: MatchDifficulty,
  seen: readonly SeenMap[] = [],
  random: () => number = Math.random,
  mix?: TagMix,
): Question[] {
  const rank = (q: Question): [number, number] => {
    let seenBy = 0;
    let last = 0;
    for (const m of seen) {
      const t = m[q.id];
      if (t !== undefined) {
        seenBy++;
        if (t > last) last = t;
      }
    }
    return [seenBy, last];
  };
  const ranked = shuffle(pool, random)
    .map((q) => ({ q, r: rank(q) }))
    .sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1]) // stable: keeps the random order for ties
    .map((x) => x.q);

  const plan = roundPlan(difficulty);
  const groups = tagSlots(mix, plan.length, random);
  const used = new Set<string>();
  const picks: Question[] = [];
  for (let i = 0; i < plan.length; i++) {
    const group = groups[i];
    const inGroup = (q: Question) => !group || (q.tag !== undefined && group.includes(q.tag));
    let pick: Question | undefined;
    for (const filter of group ? [inGroup, () => true] : [inGroup]) {
      for (const d of FALLBACK[plan[i]]) {
        pick = ranked.find((q) => !used.has(q.id) && (q.difficulty ?? "medium") === d && filter(q));
        if (pick) break;
      }
      if (pick) break;
    }
    if (!pick) break;
    used.add(pick.id);
    picks.push(pick);
  }
  return picks;
}

/** One tag group (or null = anything) per round, in random order. */
function tagSlots(mix: TagMix | undefined, rounds: number, random: () => number): (string[] | null)[] {
  if (!mix?.length) return Array.from({ length: rounds }, () => null);
  const slots: (string[] | null)[] = mix.flatMap((g) => Array.from({ length: g.count }, () => g.tags));
  while (slots.length < rounds) slots.push(null);
  return shuffle(slots.slice(0, rounds), random);
}

/** Shuffles a question's answer options, keeping track of the correct one. */
export function shuffleOptions(q: Question, random: () => number = Math.random): Question {
  const order = shuffle(
    q.options.map((_, i) => i),
    random,
  );
  return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
}

/** Merges seen maps, keeping the most recent timestamp per question. */
export function mergeSeen(...maps: SeenMap[]): SeenMap {
  const out: SeenMap = {};
  for (const m of maps) for (const [id, t] of Object.entries(m)) if (!(id in out) || t > out[id]) out[id] = t;
  return out;
}

/** The `limit` most recently seen entries, for sending over the network. */
export function recentSeen(m: SeenMap, limit = 600): [string, number][] {
  return Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}
