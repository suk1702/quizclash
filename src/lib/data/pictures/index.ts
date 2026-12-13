import type { Difficulty, Question } from "../../game/types.ts";
import { BOLLYWOOD_EMOJI, EMOJI_PROMPT, GLOBAL_EMOJI, type EmojiPack } from "./emoji.ts";
import type { PictureRow } from "./types.ts";

const PROMPT = {
  flag: "Which country's flag is this?",
  logo: "Which brand's logo is this?",
  landmark: "Which famous place is this?",
} as const;
type PicTag = keyof typeof PROMPT;

function fromRows(tag: PicTag, rows: PictureRow[]): Question[] {
  return rows.map(([id, difficulty, correct, w1, w2, w3, src, bg, credit]) => ({
    id,
    topicId: "pictures",
    difficulty,
    tag,
    prompt: PROMPT[tag],
    options: [correct, w1, w2, w3],
    answer: 0,
    media: {
      kind: "image",
      src,
      style: tag === "flag" ? "flag" : tag === "logo" ? "logo" : "photo",
      ...(bg ? { bg } : {}),
      ...(credit ? { credit } : {}),
    },
  }));
}

const LEVELS: [keyof EmojiPack, Difficulty, string][] = [
  ["EASY", "easy", "e"],
  ["MEDIUM", "medium", "m"],
  ["HARD", "hard", "h"],
];

/** Emoji puzzles as questions with stable ids like `emo-m-4`. */
export function fromEmoji(topicId: string, prefix: string, tag: string, pack: EmojiPack): Question[] {
  return LEVELS.flatMap(([key, difficulty, short]) =>
    pack[key].map(([text, kind, correct, ...wrong], i) => ({
      id: `${prefix}-${short}-${i + 1}`,
      topicId,
      difficulty,
      tag,
      prompt: EMOJI_PROMPT[kind],
      options: [correct, ...wrong],
      answer: 0,
      media: { kind: "emoji" as const, text },
    })),
  );
}

/** Every Picture Quiz question. Loaded on demand, like the other big packs. */
export async function loadPictureQuestions(): Promise<Question[]> {
  const [flags, logos, landmarks] = await Promise.all([
    import("./flags.ts"),
    import("./logos.ts"),
    import("./landmarks.ts"),
  ]);
  return [
    ...fromRows("flag", flags.default),
    ...fromRows("logo", logos.default),
    ...fromRows("landmark", landmarks.default),
    ...fromEmoji("pictures", "emo", "emoji", GLOBAL_EMOJI),
  ];
}

export function bollywoodEmojiQuestions(): Question[] {
  return fromEmoji("movies", "bwe", "bollywood", BOLLYWOOD_EMOJI);
}
