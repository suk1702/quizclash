/** Cumulative XP needed to reach `level` (level 1 = 0 XP). L2=100, L5=1000, L10=4500. */
export function xpForLevel(level: number): number {
  return 50 * level * (level - 1);
}

export function levelForXp(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

export interface LevelProgress {
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  /** 0..1 progress to next level. */
  fraction: number;
}

export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(xp);
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, xpIntoLevel: xp - base, xpForNext: next - base, fraction: (xp - base) / (next - base) };
}

const TITLES: [number, string][] = [
  [1, "Rookie"],
  [2, "Curious Mind"],
  [3, "Quiz Kid"],
  [4, "Know-It-Some"],
  [5, "Trivia Buff"],
  [6, "Fact Hunter"],
  [7, "Brainiac"],
  [8, "Scholar"],
  [9, "Mastermind"],
  [10, "Grandmaster"],
  [15, "Living Legend"],
  [20, "The Oracle"],
];

export function titleForLevel(level: number): string {
  let title = TITLES[0][1];
  for (const [min, t] of TITLES) if (level >= min) title = t;
  return title;
}

/** Titles newly unlocked when going from `fromLevel` to `toLevel`. */
export function unlockedTitles(fromLevel: number, toLevel: number): string[] {
  return TITLES.filter(([min]) => min > fromLevel && min <= toLevel).map(([, t]) => t);
}

export const TITLE_TABLE = TITLES;
