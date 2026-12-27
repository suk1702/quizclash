import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { pointsFor, playerStats, xpForMatch, outcomeFor, MAX_MATCH_SCORE } from "./scoring.ts";
import { levelForXp, xpForLevel, titleForLevel, unlockedTitles } from "./levels.ts";
import { MatchSession, buildMatchQuestions } from "./session.ts";
import { runBot, makeBotPlayer } from "./bot.ts";
import { createLoopbackPair } from "../realtime/loopback.ts";
import { STARTER_QUESTIONS } from "../data/questions.ts";
import { loadLocalBank, starterQuestionsFor } from "../data/bank.ts";
import { pickMatchQuestions, roundPlan, MIXED_PLAN, type SeenMap } from "./selection.ts";
import { TOPICS } from "../data/topics.ts";
import type { Question } from "./types.ts";
import { existsSync } from "node:fs";
import { badgeStatus } from "./badges.ts";
import { duelRecord, isWin, leaderboard, mergeRecords, type GameRecord, type RecordPlayer } from "./record.ts";

const q: Question = { id: "x", topicId: "t", difficulty: "easy", prompt: "?", options: ["a", "b", "c", "d"], answer: 2 };
const localQuestionsFor = starterQuestionsFor;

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

test("starter questions: 15 well-formed questions per text topic", () => {
  assert.equal(STARTER_QUESTIONS.length, 75);
  for (const t of ["movies", "geography", "science", "pop-music", "general"]) {
    const qs = localQuestionsFor(t);
    assert.equal(qs.length, 15, t);
    for (const item of qs) {
      assert.equal(item.options.length, 4);
      assert.equal(new Set(item.options).size, 4, `duplicate options: ${item.prompt}`);
    }
  }
  assert.equal(new Set(STARTER_QUESTIONS.map((x) => x.prompt)).size, 75);
});

