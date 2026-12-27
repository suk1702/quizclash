// Imports multiple-choice questions from the Open Trivia Database (https://opentdb.com,
// CC BY-SA 4.0), filters out weak or time-sensitive ones, and writes
// src/lib/data/opentdb/<topic>.ts.
//
// Usage:
//   npm run questions:import                 # download fresh (~7 min, API allows 1 request / 5 s)
//   npm run questions:import -- --from DIR   # re-clean previously downloaded <topic>-<difficulty>.json files
//   npm run questions:import -- --save DIR   # also keep the raw downloads in DIR
//   npm run questions:import -- --only a,b   # just these topics
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { STARTER_QUESTIONS } from "../src/lib/data/questions.ts";
import type { Difficulty } from "../src/lib/game/types.ts";

/** Topic -> Open Trivia DB category, or several (the first is the main one). */
const CATEGORIES: Record<string, number | number[]> = {
  movies: 11, // Entertainment: Film
  geography: 22,
  // Science & Nature, Computers, Mathematics, Gadgets
  science: [17, 18, 19, 30],
  "pop-music": 12, // Entertainment: Music
  // General Knowledge, Books, Mythology, Art, Vehicles, Board Games
  general: [9, 10, 20, 25, 28],
  history: 23,
  sports: 21,
  animals: 27,
};
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

interface RawQuestion {
  question: string;
  correct_answer: string;
  incorrect_answers: string[];
  difficulty: string;
}

const args = process.argv.slice(2);
const fromDir = args.includes("--from") ? args[args.indexOf("--from") + 1] : null;
const saveDir = args.includes("--save") ? args[args.indexOf("--save") + 1] : null;
/** --only history,sports : import just these topics. */
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getJson(url: string): Promise<any> {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      /* retry */
    }
    await sleep(6000);
  }
  throw new Error(`Failed: ${url}`);
}

/** Downloads every multiple-choice question for a category + difficulty. */
async function download(category: number, difficulty: Difficulty): Promise<RawQuestion[]> {
  const { token } = await getJson("https://opentdb.com/api_token.php?command=request");
  await sleep(5500);
  const rows: RawQuestion[] = [];
  const steps = [50, 25, 12, 6, 3, 1];
  let step = 0;
  for (;;) {
    const q = new URLSearchParams({
      amount: String(steps[step]),
      category: String(category),
      difficulty,
      type: "multiple",
      encode: "url3986",
      token,
    });
    const data = await getJson(`https://opentdb.com/api.php?${q}`);
    await sleep(5500);
    if (data.response_code === 0) rows.push(...data.results);
    else if (data.response_code === 5) continue; // rate limited: try again
    else if ((data.response_code === 1 || data.response_code === 4) && step < steps.length - 1) step++;
    else break;
  }
  return rows;
}

// ---- cleaning ----
const decode = (s: string) => decodeURIComponent(s).replace(/\s+/g, " ").trim();
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

const TIME_SENSITIVE =
  /\b(as of|currently|latest|most recent|newest|recently|this year|last year|so far|to date|right now|at the moment|upcoming|is set to|will be)\b|\bcurrent (president|prime|champion|world|record|holder|ceo|leader|king|queen|monarch|pope|members?|owner|team)\b|highest[- ]grossing|best[- ]selling|most (subscribed|viewed|streamed|followed|downloaded|liked|watched)/i;
const BAD_OPTION = /^(all|none|both|neither) of (the )?(above|these|them)$|^all of the above$|^none of the above$/i;
/** Questions that only make sense to fans of one country's leagues (the game is meant to be global). */
const REGIONAL: Record<string, RegExp> = {
  sports:
    /\b(NFL|NHL|NBA|MLB|NCAA|Super Bowl|Stanley Cup|Hart Trophy|baseball|American football|Major League|pitch(ed|er|es)?|Nordiques|Original Six|quarterback|touchdown|LeBron|Drew Brees|Gretzky|World Series)\b/i,
};
const NEEDS_MEDIA = /\b(pictured|this image|this picture|shown here|this logo|this flag|in the image)\b/i;

/** Hand-reviewed questions to leave out (outdated or doubtful), matched by prompt prefix. */
const EXCLUDE = [
  "What was the #1 selling game on Steam by revenue in 2016?",
  "What is the most expensive weapon in Counter-Strike: Global Offensive?",
];
/** Hand-reviewed spelling fixes applied to prompts and options. */
const FIXES: [RegExp, string][] = [
  [/\bShirley Basey\b/g, "Shirley Bassey"],
  [/\bMediterranian\b/g, "Mediterranean"],
  [/\bAntartica\b/g, "Antarctica"],
];
const fix = (s: string) => FIXES.reduce((acc, [re, to]) => acc.replace(re, to), s);

