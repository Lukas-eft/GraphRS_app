-- ============================================================================
-- Graph.rs(a) — GDPR / DSGVO Art. 17 Permanent Self-Service Account Deletion
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

create or replace function public.delete_own_account_secure()
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- 1. Remove all user-owned learning, AI chat, notebook, mistake, league, and request rows
  if to_regclass('public.pi_chat_messages') is not null then
    delete from public.pi_chat_messages where user_id = v_uid;
  end if;

  if to_regclass('public.pi_chat_sessions') is not null then
    delete from public.pi_chat_sessions where user_id = v_uid;
  end if;

  if to_regclass('public.pi_notebooks') is not null then
    delete from public.pi_notebooks where user_id = v_uid;
  end if;

  if to_regclass('public.pi_rate_limit_logs') is not null then
    delete from public.pi_rate_limit_logs where user_id = v_uid;
  end if;

  if to_regclass('public.user_exercise_mistakes') is not null then
    delete from public.user_exercise_mistakes where user_id = v_uid;
  end if;

  if to_regclass('public.user_lesson_progress') is not null then
    delete from public.user_lesson_progress where user_id = v_uid;
  end if;

  if to_regclass('public.user_tutorial_progress') is not null then
    delete from public.user_tutorial_progress where user_id = v_uid;
  end if;

  if to_regclass('public.user_courses') is not null then
    delete from public.user_courses where user_id = v_uid;
  end if;

  if to_regclass('public.daily_activity') is not null then
    delete from public.daily_activity where user_id = v_uid;
  end if;

  if to_regclass('public.leaderboard_entries') is not null then
    delete from public.leaderboard_entries where user_id = v_uid;
  end if;

  if to_regclass('public.teacher_requests') is not null then
    delete from public.teacher_requests where user_id = v_uid;
  end if;

  -- Remove any private teacher courses authored by this user
  delete from public.courses
  where is_teacher_course = true
    and created_by = v_uid;

  -- 2. Delete profile row
  delete from public.profiles where id = v_uid;

  -- 3. Permanently remove user from auth.users (invalidates sessions & deletes credentials/email)
  delete from auth.users where id = v_uid;

  return jsonb_build_object('ok', true, 'deleted_user_id', v_uid);
end;
$$;

revoke all on function public.delete_own_account_secure() from public;
grant execute on function public.delete_own_account_secure() to authenticated;
