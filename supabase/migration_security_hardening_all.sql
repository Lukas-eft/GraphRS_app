-- ============================================================================
-- Graph.rs(a) — Consolidated Security & Integrity Hardening Migration
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Covers Audit Items: S1, S2, S3, S4, S6, S7, S8, S9, E2, E3, E8
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- ============================================================================
-- S1: Make pi-chat-images bucket PRIVATE + strict owner-only active-account RLS
-- ============================================================================
update storage.buckets
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'pi-chat-images';

drop policy if exists "pi_chat_images_public_read" on storage.objects;
drop policy if exists "pi_chat_images_auth_select" on storage.objects;
create policy "pi_chat_images_auth_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'pi-chat-images'
    and public.is_active_account()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "pi_chat_images_auth_insert" on storage.objects;
create policy "pi_chat_images_auth_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pi-chat-images'
    and public.is_active_account()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "pi_chat_images_auth_delete" on storage.objects;
create policy "pi_chat_images_auth_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pi-chat-images'
    and public.is_active_account()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Prevent direct client tampering with image_url on pi_chat_messages (use RPC / Edge Function)
revoke update (image_url) on public.pi_chat_messages from authenticated;

-- ============================================================================
-- S2: Enforce profiles.is_banned in admin/teacher helpers & all user RPCs
-- ============================================================================
create or replace function public.is_current_user_admin()
returns boolean
language sql
security definer
stable
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = auth.uid()
      and p.is_admin = true
      and coalesce(p.is_banned, false) = false
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

create or replace function public.is_current_user_teacher()
returns boolean
language sql
security definer
stable
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id = auth.uid()
      and p.is_teacher = true
      and coalesce(p.is_banned, false) = false
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

