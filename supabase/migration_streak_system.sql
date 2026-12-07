-- ============================================================================
-- Graph.rs(a) — Streak System Fix: Accurate Daily Streak & Automatic Expiry
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
--
-- Fixes:
--   1. New accounts start with streak_days = 0, best_streak_days = 0 (not 1).
--   2. compute_user_streak() calculates the real consecutive day streak in
--      Europe/Berlin timezone (counts today if learned today, or keeps the
--      streak alive if learned yesterday, otherwise expires to 0).
--   3. sync_user_streak() RPC updates profiles & leaderboard_entries on app load
--      so expired streaks automatically reset to 0.
--   4. complete_lesson_secure() also logs daily_activity & extends the streak
--      when replaying an already-completed lesson (without granting duplicate XP).
-- ============================================================================

-- 1. Index for fast per-user daily activity lookups
create index if not exists idx_daily_activity_user_date
  on public.daily_activity (user_id, activity_date desc);

-- 2. Helper: compute real current streak for a user in Europe/Berlin timezone
create or replace function public.compute_user_streak(
  p_user_id uuid,
  p_now timestamptz default now()
)
returns integer
language plpgsql
stable
set search_path = public
as $$
declare
  v_today date := (p_now at time zone 'Europe/Berlin')::date;
  v_cursor date;
  v_streak integer := 0;
begin
  if exists (
    select 1 from public.daily_activity
    where user_id = p_user_id
      and activity_date = v_today
      and (lessons_completed > 0 or minutes_learned > 0)
  ) then
    v_cursor := v_today;
  elsif exists (
    select 1 from public.daily_activity
    where user_id = p_user_id
      and activity_date = v_today - 1
      and (lessons_completed > 0 or minutes_learned > 0)
  ) then
    v_cursor := v_today - 1;
  else
    return 0;
  end if;

  loop
    exit when not exists (
      select 1 from public.daily_activity
      where user_id = p_user_id
        and activity_date = v_cursor
        and (lessons_completed > 0 or minutes_learned > 0)
    );
    v_streak := v_streak + 1;
    v_cursor := v_cursor - 1;
  end loop;

  return v_streak;
end;
$$;

-- 3. RPC: sync current user's streak on workspace load (resets expired streaks)
create or replace function public.sync_user_streak()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_streak integer := 0;
  v_best integer := 0;
  v_learned_today boolean := false;
begin
  if v_uid is null or not public.is_active_account() then
    return jsonb_build_object('streak_days', 0, 'best_streak_days', 0, 'learned_today', false);
  end if;

  v_streak := public.compute_user_streak(v_uid, now());

  select exists (
    select 1 from public.daily_activity
    where user_id = v_uid
      and activity_date = v_today
      and (lessons_completed > 0 or minutes_learned > 0)
  ) into v_learned_today;

  perform set_config('app.allow_stats_update', 'on', true);

  update public.profiles
  set
    streak_days = v_streak,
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

-- 4. Update handle_new_auth_user() so new accounts start with streak_days = 0
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_full_name text;
  v_initials text;
  v_username text;
  v_school text;
  v_branch text;
  v_grade text;
  v_goals text[];
  v_minutes int;
  v_lessons_goal int;
  v_reminder boolean;
  v_course_id text;
  v_words text[];
