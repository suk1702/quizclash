import { TOPICS } from "../data/topics.ts";
import type { Msg } from "./protocol.ts";
import type { Transport } from "../realtime/transport.ts";
import { INTRO_MS, QUESTION_MS, TOTAL_ROUNDS, type MatchDifficulty, type PlayerInfo, type PowerId, type Question } from "./types.ts";

export interface BotSkill {
  /** Probability of answering correctly. */
  accuracy: number;
  /** Answer time range in ms after the question appears. */
  minMs: number;
  maxMs: number;
}

export const BOT_SKILLS = {
  easy: { accuracy: 0.55, minMs: 3500, maxMs: 9000 },
  normal: { accuracy: 0.72, minMs: 2000, maxMs: 7500 },
  hard: { accuracy: 0.88, minMs: 1100, maxMs: 4500 },
} satisfies Record<string, BotSkill>;

export type BotDifficulty = keyof typeof BOT_SKILLS;

/** How good the bot is at each question difficulty setting. */
export const BOT_FOR_DIFFICULTY: Record<MatchDifficulty, BotSkill> = {
  easy: BOT_SKILLS.easy,
  medium: BOT_SKILLS.normal,
  hard: BOT_SKILLS.hard,
  mixed: BOT_SKILLS.normal,
  negative: BOT_SKILLS.normal,
};

const BOT_NAMES = ["Quizzy", "Botticelli", "Captain Trivia", "Factotron", "Professor Byte", "Brainbot"];

export function makeBotPlayer(random: () => number = Math.random): PlayerInfo {
  const level = 1 + Math.floor(random() * 6);
  const levels: Record<string, number> = {};
  for (const t of TOPICS) levels[t.id] = level;
  return {
    id: `bot-${Math.random().toString(36).slice(2, 8)}`,
    name: BOT_NAMES[Math.floor(random() * BOT_NAMES.length)],
    levels,
    isBot: true,
  };
}

export interface BotPlan {
  /** null = pass (negative-points matches, when the bot isn't sure). */
  choice: number | null;
  uses: { power: PowerId; atMs: number }[];
}

/**
 * Decides a bot's answer and which power-ups it uses on a question. Bots use
 * power-ups only on hard questions, now and then: 50:50 improves their odds,
 * Double when they're going to get it right, Freeze at a random moment.
 */
export function planBotPowers(
  q: Question,
  round: number,
  used: Set<PowerId>,
  accuracy: number,
  answerMs: number,
  random: () => number,
): BotPlan {
  const wrong = q.options.map((_, i) => i).filter((i) => i !== q.answer);
  let correct = random() < accuracy;
  const uses: BotPlan["uses"] = [];
  const canPower = q.difficulty === "hard" && round < TOTAL_ROUNDS;
  // Powers go in before the answer, so they always land first.
  const before = (frac: number) => Math.max(0, Math.round(answerMs * frac) - 100);
  if (canPower) {
    if (!used.has("fifty") && random() < 0.3) {
      uses.push({ power: "fifty", atMs: before(0.3) });
      if (!correct) correct = random() < 0.5; // two options left
    }
    if (!used.has("freeze") && random() < 0.3) uses.push({ power: "freeze", atMs: before(0.5) });
    if (!used.has("double") && correct && round !== TOTAL_ROUNDS - 1 && random() < 0.4) {
      uses.push({ power: "double", atMs: before(0.7) });
    }
  }
  // Negative points: a bot that doesn't know usually passes rather than guess.
  if (!correct && q.penalty && random() < 0.6) return { choice: null, uses: uses.filter((u) => u.power !== "double") };
  return { choice: correct ? q.answer : wrong[Math.floor(random() * wrong.length)], uses };
}

/**
 * A simulated guest on the other end of a loopback transport. It speaks the same
 * protocol as a real player, so Play vs Bot exercises the full multiplayer flow.
 */
export function runBot(
  transport: Transport,
  player: PlayerInfo,
  skill: BotSkill,
  random: () => number = Math.random,
): () => void {
  let questions: Question[] = [];
  let matchId: string | null = null;
  let used = new Set<PowerId>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const send = (m: Record<string, unknown>) => transport.send({ ...m, from: player.id } as Msg);

  const unsub = transport.subscribe((m) => {
    if (m.to && m.to !== player.id) return;
    switch (m.t) {
      case "hello":
        if (m.role === "host") send({ t: "hello", player, role: "guest" });
        break;
      case "start":
        matchId = m.matchId;
        questions = m.questions;
        used = new Set();
        timers.forEach(clearTimeout);
        timers.clear();
        break;
      case "sudden":
        if (m.matchId === matchId) questions = [...questions.slice(0, m.round), m.question];
        break;
      case "round": {
        if (m.matchId !== matchId) break;
        const q = questions[m.round];
        if (!q) break;
        const ms = Math.round(Math.min(QUESTION_MS - 300, skill.minMs + random() * (skill.maxMs - skill.minMs)));
        const plan = planBotPowers(q, m.round, used, skill.accuracy, ms, random);
        const at = (delay: number, fn: () => void) => {
          const id = setTimeout(() => {
            timers.delete(id);
            fn();
          }, INTRO_MS + delay);
          timers.add(id);
        };
        for (const u of plan.uses) {
          used.add(u.power);
          at(u.atMs, () => send({ t: "power", matchId, round: m.round, power: u.power, atMs: u.atMs }));
        }
        at(ms, () => send({ t: "answer", matchId, round: m.round, answer: { choice: plan.choice, ms } }));
        break;
      }
    }
  });

  return () => {
    timers.forEach(clearTimeout);
    unsub();
  };
}
