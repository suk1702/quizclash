# QuizClash ⚡

Real-time, mobile-first 1v1 trivia duels inspired by QuizUp. Pick a topic, send a friend a link, and race through 7 questions. Faster correct answers score more, and the final round counts double.

**Stack:** Next.js (App Router) · TypeScript · Tailwind CSS v4 · Framer Motion · Supabase (Realtime Broadcast + Presence, Anonymous Auth, Postgres) · Web Audio API

---

## Quick start (no accounts needed)

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no Supabase keys the app runs in **local mode**:

| Feature | Local mode | With Supabase |
|---|---|---|
| Play vs Bot (easy / normal / hard) | ✅ | ✅ |
| Challenge a Friend via link | ✅ between tabs of the same browser | ✅ anywhere |
| XP, levels & titles | ✅ saved in the browser | ✅ browser + synced to Postgres |
| Questions | bundled bank (see below) | bundled bank + your own rows in the `questions` table |

Tip: to try the friend flow locally, click **Challenge a Friend** and open the invite link in a second tab.

## Rules

- Pick a **difficulty**: Easy, Medium, Hard or **Mixed** (rounds 1–2 easy, 3–5 medium, 6–7 hard). In Play vs Bot, the bot gets better at higher difficulties.
- **No repeats:** the game remembers which questions you've seen (in the browser, and in Supabase when online). You won't get a question again until you've seen every question for that topic and difficulty; after that, the ones you saw longest ago come back first. In friend matches, the host picks questions neither player has seen.
- **➖ Negative points mode** (its own option under Difficulty): rounds 1–3 medium, 4–7 hard, no easy questions. A wrong answer costs **10 points** (20 on the double-points round or with Double); tap **Pass** (or let the timer run out) for 0. Bots pass when they're unsure. Scores can go below zero, but XP never does.
- 7 rounds, 10 seconds per question. **Round 7 is DOUBLE POINTS.**
- Correct answer within 1s = **20 pts**, then −1 per second started, down to **11 pts** in the 10th second. Wrong or timeout = 0. Max score is 160.
- Both players see each other's live score bars. After both answer (or time runs out), the correct answer is highlighted along with both players' picks.
- **XP** = points scored + 100 for a win (50 for a draw) + 20 for finishing + 50 for a perfect game. XP is tracked per topic.
- **Movies is mostly Bollywood:** every Movies match has 6 Bollywood questions and exactly 1 Hollywood question. **Pop Music** mixes 4 Bollywood/Punjabi questions with 3 international ones.
- **Power-ups (hard questions only):** everyone gets the same kit each match (each round of a quiz night): 🌓 **50:50** removes two wrong answers for you, ✖️2 **Double** doubles your points on that question (not on the final double-points round), ❄️ **Freeze** takes 3 seconds off everyone else's timer (they always keep at least 1 second). One of each, used before you answer; everyone sees who used what. They light up on every question in a Hard match and on the last two questions of a Mixed match. Bots use them too.
- **Sudden death:** if a match (or the end of a quiz night) is tied for first, the tied players get up to 3 extra hard questions. The first fastest correct answer wins; if nobody gets any right, it's a shared win. Sudden-death questions don't add points.
- **📸 Picture Quiz:** every match has 2 flags, 2 logos, 2 landmark photos and 1 emoji puzzle. Pictures never show the answer (no brand names in logos, no country names in flags, file names are hashes). **Movies** also includes Bollywood emoji puzzles ("Which Bollywood film is this? 🚂🌻💑").
- **Topics:** Movies, Geography, Science, Pop Music, 📸 Picture Quiz, General Knowledge, Food & Drink, History, Sports and Animals. Sports skips questions about one country's leagues (NFL, NHL, NBA, baseball) so it stays global.
- **🏆 Friends & history** (link on the home screen): a leaderboard of everyone you've played with (wins, win rate, accuracy, fastest answer; overall or per topic) and a list of your past games. Every player saves their own copy of each game; online you can read the games of anyone who shares a game with you, so strangers can't see yours. Bot practice shows in your history but not on the leaderboard.
- **🎖️ Badges:** 17 achievements (First Win, Friendly Fire, Quiz Night Champ, Perfectionist, On Fire, Lightning, Clutch, Big Brain, Daredevil, Power Player, Hat-trick, Social Butterfly, Explorer, Regular, Veteran, Trivia Buff, Grandmaster). They're worked out from your saved games and topic levels, pop up on the results screen when unlocked, and are listed under Friends & history → Badges.
- Levels: L2 at 100 XP, L5 at 1,000, L10 at 4,500. Titles: Rookie (1) → Curious Mind → Quiz Kid → Know-It-Some → **Trivia Buff (5)** → Fact Hunter → Brainiac → Scholar → Mastermind → **Grandmaster (10)** → Living Legend (15) → The Oracle (20).