test("buildMatchQuestions keeps the right answer after shuffling", () => {
  const pool = localQuestionsFor("science");
  const built = buildMatchQuestions(pool, "mixed");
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

// ---- difficulty + no-repeat selection ----

function fakePool(perDifficulty: number): Question[] {
  return (["easy", "medium", "hard"] as const).flatMap((d) =>
    Array.from({ length: perDifficulty }, (_, i) => ({
      id: `${d}-${i}`,
      topicId: "t",
      difficulty: d,
      prompt: `${d} ${i}?`,
      options: ["a", "b", "c", "d"],
      answer: 0,
    })),
  );
}

test("fixed difficulty only uses that difficulty", () => {
  for (const d of ["easy", "medium", "hard"] as const) {
    const picks = pickMatchQuestions(fakePool(20), d);
    assert.equal(picks.length, 7);
    assert.ok(picks.every((p) => p.difficulty === d));
  }
});

test("mixed ramps easy -> medium -> hard, double round is hard", () => {
  const picks = pickMatchQuestions(fakePool(20), "mixed");
  assert.deepEqual(picks.map((p) => p.difficulty), MIXED_PLAN);
  assert.equal(roundPlan("mixed")[6], "hard");
});

test("no repeats until the whole difficulty pool has been seen, then least-recent first", () => {
  const pool = fakePool(21); // 21 per difficulty = exactly 3 matches
  const seen: SeenMap = {};
  const shown: string[] = [];
  for (let match = 0; match < 3; match++) {
    const picks = pickMatchQuestions(pool, "hard", [seen]);
    picks.forEach((p, i) => (seen[p.id] = match * 10 + i));
    shown.push(...picks.map((p) => p.id));
  }
  assert.equal(new Set(shown).size, 21, "first 3 matches use 21 different questions");
  const fourth = pickMatchQuestions(pool, "hard", [seen]);
  const firstMatch = shown.slice(0, 7);
  assert.deepEqual(new Set(fourth.map((p) => p.id)), new Set(firstMatch), "4th match reuses the oldest ones");
});

test("prefers questions neither player has seen", () => {
  const pool = fakePool(10);
  const host: SeenMap = Object.fromEntries(["hard-0", "hard-1", "hard-2"].map((id) => [id, 1]));
  const guest: SeenMap = Object.fromEntries(["hard-3", "hard-4", "hard-5"].map((id) => [id, 1]));
  const picks = pickMatchQuestions(pool, "hard", [host, guest]).map((p) => p.id);
  for (const id of ["hard-6", "hard-7", "hard-8", "hard-9"]) assert.ok(picks.includes(id), id);
});

test("falls back to the nearest difficulty when one runs out", () => {
  const pool = fakePool(20).filter((p) => p.difficulty !== "hard" || p.id === "hard-0");
  const picks = pickMatchQuestions(pool, "hard");
  assert.equal(picks.length, 7);
  assert.equal(picks.filter((p) => p.difficulty === "hard").length, 1);
  assert.ok(picks.filter((p) => p.difficulty !== "hard").every((p) => p.difficulty === "medium"));
});

test("full bundled bank: well-formed, unique, enough per difficulty", async () => {
  const ids = new Set<string>();
  for (const t of TOPICS) {
    const bank = await loadLocalBank(t.id);
    const prompts = new Set<string>();
    for (const item of bank) {
      assert.equal(item.options.length, 4, item.id);
      assert.equal(new Set(item.options).size, 4, `duplicate options: ${item.id}`);
      assert.ok(["easy", "medium", "hard"].includes(item.difficulty), item.id);
      assert.ok(!ids.has(item.id), `duplicate id ${item.id}`);
      ids.add(item.id);
      const pic = item.media ? (item.media.kind === "emoji" ? item.media.text : item.media.src) : "";
      const key = item.prompt.toLowerCase().replace(/[^a-z0-9]/g, "") + pic;
      assert.ok(!prompts.has(key), `duplicate prompt in ${t.id}: ${item.prompt}`);
      prompts.add(key);
    }
    for (const d of ["easy", "medium", "hard"]) {
      const n = bank.filter((x) => x.difficulty === d).length;
      assert.ok(n >= 7, `${t.id}/${d} has only ${n} questions`);
    }
  }
});

// ---- tag mix (Bollywood / Hollywood, desi / global music) ----

test("movies: every match has exactly 1 Hollywood and 6 Bollywood questions", async () => {
  const pool = await loadLocalBank("movies");
  const mix = TOPICS.find((t) => t.id === "movies")!.mix;
  const seen: SeenMap = {};
  for (let match = 0; match < 12; match++) {
    for (const d of ["easy", "medium", "hard", "mixed"] as const) {
      const picks = pickMatchQuestions(pool, d, [seen], Math.random, mix);
      assert.equal(picks.length, 7);
      assert.equal(picks.filter((p) => p.tag === "hollywood").length, 1, `${d}: one Hollywood`);
      assert.equal(picks.filter((p) => p.tag === "bollywood").length, 6, `${d}: six Bollywood`);
      if (d !== "mixed") assert.ok(picks.every((p) => p.difficulty === d), `${d}: difficulty kept`);
      picks.forEach((p) => (seen[p.id] = match));
    }
  }
});

test("pop music: 4 Bollywood/Punjabi + 3 international per match", async () => {
  const pool = await loadLocalBank("pop-music");
  const mix = TOPICS.find((t) => t.id === "pop-music")!.mix;
  const picks = pickMatchQuestions(pool, "mixed", [], Math.random, mix);
  assert.equal(picks.filter((p) => p.tag === "bollywood-music" || p.tag === "punjabi").length, 4);
  assert.equal(picks.filter((p) => p.tag === "global").length, 3);
  assert.deepEqual(picks.map((p) => p.difficulty), MIXED_PLAN);
});

test("Indian packs have enough questions at every difficulty", async () => {
  const movies = await loadLocalBank("movies");
  const music = await loadLocalBank("pop-music");
  for (const d of ["easy", "medium", "hard"]) {
    assert.ok(movies.filter((q) => q.tag === "bollywood" && q.difficulty === d).length >= 60, `bollywood ${d}`);
    assert.ok(music.filter((q) => q.tag !== "global" && q.difficulty === d).length >= 50, `desi music ${d}`);
  }
});

test("a tag group that runs dry falls back to any question", () => {
  const pool = fakePool(10).map((p) => ({ ...p, tag: "a" }));
  pool[0] = { ...pool[0], tag: "b" };
  const picks = pickMatchQuestions(pool, "easy", [], Math.random, [{ tags: ["b"], count: 3 }]);
  assert.equal(picks.length, 7);
  assert.equal(picks.filter((p) => p.tag === "b").length, 1);
});

// ---- quiz night ----

test("quiz night: 3 humans + 1 bot, players take turns picking, totals add up", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let clock = 0;
  try {
    const { createLoopbackHub } = await import("../realtime/loopback.ts");
    const [ht, g1t, g2t] = createLoopbackHub(3, 20);
    const common = { loadQuestions: async (t: string) => loadLocalBank(t), now: () => clock };
    const host = new MatchSession({ ...common, transport: ht, self: { id: "h", name: "Host", levels: {} }, role: "host", topicId: "general", mode: "night" });
    const g1 = new MatchSession({ ...common, transport: g1t, self: { id: "a", name: "A", levels: {} }, role: "guest", topicId: "general" });
    const g2 = new MatchSession({ ...common, transport: g2t, self: { id: "b", name: "B", levels: {} }, role: "guest", topicId: "general" });
    const tick = async (ms: number) => {
      for (let i = 0; i < ms; i += 10) { clock += 10; mock.timers.tick(10); await Promise.resolve(); await Promise.resolve(); }
    };
    await host.connect();
    await g1.connect();
    await g2.connect();
    await tick(300);
    host.addBot();
    host.setSets(3);
    await tick(100);
    assert.equal(g2.getState().players.length, 4);
    assert.equal(g2.getState().mode, "night");
    assert.equal(g2.getState().sets, 3);

    // A 5th human... room isn't full yet (max 6), but a joiner after the start is turned away.
    await host.startMatch();
    await tick(100);
    assert.equal(g1.getState().phase, "picking");
    assert.equal(g1.getState().pickerId, "h", "host picks first");

    const pickers: string[] = [];
    const topics = ["movies", "pop-music", "science"];
    const sessions = [host, g1, g2];
    for (let step = 0; step < 40000 && host.getState().phase !== "finished"; step++) {
      for (const s of sessions) {
        const st = s.getState();
        if (st.phase === "picking" && st.pickerId === st.selfId && pickers.length === st.set) {
          pickers.push(st.selfId);
          s.chooseTopic(topics[st.set]);
        }
        if (st.phase === "playing" && !st.revealed && !st.pending[st.selfId] && clock >= st.roundStartAt + 800) {
          // h always right, a always wrong, b times out
          const q = st.questions[st.round];
          if (st.selfId === "h") s.answer(q.answer);
          if (st.selfId === "a") s.answer((q.answer + 1) % 4);
        }
      }
      await tick(10);
    }
    await tick(200); // let the last messages reach the guests
    const hs = host.getState();
    assert.equal(hs.phase, "finished");
    assert.deepEqual(pickers, ["h", "a", "b"], "players take turns in join order");
    assert.deepEqual(hs.results.map((r) => r.topicId), topics);
    const { standings } = await import("./night.ts");
    const table = standings(hs.players, hs.results);
    assert.equal(table[0].player.id, "h");
    assert.equal(table[0].total, MAX_MATCH_SCORE * 3); // answered within the first second
    assert.equal(table.find((r) => r.player.id === "a")!.total, 0);
    // Every client agrees on every set.
    for (const s of [g1, g2]) {
      const st = s.getState();
      assert.equal(st.phase, "finished");
      assert.deepEqual(standings(st.players, st.results).map((r) => [r.player.id, r.total]), table.map((r) => [r.player.id, r.total]));
    }
    // The bot answered every question.
    const bot = hs.players.find((p) => p.isBot)!;
    for (const r of hs.results) for (const q of r.history) assert.ok(q[bot.id], "bot answered");
    host.close(); g1.close(); g2.close();
  } finally {
    mock.timers.reset();
  }
});

test("quiz night: a player leaving mid-round doesn't stall the game", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let clock = 0;
  try {
    const { createLoopbackHub } = await import("../realtime/loopback.ts");
    const [ht, g1t, g2t] = createLoopbackHub(3, 20);
    const common = { loadQuestions: async (t: string) => loadLocalBank(t), now: () => clock };
    const host = new MatchSession({ ...common, transport: ht, self: { id: "h", name: "Host", levels: {} }, role: "host", topicId: "general", mode: "night" });
    const g1 = new MatchSession({ ...common, transport: g1t, self: { id: "a", name: "A", levels: {} }, role: "guest", topicId: "general" });
    const g2 = new MatchSession({ ...common, transport: g2t, self: { id: "b", name: "B", levels: {} }, role: "guest", topicId: "general" });
    const tick = async (ms: number) => {
      for (let i = 0; i < ms; i += 10) { clock += 10; mock.timers.tick(10); await Promise.resolve(); await Promise.resolve(); }
    };
    await host.connect(); await g1.connect(); await g2.connect();
    await tick(300);
    host.setSets(3);
    await host.startMatch();
    await tick(100);
    host.chooseTopic("geography");
    await tick(3000);
    assert.equal(host.getState().phase, "playing");
    // h and a answer quickly; b leaves without answering.
    const q = host.getState().questions[0];
    host.answer(q.answer);
    g1.answer(q.answer);
    g2.close(); // sends "bye"
    await tick(100);
    assert.equal(host.getState().revealed, true, "revealed without waiting for the leaver");
    assert.ok(g1.getState().left.includes("b"));
    host.close(); g1.close();
  } finally {
    mock.timers.reset();
  }
});