function clean(topic: string, raw: RawQuestion[], seenPrompts: Set<string>) {
  const out: [string, Difficulty, string, string, string, string, string][] = [];
  const dropped: Record<string, number> = {};
  const drop = (why: string) => void (dropped[why] = (dropped[why] ?? 0) + 1);
  for (const r of raw) {
    if (r.incorrect_answers.length !== 3) {
      drop("not 4 options");
      continue;
    }
    const prompt = fix(decode(r.question));
    const correct = fix(decode(r.correct_answer));
    const wrong = r.incorrect_answers.map((w) => fix(decode(w)));
    const options = [correct, ...wrong];
    const difficulty = r.difficulty as Difficulty;
    if (!DIFFICULTIES.includes(difficulty)) drop("bad difficulty");
    else if (prompt.length > 150) drop("prompt too long");
    else if (options.some((o) => o.length > 45 || o.length === 0)) drop("option too long");
    else if (new Set(options.map(norm)).size !== 4) drop("duplicate options");
    else if (options.some((o) => BAD_OPTION.test(o))) drop("all/none of the above");
    else if (TIME_SENSITIVE.test(prompt)) drop("time-sensitive");
    else if (EXCLUDE.some((x) => prompt.startsWith(x))) drop("hand-excluded");
    else if (NEEDS_MEDIA.test(prompt)) drop("needs an image");
    else if (REGIONAL[topic]?.test(prompt + " " + options.join(" "))) drop("one-country league");
    else if (seenPrompts.has(norm(prompt))) drop("duplicate question");
    else {
      seenPrompts.add(norm(prompt));
      const id = `otdb-${topic}-${createHash("sha1").update(prompt).digest("hex").slice(0, 8)}`;
      out.push([id, difficulty, prompt, correct, wrong[0], wrong[1], wrong[2]]);
      continue;
    }
  }
  return { out, dropped };
}

const header = (topic: string, n: number) => `// Generated by scripts/import-opentdb.ts. Do not edit by hand.
// ${n} questions for "${topic}" from the Open Trivia Database (https://opentdb.com),
// licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
// Filtered for length, duplicates and time-sensitive wording; option order is shuffled at play time.
import type { ImportedRow } from "../bank.ts";

const rows: ImportedRow[] = `;

mkdirSync(new URL("../src/lib/data/opentdb/", import.meta.url), { recursive: true });
if (saveDir) mkdirSync(saveDir, { recursive: true });
const summary: string[] = [];

for (const [topic, cats] of Object.entries(CATEGORIES)) {
  if (only && !only.includes(topic)) continue;
  const seenPrompts = new Set(STARTER_QUESTIONS.filter((q) => q.topicId === topic).map((q) => norm(q.prompt)));
  let raw: RawQuestion[] = [];
  const categories = Array.isArray(cats) ? cats : [cats];
  for (const [ci, category] of categories.entries()) {
    for (const d of DIFFICULTIES) {
      // The main category keeps the original file name; extra ones are <topic>-c<id>-<difficulty>.json.
      const file = ci === 0 ? `${topic}-${d}.json` : `${topic}-c${category}-${d}.json`;
      let part: RawQuestion[] | null = null;
      if (fromDir) {
        try {
          part = JSON.parse(readFileSync(`${fromDir}/${file}`, "utf8"));
        } catch {
          console.warn(`  (no ${file} in ${fromDir}; downloading it)`);
        }
      }
      if (!part) {
        console.log(`Downloading ${topic} category ${category} (${d})…`);
        part = await download(category, d);
        const keep = saveDir ?? fromDir;
        if (keep) writeFileSync(`${keep}/${file}`, JSON.stringify(part));
      }
      raw = raw.concat(part);
    }
  }
  const { out, dropped } = clean(topic, raw, seenPrompts);
  out.sort((a, b) => a[0].localeCompare(b[0]));
  const body = "[\n" + out.map((r) => "  " + JSON.stringify(r) + ",\n").join("") + "];\n\nexport default rows;\n";
  writeFileSync(new URL(`../src/lib/data/opentdb/${topic}.ts`, import.meta.url), header(topic, out.length) + body);
  const by = (d: Difficulty) => out.filter((r) => r[1] === d).length;
  summary.push(
    `${topic.padEnd(12)} kept ${String(out.length).padStart(4)} of ${String(raw.length).padStart(4)}  (easy ${by("easy")}, medium ${by("medium")}, hard ${by("hard")})  dropped: ${JSON.stringify(dropped)}`,
  );
}
console.log(summary.join("\n"));
