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
  for (const t of TOPICS.filter((x) => x.id !== "pictures")) {
    const qs = localQuestionsFor(t.id);
    assert.equal(qs.length, 15, t.id);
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