test("night XP: placing bonus, none for last place", async () => {
  const { xpForSet, rankOf } = await import("./night.ts");
  const stats = { score: 100, correct: 5, answered: 7, accuracy: 71, fastestMs: 1000 };
  assert.equal(xpForSet(stats, 0, 4), 220);
  assert.equal(xpForSet(stats, 1, 4), 170);
  assert.equal(xpForSet(stats, 2, 4), 145);
  assert.equal(xpForSet(stats, 3, 4), 120);
  assert.equal(xpForSet(stats, 0, 2), 220);
  assert.deepEqual(rankOf([50, 80, 50, 10]), [1, 0, 1, 3]);
});

// ---- Picture Quiz ----

test("picture quiz: enough flags, logos, landmarks and emoji at every difficulty", async () => {
  const pool = await loadLocalBank("pictures");
  for (const tag of ["flag", "logo", "landmark", "emoji"]) {
    for (const d of ["easy", "medium", "hard"]) {
      const n = pool.filter((q) => q.tag === tag && q.difficulty === d).length;
      assert.ok(n >= 6, `${tag}/${d} has only ${n}`);
    }
  }
});

test("picture quiz: every match is 2 flags, 2 logos, 2 landmarks, 1 emoji puzzle", async () => {
  const pool = await loadLocalBank("pictures");
  const mix = TOPICS.find((t) => t.id === "pictures")!.mix;
  const seen: SeenMap = {};
  for (let match = 0; match < 6; match++) {
    for (const d of ["easy", "medium", "hard", "mixed"] as const) {
      const picks = pickMatchQuestions(pool, d, [seen], Math.random, mix);
      const count = (tag: string) => picks.filter((p) => p.tag === tag).length;
      assert.deepEqual([count("flag"), count("logo"), count("landmark"), count("emoji")], [2, 2, 2, 1], d);
      assert.ok(picks.every((p) => p.media), "every picture question has a picture");
      picks.forEach((p) => (seen[p.id] = match));
    }
  }
});

