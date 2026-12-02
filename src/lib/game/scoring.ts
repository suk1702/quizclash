import { QUESTION_MS, TOTAL_ROUNDS, type Answer, type Question } from "./types.ts";

export const MAX_POINTS = 20;
export const MIN_POINTS = 11;

export function isDoubleRound(round: number): boolean {
  return round === TOTAL_ROUNDS - 1;
}

/**
 * QuizUp-style speed scoring: 20 points if answered within the first second,
 * then one point less for each further second started, down to 11 in the 10th
 * second. Wrong answers or timeouts score 0. The final round counts double.
 */
export function pointsFor(answer: Answer | undefined, question: Question, round: number): number {
  if (!answer || answer.choice === null || answer.choice !== question.answer) return 0;
  if (answer.ms > QUESTION_MS) return 0;
  const secondsStarted = Math.max(1, Math.ceil(answer.ms / 1000));
  const base = Math.min(MAX_POINTS, Math.max(MIN_POINTS, MAX_POINTS + 1 - secondsStarted));
  return isDoubleRound(round) ? base * 2 : base;
}

export const MAX_MATCH_SCORE = MAX_POINTS * (TOTAL_ROUNDS - 1) + MAX_POINTS * 2;

export type RoundAnswers = Record<string, Answer>;

export function totalScore(playerId: string, history: RoundAnswers[], questions: Question[]): number {
  return history.reduce((sum, round, i) => sum + (questions[i] ? pointsFor(round[playerId], questions[i], i) : 0), 0);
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
  history.forEach((round, i) => {
    const a = round[playerId];
    const q = questions[i];
    if (!q || !a) return;
    if (a.choice !== null && a.choice === q.answer) {
      correct++;
      if (fastestMs === null || a.ms < fastestMs) fastestMs = a.ms;
    }
  });
  const answered = history.length;
  return {
    score: totalScore(playerId, history, questions),
    correct,
    answered,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
    fastestMs,
  };
}

export type Outcome = "win" | "loss" | "draw";

export function outcomeFor(myScore: number, theirScore: number, forfeitedByOpponent = false): Outcome {
  if (forfeitedByOpponent) return "win";
  if (myScore > theirScore) return "win";
  if (myScore < theirScore) return "loss";
  return "draw";
}

/** XP: points scored + result bonus + participation, + bonus for a perfect game. */
export function xpForMatch(stats: PlayerStats, outcome: Outcome): number {
  const resultBonus = outcome === "win" ? 100 : outcome === "draw" ? 50 : 0;
  const perfect = stats.answered === TOTAL_ROUNDS && stats.correct === TOTAL_ROUNDS ? 50 : 0;
  return stats.score + resultBonus + 20 + perfect;
}
