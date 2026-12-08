-- ============================================================================
-- Graph.rs(a) — Silent Background Streak-Schutz (Streak Freeze)
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
--
-- Rules:
--   1. Every 7 consecutive active learning days grants 1 streak freeze
--      (7 consecutive days = 1, 14 consecutive days = 2, ...).
--   2. Stored silently on public.profiles (streak_freezes) in the background;
--      never exposed in any UI element.
--   3. When a user misses 1 or more days between active days (or before today),
--      each missed day automatically consumes 1 earned streak freeze if enough
--      freezes are available, keeping the streak intact. Using freezes resets
--      the 7-day bonus counter so freezes aren't double-counted.
--   4. If more days are missed than freezes available, streak_days resets to 0
--      and remaining streak_freezes resets to 0.
-- ============================================================================

-- 1. Silent column on public.profiles
alter table public.profiles
  add column if not exists streak_freezes integer not null default 0;

-- 2. Chronological streak & silent streak-freeze calculator (Europe/Berlin timezone)
create or replace function public.compute_user_streak_state(
  p_user_id uuid,
  p_now timestamptz default now()
)
returns table(
  streak_days integer,
  streak_freezes integer,
  learned_today boolean
)
language plpgsql
stable
set search_path = public
as $$
declare
  v_today date := (p_now at time zone 'Europe/Berlin')::date;
  v_dates date[];
  v_i integer;
  v_curr date;
  v_prev date;
  v_gap integer;
  v_tail_gap integer;
  v_streak integer := 0;
  v_consec integer := 0;
  v_freezes integer := 0;
  v_learned boolean := false;
begin
  select array_agg(distinct activity_date order by activity_date asc)
  into v_dates
  from public.daily_activity
  where user_id = p_user_id
    and activity_date <= v_today
    and (coalesce(lessons_completed, 0) > 0 or coalesce(minutes_learned, 0) > 0);

  if v_dates is null or array_length(v_dates, 1) is null then
    return query select 0, 0, false;
    return;
  end if;

  v_prev := v_dates[1];
  v_streak := 1;
  v_consec := 1;
  v_freezes := 0;

  if array_length(v_dates, 1) >= 2 then
    for v_i in 2..array_length(v_dates, 1) loop
      v_curr := v_dates[v_i];
      v_gap := (v_curr - v_prev) - 1;

      if v_gap = 0 then
        v_streak := v_streak + 1;
        v_consec := v_consec + 1;
        if v_consec >= 7 then
          v_freezes := v_freezes + 1;
          v_consec := v_consec - 7;
        end if;
      elsif v_gap > 0 and v_gap <= v_freezes then
        v_freezes := v_freezes - v_gap;
        v_streak := v_streak + 1;
        v_consec := 1;
      else
        v_streak := 1;
        v_consec := 1;
        v_freezes := 0;
      end if;

      v_prev := v_curr;
    end loop;
  end if;

  v_learned := (v_prev = v_today);
  v_tail_gap := (v_today - 1) - v_prev;

  if v_tail_gap > 0 then
    if v_tail_gap <= v_freezes then
      v_freezes := v_freezes - v_tail_gap;
    else
      v_streak := 0;
      v_freezes := 0;
    end if;
  end if;

  return query select v_streak, v_freezes, v_learned;
end;
$$;

-- 3. Keep scalar helper compute_user_streak() delegating to compute_user_streak_state()
create or replace function public.compute_user_streak(
  p_user_id uuid,
  p_now timestamptz default now()
)
returns integer
language sql
stable
set search_path = public
as $$
  select coalesce((select s.streak_days from public.compute_user_streak_state(p_user_id, p_now) s), 0);
$$;

-- 4. Update sync_user_streak() to persist streak_days, best_streak_days, and silent streak_freezes
create or replace function public.sync_user_streak()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_streak integer := 0;
  v_freezes integer := 0;
  v_best integer := 0;
  v_learned_today boolean := false;
begin
  if v_uid is null or not public.is_active_account() then
    return jsonb_build_object('streak_days', 0, 'best_streak_days', 0, 'learned_today', false);
  end if;

  select s.streak_days, s.streak_freezes, s.learned_today
  into v_streak, v_freezes, v_learned_today
  from public.compute_user_streak_state(v_uid, now()) s;

  v_streak := coalesce(v_streak, 0);
  v_freezes := coalesce(v_freezes, 0);
  v_learned_today := coalesce(v_learned_today, false);

  perform set_config('app.allow_stats_update', 'on', true);

  update public.profiles
  set
    streak_days = v_streak,
    streak_freezes = v_freezes,
    best_streak_days = greatest(coalesce(best_streak_days, 0), v_streak),
    updated_at = now()
  where id = v_uid
  returning best_streak_days into v_best;

  update public.leaderboard_entries
  set
    streak_days = v_streak,
    updated_at = now()
  where user_id = v_uid;

  return jsonb_build_object(
    'streak_days', v_streak,
    'best_streak_days', coalesce(v_best, v_streak),
    'learned_today', v_learned_today
  );
end;
$$;

grant execute on function public.sync_user_streak() to authenticated;

-- 5. Update complete_lesson_secure() to persist streak_freezes silently via compute_user_streak_state()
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
  v_xp_delta := case when v_already_completed then 0 else coalesce(v_lesson.xp_reward, 0) end;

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
    'streak_days', v_streak,
    'weekly_xp', v_weekly_xp
  );
end;
$$;

-- 6. Backfill all existing profiles & leaderboard_entries
do $$
declare
  rec record;
  v_st integer;
  v_fr integer;
begin
  perform set_config('app.allow_stats_update', 'on', true);

  for rec in select id from public.profiles loop
    select s.streak_days, s.streak_freezes
    into v_st, v_fr
    from public.compute_user_streak_state(rec.id, now()) s;

    v_st := coalesce(v_st, 0);
    v_fr := coalesce(v_fr, 0);

    update public.profiles
    set
      streak_days = v_st,
      streak_freezes = v_fr,
      best_streak_days = greatest(coalesce(best_streak_days, 0), v_st),
      updated_at = now()
    where id = rec.id;

    update public.leaderboard_entries
    set
      streak_days = v_st,
      updated_at = now()
    where user_id = rec.id;
  end loop;
end;
$$;
