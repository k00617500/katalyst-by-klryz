-- Lets the admin pick the colour of a journal's book cover and spine (a palette id; null = automatic).
alter table public.posts add column if not exists cover_color text;
