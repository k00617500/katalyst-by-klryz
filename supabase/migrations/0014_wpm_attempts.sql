begin;

-- WPM typing challenge: one row per finished test. The target to beat lives in site_settings (key 'wpm_target').
create table if not exists public.wpm_attempts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 24),
  wpm smallint not null check (wpm between 1 and 300),
  accuracy smallint not null check (accuracy between 0 and 100),
  created_at timestamptz not null default now()
);

create index if not exists wpm_attempts_wpm_idx on public.wpm_attempts (wpm desc, accuracy desc);

alter table public.wpm_attempts enable row level security;

-- Same model as the pinball scoreboard: anyone can read and add a score, nobody public can edit or delete.
drop policy if exists "wpm_attempts_select_all" on public.wpm_attempts;
create policy "wpm_attempts_select_all"
  on public.wpm_attempts for select
  to anon, authenticated
  using (true);

drop policy if exists "wpm_attempts_insert_anon" on public.wpm_attempts;
create policy "wpm_attempts_insert_anon"
  on public.wpm_attempts for insert
  to anon, authenticated
  with check (true);

commit;
