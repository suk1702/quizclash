import type { Msg } from "./protocol.ts";
import type { Transport } from "../realtime/transport.ts";
import { INTRO_MS, QUESTION_MS, type MatchDifficulty, type PlayerInfo, type Question } from "./types.ts";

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
};

const BOT_NAMES = ["Quizzy", "Botticelli", "Captain Trivia", "Factotron", "Professor Byte", "Brainbot"];

export function makeBotPlayer(random: () => number = Math.random): PlayerInfo {
  const level = 1 + Math.floor(random() * 6);
  const levels: Record<string, number> = {};
  for (const t of ["movies", "geography", "science", "pop-music", "video-games", "general"]) levels[t] = level;
  return {
    id: `bot-${Math.random().toString(36).slice(2, 8)}`,
    name: BOT_NAMES[Math.floor(random() * BOT_NAMES.length)],
    levels,
    isBot: true,
  };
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
        timers.forEach(clearTimeout);
        timers.clear();
        break;
      case "round": {
        if (m.matchId !== matchId) break;
        const q = questions[m.round];
        if (!q) break;
        const ms = Math.min(QUESTION_MS - 300, skill.minMs + random() * (skill.maxMs - skill.minMs));
        const correct = random() < skill.accuracy;
        const wrong = [0, 1, 2, 3].filter((i) => i !== q.answer && i < q.options.length);
        const choice = correct ? q.answer : wrong[Math.floor(random() * wrong.length)];
        const id = setTimeout(() => {
          timers.delete(id);
          send({ t: "answer", matchId, round: m.round, answer: { choice, ms: Math.round(ms) } });
        }, INTRO_MS + ms);
        timers.add(id);
        break;
      }
    }
  });

  return () => {
    timers.forEach(clearTimeout);
    unsub();
  };
}
