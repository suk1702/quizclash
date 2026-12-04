-- QuizClash: question difficulty + per-player "seen" history (no repeats)
-- Run in the Supabase SQL editor after 0001_init.sql. Safe to re-run.

-- Difficulty on questions --------------------------------------------------
alter table public.questions
  add column if not exists difficulty text not null default 'medium';

alter table public.questions drop constraint if exists questions_difficulty_check;
alter table public.questions
  add constraint questions_difficulty_check check (difficulty in ('easy', 'medium', 'hard'));

create index if not exists questions_topic_difficulty_idx
  on public.questions (topic_id, difficulty) where active;

-- Seen questions -----------------------------------------------------------
-- question_id is text without a foreign key: most questions are bundled with
-- the app and only custom ones live in public.questions.
create table if not exists public.seen_questions (
  user_id     uuid not null references auth.users (id) on delete cascade,
  question_id text not null,
  topic_id    text not null references public.topics (id) on delete cascade,
  seen_at     timestamptz not null default now(),
  primary key (user_id, question_id)
);
create index if not exists seen_questions_user_idx on public.seen_questions (user_id, seen_at desc);

alter table public.seen_questions enable row level security;

drop policy if exists "seen read own" on public.seen_questions;
create policy "seen read own" on public.seen_questions for select to authenticated using (user_id = auth.uid());
drop policy if exists "seen insert own" on public.seen_questions;
create policy "seen insert own" on public.seen_questions for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "seen update own" on public.seen_questions;
create policy "seen update own" on public.seen_questions for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.seen_questions to authenticated;