begin
  v_full_name := coalesce(
    nullif(trim(v_meta->>'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Lernender'
  );

  v_words := regexp_split_to_array(v_full_name, '\s+');
  if array_length(v_words, 1) >= 2 then
    v_initials := upper(left(v_words[1], 1) || left(v_words[array_length(v_words, 1)], 1));
  else
    v_initials := upper(left(v_full_name, 2));
  end if;
  v_initials := coalesce(nullif(v_initials, ''), 'DU');

  v_username := lower(coalesce(v_words[1], 'lerner'));
  v_username := replace(replace(replace(replace(v_username, 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss');
  v_username := regexp_replace(v_username, '[^a-z0-9_]', '', 'g');
  v_username := coalesce(nullif(v_username, ''), 'lerner');

  v_school := coalesce(nullif(v_meta->>'school_type', ''), 'Gymnasium');
  v_branch := coalesce(nullif(v_meta->>'branch', ''), 'NTG');
  v_grade := coalesce(nullif(v_meta->>'grade_level', ''), '10. Klasse');

  if jsonb_typeof(v_meta->'learning_goals') = 'array' then
    select coalesce(array_agg(elem), array['exams']::text[])
    into v_goals
    from jsonb_array_elements_text(v_meta->'learning_goals') as elem;
  else
    v_goals := array['exams']::text[];
  end if;

  v_minutes := greatest(5, least(120, coalesce((v_meta->>'daily_minutes_goal')::int, 15)));
  v_lessons_goal := greatest(1, least(10, round(v_minutes / 7.0)::int));
  v_reminder := coalesce((v_meta->>'daily_reminder')::boolean, true);

  select id into v_course_id
  from public.courses
  where school_type = v_school
    and grade_level = v_grade
    and (branch = v_branch or branch = 'ALL')
  order by case when branch = v_branch then 0 else 1 end, sort_order asc
  limit 1;

  if v_course_id is null then
    select id into v_course_id
    from public.courses
    where school_type = v_school
    order by sort_order asc
    limit 1;
  end if;

  v_course_id := coalesce(v_course_id, 'math-1');

  insert into public.profiles (
    id, full_name, username, avatar_initials,
    school_type, branch, grade_level, learning_goals,
    daily_minutes_goal, daily_lessons_goal, daily_reminder,
    sound_effects, haptic_feedback, theme, active_course_id,
    streak_days, best_streak_days, weekly_xp, total_xp, total_minutes_week,
    onboarding_completed, is_admin
  )
  values (
    new.id, v_full_name, v_username, v_initials,
    v_school, v_branch, v_grade, v_goals,
    v_minutes, v_lessons_goal, v_reminder,
    true, true, 'dark', v_course_id,
    0, 0, 0, 0, 0,
    true, false
  )
  on conflict (id) do nothing;

  perform set_config('app.allow_stats_update', 'on', true);

  insert into public.leaderboard_entries (
    id, user_id, display_name, avatar_initials,
    streak_days, weekly_xp, trend, league_tier,
    school_type, grade_level, updated_at
  )
  values (
    'user-' || new.id::text,
    new.id,
    coalesce(nullif(v_words[1], ''), v_full_name, 'Du'),
    v_initials,
    0, 0, 'same', 1,
    v_school, v_grade, now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 5. Update complete_lesson_secure() so replaying lessons also maintains daily_activity & streak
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

  -- Always record today's activity so replaying a lesson also keeps the streak alive
  insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
  values (v_uid, v_today, greatest(1, coalesce(v_lesson.duration_minutes, 5)), 1, v_xp_delta)
  on conflict (user_id, activity_date) do update set
    minutes_learned = public.daily_activity.minutes_learned + excluded.minutes_learned,
    lessons_completed = public.daily_activity.lessons_completed + 1,
    xp_earned = public.daily_activity.xp_earned + excluded.xp_earned;

  v_streak := greatest(1, public.compute_user_streak(v_uid, now()));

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

-- 6. Backfill existing profiles & leaderboard_entries to their true computed streaks
do $$
begin
  perform set_config('app.allow_stats_update', 'on', true);

  update public.profiles p
  set
    streak_days = public.compute_user_streak(p.id, now()),
    best_streak_days = greatest(
      case when public.compute_user_streak(p.id, now()) > 0 then coalesce(p.best_streak_days, 0) else coalesce(p.best_streak_days, 0) end,
      public.compute_user_streak(p.id, now())
    ),
    updated_at = now();

  update public.leaderboard_entries le
  set
    streak_days = public.compute_user_streak(le.user_id, now()),
    updated_at = now()
  where le.user_id is not null;
end;
$$;