test("picture quiz: nothing in the prompt, file name or emoji gives the answer away", async () => {
  const pool = await loadLocalBank("pictures");
  for (const q of pool) {
    const answer = q.options[q.answer].toLowerCase();
    assert.ok(!q.prompt.toLowerCase().includes(answer), `prompt leaks: ${q.id}`);
    if (q.media?.kind === "image") {
      assert.match(q.media.src, /^\/p\/[0-9a-f]{12}\.(svg|webp)$/, q.id);
      assert.ok(existsSync(new URL(`../../../public${q.media.src}`, import.meta.url)), `missing file for ${q.id}`);
      if (q.media.style === "photo") assert.ok(q.media.credit, `photo without credit: ${q.id}`);
    } else {
      assert.ok(!/[a-z]/i.test(q.media!.text), `emoji puzzle has letters: ${q.id}`);
    }
  }
});

test("movies: Bollywood emoji puzzles count as Bollywood", async () => {
  const pool = await loadLocalBank("movies");
  const emoji = pool.filter((q) => q.media?.kind === "emoji");
  assert.ok(emoji.length >= 30);
  assert.ok(emoji.every((q) => q.tag === "bollywood" && q.topicId === "movies"));
});

// ---- power-ups ----

import { fiftyHidden, powerBlockReason, timeLimitFor } from "./powers.ts";
import { planBotPowers } from "./bot.ts";
import { suddenWinner, pointsFor as pts } from "./scoring.ts";