create or replace function public.submit_user_report(
  p_reported_user_id uuid,
  p_reason text,
  p_details text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
  v_details text := nullif(trim(coalesce(p_details, '')), '');
  v_recent_exists boolean := false;
  v_id uuid;
begin
  if v_caller is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED';
  end if;

  if p_reported_user_id is null then
    raise exception 'TARGET_REQUIRED';
  end if;

  if p_reported_user_id = v_caller then
    raise exception 'CANNOT_REPORT_SELF';
  end if;

  if length(v_reason) < 2 then
    raise exception 'REASON_REQUIRED';
  end if;

  select exists(
    select 1
      from public.user_reports
     where reporter_user_id = v_caller
       and reported_user_id = p_reported_user_id
       and status = 'open'
       and created_at > now() - interval '24 hours'
  ) into v_recent_exists;

  if v_recent_exists then
    raise exception 'ALREADY_REPORTED';
  end if;

  insert into public.user_reports (reported_user_id, reporter_user_id, reason, details)
  values (p_reported_user_id, v_caller, left(v_reason, 120), left(v_details, 500))
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.submit_user_report(uuid, text, text) from public, anon;
grant execute on function public.submit_user_report(uuid, text, text) to authenticated;

create or replace function public.acknowledge_user_warning(
  p_warning_id uuid
)
returns jsonb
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

  update public.user_warnings
     set acknowledged_at = now()
   where id = p_warning_id
     and user_id = v_uid
     and acknowledged_at is null;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.acknowledge_user_warning(uuid) from public, anon;
grant execute on function public.acknowledge_user_warning(uuid) to authenticated;

-- S2 + S9: Require active caller, hide banned profiles, omit is_developer flag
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
  if v_caller is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED';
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
    p.created_at
  into v_profile
  from public.profiles p
  where p.id = p_user_id
    and coalesce(p.is_banned, false) = false;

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
    'is_developer', false,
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

create or replace function public.process_league_week_rollover()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start date := public.current_league_week_start(now());
  v_last_friday date := v_week_start - 1;
  v_prev_week_start date := v_week_start - 7;
  v_promoted integer := 0;
begin
  if auth.uid() is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED';
  end if;

  perform pg_advisory_xact_lock(hashtext('graphrs_league_rollover'));

  if exists (
    select 1 from public.league_rollover_state where week_end_friday = v_last_friday
  ) then
    return jsonb_build_object(
      'processed', false,
      'last_friday', v_last_friday
    );
  end if;

  perform set_config('app.allow_stats_update', 'on', true);

  with ended_week_xp as (
    select
      le.id,
      le.user_id,
      le.league_tier,
      le.updated_at,
      greatest(
        coalesce((
          select sum(da.xp_earned)
          from public.daily_activity da
          where da.user_id = le.user_id
            and da.activity_date between v_prev_week_start and v_last_friday
        ), 0),
        case
          when (le.updated_at at time zone 'Europe/Berlin')::date <= v_last_friday
            then coalesce(le.weekly_xp, 0)
          else 0
        end
      ) as week_xp
    from public.leaderboard_entries le
    join public.profiles p on p.id = le.user_id
    where le.user_id is not null
      and coalesce(p.is_banned, false) = false
  ),
  ranked as (
    select
      id,
      league_tier,
      row_number() over (
        partition by league_tier
        order by week_xp desc, updated_at asc
      ) as rn
    from ended_week_xp
    where week_xp > 0
      and league_tier between 1 and 4
  ),
  promoted as (
    update public.leaderboard_entries le
       set league_tier = least(5, le.league_tier + 1),
           trend = 'up',
           last_promoted_week = v_week_start,
           last_promoted_tier = least(5, le.league_tier + 1),
           updated_at = now()
      from ranked r
     where le.id = r.id
       and r.rn <= 3
     returning le.id
  )
  select count(*) into v_promoted from promoted;

  update public.leaderboard_entries le
     set weekly_xp = coalesce((
           select sum(da.xp_earned)
           from public.daily_activity da
           where da.user_id = le.user_id
             and da.activity_date >= v_week_start
         ), 0),
         trend = case when le.last_promoted_week = v_week_start then 'up' else 'same' end,
         updated_at = now()
   where le.user_id is not null
     and exists (
       select 1
       from public.profiles p
       where p.id = le.user_id
         and coalesce(p.is_banned, false) = false
     );

  update public.profiles p
     set weekly_xp = coalesce((
           select sum(da.xp_earned)
           from public.daily_activity da
           where da.user_id = p.id
             and da.activity_date >= v_week_start
         ), 0),
         updated_at = now()
   where p.id is not null
     and coalesce(p.is_banned, false) = false;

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

revoke all on function public.process_league_week_rollover() from public, anon;
grant execute on function public.process_league_week_rollover() to authenticated;

-- ============================================================================
-- S3 & E8: Harden complete_lesson_secure() & skip_to_section_secure()
--          (course access check + anti-bot cooldown + league week + 2x XP + freezes)
-- ============================================================================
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
  v_course public.courses%rowtype;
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

  select * into v_course from public.courses where id = v_lesson.course_id;
  if not found then
    raise exception 'Kurs nicht gefunden.';
  end if;

  -- Enforce course access for private teacher courses
  if coalesce(v_course.is_teacher_course, false) = true then
    if v_course.created_by is distinct from v_uid
       and not public.is_current_user_admin()
       and not exists (
         select 1 from public.user_courses uc
         where uc.user_id = v_uid and uc.course_id = v_course.id
       ) then
      raise exception 'COURSE_ACCESS_DENIED: Kein Zugriff auf diesen Kurs.';
    end if;
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'ACCOUNT_REVOKED: Profil existiert nicht mehr.';
  end if;

  select status into v_existing_status
  from public.user_lesson_progress
  where user_id = v_uid and lesson_id = p_lesson_id;

  v_already_completed := (v_existing_status = 'completed');

  -- Anti-bot cooldown: prevent bulk-completing different lessons in seconds
  if not v_already_completed then
    if exists (
      select 1
      from public.user_lesson_progress ulp
      where ulp.user_id = v_uid
        and ulp.lesson_id <> p_lesson_id
        and ulp.completed_at > now() - interval '8 seconds'
    ) then
      raise exception 'RATE_LIMITED: Bitte warte kurz vor der nächsten Lektion.';
    end if;
  end if;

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

create or replace function public.skip_to_section_secure(
  p_course_id text,
  p_target_section_index integer,
  p_score integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_course public.courses%rowtype;
  v_profile public.profiles%rowtype;
  v_clamped_score integer := greatest(0, least(100, coalesce(p_score, 0)));
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_week_start date := public.current_league_week_start(now());
  v_is_double_xp boolean := public.is_double_xp_day(now());
  v_streak integer := 0;
  v_freezes integer := 0;
  v_weekly_xp integer := 0;
  v_week_minutes integer := 0;
  v_xp_reward integer := 50;
  v_unlocked_ids text[];
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED: Nicht authentifiziert oder Konto entfernt.';
  end if;

  if coalesce(p_target_section_index, 0) <= 1 then
    raise exception 'INVALID_SECTION: Ziel-Kapitel muss größer als 1 sein.';
  end if;

  if v_clamped_score < 70 then
    raise exception 'TEST_NOT_PASSED: Mindestens 70 Prozent erforderlich.';
  end if;

  select * into v_course from public.courses where id = p_course_id;
  if not found then
    raise exception 'COURSE_NOT_FOUND: Kurs existiert nicht.';
  end if;

  if coalesce(v_course.is_teacher_course, false) = true then
    if v_course.created_by is distinct from v_uid
       and not public.is_current_user_admin()
       and not exists (
         select 1 from public.user_courses uc
         where uc.user_id = v_uid and uc.course_id = v_course.id
       ) then
      raise exception 'COURSE_ACCESS_DENIED: Kein Zugriff auf diesen Kurs.';
    end if;
  end if;

  -- Anti-bot cooldown for skip tests
  if exists (
    select 1
    from public.user_lesson_progress ulp
    where ulp.user_id = v_uid
      and ulp.completed_at > now() - interval '10 seconds'
  ) then
    raise exception 'RATE_LIMITED: Bitte warte kurz vor dem nächsten Test.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'ACCOUNT_REVOKED: Profil existiert nicht mehr.';
  end if;

  if not exists (
    select 1
    from public.lessons
    where course_id = p_course_id
      and coalesce(section_index, 1) >= p_target_section_index
  ) then
    raise exception 'SECTION_NOT_FOUND: Ziel-Kapitel existiert nicht in diesem Kurs.';
  end if;

  select coalesce(array_agg(l.id order by coalesce(l.section_index, 1), l.sort_order), array[]::text[])
  into v_unlocked_ids
  from public.lessons l
  left join public.user_lesson_progress ulp
    on ulp.user_id = v_uid and ulp.lesson_id = l.id
  where l.course_id = p_course_id
    and coalesce(l.section_index, 1) < p_target_section_index
    and coalesce(ulp.status, '') <> 'completed';

  if coalesce(array_length(v_unlocked_ids, 1), 0) = 0 then
    return jsonb_build_object(
      'ok', true,
      'already_unlocked', true,
      'unlocked_lesson_ids', array[]::text[],
      'xp_reward', 0,
      'double_xp', v_is_double_xp,
      'streak_days', v_profile.streak_days,
      'weekly_xp', v_profile.weekly_xp,
      'total_xp', v_profile.total_xp
    );
  end if;

  v_xp_reward := 50 * (case when v_is_double_xp then 2 else 1 end);

  insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at)
  select v_uid, unnest(v_unlocked_ids), 'completed', v_clamped_score, now()
  on conflict (user_id, lesson_id) do update set
    status = 'completed',
    score = greatest(public.user_lesson_progress.score, excluded.score),
    completed_at = excluded.completed_at;

  insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
  values (v_uid, v_today, 10, 1, v_xp_reward)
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
    total_xp = total_xp + v_xp_reward,
    total_minutes_week = v_week_minutes,
    streak_days = v_streak,
    streak_freezes = v_freezes,
    best_streak_days = greatest(coalesce(best_streak_days, 0), v_streak),
    updated_at = now()
  where id = v_uid;

  update public.leaderboard_entries
  set
    weekly_xp = v_weekly_xp,
    streak_days = v_streak,
    updated_at = now()
  where user_id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'already_unlocked', false,
    'unlocked_lesson_ids', v_unlocked_ids,
    'xp_reward', v_xp_reward,
    'double_xp', v_is_double_xp,
    'streak_days', v_streak,
    'weekly_xp', v_weekly_xp,
    'total_xp', v_profile.total_xp + v_xp_reward
  );
