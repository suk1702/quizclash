import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { pointsFor, playerStats, xpForMatch, outcomeFor, MAX_MATCH_SCORE } from "./scoring.ts";
import { levelForXp, xpForLevel, titleForLevel, unlockedTitles } from "./levels.ts";
import { MatchSession, buildMatchQuestions } from "./session.ts";
import { runBot, makeBotPlayer } from "./bot.ts";
import { createLoopbackPair } from "../realtime/loopback.ts";
import { QUESTION_BANK, localQuestionsFor } from "../data/questions.ts";
import { TOPICS } from "../data/topics.ts";
import type { Question } from "./types.ts";

const q: Question = { id: "x", topicId: "t", prompt: "?", options: ["a", "b", "c", "d"], answer: 2 };

test("speed scoring: 20 within 1s, 11 in the 10th second, 0 if wrong/timeout", () => {
  assert.equal(pointsFor({ choice: 2, ms: 0 }, q, 0), 20);
  assert.equal(pointsFor({ choice: 2, ms: 1000 }, q, 0), 20);
  assert.equal(pointsFor({ choice: 2, ms: 1001 }, q, 0), 19);
  assert.equal(pointsFor({ choice: 2, ms: 5500 }, q, 0), 15);
  assert.equal(pointsFor({ choice: 2, ms: 9999 }, q, 0), 11);
  assert.equal(pointsFor({ choice: 2, ms: 10000 }, q, 0), 11);
  assert.equal(pointsFor({ choice: 1, ms: 500 }, q, 0), 0);
  assert.equal(pointsFor({ choice: null, ms: 10000 }, q, 0), 0);
  assert.equal(pointsFor(undefined, q, 0), 0);
});

test("round 7 is double points", () => {
  assert.equal(pointsFor({ choice: 2, ms: 300 }, q, 6), 40);
  assert.equal(pointsFor({ choice: 2, ms: 9500 }, q, 6), 22);
  assert.equal(MAX_MATCH_SCORE, 160);
});

test("stats and xp", () => {
  const qs = [q, q];
  const history = [{ p: { choice: 2, ms: 2500 } }, { p: { choice: 0, ms: 800 } }];
  const s = playerStats("p", history, qs);
  assert.deepEqual(s, { score: 18, correct: 1, answered: 2, accuracy: 50, fastestMs: 2500 });
  assert.equal(xpForMatch(s, "win"), 18 + 100 + 20);
  assert.equal(outcomeFor(10, 10), "draw");
  assert.equal(outcomeFor(0, 50, true), "win");
});

test("levels and titles", () => {
  assert.equal(levelForXp(0), 1);
  assert.equal(levelForXp(99), 1);
  assert.equal(levelForXp(100), 2);
  assert.equal(levelForXp(xpForLevel(5)), 5);
  assert.equal(levelForXp(xpForLevel(10)), 10);
  assert.equal(titleForLevel(1), "Rookie");
  assert.equal(titleForLevel(5), "Trivia Buff");
  assert.equal(titleForLevel(10), "Grandmaster");
  assert.equal(titleForLevel(12), "Grandmaster");
  assert.deepEqual(unlockedTitles(4, 5), ["Trivia Buff"]);
});

test("question bank: 6 topics x 15 well-formed questions", () => {
  assert.equal(QUESTION_BANK.length, 90);
  for (const t of TOPICS) {
    const qs = localQuestionsFor(t.id);
    assert.equal(qs.length, 15, t.id);
    for (const item of qs) {
      assert.equal(item.options.length, 4);
      assert.equal(new Set(item.options).size, 4, `duplicate options: ${item.prompt}`);
    }
  }
  assert.equal(new Set(QUESTION_BANK.map((x) => x.prompt)).size, 90);
});

test("buildMatchQuestions keeps the right answer after shuffling", () => {
  const pool = localQuestionsFor("science");
  const built = buildMatchQuestions(pool);
  assert.equal(built.length, 7);
  for (const b of built) {
    const orig = pool.find((p) => p.id === b.id)!;
    assert.equal(b.options[b.answer], orig.options[orig.answer]);
  }
});

test("full match vs bot over loopback reaches the end with consistent scores", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let clock = 0;
  try {
    const [hostT, botT] = createLoopbackPair(30);
    const bot = makeBotPlayer();
    const stopBot = runBot(botT, bot, { accuracy: 0.7, minMs: 1000, maxMs: 6000 });
    const host = new MatchSession({
      transport: hostT,
      self: { id: "me", name: "Me", levels: {} },
      role: "host",
      topicId: "movies",
      loadQuestions: async (t) => localQuestionsFor(t),
      now: () => clock,
    });
    const tick = async (ms: number) => {
      for (let i = 0; i < ms; i += 10) {
        clock += 10;
        mock.timers.tick(10);
        await Promise.resolve();
      }
    };
    await host.connect();
    await tick(200);
    assert.equal(host.getState().players.length, 2, "bot joined lobby");
    await host.startMatch();

    // Host answers each round correctly ~1.5s into the question.
    let answeredRounds = new Set<number>();
    for (let step = 0; step < 12000 && host.getState().phase === "playing"; step++) {
      const s = host.getState();
      if (!s.revealed && !answeredRounds.has(s.round) && clock >= s.roundStartAt + 1500 && s.questions.length) {
        answeredRounds.add(s.round);
        host.answer(s.questions[s.round].answer);
      }
      await tick(10);
    }
    const s = host.getState();
    assert.equal(s.phase, "finished");
    assert.equal(s.history.length, 7);
    const me = playerStats("me", s.history, s.questions);
    assert.equal(me.correct, 7);
    assert.equal(me.score, 19 * 6 + 38); // all answered in the 2nd second
    for (const round of s.history) assert.ok(round[bot.id], "bot answered every round");
    stopBot();
    host.close();
  } finally {
    mock.timers.reset();
  }
});

test("timeouts are recorded when nobody answers", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let clock = 0;
  try {
    const [a, b] = createLoopbackPair(20);
    const host = new MatchSession({
      transport: a, self: { id: "h", name: "H", levels: {} }, role: "host", topicId: "general",
      loadQuestions: async (t) => localQuestionsFor(t), now: () => clock,
    });
    const guest = new MatchSession({
      transport: b, self: { id: "g", name: "G", levels: {} }, role: "guest", topicId: "general", now: () => clock,
    });
    const tick = async (ms: number) => {
      for (let i = 0; i < ms; i += 10) { clock += 10; mock.timers.tick(10); await Promise.resolve(); }
    };
    await host.connect();
    await guest.connect();
    await tick(200);
    assert.equal(guest.getState().players.length, 2);
    await host.startMatch();
    await tick(2000 + 10_000 + 2000);
    const gs = guest.getState();
    assert.equal(gs.history.length, 1);
    assert.deepEqual(gs.history[0].g, { choice: null, ms: 10000 });
    assert.deepEqual(gs.history[0].h, { choice: null, ms: 10000 });
    // A third player is turned away.
    host.close(); guest.close();
  } finally {
    mock.timers.reset();
  }
});