const hardQ: Question = { ...q, id: "h1", difficulty: "hard" };

test("power-ups: hard questions only, once each per set, no Double on the final round", () => {
  assert.equal(powerBlockReason("double", "me", q, 0, [], []), "Hard questions only");
  assert.equal(powerBlockReason("double", "me", hardQ, 0, [], []), null);
  assert.equal(powerBlockReason("double", "me", hardQ, 6, [], []), "Not on the double-points round");
  assert.equal(powerBlockReason("freeze", "me", hardQ, 6, [], []), null);
  const history = [{ me: { choice: 2, ms: 900, powers: ["fifty" as const] } }];
  assert.equal(powerBlockReason("fifty", "me", hardQ, 1, history, []), "Already used");
  assert.equal(powerBlockReason("fifty", "you", hardQ, 1, history, []), null, "the other player still has theirs");
  assert.equal(powerBlockReason("freeze", "me", hardQ, 1, [], [{ from: "me", power: "freeze", atMs: 500 }]), "Already used");
  assert.equal(powerBlockReason("freeze", "me", hardQ, 7, [], []), "Not now", "not in sudden death");
});

test("power-ups: Double doubles points, 50:50 hides two wrong answers, Freeze cuts 3s", () => {
  assert.equal(pts({ choice: 2, ms: 900 }, hardQ, 0), 20);
  assert.equal(pts({ choice: 2, ms: 900, powers: ["double"] }, hardQ, 0), 40);
  assert.equal(pts({ choice: 1, ms: 900, powers: ["double"] }, hardQ, 0), 0, "wrong is still 0");
  const hidden = fiftyHidden(hardQ, "me");
  assert.equal(hidden.length, 2);
  assert.ok(!hidden.includes(hardQ.answer));
  assert.deepEqual(fiftyHidden(hardQ, "me"), hidden, "stable");
  assert.equal(timeLimitFor("me", []), 10_000);
  assert.equal(timeLimitFor("me", [{ from: "you", power: "freeze", atMs: 2000 }]), 7000);
  assert.equal(timeLimitFor("you", [{ from: "you", power: "freeze", atMs: 2000 }]), 10_000, "doesn't freeze yourself");
  assert.equal(timeLimitFor("me", [{ from: "you", power: "freeze", atMs: 8500 }]), 9500, "always 1s after it lands");
});

