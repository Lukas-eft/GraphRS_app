-- ============================================================================
-- Graph.rs(a) — Pi Notebooks (Gemini-style Notebooks for grouping chats & notes)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to run multiple times
-- ============================================================================

-- 1. PI_NOTEBOOKS table
create table if not exists public.pi_notebooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Neues Notebook',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pi_notebooks_user_updated_idx
  on public.pi_notebooks (user_id, updated_at desc);

alter table public.pi_notebooks enable row level security;

revoke all on public.pi_notebooks from anon, authenticated;
grant select, insert, update, delete on public.pi_notebooks to authenticated;

drop policy if exists "pi_notebooks_select_own" on public.pi_notebooks;
create policy "pi_notebooks_select_own" on public.pi_notebooks
  for select to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "pi_notebooks_insert_own" on public.pi_notebooks;
create policy "pi_notebooks_insert_own" on public.pi_notebooks
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "pi_notebooks_update_own" on public.pi_notebooks;
create policy "pi_notebooks_update_own" on public.pi_notebooks
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account())
  with check ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "pi_notebooks_delete_own" on public.pi_notebooks;
create policy "pi_notebooks_delete_own" on public.pi_notebooks
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

-- 2. Optional notebook_id on pi_chat_sessions
alter table public.pi_chat_sessions
  add column if not exists notebook_id uuid references public.pi_notebooks(id) on delete set null;

create index if not exists pi_chat_sessions_user_notebook_idx
  on public.pi_chat_sessions (user_id, notebook_id, updated_at desc);

-- 3. Keep cleanup_deleted_profile_data() in sync
create or replace function public.cleanup_deleted_profile_data()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.leaderboard_entries where user_id = old.id;
  delete from public.user_courses where user_id = old.id;
  delete from public.user_lesson_progress where user_id = old.id;
  delete from public.user_tutorial_progress where user_id = old.id;
  delete from public.daily_activity where user_id = old.id;
  delete from public.user_exercise_mistakes where user_id = old.id;
  delete from public.pi_chat_messages where user_id = old.id;
  delete from public.pi_chat_sessions where user_id = old.id;
  delete from public.pi_notebooks where user_id = old.id;
  delete from public.pi_rate_limit_logs where user_id = old.id;
  return old;
end;
$$;
