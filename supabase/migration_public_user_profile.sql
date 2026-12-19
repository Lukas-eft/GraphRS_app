-- ============================================================================
-- Graph.rs(a) — Public User Profile RPC for Fullscreen Leaderboard Profile View
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

create or replace function public.get_public_user_profile(
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_profile record;
  v_completed_lessons integer := 0;
  v_active_days_7 integer := 0;
  v_league_tier integer := 1;
  v_daily_activity jsonb := '[]'::jsonb;
begin
  if v_caller is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if p_user_id is null then
    return null;
  end if;

  select
    p.id,
    p.full_name,
    p.username,
    p.avatar_initials,
    p.avatar_url,
    p.school_type,
    p.branch,
    p.grade_level,
    coalesce(p.streak_days, 0) as streak_days,
    coalesce(p.best_streak_days, 0) as best_streak_days,
    coalesce(p.weekly_xp, 0) as weekly_xp,
    coalesce(p.total_xp, 0) as total_xp,
    coalesce(p.is_teacher, false) as is_teacher,
    coalesce(p.is_admin, false) as is_admin,
    coalesce(p.is_developer, false) as is_developer,
    coalesce(p.is_demo, false) as is_demo,
    p.created_at
  into v_profile
  from public.profiles p
  where p.id = p_user_id;

  if not found then
    return null;
  end if;

  if to_regclass('public.user_lesson_progress') is not null then
    select count(*)::integer
      into v_completed_lessons
      from public.user_lesson_progress
     where user_id = p_user_id
       and status = 'completed';
  end if;

  if to_regclass('public.daily_activity') is not null then
    select count(*)::integer
      into v_active_days_7
      from public.daily_activity
     where user_id = p_user_id
       and activity_date >= (current_date - interval '6 days')::date
       and (coalesce(lessons_completed, 0) > 0 or coalesce(minutes_learned, 0) > 0);

    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'activity_date', d.activity_date,
          'minutes_spent', coalesce(d.minutes_learned, 0),
          'lessons_completed', coalesce(d.lessons_completed, 0),
          'xp_earned', coalesce(d.xp_earned, 0)
        )
        order by d.activity_date asc
      ),
      '[]'::jsonb
    )
      into v_daily_activity
      from public.daily_activity d
     where d.user_id = p_user_id
       and d.activity_date >= (current_date - interval '6 days')::date;
  end if;

  if to_regclass('public.leaderboard_entries') is not null then
    select coalesce(max(league_tier), 1)::integer
      into v_league_tier
      from public.leaderboard_entries
     where user_id = p_user_id;
  end if;

  return jsonb_build_object(
    'id', v_profile.id,
    'full_name', v_profile.full_name,
    'username', v_profile.username,
    'avatar_initials', v_profile.avatar_initials,
    'avatar_url', v_profile.avatar_url,
    'school_type', v_profile.school_type,
    'branch', v_profile.branch,
    'grade_level', v_profile.grade_level,
    'streak_days', v_profile.streak_days,
    'best_streak_days', v_profile.best_streak_days,
    'weekly_xp', v_profile.weekly_xp,
    'total_xp', v_profile.total_xp,
    'is_teacher', v_profile.is_teacher,
    'is_admin', v_profile.is_admin,
    'is_developer', v_profile.is_developer,
    'is_demo', v_profile.is_demo,
    'created_at', v_profile.created_at,
    'completed_lessons_count', v_completed_lessons,
    'active_days_7', v_active_days_7,
    'league_tier', v_league_tier,
    'daily_activity', v_daily_activity
  );
end;
$$;

revoke all on function public.get_public_user_profile(uuid) from public, anon;
grant execute on function public.get_public_user_profile(uuid) to authenticated;