end;
$$;

grant execute on function public.skip_to_section_secure(text, integer, integer) to authenticated;

-- ============================================================================
-- S4: Cap user_exercise_mistakes field lengths to mitigate prompt injection
-- ============================================================================
do $$
begin
  if to_regclass('public.user_exercise_mistakes') is not null then
    update public.user_exercise_mistakes
    set
      question_prompt = left(coalesce(question_prompt, ''), 400),
      selected_answer = left(coalesce(selected_answer, ''), 200),
      correct_answer = left(coalesce(correct_answer, ''), 200),
      lesson_title = left(coalesce(lesson_title, ''), 160)
    where char_length(coalesce(question_prompt, '')) > 400
       or char_length(coalesce(selected_answer, '')) > 200
       or char_length(coalesce(correct_answer, '')) > 200
       or char_length(coalesce(lesson_title, '')) > 160;

    if not exists (
      select 1 from pg_constraint where conname = 'user_exercise_mistakes_len_chk'
    ) then
      alter table public.user_exercise_mistakes
        add constraint user_exercise_mistakes_len_chk check (
          char_length(coalesce(question_prompt, '')) <= 400
          and char_length(coalesce(selected_answer, '')) <= 200
          and char_length(coalesce(correct_answer, '')) <= 200
          and char_length(coalesce(lesson_title, '')) <= 160
        );
    end if;
  end if;
