export type Difficulty = "easy" | "medium" | "hard";
/**
 * What a match is played at: one difficulty for every round, a ramp, or the
 * negative-points mode (medium then hard questions; wrong answers cost points).
 */
export type MatchDifficulty = Difficulty | "mixed" | "negative";
export const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];
export const MATCH_DIFFICULTIES: MatchDifficulty[] = ["easy", "medium", "hard", "mixed", "negative"];
/** Points lost for a wrong answer in negative-points mode (doubled on the double round). */
export const WRONG_PENALTY = 10;

export const DIFFICULTY_LABEL: Record<MatchDifficulty, string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
  mixed: "Mixed",
  negative: "Negative points",
};

export function isMatchDifficulty(v: unknown): v is MatchDifficulty {
  return typeof v === "string" && (MATCH_DIFFICULTIES as string[]).includes(v);
}

export interface Question {
  id: string;
  topicId: string;
  difficulty: Difficulty;
  /** Sub-category used to balance a match, e.g. "bollywood" vs "hollywood". */
  tag?: string;
  prompt: string;
  /** Exactly four options. */
  options: string[];
  /** Index of the correct option within `options`. */
  answer: number;
  /** Picture shown above the options (Picture Quiz, emoji puzzles). */
  media?: QuestionMedia;
  /** Negative-points matches: points lost for a wrong answer (set by the host when building the match). */
  penalty?: number;
}

export type QuestionMedia =
  | {
      kind: "image";
      /** Path under /public. File names are content hashes, so they never give the answer away. */
      src: string;
      /** flag: bordered, 4:3. logo: centred on a square tile. photo: shown whole (never cropped) with a credit. */
      style: "flag" | "logo" | "photo";
      /** Tile colour behind a logo. */
      bg?: string;
      /** Author and licence, shown under photos. */
      credit?: string;
    }
  | { kind: "emoji"; text: string };

export interface PlayerInfo {
  /** Per-tab match identity (not the auth user id). */
  id: string;
  name: string;
  /** Level per topic id, used to show the player's title for the match topic. */
  levels: Record<string, number>;
  /** Supabase auth user id, when signed in. */
  uid?: string | null;
  isBot?: boolean;
}

/** Power-ups, usable once each per match (per round of a quiz night), on hard questions only. */
export type PowerId = "fifty" | "double" | "freeze";
export const POWER_IDS: PowerId[] = ["fifty", "double", "freeze"];
/** Freeze takes this much time off everyone else's clock. */
export const FREEZE_MS = 3_000;

export interface Answer {
  /** Chosen option index, or null for timeout. */
  choice: number | null;
  /** Power-ups the player used on this question (filled in by the host at the reveal). */
  powers?: PowerId[];
  /** Milliseconds from question shown to answer. */
  ms: number;
}

export type Role = "host" | "guest";

/** "duel": 1v1 (friend or bot). "night": quiz night for 2-6 players over several rounds. */
export type GameMode = "duel" | "night";
export const MAX_PLAYERS: Record<GameMode, number> = { duel: 2, night: 6 };
/** Quiz night length choices, in 7-question rounds. */
export const NIGHT_SET_OPTIONS = [3, 4, 5, 6];
export const DEFAULT_NIGHT_SETS = 4;
/** How long the quiz-night picker has to choose a topic. */
export const PICK_MS = 15_000;

export function isGameMode(v: unknown): v is GameMode {
  return v === "duel" || v === "night";
}

export const TOTAL_ROUNDS = 7;
/** At most this many sudden-death questions settle a tie for first place. */
export const SUDDEN_ROUNDS = 3;
export const QUESTION_MS = 10_000;
/** Round title card shown before each question starts its timer. */
export const INTRO_MS = 1_800;
/** How long the correct answer and both picks stay visible. */
export const REVEAL_MS = 3_200;
/** Extra time the host waits for a slow peer's answer before revealing anyway. */
export const GRACE_MS = 1_500;
