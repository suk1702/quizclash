-- QuizClash schema
-- Run in the Supabase SQL editor (or `supabase db push`), then run supabase/seed.sql.
-- Live matches use Realtime Broadcast/Presence channels and need no tables;
-- these tables hold profiles, questions, progress and match history.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user; anonymous users included)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Topics & questions
-- ---------------------------------------------------------------------------
create table if not exists public.topics (
  id         text primary key,
  name       text not null,
  emoji      text not null default '❓',
  sort_order int  not null default 0
);

create table if not exists public.questions (
  id            text primary key default gen_random_uuid()::text,
  topic_id      text not null references public.topics (id) on delete cascade,
  prompt        text not null,
  options       text[] not null check (array_length(options, 1) = 4),
  correct_index smallint not null check (correct_index between 0 and 3),
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
create index if not exists questions_topic_idx on public.questions (topic_id) where active;

-- ---------------------------------------------------------------------------
-- Per-topic XP / progression
-- ---------------------------------------------------------------------------
create table if not exists public.topic_progress (
  user_id    uuid not null references auth.users (id) on delete cascade,
  topic_id   text not null references public.topics (id) on delete cascade,
  xp         int  not null default 0 check (xp >= 0),
  matches    int  not null default 0,
  wins       int  not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

-- ---------------------------------------------------------------------------
-- Match history (written by the host at the end of a match)
-- ---------------------------------------------------------------------------
create table if not exists public.matches (
  id          uuid primary key default gen_random_uuid(),
  room_code   text not null,
  topic_id    text not null references public.topics (id),
  host_id     uuid not null references auth.users (id) on delete cascade,
  guest_id    uuid references auth.users (id) on delete set null,
  guest_name  text,
  host_score  int not null,
  guest_score int not null,
  vs_bot      boolean not null default false,
  forfeit     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists matches_host_idx on public.matches (host_id, created_at desc);
create index if not exists matches_guest_idx on public.matches (guest_id, created_at desc);

-- ---------------------------------------------------------------------------
-- API access (newer Supabase projects don't expose new tables automatically).
-- RLS policies below still decide which rows each user can see or change.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on public.topics, public.questions to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.topic_progress to authenticated;
grant select, insert on public.matches to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.topics         enable row level security;
alter table public.questions      enable row level security;
alter table public.topic_progress enable row level security;
alter table public.matches        enable row level security;

-- Profiles: anyone signed in can read names; you can only write your own.
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles insert own" on public.profiles;
create policy "profiles insert own" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Topics & questions are public read-only (manage them from the dashboard).
drop policy if exists "topics readable" on public.topics;
create policy "topics readable" on public.topics for select to anon, authenticated using (true);
drop policy if exists "questions readable" on public.questions;
create policy "questions readable" on public.questions for select to anon, authenticated using (active);

-- Progress: read your own. Writes go through award_xp() below.
drop policy if exists "progress read own" on public.topic_progress;
create policy "progress read own" on public.topic_progress for select to authenticated using (user_id = auth.uid());

-- Matches: participants can read; the host records the match.
drop policy if exists "matches read own" on public.matches;
create policy "matches read own" on public.matches for select to authenticated
  using (host_id = auth.uid() or guest_id = auth.uid());
drop policy if exists "matches insert as host" on public.matches;
create policy "matches insert as host" on public.matches for insert to authenticated
  with check (host_id = auth.uid());

-- ---------------------------------------------------------------------------
-- award_xp: atomic, capped XP increment for the calling user
-- (max per match is 330 XP; cap at 400 so a tampered client can't jump levels)
-- ---------------------------------------------------------------------------
create or replace function public.award_xp(p_topic_id text, p_xp int, p_won boolean)
returns public.topic_progress
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.topic_progress;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  insert into public.topic_progress as tp (user_id, topic_id, xp, matches, wins)
  values (v_uid, p_topic_id, greatest(0, least(p_xp, 400)), 1, case when p_won then 1 else 0 end)
  on conflict (user_id, topic_id) do update
    set xp = tp.xp + greatest(0, least(p_xp, 400)),
        matches = tp.matches + 1,
        wins = tp.wins + case when p_won then 1 else 0 end,
        updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

revoke all on function public.award_xp(text, int, boolean) from public, anon;
grant execute on function public.award_xp(text, int, boolean) to authenticated;