test("bots use power-ups only on hard questions, and Double only when right", () => {
  for (let i = 0; i < 200; i++) {
    const easy = planBotPowers(q, 0, new Set(), 0.7, 3000, Math.random);
    assert.equal(easy.uses.length, 0);
    const hard = planBotPowers(hardQ, 2, new Set(), 0.7, 3000, Math.random);
    if (hard.uses.some((u) => u.power === "double")) assert.equal(hard.choice, hardQ.answer);
    assert.ok(hard.uses.every((u) => u.atMs < 3000), "before answering");
    const last = planBotPowers(hardQ, 6, new Set(), 1, 3000, Math.random);
    assert.ok(!last.uses.some((u) => u.power === "double"));
  }
});

// ---- sudden death ----

test("suddenWinner: fastest correct answer wins, nobody right means next question", () => {
  const qs = [...Array(7).fill(hardQ), hardQ, hardQ];
  const h = Array(7).fill({});
  assert.equal(suddenWinner([...h, { a: { choice: 1, ms: 900 }, b: { choice: 0, ms: 800 } }], qs, ["a", "b"]), null);
  assert.equal(
    suddenWinner([...h, { a: { choice: 1, ms: 900 }, b: { choice: 0, ms: 800 } }, { a: { choice: 2, ms: 3000 }, b: { choice: 2, ms: 2500 } }], qs, ["a", "b"]),
    "b",
  );
  assert.equal(suddenWinner([...h, { a: { choice: 2, ms: 4000 }, b: { choice: 1, ms: 800 } }], qs, ["a", "b"]), "a");
});