### Quiz night (3–6 players)

- Click **🎉 Quiz Night** on the home screen and share the link. Up to 6 players; the host can fill empty seats with bots.
- The host picks how many rounds (3–6). Each round is 7 questions with the usual timer and speed scoring (the 7th question counts double).
- Before each round, players take turns picking the topic: the host first, then everyone else in the order they joined. If the picker doesn't choose within 15 seconds, a topic they haven't played yet is picked for them.
- Everyone answers at the same time. A live leaderboard replaces the score bars, and the reveal shows everyone's picks. Standings appear between rounds, and a podium at the end.
- **XP per round**, into that round's topic: points + 20, plus 100 / 50 / 25 for 1st / 2nd / 3rd place in that round (last place gets no placing bonus), plus 50 for a perfect round.
- If someone leaves, the game carries on without them. If the host leaves, the night ends.

## Going online for free (Supabase + Vercel)

Both services have free tiers that need no credit card and comfortably cover a game for friends.

### 1. Supabase (≈5 minutes)
1. Create a project at [supabase.com](https://supabase.com) (Free plan).
2. **SQL Editor** → paste and run, in order: `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_difficulty_and_seen.sql`, `supabase/migrations/0003_picture_quiz.sql`, `supabase/migrations/0004_more_topics.sql`, `supabase/migrations/0005_game_history.sql`, then `supabase/seed.sql` (each as a new snippet). Tip on a Mac: `pbcopy < supabase/migrations/0001_init.sql` copies a file to the clipboard.
3. **Authentication → Sign In / Providers** → enable **Allow anonymous sign-ins**.
4. **Project Settings → API** (or the **Connect** button): copy the Project URL and the `anon` / publishable key.
5. `cp .env.example .env.local` and fill both values in. Restart `npm run dev`.

> Free-plan projects **pause after ~7 days without activity**. Click **Restore** in the dashboard; no data is lost. While paused, the app keeps working in local mode.

### 2. Vercel
1. Import this GitHub repo at [vercel.com/new](https://vercel.com/new) (Hobby plan is free).
2. Add the same two environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
3. Deploy. Share `https://<your-app>.vercel.app/room/CODE` links with friends.

## How it works

```
Host tab ──┐   Supabase Realtime channel "room:CODE"   ┌── Guest tab
           └──────── Broadcast (game msgs) ────────────┘
                     Presence (disconnects)
```

- **Host-authoritative protocol** (`src/lib/game/session.ts`): the room creator picks and shuffles questions, starts each round, collects both answers (or times out after a grace period) and broadcasts the reveal. Every client runs the same reducer on the same messages, so scores always agree.
- **Pluggable transports** (`src/lib/realtime/`): Supabase Realtime online, `BroadcastChannel` for local tabs, and an in-memory loopback. **Play vs Bot** uses the loopback, with a simulated opponent that speaks the same protocol, so practice mode exercises the real multiplayer code path.
- Each client times answers locally from when the question appears, so network latency doesn't cost you points.
- XP writes go through a `security definer` RPC (`award_xp`) that caps XP per call.

### Project layout

```
src/
  app/                 page.tsx (home), bot/[topic], room/[code]
  components/          GameScreen, Lobby, Playfield, Results, ScoreHeader, TimerRing…
  lib/
    data/              topics, starter questions, imported packs (opentdb/), bank loader
    game/              types, scoring, levels, selection (difficulty + no repeats), protocol, session, bot, tests
    realtime/          transport interface + supabase / broadcastChannel / loopback
    progress.ts        local XP + Supabase sync
    seen.ts            seen-question history + Supabase sync
    sound.ts           synthesized SFX + mute
supabase/
  migrations/0001_init.sql   schema + RLS + award_xp()
  migrations/0002_difficulty_and_seen.sql   question difficulty + seen_questions
  migrations/0003_picture_quiz.sql   Picture Quiz topic
  migrations/0004_more_topics.sql    Food, History, Sports, Animals topics
  migrations/0005_game_history.sql   match history + friends leaderboard
  seed.sql                   starter questions (generated)
```

### Questions
The bank has these parts, all bundled with the app (each topic's pack loads only when a match starts):
- **Hand-written starters**: 75 questions in `src/lib/data/questions.ts`.
- **Hand-written Indian packs** in `src/lib/data/desi/`: Bollywood movies (`bollywood.ts`), Bollywood music (`bollywood-music.ts`) and Punjabi music (`punjabi.ts`), split into easy/medium/hard. Add new questions at the **end** of a list, because ids come from the position (`bw-e-12` = Bollywood, easy, 12th). How many of each tag a match uses is set by `mix` in `src/lib/data/topics.ts`.
- **Hand-written global packs** in `src/lib/data/extra/`: Food & Drink (`food.ts`, the only source for that topic), plus extra Sports (`sports.ts`) and Animals (`animals.ts`) questions. Same format and id rule as the Indian packs.
- **Imported pack**: `src/lib/data/opentdb/*.ts`, from the [Open Trivia Database](https://opentdb.com), licensed **CC BY-SA 4.0**. The import keeps only multiple-choice questions and drops ones that are too long, duplicated, time-sensitive ("as of", "currently", "best-selling"…) or need an image. General Knowledge also pulls in the books, mythology, art and vehicles categories, and Science pulls in computers, maths and gadgets. Re-run with `npm run questions:import` (it takes a while: the API allows one request every 5 seconds).

- **Picture Quiz** in `src/lib/data/pictures/`. `flags.ts`, `logos.ts` and `landmarks.ts` are generated by `npm run pictures:build` from the lists in `scripts/pictures/` (which flags/logos/landmarks, and at which difficulty); images go to `public/p/` under hashed names. Wrong answers get harder with the difficulty: look-alike flags, logos starting with the same letter. Emoji puzzles are hand-written in `emoji.ts` (global ones for Picture Quiz, Bollywood ones for Movies).

**Adding your own without redeploying:** insert rows into `public.questions` (4 options, `correct_index` 0–3, `difficulty` easy/medium/hard). They're merged with the bundled bank, and a row with the same `id` as a bundled question replaces it, so you can also fix a question from the dashboard.

Spotted a wrong answer in an imported question? Add a corrected row in Supabase with the same `id` (shown in `src/lib/data/opentdb/<topic>.ts`), or edit the file.

### Licence for question data
Questions in `src/lib/data/opentdb/` come from the Open Trivia Database and are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). If you redistribute them (modified or not), keep the credit and the same licence. The app shows the credit on the home screen.

### Picture credits
- **Flags:** [flag-icons](https://github.com/lipis/flag-icons), MIT licence.
- **Logos:** [Simple Icons](https://simpleicons.org), CC0. The logos themselves are **trademarks of their owners**, used here only to identify the brands in a free, non-commercial game. If QuizClash ever makes money, remove the logo questions.
- **Landmark photos:** [Wikimedia Commons](https://commons.wikimedia.org). Each photo is shown with its author and licence (CC BY / CC BY-SA / public domain).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (includes type-check) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Engine tests (scoring, levels, question bank, full simulated matches) |
| `npm run seed:generate` | Regenerate `supabase/seed.sql` |
| `npm run questions:import` | Re-download and filter the Open Trivia DB pack |
| `npm run pictures:build` | Rebuild the flag and logo packs (add `-- --landmarks <dir>` to re-process downloaded landmark photos) |

## Notes & limits
- Anonymous accounts are tied to the browser they were created in. Clearing site data starts a fresh player. (Linking an email to an anonymous user is supported by Supabase if you want to add it later.)
- Game messages travel between clients, so a determined player could cheat with dev tools. That's fine for friendly games, but it isn't a ranked-play design.
