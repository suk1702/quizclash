-- QuizClash: match history + friends leaderboard.
-- Run once in the Supabase SQL Editor, after 0001–0004. Safe to re-run.
--
-- Every player saves their own copy of each finished game (same game id for
-- everyone in it). You can read your own games and the games of your
-- "friends": anyone who saved a copy of a game you also saved. So nobody can
-- see your games unless they really played with you.

create table if not exists public.game_records (
  id          text not null,
  player_uid  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  played_at   timestamptz not null default now(),
  record      jsonb not null,
  primary key (id, player_uid)
);
create index if not exists game_records_player_idx on public.game_records (player_uid, played_at desc);

alter table public.game_records enable row level security;

-- Your user id plus everyone who shares at least one game with you.
-- security definer so it can look across rows without tripping over the
-- select policy below (which would otherwise call itself).
create or replace function public.quiz_friend_uids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid()
  union
  select other.player_uid
  from public.game_records mine
  join public.game_records other on other.id = mine.id
  where mine.player_uid = auth.uid();
$$;

revoke all on function public.quiz_friend_uids() from public;
grant execute on function public.quiz_friend_uids() to authenticated;

drop policy if exists "game records read friends" on public.game_records;
create policy "game records read friends" on public.game_records for select to authenticated
  using (player_uid in (select public.quiz_friend_uids()));

drop policy if exists "game records insert own" on public.game_records;
create policy "game records insert own" on public.game_records for insert to authenticated
  with check (player_uid = auth.uid() and octet_length(record::text) < 20000);

grant select, insert on public.game_records to authenticated;
