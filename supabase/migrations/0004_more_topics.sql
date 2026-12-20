-- QuizClash: four new topics (Food & Drink, History, Sports, Animals).
-- Run once in the Supabase SQL Editor, after 0001–0003. Safe to re-run.
--
-- Their questions are bundled with the app; the database only needs the topics,
-- so XP and match history can refer to them.

insert into public.topics (id, name, emoji, sort_order) values
  ('food', 'Food & Drink', '🍕', 6),
  ('history', 'History', '🏛️', 7),
  ('sports', 'Sports', '⚽', 8),
  ('animals', 'Animals', '🐾', 9)
on conflict (id) do update set name = excluded.name, emoji = excluded.emoji, sort_order = excluded.sort_order;
