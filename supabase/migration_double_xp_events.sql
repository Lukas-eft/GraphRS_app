-- ============================================================================
-- Graph.rs(a) — Deterministic 2x XP Live Events (2 Random Days per Week)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Deterministic 2-days-per-week check in Europe/Berlin timezone
--    Mirrors src/lib/liveEvents.ts 1:1 so client marquee & server XP always match.
create or replace function public.is_double_xp_day(
  p_now timestamptz default now()
)
returns boolean
language sql
stable
set search_path = public
as $$
  with calc as (
    select
      ((p_now at time zone 'Europe/Berlin')::date - date '2024-01-01')::integer as days_since
  ),
  week_parts as (
    select
      floor(days_since / 7.0)::integer as week_num,
      (((days_since % 7) + 7) % 7)::integer as dow
    from calc
  ),
  event_days as (
    select
      dow,
      ((((week_num * 37 + 13) % 7) + 7) % 7)::integer as day1,
      (2 + ((((week_num * 19 + 5) % 4) + 4) % 4))::integer as gap
    from week_parts
  )
  select dow = day1 or dow = ((day1 + gap) % 7)
  from event_days;
$$;

grant execute on function public.is_double_xp_day(timestamptz) to authenticated;

-- 2. Update complete_lesson_secure() to award 2x XP automatically on active event days
create or replace function public.complete_lesson_secure(
  p_lesson_id text,
  p_score integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_lesson public.lessons%rowtype;
  v_profile public.profiles%rowtype;
  v_existing_status text;
  v_already_completed boolean := false;
  v_is_double_xp boolean := public.is_double_xp_day(now());
  v_xp_delta integer := 0;
  v_clamped_score integer := greatest(0, least(100, coalesce(p_score, 0)));
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_week_start date := public.current_league_week_start(now());
  v_streak integer := 0;
  v_freezes integer := 0;
  v_weekly_xp integer := 0;
  v_week_minutes integer := 0;
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED: Nicht authentifiziert oder Konto entfernt.';
  end if;

  select * into v_lesson from public.lessons where id = p_lesson_id;
  if not found then
    raise exception 'Lektion nicht gefunden.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'ACCOUNT_REVOKED: Profil existiert nicht mehr.';
  end if;

  select status into v_existing_status
  from public.user_lesson_progress
  where user_id = v_uid and lesson_id = p_lesson_id;

  v_already_completed := (v_existing_status = 'completed');
  v_xp_delta := case
    when v_already_completed then 0
    else coalesce(v_lesson.xp_reward, 0) * (case when v_is_double_xp then 2 else 1 end)
  end;

  insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at)
  values (v_uid, p_lesson_id, 'completed', v_clamped_score, now())
  on conflict (user_id, lesson_id) do update set
    status = 'completed',
    score = greatest(public.user_lesson_progress.score, excluded.score),
    completed_at = excluded.completed_at;

  insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
  values (v_uid, v_today, greatest(1, coalesce(v_lesson.duration_minutes, 5)), 1, v_xp_delta)
  on conflict (user_id, activity_date) do update set
    minutes_learned = public.daily_activity.minutes_learned + excluded.minutes_learned,
    lessons_completed = public.daily_activity.lessons_completed + 1,
    xp_earned = public.daily_activity.xp_earned + excluded.xp_earned;

  select s.streak_days, s.streak_freezes
  into v_streak, v_freezes
  from public.compute_user_streak_state(v_uid, now()) s;

  v_streak := greatest(1, coalesce(v_streak, 1));
  v_freezes := coalesce(v_freezes, 0);

  select
    coalesce(sum(xp_earned), 0),
    coalesce(sum(minutes_learned), 0)
  into v_weekly_xp, v_week_minutes
  from public.daily_activity
  where user_id = v_uid
    and activity_date >= v_week_start;

  perform set_config('app.allow_stats_update', 'on', true);

  update public.profiles
  set
    weekly_xp = v_weekly_xp,
    total_xp = total_xp + v_xp_delta,
    total_minutes_week = v_week_minutes,
    streak_days = v_streak,
    streak_freezes = v_freezes,
    best_streak_days = greatest(coalesce(best_streak_days, 0), v_streak),
    updated_at = now()
  where id = v_uid;

  insert into public.leaderboard_entries (
    id, user_id, display_name, avatar_initials, avatar_url, streak_days, weekly_xp,
    trend, league_tier, school_type, grade_level, updated_at
  )
  values (
    'user-' || v_uid::text,
    v_uid,
    coalesce(nullif(split_part(v_profile.full_name, ' ', 1), ''), v_profile.full_name, 'Du'),
    v_profile.avatar_initials,
    v_profile.avatar_url,
    v_streak,
    v_weekly_xp,
    'up',
    1,
    v_profile.school_type,
    v_profile.grade_level,
    now()
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_initials = excluded.avatar_initials,
    avatar_url = excluded.avatar_url,
    streak_days = excluded.streak_days,
    weekly_xp = excluded.weekly_xp,
    trend = case when v_xp_delta > 0 then 'up' else public.leaderboard_entries.trend end,
    school_type = excluded.school_type,
    grade_level = excluded.grade_level,
    updated_at = now();

  return jsonb_build_object(
    'already_completed', v_already_completed,
    'xp_reward', v_xp_delta,
    'double_xp', v_is_double_xp,
    'streak_days', v_streak,
    'weekly_xp', v_weekly_xp
  );
end;
$$;

grant execute on function public.complete_lesson_secure(text, integer) to authenticated;
