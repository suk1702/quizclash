import type { Difficulty, Question } from "../game/types.ts";
import { STARTER_QUESTIONS } from "./questions.ts";

/**
 * Compact row format for imported questions:
 * [id, difficulty, prompt, correct, wrong1, wrong2, wrong3]
 */
export type ImportedRow = [string, Difficulty, string, string, string, string, string];

/**
 * Imported packs are split per topic and loaded on demand, so the home page
 * doesn't download thousands of questions up front.
 */
const IMPORTED: Record<string, () => Promise<{ default: ImportedRow[] }>> = {
  movies: () => import("./opentdb/movies.ts"),
  geography: () => import("./opentdb/geography.ts"),
  science: () => import("./opentdb/science.ts"),
  "pop-music": () => import("./opentdb/pop-music.ts"),
  "video-games": () => import("./opentdb/video-games.ts"),
  general: () => import("./opentdb/general.ts"),
};

export function fromImported(topicId: string, rows: ImportedRow[]): Question[] {
  return rows.map(([id, difficulty, prompt, correct, ...wrong]) => ({
    id,
    topicId,
    difficulty,
    prompt,
    options: [correct, ...wrong],
    answer: 0,
  }));
}

export function starterQuestionsFor(topicId: string): Question[] {
  return STARTER_QUESTIONS.filter((q) => q.topicId === topicId);
}

/** Every bundled question for a topic: hand-written starters + the imported pack. */
export async function loadLocalBank(topicId: string): Promise<Question[]> {
  const starters = starterQuestionsFor(topicId);
  const load = IMPORTED[topicId];
  if (!load) return starters;
  try {
    const mod = await load();
    return [...starters, ...fromImported(topicId, mod.default)];
  } catch {
    return starters;
  }
}
