// Achievements, worked out from a player's own game records and topic XP.
// Pure functions only, so they can be unit-tested.
import { levelForXp } from "./levels.ts";
import { isWin, type GameRecord, type RecordPlayer } from "./record.ts";
import { TOTAL_ROUNDS } from "./types.ts";

export interface BadgeDef {
  id: string;
  emoji: string;
  name: string;
  /** How to earn it. */
  how: string;
}

export const BADGES: BadgeDef[] = [
  { id: "first-win", emoji: "🏅", name: "First Win", how: "Win any game" },
  { id: "friend-win", emoji: "⚔️", name: "Friendly Fire", how: "Beat a friend 1v1" },
  { id: "night-champ", emoji: "👑", name: "Quiz Night Champ", how: "Win a quiz night" },
  { id: "perfect", emoji: "💯", name: "Perfectionist", how: "Get all 7 right in a game" },
  { id: "streak5", emoji: "🔥", name: "On Fire", how: "5 correct answers in a row" },
  { id: "lightning", emoji: "⚡", name: "Lightning", how: "Answer correctly in under 1 second" },
  { id: "clutch", emoji: "☠️", name: "Clutch", how: "Win on sudden death" },
  { id: "big-brain", emoji: "🧠", name: "Big Brain", how: "Win a game on Hard" },
  { id: "daredevil", emoji: "➖", name: "Daredevil", how: "Win a negative-points game" },
  { id: "power-player", emoji: "🧪", name: "Power Player", how: "Use all 3 power-ups in one game" },
  { id: "hat-trick", emoji: "🎩", name: "Hat-trick", how: "Win 3 games in a row" },
  { id: "social", emoji: "🤝", name: "Social Butterfly", how: "Play with 3 different friends" },
  { id: "explorer", emoji: "🗺️", name: "Explorer", how: "Play every topic" },
  { id: "regular", emoji: "🎯", name: "Regular", how: "Play 25 games" },
  { id: "veteran", emoji: "🎖️", name: "Veteran", how: "Play 100 games" },
  { id: "buff", emoji: "📚", name: "Trivia Buff", how: "Reach level 5 in any topic" },
  { id: "grandmaster", emoji: "🏆", name: "Grandmaster", how: "Reach level 10 in any topic" },
];

export interface BadgeStatus extends BadgeDef {
  earned: boolean;
  /** [current, goal] for badges earned by counting. */
  progress?: [number, number];
}

/**
 * Which badges a player has. `records` are the player's own games (each
 * record's `selfKey` says which player they were); `xpByTopic` is their XP per
 * topic; `topicIds` lists every topic, for Explorer.
 */
export function badgeStatus(records: GameRecord[], xpByTopic: Record<string, number>, topicIds: string[]): BadgeStatus[] {
  const games = [...records].sort((a, b) => a.playedAt - b.playedAt);
  const me = (r: GameRecord): RecordPlayer | undefined => r.players.find((p) => p.key === r.selfKey);
  const won = (r: GameRecord) => isWin(r, r.selfKey);

  let hat = 0;
  let bestRun = 0;
  for (const r of games) {
    hat = won(r) ? hat + 1 : 0;
    bestRun = Math.max(bestRun, hat);
  }
  const friends = new Set(games.flatMap((r) => r.players.filter((p) => !p.bot && p.key !== r.selfKey).map((p) => p.key)));
  const played = new Set([...games.flatMap((r) => r.topics), ...Object.keys(xpByTopic).filter((t) => (xpByTopic[t] ?? 0) > 0)]);
  const topicsPlayed = topicIds.filter((t) => played.has(t)).length;
  const bestLevel = Math.max(1, ...Object.values(xpByTopic).map((xp) => levelForXp(xp)));

  const has: Record<string, boolean> = {
    "first-win": games.some(won),
    "friend-win": games.some((r) => r.mode === "friend" && won(r)),
    "night-champ": games.some((r) => r.mode === "night" && won(r)),
    perfect: games.some((r) => r.mode !== "night" && me(r)?.correct === TOTAL_ROUNDS),
    streak5: games.some((r) => (me(r)?.streak ?? 0) >= 5),
    lightning: games.some((r) => (me(r)?.fastestMs ?? Infinity) < 1000),
    clutch: games.some((r) => r.sudden && won(r)),
    "big-brain": games.some((r) => r.difficulty === "hard" && won(r)),
    daredevil: games.some((r) => r.difficulty === "negative" && won(r)),
    // One of each power-up per game (per round on quiz nights), so 3 in a duel means all three.
    "power-player": games.some((r) => r.mode !== "night" && (me(r)?.powers ?? 0) >= 3),
    "hat-trick": bestRun >= 3,
    social: friends.size >= 3,
    explorer: topicsPlayed >= topicIds.length,
    regular: games.length >= 25,
    veteran: games.length >= 100,
    buff: bestLevel >= 5,
    grandmaster: bestLevel >= 10,
  };
  const progress: Record<string, [number, number]> = {
    "hat-trick": [Math.min(bestRun, 3), 3],
    social: [Math.min(friends.size, 3), 3],
    explorer: [topicsPlayed, topicIds.length],
    regular: [Math.min(games.length, 25), 25],
    veteran: [Math.min(games.length, 100), 100],
    buff: [Math.min(bestLevel, 5), 5],
    grandmaster: [Math.min(bestLevel, 10), 10],
  };
  return BADGES.map((b) => ({ ...b, earned: Boolean(has[b.id]), progress: has[b.id] ? undefined : progress[b.id] }));
}
