-- ============================================================================
-- Graph.rs(a) — Pi Chat Sessions (Sidebar Chat History in Supabase)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to run multiple times
-- ============================================================================

-- 1. PI_CHAT_SESSIONS table
create table if not exists public.pi_chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Neuer Chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pi_chat_sessions_user_updated_idx
  on public.pi_chat_sessions (user_id, updated_at desc);

alter table public.pi_chat_sessions enable row level security;

revoke all on public.pi_chat_sessions from anon, authenticated;
grant select, insert, update, delete on public.pi_chat_sessions to authenticated;

drop policy if exists "pi_chat_sessions_select_own" on public.pi_chat_sessions;
create policy "pi_chat_sessions_select_own" on public.pi_chat_sessions
  for select to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "pi_chat_sessions_insert_own" on public.pi_chat_sessions;
create policy "pi_chat_sessions_insert_own" on public.pi_chat_sessions
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "pi_chat_sessions_update_own" on public.pi_chat_sessions;
create policy "pi_chat_sessions_update_own" on public.pi_chat_sessions
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account())
  with check ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "pi_chat_sessions_delete_own" on public.pi_chat_sessions;
create policy "pi_chat_sessions_delete_own" on public.pi_chat_sessions
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

-- 2. Add session_id column to pi_chat_messages
alter table public.pi_chat_messages
  add column if not exists session_id uuid references public.pi_chat_sessions(id) on delete cascade;

create index if not exists pi_chat_messages_user_session_created_idx
  on public.pi_chat_messages (user_id, session_id, created_at desc);

-- Allow authenticated users to attach their own messages to their own sessions
grant update (session_id) on public.pi_chat_messages to authenticated;

drop policy if exists "pi_chat_messages_update_own" on public.pi_chat_messages;
create policy "pi_chat_messages_update_own" on public.pi_chat_messages
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account())
  with check ((select auth.uid()) = user_id and public.is_active_account());

-- 3. Backfill existing unassigned messages into an initial session per user
do $$
declare
  r record;
  v_session_id uuid;
  v_title text;
  v_first_at timestamptz;
  v_last_at timestamptz;
begin
  for r in
    select distinct user_id
    from public.pi_chat_messages
    where session_id is null
  loop
    select
      min(created_at),
      max(created_at)
    into v_first_at, v_last_at
    from public.pi_chat_messages
    where user_id = r.user_id and session_id is null;

    select left(trim(regexp_replace(content, '\s+', ' ', 'g')), 64)
    into v_title
    from public.pi_chat_messages
    where user_id = r.user_id and session_id is null and role = 'user'
    order by created_at asc
    limit 1;

    v_title := coalesce(nullif(v_title, ''), 'Vorheriger Chat');

    insert into public.pi_chat_sessions (user_id, title, created_at, updated_at)
    values (r.user_id, v_title, coalesce(v_first_at, now()), coalesce(v_last_at, now()))
    returning id into v_session_id;

    update public.pi_chat_messages
    set session_id = v_session_id
    where user_id = r.user_id and session_id is null;
  end loop;
end;
$$;

-- 4. RPC: atomically attach newly persisted messages to a session & bump updated_at
create or replace function public.attach_pi_messages_to_session(
  p_session_id uuid,
  p_message_ids uuid[],
  p_title text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED';
  end if;

  if not exists (
    select 1 from public.pi_chat_sessions
    where id = p_session_id and user_id = v_uid
  ) then
    raise exception 'SESSION_NOT_FOUND';
  end if;

  update public.pi_chat_messages
  set session_id = p_session_id
  where user_id = v_uid
    and (
      id = any(p_message_ids)
      or (session_id is null and created_at >= now() - interval '2 minutes')
    );

  update public.pi_chat_sessions
  set
    title = case
      when nullif(trim(coalesce(p_title, '')), '') is not null
        and (title = 'Neuer Chat' or title = 'New chat' or title = 'Новый чат')
      then left(trim(p_title), 64)
      else title
    end,
    updated_at = now()
  where id = p_session_id and user_id = v_uid;
end;
$$;

grant execute on function public.attach_pi_messages_to_session(uuid, uuid[], text) to authenticated;

-- 5. Keep cleanup_deleted_profile_data() in sync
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
  delete from public.pi_rate_limit_logs where user_id = old.id;
  return old;
end;
$$;