test("duel on hard: power-ups count, a tie goes to sudden death, fastest correct wins", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let clock = 0;
  try {
    const [a, b] = createLoopbackPair(20);
    const pool = fakePool(12);
    const host = new MatchSession({
      transport: a, self: { id: "h", name: "H", levels: {} }, role: "host", topicId: "general", difficulty: "hard",
      loadQuestions: async () => pool, now: () => clock,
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
    await host.startMatch();
    const done = new Set<string>();
    for (let step = 0; step < 20000 && host.getState().phase === "playing"; step++) {
      const hs = host.getState();
      const gs = guest.getState();
      const t = clock - hs.roundStartAt;
      // Round 2: the host was frozen on round 1; make sure that doesn't carry over.
      const key = (who: string) => `${who}-${hs.round}`;
      if (!hs.revealed && hs.questions[hs.round] && t >= 0) {
        if (hs.round === 0 && t >= 500 && !done.has("hp")) {
          done.add("hp");
          host.usePower("double"); // both get it right, but the host's counts double...
          guest.usePower("double"); // ...and so does the guest's, keeping it level
        }
        if (hs.round === 1 && t >= 300 && !done.has("gf")) {
          done.add("gf");
          guest.usePower("freeze"); // host now has 7s
          guest.usePower("fifty");
        }
        const sudden = hs.round >= 7;
        if (t >= (sudden ? 1500 : 1500) && !done.has(key("h"))) {
          done.add(key("h"));
          host.answer(hs.questions[hs.round].answer);
        }
        if (t >= (sudden ? 1200 : 1500) && gs.round === hs.round && !done.has(key("g"))) {
          done.add(key("g"));
          guest.answer(gs.questions[gs.round].answer);
        }
      }
      await tick(10);
    }
    await tick(200); // let the guest receive the end
    const hs = host.getState();
    const gs = guest.getState();
    assert.equal(hs.phase, "finished");
    assert.equal(gs.phase, "finished");
    // Equal 7-question scores, both with a Double on round 1.
    const main = (id: string) => playerStats(id, hs.history, hs.questions).score;
    assert.equal(main("h"), main("g"));
    assert.equal(main("h"), 19 * 7 + 38, "Double counted once, final round doubled");
    assert.deepEqual(hs.history[0].h.powers, ["double"]);
    assert.deepEqual(hs.history[1].g.powers, ["freeze", "fifty"]);
    // Sudden death: guest answered faster.
    assert.equal(hs.history.length, 8);
    assert.deepEqual(hs.sudden, { players: ["h", "g"], winner: "g" });
    assert.deepEqual(gs.sudden, hs.sudden);
    assert.equal(playerStats("g", hs.history, hs.questions).answered, 7, "sudden death isn't counted in stats");
    // Game record: both copies share the id; the sudden-death winner places first.
    const hr = duelRecord(hs, 1000);
    const gr = duelRecord(gs, 2000);
    assert.equal(hr.id, gr.id);
    assert.equal(hr.mode, "friend");
    assert.notEqual(hr.selfKey, gr.selfKey);
    assert.ok(hr.sudden);
    const g = hr.players.find((p) => p.name === gr.players.find((x) => x.key === gr.selfKey)!.name)!;
    assert.equal(g.place, 0);
    assert.equal(g.powers, 3, "double + freeze + 50:50");
    assert.ok(isWin(hr, g.key));
    assert.equal(hr.players.find((p) => p !== g)!.powers, 1);
    host.close(); guest.close();
  } finally {
    mock.timers.reset();
  }
});

// ---- history + friends leaderboard ----

const rp = (key: string, score: number, place: number, extra: Partial<RecordPlayer> = {}): RecordPlayer => ({
  key, name: key.toUpperCase(), bot: false, score, correct: 5, answered: 7, fastestMs: 1500, place, powers: 0, streak: 3, ...extra,
});
const rec = (id: string, mode: GameRecord["mode"], topics: string[], players: RecordPlayer[], playedAt = 1): GameRecord => ({
  id, mode, topics, difficulty: "mixed", playedAt, players, selfKey: players[0].key, sudden: false, forfeit: false,
});

test("leaderboard: wins between people, bots and draws don't count as wins, topic filter", () => {
  const records = mergeRecords([
    rec("1", "friend", ["movies"], [rp("a", 120, 0), rp("b", 90, 1)], 5),
    rec("2", "friend", ["science"], [rp("a", 80, 1), rp("b", 100, 0, { fastestMs: 900 })], 4),
    rec("3", "night", ["movies", "sports"], [rp("c", 300, 0), rp("a", 250, 1), rp("b", 200, 2)], 3),
    rec("4", "bot", ["movies"], [rp("a", 150, 0), rp("bot", 60, 1, { bot: true })], 2),
    rec("5", "friend", ["movies"], [rp("a", 100, 0), rp("b", 100, 0)], 1),
  ]);
  const all = leaderboard(records);
  // Equal wins: the higher win rate goes first (c: 1 of 1).
  assert.deepEqual(all.map((r) => [r.key, r.games, r.wins]), [["c", 1, 1], ["a", 4, 1], ["b", 4, 1]]);
  const b = all.find((r) => r.key === "b")!;
  assert.equal(b.fastestMs, 900);
  assert.equal(b.winRate, 25);
  assert.equal(b.accuracy, 71);
  assert.ok(!all.some((r) => r.key === "bot"), "bots are left out");
  const movies = leaderboard(records, "movies");
  assert.deepEqual(movies.map((r) => [r.key, r.games, r.wins]), [["a", 2, 1], ["b", 2, 0]]);
  assert.equal(movies[0].bestScore, 120);
});

test("mergeRecords keeps one copy per game, newest first", () => {
  const a = rec("x", "friend", ["movies"], [rp("a", 1, 0), rp("b", 0, 1)], 10);
  const b = { ...a, selfKey: "b", playedAt: 12 };
  const merged = mergeRecords([a], [b, rec("y", "bot", ["science"], [rp("a", 1, 0)], 11)]);
  assert.deepEqual(merged.map((r) => [r.id, r.playedAt]), [["x", 12], ["y", 11]]);
});

test("badges: earned from your own games and topic levels", () => {
  const ids = ["movies", "science"];
  const none = badgeStatus([], {}, ids);
  assert.ok(none.every((b) => !b.earned));
  assert.deepEqual(none.find((b) => b.id === "explorer")!.progress, [0, 2]);
  const games = [
    rec("1", "bot", ["movies"], [rp("a", 140, 0, { correct: 7, fastestMs: 800 }), rp("bot", 0, 1, { bot: true })], 1),
    { ...rec("2", "friend", ["science"], [rp("a", 90, 0, { powers: 3, streak: 5 }), rp("b", 80, 1)], 2), difficulty: "hard" },
    { ...rec("3", "friend", ["science"], [rp("a", 90, 0), rp("c", 90, 1)], 3), sudden: true },
    { ...rec("4", "night", ["movies", "science"], [rp("d", 300, 0), rp("a", 200, 1), rp("b", 100, 2)], 4), selfKey: "a" },
  ];
  const got = new Set(badgeStatus(games, { movies: 1200 }, ids).filter((b) => b.earned).map((b) => b.id));
  for (const id of ["first-win", "friend-win", "perfect", "streak5", "lightning", "clutch", "big-brain", "power-player", "hat-trick", "social", "explorer", "buff"]) {
    assert.ok(got.has(id), id);
  }
  for (const id of ["night-champ", "regular", "grandmaster"]) assert.ok(!got.has(id), id);
});

// ---- negative points ----

test("negative points: wrong costs 10 (20 doubled), pass/timeout 0, right scores as usual", () => {
  const nq: Question = { ...q, penalty: 10 };
  assert.equal(pointsFor({ choice: 1, ms: 500 }, nq, 0), -10);
  assert.equal(pointsFor({ choice: 1, ms: 500 }, nq, 6), -20, "double round doubles the penalty");
  assert.equal(pointsFor({ choice: 1, ms: 500, powers: ["double"] }, nq, 2), -20, "so does Double");
  assert.equal(pointsFor({ choice: null, ms: 1200 }, nq, 0), 0, "pass");
  assert.equal(pointsFor({ choice: null, ms: 10000 }, nq, 0), 0, "timeout");
  assert.equal(pointsFor({ choice: 2, ms: 500 }, nq, 0), 20);
  assert.equal(pointsFor({ choice: 1, ms: 500 }, nq, 7), 0, "sudden death scores nothing");
  assert.equal(pointsFor({ choice: 1, ms: 500 }, q, 0), 0, "no penalty outside the mode");
  assert.equal(xpForMatch({ score: -40, correct: 0, answered: 7, accuracy: 0, fastestMs: null }, "loss"), 20, "XP never goes negative");
});

test("negative points: medium then hard questions, all carrying the penalty", () => {
  const pool: Question[] = [];
  for (const d of ["easy", "medium", "hard"] as const)
    for (let i = 0; i < 10; i++) pool.push({ ...q, id: `${d}${i}`, difficulty: d, prompt: `${d} ${i}` });
  const built = buildMatchQuestions(pool, "negative");
  assert.deepEqual(built.map((b) => b.difficulty), ["medium", "medium", "medium", "hard", "hard", "hard", "hard"]);
  assert.ok(built.every((b) => b.penalty === 10));
  assert.ok(buildMatchQuestions(pool, "hard").every((b) => b.penalty === undefined));
});

test("negative points: an unsure bot usually passes instead of guessing", () => {
  const hq: Question = { ...q, difficulty: "medium", penalty: 10 };
  let passes = 0;
  let wrong = 0;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 400; i++) {
    const plan = planBotPowers(hq, 1, new Set(), 0.5, 3000, rnd);
    if (plan.choice === null) passes++;
    else if (plan.choice !== hq.answer) wrong++;
  }
  assert.ok(passes > 80 && passes > wrong, `passes ${passes}, wrong ${wrong}`);
});
