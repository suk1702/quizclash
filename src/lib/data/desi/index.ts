import type { Difficulty, Question } from "../../game/types.ts";
import type { DesiRow } from "./types.ts";

export interface DesiPack {
  EASY: DesiRow[];
  MEDIUM: DesiRow[];
  HARD: DesiRow[];
}

const LEVELS: [keyof DesiPack, Difficulty, string][] = [
  ["EASY", "easy", "e"],
  ["MEDIUM", "medium", "m"],
  ["HARD", "hard", "h"],
];

/** Turns a hand-written pack into questions with stable ids like `bw-e-12`. */
export function fromDesi(topicId: string, prefix: string, tag: string, pack: DesiPack): Question[] {
  return LEVELS.flatMap(([key, difficulty, short]) =>
    pack[key].map(([prompt, correct, ...wrong], i) => ({
      id: `${prefix}-${short}-${i + 1}`,
      topicId,
      difficulty,
      tag,
      prompt,
      options: [correct, ...wrong],
      answer: 0,
    })),
  );
}
