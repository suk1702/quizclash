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
| Questions | bundled 90 | from the `questions` table (add more any time) |

Tip: to try the friend flow locally, click **Challenge a Friend** and open the invite link in a second tab.

## Rules

- 7 rounds, 10 seconds per question. **Round 7 is DOUBLE POINTS.**
- Correct answer within 1s = **20 pts**, then −1 per second started, down to **11 pts** in the 10th second. Wrong or timeout = 0. Max score is 160.
- Both players see each other's live score bars. After both answer (or time runs out), the correct answer is highlighted along with both players' picks.
- **XP** = points scored + 100 for a win (50 for a draw) + 20 for finishing + 50 for a perfect game. XP is tracked per topic.
- Levels: L2 at 100 XP, L5 at 1,000, L10 at 4,500. Titles: Rookie (1) → Curious Mind → Quiz Kid → Know-It-Some → **Trivia Buff (5)** → Fact Hunter → Brainiac → Scholar → Mastermind → **Grandmaster (10)** → Living Legend (15) → The Oracle (20).

## Going online for free (Supabase + Vercel)

Both services have free tiers that need no credit card and comfortably cover a game for friends.

### 1. Supabase (≈5 minutes)
1. Create a project at [supabase.com](https://supabase.com) (Free plan).
2. **SQL Editor** → paste and run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql`.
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
    data/              topics + 90-question bank
    game/              types, scoring, levels, protocol, session (engine), bot, tests
    realtime/          transport interface + supabase / broadcastChannel / loopback
    progress.ts        local XP + Supabase sync
    sound.ts           synthesized SFX + mute
supabase/
  migrations/0001_init.sql   schema + RLS + award_xp()
  seed.sql                   generated from the question bank
```

### Adding questions
- **Without redeploying:** insert rows into `public.questions` (4 options, `correct_index` 0–3). Hosts load questions from the DB when it's configured.
- **In code:** edit `src/lib/data/questions.ts`, then run `npm run seed:generate` to refresh `supabase/seed.sql`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (includes type-check) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Engine tests (scoring, levels, question bank, full simulated matches) |
| `npm run seed:generate` | Regenerate `supabase/seed.sql` |

## Notes & limits
- Anonymous accounts are tied to the browser they were created in. Clearing site data starts a fresh player. (Linking an email to an anonymous user is supported by Supabase if you want to add it later.)
- Game messages travel between clients, so a determined player could cheat with dev tools. That's fine for friendly games, but it isn't a ranked-play design.
