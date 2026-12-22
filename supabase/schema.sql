-- Run this in the Supabase SQL editor (Dashboard -> SQL -> New query).

create table if not exists public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  run_id text not null,
  winner text not null check (winner in ('red', 'blue', 'draw')),
  breach boolean not null default false,
  remediated boolean not null default false,
  breach_at_s numeric,
  remediated_in_s numeric,
  summary text not null default '',
  sandbox_mode text,
  llm_mode text,
  created_at timestamptz not null default now(),
  unique (user_id, run_id)
);

-- Run scorecard / match ladder telemetry, added for the multi-scenario arena.
alter table public.runs add column if not exists scenario text;
alter table public.runs add column if not exists hard_mode boolean not null default false;
alter table public.runs add column if not exists detected_s numeric;
alter table public.runs add column if not exists patch_applied boolean;
alter table public.runs add column if not exists tests_passed boolean;
alter table public.runs add column if not exists replay_blocked boolean;
alter table public.runs add column if not exists patch_source text;

alter table public.runs enable row level security;

-- RLS filters rows; grants let the authenticated role reach the table at all.
grant select, insert, update, delete on public.runs to authenticated;

drop policy if exists "read own runs" on public.runs;
create policy "read own runs" on public.runs
  for select using (auth.uid() = user_id);

drop policy if exists "insert own runs" on public.runs;
create policy "insert own runs" on public.runs
  for insert with check (auth.uid() = user_id);

drop policy if exists "update own runs" on public.runs;
create policy "update own runs" on public.runs
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "delete own runs" on public.runs;
create policy "delete own runs" on public.runs
  for delete using (auth.uid() = user_id);