end;
$$;

-- ============================================================================
-- S6: Protect streak_freezes in protect_profile_stats() trigger
-- ============================================================================
create or replace function public.protect_profile_stats()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_setting('app.allow_stats_update', true) is distinct from 'on'
     and current_user in ('authenticated', 'anon') then
    new.weekly_xp := old.weekly_xp;
    new.total_xp := old.total_xp;
    new.total_minutes_week := old.total_minutes_week;
    new.streak_days := old.streak_days;
    new.best_streak_days := old.best_streak_days;
    new.streak_freezes := old.streak_freezes;
  end if;
  return new;
end;
$$;

-- ============================================================================
-- S7: Enforce unique lower(username) + collision-free handle_new_auth_user()
--     + admin_add_user_to_course_by_id()
-- ============================================================================
do $$
declare
  r record;
  v_suffix integer;
  v_candidate text;
begin
  perform set_config('app.allow_stats_update', 'on', true);
  perform set_config('app.allow_role_update', 'on', true);

  for r in (
    select id, username
    from (
      select
        id,
        username,
        row_number() over (partition by lower(username) order by created_at asc, id asc) as rn
      from public.profiles
      where coalesce(username, '') <> ''
    ) sub
    where rn > 1
  ) loop
    v_suffix := 2;
    loop
      v_candidate := left(r.username, 32) || '_' || v_suffix::text;
      exit when not exists (
        select 1 from public.profiles where lower(username) = lower(v_candidate)
      );
      v_suffix := v_suffix + 1;
    end loop;

    update public.profiles
       set username = v_candidate
     where id = r.id;
  end loop;
end;
$$;

