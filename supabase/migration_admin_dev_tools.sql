-- ============================================================================
-- Graph.rs(a) — Admin-Only Developer Tools RPC (Self-Reset Progress & Stats)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

create or replace function public.admin_dev_reset_own_progress(
  p_reset_stats boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_admin boolean := false;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select coalesce(is_admin, false)
    into v_is_admin
    from public.profiles
   where id = v_uid;

  if not v_is_admin then
    raise exception 'ADMIN_REQUIRED';
  end if;

  if to_regclass('public.user_lesson_progress') is not null then
    delete from public.user_lesson_progress where user_id = v_uid;
  end if;

  if to_regclass('public.user_exercise_mistakes') is not null then
    delete from public.user_exercise_mistakes where user_id = v_uid;
  end if;

  if to_regclass('public.user_tutorial_progress') is not null then
    delete from public.user_tutorial_progress where user_id = v_uid;
  end if;

  if to_regclass('public.daily_activity') is not null then
    delete from public.daily_activity where user_id = v_uid;
  end if;

  if coalesce(p_reset_stats, false) then
    update public.profiles
       set xp = 0,
           streak_days = 0,
           lessons_completed = 0,
           last_activity_date = null,
           updated_at = now()
     where id = v_uid;

    if to_regclass('public.leaderboard_entries') is not null then
      update public.leaderboard_entries
         set xp = 0
       where user_id = v_uid;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'reset_stats', coalesce(p_reset_stats, false)
  );
end;
$$;

revoke all on function public.admin_dev_reset_own_progress(boolean) from public, anon;
grant execute on function public.admin_dev_reset_own_progress(boolean) to authenticated;
