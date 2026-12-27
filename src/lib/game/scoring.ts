import { QUESTION_MS, TOTAL_ROUNDS, type Answer, type MatchDifficulty, type Question } from "./types.ts";

export const MAX_POINTS = 20;
export const MIN_POINTS = 11;

export function isDoubleRound(round: number): boolean {
  return round === TOTAL_ROUNDS - 1;
}

/**
 * QuizUp-style speed scoring: 20 points if answered within the first second,
 * then one point less for each further second started, down to 11 in the 10th
 * second. Wrong answers or timeouts score 0. The final round counts double.
 *
 * Negative-points matches (questions carry a `penalty`): a wrong answer loses
 * the penalty, doubled where points would be. Passing or timing out is still 0.
 */
export function pointsFor(answer: Answer | undefined, question: Question, round: number): number {
  // Sudden-death questions (after round 7) only decide a tie; they score nothing.
  if (round >= TOTAL_ROUNDS) return 0;
  if (!answer || answer.choice === null || answer.ms > QUESTION_MS) return 0;
  const doubled = isDoubleRound(round) || answer.powers?.includes("double");
  if (answer.choice !== question.answer) return question.penalty ? -question.penalty * (doubled ? 2 : 1) : 0;
  const secondsStarted = Math.max(1, Math.ceil(answer.ms / 1000));
  const base = Math.min(MAX_POINTS, Math.max(MIN_POINTS, MAX_POINTS + 1 - secondsStarted));
  return doubled ? base * 2 : base;
}

/** Hard questions unlock power-ups in these modes. */
export function hasPowerUps(difficulty: MatchDifficulty): boolean {
  return difficulty === "hard" || difficulty === "mixed" || difficulty === "negative";
}

/**
 * Sudden death: the fastest correct answer on the first question anyone gets
 * right wins. Returns null if nobody wins (shared win).
 */
export function suddenWinner(history: RoundAnswers[], questions: Question[], tied: string[]): string | null {
  for (let i = TOTAL_ROUNDS; i < history.length; i++) {
    const q = questions[i];
    if (!q || !history[i]) continue;
    const right = tied
      .map((id) => ({ id, a: history[i][id] }))
      .filter((x) => x.a && x.a.choice === q.answer && x.a.ms <= QUESTION_MS)
      .sort((a, b) => a.a.ms - b.a.ms);
    if (right.length === 1 || (right.length > 1 && right[0].a.ms < right[1].a.ms)) return right[0].id;
  }
  return null;
}

export const MAX_MATCH_SCORE = MAX_POINTS * (TOTAL_ROUNDS - 1) + MAX_POINTS * 2;

export type RoundAnswers = Record<string, Answer>;

export function totalScore(playerId: string, history: RoundAnswers[], questions: Question[]): number {
  return history.reduce((sum, round, i) => sum + (questions[i] && round ? pointsFor(round[playerId], questions[i], i) : 0), 0);
}

export interface PlayerStats {
  score: number;
  correct: number;
  answered: number;
  accuracy: number; // 0..100
  fastestMs: number | null; // fastest *correct* answer
}

export function playerStats(playerId: string, history: RoundAnswers[], questions: Question[]): PlayerStats {
  let correct = 0;
  let fastestMs: number | null = null;
  const main = history.slice(0, TOTAL_ROUNDS);
  main.forEach((round, i) => {
    const a = round?.[playerId];
    const q = questions[i];
    if (!q || !a) return;
    if (a.choice !== null && a.choice === q.answer) {
      correct++;
      if (fastestMs === null || a.ms < fastestMs) fastestMs = a.ms;
    }
  });
  const answered = main.length;
  return {
    score: totalScore(playerId, history, questions),
    correct,
    answered,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    fastestMs,
  };
}

export type Outcome = "win" | "loss" | "draw";

/** `suddenWin`: who won the sudden-death tie-break, if one was played and won. */
export function outcomeFor(
  myScore: number,
  theirScore: number,
  forfeitedByOpponent = false,
  suddenWin?: "me" | "them" | null,
): Outcome {
  if (forfeitedByOpponent) return "win";
  if (myScore > theirScore) return "win";
  if (myScore < theirScore) return "loss";
  if (suddenWin === "me") return "win";
  if (suddenWin === "them") return "loss";
  return "draw";
}

/** XP: points scored + result bonus + participation, + bonus for a perfect game. */
export function xpForMatch(stats: PlayerStats, outcome: Outcome): number {
  const resultBonus = outcome === "win" ? 100 : outcome === "draw" ? 50 : 0;
  const perfect = stats.answered === TOTAL_ROUNDS && stats.correct === TOTAL_ROUNDS ? 50 : 0;
  // A negative score (negative-points mode) never takes XP away.
  return Math.max(0, stats.score) + resultBonus + 20 + perfect;
}