create unique index if not exists profiles_username_lower_uniq
  on public.profiles (lower(username))
  where coalesce(username, '') <> '';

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
  v_base_username text;
  v_username text;
  v_suffix integer := 0;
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
  v_full_name := left(coalesce(
    nullif(trim(v_meta->>'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Lernender'
  ), 80);

  v_words := regexp_split_to_array(v_full_name, '\s+');
  if array_length(v_words, 1) >= 2 then
    v_initials := upper(left(v_words[1], 1) || left(v_words[array_length(v_words, 1)], 1));
  else
    v_initials := upper(left(v_full_name, 2));
  end if;
  v_initials := coalesce(nullif(v_initials, ''), 'DU');

  v_base_username := lower(coalesce(v_words[1], 'lerner'));
  v_base_username := replace(replace(replace(replace(v_base_username, 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss');
  v_base_username := regexp_replace(v_base_username, '[^a-z0-9_]', '', 'g');
  v_base_username := left(coalesce(nullif(v_base_username, ''), 'lerner'), 30);

  v_username := v_base_username;
  while exists (select 1 from public.profiles where lower(username) = lower(v_username)) loop
    v_suffix := v_suffix + 1;
    v_username := v_base_username || '_' || substr(replace(new.id::text, '-', ''), 1, 4) ||
      case when v_suffix > 1 then v_suffix::text else '' end;
  end loop;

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
    coalesce(nullif(v_words[1], ''), v_full_name),
    v_initials,
    1, 0, 'same', 1,
    v_school, v_grade, now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create or replace function public.admin_add_user_to_course_by_id(
  p_course_id text,
  p_user_id uuid,
  p_can_leave boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_can_leave boolean := coalesce(p_can_leave, true);
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  if p_user_id is null then
    raise exception 'USER_NOT_FOUND';
  end if;

  if not exists (select 1 from public.courses where id = p_course_id) then
    raise exception 'COURSE_NOT_FOUND';
  end if;

  select * into v_profile from public.profiles where id = p_user_id;
  if not found then
    raise exception 'USER_NOT_FOUND';
  end if;

  insert into public.user_courses (user_id, course_id, can_leave)
  values (v_profile.id, p_course_id, v_can_leave)
  on conflict (user_id, course_id)
  do update set can_leave = excluded.can_leave;

  return jsonb_build_object(
    'ok', true,
    'user_id', v_profile.id,
    'username', v_profile.username,
    'full_name', v_profile.full_name,
    'can_leave', v_can_leave
  );
end;
$$;

revoke all on function public.admin_add_user_to_course_by_id(text, uuid, boolean) from public, anon;
grant execute on function public.admin_add_user_to_course_by_id(text, uuid, boolean) to authenticated;

-- ============================================================================
-- S8: DB CHECK constraints for profiles & leaderboard_entries
-- ============================================================================
do $$
begin
  perform set_config('app.allow_stats_update', 'on', true);
  perform set_config('app.allow_role_update', 'on', true);

  update public.profiles
  set
    full_name = left(coalesce(full_name, ''), 80),
    username = left(coalesce(username, ''), 40),
    avatar_url = case
      when avatar_url is null or avatar_url = '' or avatar_url ~* '^https://' then avatar_url
      else null
    end
  where char_length(coalesce(full_name, '')) > 80
     or char_length(coalesce(username, '')) > 40
     or (avatar_url is not null and avatar_url <> '' and avatar_url !~* '^https://');

  if not exists (select 1 from pg_constraint where conname = 'profiles_field_safety_chk') then
    alter table public.profiles
      add constraint profiles_field_safety_chk check (
        char_length(coalesce(full_name, '')) <= 80
        and char_length(coalesce(username, '')) <= 40
        and (avatar_url is null or avatar_url = '' or avatar_url ~* '^https://')
      );
  end if;

  update public.leaderboard_entries
  set display_name = left(coalesce(display_name, ''), 80)
  where char_length(coalesce(display_name, '')) > 80;

  if not exists (select 1 from pg_constraint where conname = 'leaderboard_display_name_len_chk') then
    alter table public.leaderboard_entries
      add constraint leaderboard_display_name_len_chk check (
        char_length(coalesce(display_name, '')) <= 80
      );
  end if;
end;
$$;

-- ============================================================================
-- S9: Rate-limit join_course_by_code_secure() + filter banned users in leaderboard RLS
-- ============================================================================
create table if not exists public.course_code_join_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  attempted_at timestamptz not null default now()
);

create index if not exists course_code_join_attempts_user_time_idx
  on public.course_code_join_attempts (user_id, attempted_at desc);

alter table public.course_code_join_attempts enable row level security;
revoke all on public.course_code_join_attempts from authenticated, anon;

create or replace function public.join_course_by_code_secure(p_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(trim(coalesce(p_code, '')), '[^A-Z0-9-]', '', 'g'));
  v_course_id text;
  v_recent_attempts integer := 0;
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED';
  end if;

  perform pg_advisory_xact_lock(hashtext('course_code_join:' || v_uid::text));

  delete from public.course_code_join_attempts
  where user_id = v_uid
    and attempted_at < now() - interval '15 minutes';

  select count(*)::integer into v_recent_attempts
  from public.course_code_join_attempts
  where user_id = v_uid
    and attempted_at >= now() - interval '15 minutes';

  if v_recent_attempts >= 10 then
    raise exception 'RATE_LIMITED';
  end if;

  insert into public.course_code_join_attempts (user_id) values (v_uid);

  if length(regexp_replace(v_code, '-', '', 'g')) < 4 then
    raise exception 'COURSE_NOT_FOUND';
  end if;

  select id into v_course_id
  from public.courses
  where upper(coalesce(code, '')) = v_code
     or regexp_replace(upper(coalesce(code, '')), '-', '', 'g') = regexp_replace(v_code, '-', '', 'g')
  limit 1;

  if v_course_id is null then
    raise exception 'COURSE_NOT_FOUND';
  end if;

  insert into public.user_courses (user_id, course_id)
  values (v_uid, v_course_id)
  on conflict (user_id, course_id) do nothing;

  update public.profiles
  set active_course_id = v_course_id, updated_at = now()
  where id = v_uid;

  return v_course_id;
end;
$$;

grant execute on function public.join_course_by_code_secure(text) to authenticated;

drop policy if exists "leaderboard_select_authenticated" on public.leaderboard_entries;
create policy "leaderboard_select_authenticated" on public.leaderboard_entries
  for select to authenticated
  using (
    public.is_active_account()
    and (
      user_id is null
      or exists (
        select 1 from public.profiles p
        where p.id = leaderboard_entries.user_id
          and coalesce(p.is_banned, false) = false
      )
    )
  );

-- ============================================================================
-- E2 & E8: Complete cleanup_deleted_profile_data() & resilient delete_own_account_secure()
-- ============================================================================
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
  delete from public.course_code_join_attempts where user_id = old.id;
  if to_regclass('public.teacher_requests') is not null then
    delete from public.teacher_requests where user_id = old.id;
  end if;
  if to_regclass('public.user_warnings') is not null then
    delete from public.user_warnings where user_id = old.id;
  end if;
  if to_regclass('public.user_reports') is not null then
    delete from public.user_reports where reported_user_id = old.id or reporter_user_id = old.id;
  end if;
  return old;
end;
$$;

create or replace function public.delete_own_account_secure()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, storage
as $$
declare
  v_uid uuid := auth.uid();
  v_auth_deleted boolean := false;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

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
  if to_regclass('public.course_code_join_attempts') is not null then
    delete from public.course_code_join_attempts where user_id = v_uid;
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
  if to_regclass('public.user_warnings') is not null then
    delete from public.user_warnings where user_id = v_uid;
  end if;
  if to_regclass('public.user_reports') is not null then
    delete from public.user_reports where reported_user_id = v_uid or reporter_user_id = v_uid;
  end if;

  delete from public.courses
  where is_teacher_course = true
    and created_by = v_uid;

  delete from public.profiles where id = v_uid;

  -- Clean up any remaining storage objects owned by this user so auth.users deletion never fails on FK
  begin
    delete from storage.objects where owner = v_uid;
  exception when others then
    null;
  end;

  begin
    delete from auth.users where id = v_uid;
    v_auth_deleted := true;
  exception when others then
    v_auth_deleted := false;
  end;

  return jsonb_build_object(
    'ok', true,
    'deleted_user_id', v_uid,
    'auth_deleted', v_auth_deleted
  );
end;
$$;

revoke all on function public.delete_own_account_secure() from public;
grant execute on function public.delete_own_account_secure() to authenticated;

-- ============================================================================
-- E3: Fix attach_pi_messages_to_session() image overwrite race & validate path
-- ============================================================================
create or replace function public.attach_pi_messages_to_session(
  p_session_id uuid,
  p_message_ids uuid[],
  p_title text default null,
  p_user_image_url text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_img text := nullif(trim(coalesce(p_user_image_url, '')), '');
  v_target_msg_id uuid;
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

  if v_img is not null then
    -- Validate image path/URL belongs strictly to caller's own folder (no traversal / IDOR)
    if v_img like '%..%'
       or (
         v_img not like (v_uid::text || '/%')
         and v_img not like ('%/pi-chat-images/' || v_uid::text || '/%')
       ) then
      raise exception 'INVALID_IMAGE_PATH';
    end if;

    if coalesce(array_length(p_message_ids, 1), 0) > 0 then
      update public.pi_chat_messages
      set image_url = v_img
      where user_id = v_uid
        and role = 'user'
        and id = any(p_message_ids);
    else
      -- Only attach to the single latest user message in this session that doesn't already have an image
      select id into v_target_msg_id
      from public.pi_chat_messages
      where user_id = v_uid
        and session_id = p_session_id
        and role = 'user'
        and image_url is null
        and created_at >= now() - interval '2 minutes'
      order by created_at desc
      limit 1;

      if v_target_msg_id is not null then
        update public.pi_chat_messages
        set image_url = v_img
        where id = v_target_msg_id;
      end if;
    end if;
  end if;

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

grant execute on function public.attach_pi_messages_to_session(uuid, uuid[], text, text) to authenticated;

-- Helper RPC to clear image_url on own pi_chat_messages (since direct UPDATE(image_url) is revoked)
create or replace function public.clear_pi_chat_message_image(p_message_id uuid)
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

  update public.pi_chat_messages
  set image_url = null
  where id = p_message_id
    and user_id = v_uid;
end;
$$;

revoke all on function public.clear_pi_chat_message_image(uuid) from public, anon;
grant execute on function public.clear_pi_chat_message_image(uuid) to authenticated;
