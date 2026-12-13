-- QuizClash: Picture Quiz replaces Video Games.
-- Run once in the Supabase SQL Editor, after 0001 and 0002. Safe to re-run.
--
-- Picture questions (flags, logos, landmarks, emoji puzzles) are bundled with the
-- app; the database only needs the topic, so XP and match history can refer to it.

insert into public.topics (id, name, emoji, sort_order)
values ('pictures', 'Picture Quiz', '📸', 4)
on conflict (id) do update set name = excluded.name, emoji = excluded.emoji, sort_order = excluded.sort_order;

-- Video Games is retired. Its row stays so existing XP and match history still
-- point at a valid topic, but its questions are switched off.
update public.questions set active = false where topic_id = 'video-games';
update public.topics set sort_order = 99 where id = 'video-games';
