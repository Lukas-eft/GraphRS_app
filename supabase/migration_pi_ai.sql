-- ============================================================================
-- Graph.rs(a) — Frag Pi AI Tutor, Exercise Mistake Tracking & Rate Limiting
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to run multiple times
-- ============================================================================

-- 1. USER_EXERCISE_MISTAKES
-- Records wrong answers during lessons so Pi can personalize math tutoring
create table if not exists public.user_exercise_mistakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text references public.courses(id) on delete set null,
  lesson_id text not null references public.lessons(id) on delete cascade,
  lesson_title text not null default '',
  section_title text not null default '',
  question_index integer not null default 0,
  question_prompt text not null,
  question_formula text not null default '',
  selected_answer text not null,
  correct_answer text not null,
  explanation text not null default '',
  is_review boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists user_exercise_mistakes_user_created_idx
  on public.user_exercise_mistakes (user_id, created_at desc);

create index if not exists user_exercise_mistakes_user_lesson_idx
  on public.user_exercise_mistakes (user_id, lesson_id);

alter table public.user_exercise_mistakes enable row level security;

revoke all on public.user_exercise_mistakes from anon, authenticated;
grant select, insert, delete on public.user_exercise_mistakes to authenticated;

drop policy if exists "user_exercise_mistakes_select_own" on public.user_exercise_mistakes;
create policy "user_exercise_mistakes_select_own" on public.user_exercise_mistakes
  for select to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "user_exercise_mistakes_insert_own" on public.user_exercise_mistakes;
create policy "user_exercise_mistakes_insert_own" on public.user_exercise_mistakes
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "user_exercise_mistakes_delete_own" on public.user_exercise_mistakes;
create policy "user_exercise_mistakes_delete_own" on public.user_exercise_mistakes
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

-- 2. PI_CHAT_MESSAGES
-- Persisted chat history per user (written exclusively server-side by pi-chat Edge Function)
create table if not exists public.pi_chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  off_topic boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists pi_chat_messages_user_created_idx
  on public.pi_chat_messages (user_id, created_at desc);

alter table public.pi_chat_messages enable row level security;

revoke all on public.pi_chat_messages from anon, authenticated;
grant select, delete on public.pi_chat_messages to authenticated;

drop policy if exists "pi_chat_messages_select_own" on public.pi_chat_messages;
create policy "pi_chat_messages_select_own" on public.pi_chat_messages
  for select to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "pi_chat_messages_delete_own" on public.pi_chat_messages;
create policy "pi_chat_messages_delete_own" on public.pi_chat_messages
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

-- 3. PI_RATE_LIMIT_LOGS
-- Strictly server-managed rolling 1-hour rate limit log (max 30 requests/hour/user)
create table if not exists public.pi_rate_limit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists pi_rate_limit_logs_user_created_idx
  on public.pi_rate_limit_logs (user_id, created_at desc);

alter table public.pi_rate_limit_logs enable row level security;

revoke all on public.pi_rate_limit_logs from anon, authenticated;

-- 4. Atomic Server-Side Rate Limiter RPC (service_role ONLY)
create or replace function public.consume_pi_rate_limit(
  p_user_id uuid,
  p_limit integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_safe_limit integer := greatest(1, least(30, coalesce(p_limit, 30)));
  v_now timestamptz := now();
  v_window_start timestamptz := v_now - interval '1 hour';
  v_count integer := 0;
  v_oldest timestamptz;
  v_log_id uuid;
begin
  if p_user_id is null then
    raise exception 'USER_REQUIRED';
  end if;

  -- Serialize concurrent requests per user to prevent race-condition bypass
  perform pg_advisory_xact_lock(hashtext('pi_rl_' || p_user_id::text));

  -- Clean up expired log entries older than 24h for this user
  delete from public.pi_rate_limit_logs
  where user_id = p_user_id
    and created_at < (v_now - interval '24 hours');

  select count(*)::integer, min(created_at)
  into v_count, v_oldest
  from public.pi_rate_limit_logs
  where user_id = p_user_id
    and created_at > v_window_start;

  if v_count >= v_safe_limit then
    return jsonb_build_object(
      'allowed', false,
      'used', v_count,
      'remaining', 0,
      'limit', v_safe_limit,
      'reset_at', coalesce(v_oldest, v_now) + interval '1 hour',
      'log_id', null
    );
  end if;

  insert into public.pi_rate_limit_logs (user_id, created_at)
  values (p_user_id, v_now)
  returning id into v_log_id;

  return jsonb_build_object(
    'allowed', true,
    'used', v_count + 1,
    'remaining', greatest(0, v_safe_limit - (v_count + 1)),
    'limit', v_safe_limit,
    'reset_at', coalesce(v_oldest, v_now) + interval '1 hour',
    'log_id', v_log_id
  );
end;
$$;

revoke all on function public.consume_pi_rate_limit(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_pi_rate_limit(uuid, integer) to service_role;

-- 5. Read-Only Rate Limit Status RPC for authenticated user UI indicator
create or replace function public.get_pi_rate_limit_status()
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_limit integer := 30;
  v_now timestamptz := now();
  v_count integer := 0;
  v_oldest timestamptz;
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED: Nicht authentifiziert oder Konto entfernt.';
  end if;

  select count(*)::integer, min(created_at)
  into v_count, v_oldest
  from public.pi_rate_limit_logs
  where user_id = v_uid
    and created_at > (v_now - interval '1 hour');

  return jsonb_build_object(
    'used', v_count,
    'remaining', greatest(0, v_limit - v_count),
    'limit', v_limit,
    'reset_at', case when v_oldest is not null then v_oldest + interval '1 hour' else null end
  );
end;
$$;

revoke all on function public.get_pi_rate_limit_status() from public, anon;
grant execute on function public.get_pi_rate_limit_status() to authenticated;

-- 6. Extend profile deletion cascade cleanup to include Pi & mistake data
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
  delete from public.pi_rate_limit_logs where user_id = old.id;
  return old;
end;
$$;
