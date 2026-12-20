import type { Difficulty, Question } from "../game/types.ts";
import { STARTER_QUESTIONS } from "./questions.ts";
import { fromDesi, type DesiPack } from "./desi/index.ts";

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
  general: () => import("./opentdb/general.ts"),
  history: () => import("./opentdb/history.ts"),
  sports: () => import("./opentdb/sports.ts"),
  animals: () => import("./opentdb/animals.ts"),
};

/**
 * Hand-written packs (Indian music/film, plus food, sports and animals), also loaded on demand. Each gets its own id prefix
 * and tag (see `mix` in topics.ts for how tags are balanced within a match).
 */
const DESI: Record<string, { prefix: string; tag: string; load: () => Promise<DesiPack> }[]> = {
  movies: [{ prefix: "bw", tag: "bollywood", load: () => import("./desi/bollywood.ts") }],
  "pop-music": [
    { prefix: "bm", tag: "bollywood-music", load: () => import("./desi/bollywood-music.ts") },
    { prefix: "pj", tag: "punjabi", load: () => import("./desi/punjabi.ts") },
  ],
  // Hand-written global packs (no tag label shown; they aren't balanced by tag).
  food: [{ prefix: "fd", tag: "food", load: () => import("./extra/food.ts") }],
  sports: [{ prefix: "sp", tag: "sports", load: () => import("./extra/sports.ts") }],
  animals: [{ prefix: "an", tag: "animals", load: () => import("./extra/animals.ts") }],
};

/** Tag for the starter + Open Trivia DB questions of a topic, where the topic is balanced by tag. */
const DEFAULT_TAG: Record<string, string> = { movies: "hollywood", "pop-music": "global" };

function withTag(qs: Question[], topicId: string): Question[] {
  const tag = DEFAULT_TAG[topicId];
  return tag ? qs.map((q) => ({ ...q, tag: q.tag ?? tag })) : qs;
}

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
  return withTag(
    STARTER_QUESTIONS.filter((q) => q.topicId === topicId),
    topicId,
  );
}

async function importedFor(topicId: string): Promise<Question[]> {
  const load = IMPORTED[topicId];
  if (!load) return [];
  try {
    return withTag(fromImported(topicId, (await load()).default), topicId);
  } catch {
    return [];
  }
}

async function desiFor(topicId: string): Promise<Question[]> {
  const packs = await Promise.all(
    (DESI[topicId] ?? []).map(async ({ prefix, tag, load }) => {
      try {
        return fromDesi(topicId, prefix, tag, await load());
      } catch {
        return [];
      }
    }),
  );
  return packs.flat();
}

async function picturesFor(topicId: string): Promise<Question[]> {
  if (topicId !== "pictures" && topicId !== "movies") return [];
  try {
    const m = await import("./pictures/index.ts");
    return topicId === "pictures" ? await m.loadPictureQuestions() : m.bollywoodEmojiQuestions();
  } catch {
    return [];
  }
}

/**
 * Every bundled question for a topic: starters, the Open Trivia DB pack, the
 * hand-written Indian packs and the picture/emoji packs.
 */
export async function loadLocalBank(topicId: string): Promise<Question[]> {
  const [imported, desi, pictures] = await Promise.all([importedFor(topicId), desiFor(topicId), picturesFor(topicId)]);
  return [...starterQuestionsFor(topicId), ...imported, ...desi, ...pictures];
}
