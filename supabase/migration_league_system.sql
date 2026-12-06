-- ============================================================================
-- Graph.rs(a) — League System: Start in Tier 1 & Automatic Friday Top-3 Promotion
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
--
-- Behavior:
--   1. Every new user always starts in the lowest league (league_tier = 1).
--   2. Existing users previously defaulted to tier 4 are normalized to tier 1.
--   3. Each league week runs Saturday 00:00 -> Friday 23:59:59 (Europe/Berlin).
--   4. After Friday ends, `process_league_week_rollover()` atomically promotes
--      the Top 3 (with weekly_xp > 0) of each tier 1..4 to tier + 1 (max 5),
--      and resets weekly_xp for the new Saturday-Friday week.
-- ============================================================================

-- 1. Default league_tier = 1 on leaderboard_entries & normalize existing rows
alter table public.leaderboard_entries
  alter column league_tier set default 1;

update public.leaderboard_entries
set league_tier = 1, updated_at = now()
where league_tier is null or league_tier = 4;

-- 2. Helper: start date (Saturday) of the current Saturday->Friday league week in Europe/Berlin
create or replace function public.current_league_week_start(p_now timestamptz default now())
returns date
language sql
stable
set search_path = public
as $$
  with local_d as (
    select (p_now at time zone 'Europe/Berlin')::date as d
  )
  select d - ((extract(dow from d)::int + 1) % 7)
  from local_d;
$$;

-- 3. Track processed Friday rollovers so each week is promoted exactly once
create table if not exists public.league_rollover_state (
  week_end_friday date primary key,
  processed_at timestamptz not null default now(),
  promoted_count integer not null default 0
);

alter table public.league_rollover_state enable row level security;

drop policy if exists "league_rollover_select_auth" on public.league_rollover_state;
create policy "league_rollover_select_auth" on public.league_rollover_state
  for select to authenticated
  using (true);

-- Mark the previous Friday as already settled so the first promotion happens at the end of THIS Friday
insert into public.league_rollover_state (week_end_friday, promoted_count)
values (public.current_league_week_start(now()) - 1, 0)
on conflict (week_end_friday) do nothing;

-- 4. Update handle_new_auth_user() so new accounts ALWAYS start in league_tier = 1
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
    1, 1, 0, 0, 0,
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
    1, 0, 'same', 1,
    v_school, v_grade, now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- 5. Update complete_lesson_secure() to use Saturday->Friday league week & default league_tier = 1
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
  v_clamped_score integer := greatest(0, least(100, coalesce(p_score, 0)));
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_week_start date := public.current_league_week_start(now());
  v_cursor date := (now() at time zone 'Europe/Berlin')::date;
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

  if v_existing_status = 'completed' then
    return jsonb_build_object(
      'already_completed', true,
      'xp_reward', 0,
      'streak_days', v_profile.streak_days,
      'weekly_xp', v_profile.weekly_xp
    );
  end if;

  insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at)
  values (v_uid, p_lesson_id, 'completed', v_clamped_score, now())
  on conflict (user_id, lesson_id) do update set
    status = 'completed',
    score = excluded.score,
    completed_at = excluded.completed_at;

  insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
  values (v_uid, v_today, v_lesson.duration_minutes, 1, v_lesson.xp_reward)
  on conflict (user_id, activity_date) do update set
    minutes_learned = public.daily_activity.minutes_learned + excluded.minutes_learned,
    lessons_completed = public.daily_activity.lessons_completed + 1,
    xp_earned = public.daily_activity.xp_earned + excluded.xp_earned;

  v_streak := 0;
  loop
    exit when not exists (
      select 1 from public.daily_activity
      where user_id = v_uid
        and activity_date = v_cursor
        and (lessons_completed > 0 or minutes_learned > 0)
    );
    v_streak := v_streak + 1;
    v_cursor := v_cursor - 1;
  end loop;
  v_streak := greatest(1, v_streak);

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
    total_xp = total_xp + v_lesson.xp_reward,
    total_minutes_week = v_week_minutes,
    streak_days = v_streak,
    best_streak_days = greatest(best_streak_days, v_streak),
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
    trend = 'up',
    school_type = excluded.school_type,
    grade_level = excluded.grade_level,
    updated_at = now();

  return jsonb_build_object(
    'already_completed', false,
    'xp_reward', v_lesson.xp_reward,
    'streak_days', v_streak,
    'weekly_xp', v_weekly_xp
  );
end;
$$;

-- 6. Automatic Friday End-of-Week Top-3 Promotion RPC (idempotent + advisory locked)
create or replace function public.process_league_week_rollover()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start date := public.current_league_week_start(now());
  v_last_friday date := v_week_start - 1;
  v_promoted integer := 0;
begin
  -- Serialize concurrent callers
  perform pg_advisory_xact_lock(hashtext('graphrs_league_rollover'));

  -- Already processed for the most recently ended Friday?
  if exists (
    select 1 from public.league_rollover_state where week_end_friday = v_last_friday
  ) then
    return jsonb_build_object(
      'processed', false,
      'last_friday', v_last_friday
    );
  end if;

  perform set_config('app.allow_stats_update', 'on', true);

  -- Promote Top 3 (with weekly_xp > 0) in each league tier 1..4 to the next tier (max 5)
  with ranked as (
    select
      id,
      league_tier,
      row_number() over (
        partition by league_tier
        order by weekly_xp desc, updated_at asc
      ) as rn
    from public.leaderboard_entries
    where user_id is not null
      and weekly_xp > 0
      and league_tier between 1 and 4
  ),
  promoted as (
    update public.leaderboard_entries le
    set
      league_tier = least(5, le.league_tier + 1),
      trend = 'up',
      updated_at = now()
    from ranked r
    where le.id = r.id
      and r.rn <= 3
    returning le.id
  )
  select count(*) into v_promoted from promoted;

  -- Reset weekly_xp for the new Saturday->Friday league week (preserving any XP already earned since v_week_start)
  update public.leaderboard_entries le
  set
    weekly_xp = coalesce((
      select sum(da.xp_earned)
      from public.daily_activity da
      where da.user_id = le.user_id
        and da.activity_date >= v_week_start
    ), 0),
    trend = case when le.trend = 'up' then 'up' else 'same' end,
    updated_at = now()
  where le.user_id is not null;

  update public.profiles p
  set
    weekly_xp = coalesce((
      select sum(da.xp_earned)
      from public.daily_activity da
      where da.user_id = p.id
        and da.activity_date >= v_week_start
    ), 0),
    updated_at = now();

  insert into public.league_rollover_state (week_end_friday, promoted_count)
  values (v_last_friday, v_promoted)
  on conflict (week_end_friday) do nothing;

  return jsonb_build_object(
    'processed', true,
    'last_friday', v_last_friday,
    'promoted_count', v_promoted
  );
end;
$$;

grant execute on function public.process_league_week_rollover() to authenticated;

-- 7. Index for fast per-league ranking queries
create index if not exists idx_leaderboard_tier_xp
  on public.leaderboard_entries (league_tier, weekly_xp desc)
  where user_id is not null;
