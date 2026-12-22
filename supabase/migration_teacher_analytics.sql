-- ============================================================================
-- Graph.rs(a) — Teacher Course Analytics RPC & Course-Scoped Exercise Time
-- Idempotent migration:
--   1. Adds time_spent_seconds on user_lesson_progress (active exercise time only)
--   2. Updates complete_lesson_secure() to record p_duration_seconds
--   3. Updates get_teacher_course_analytics(text) to measure ONLY active
--      exercise time spent inside THIS specific teacher course (no idle time,
--      no time from other courses)
-- ============================================================================

alter table public.user_lesson_progress
  add column if not exists time_spent_seconds integer not null default 0;

drop function if exists public.complete_lesson_secure(text, integer);
drop function if exists public.complete_lesson_secure(text, integer, integer);

create or replace function public.complete_lesson_secure(
  p_lesson_id text,
  p_score integer,
  p_duration_seconds integer default null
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
  v_duration_seconds integer := greatest(0, least(3600, coalesce(p_duration_seconds, 0)));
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

  insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at, time_spent_seconds)
  values (v_uid, p_lesson_id, 'completed', v_clamped_score, now(), v_duration_seconds)
  on conflict (user_id, lesson_id) do update set
    status = 'completed',
    score = greatest(public.user_lesson_progress.score, excluded.score),
    completed_at = excluded.completed_at,
    time_spent_seconds = coalesce(public.user_lesson_progress.time_spent_seconds, 0) + v_duration_seconds;

  insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
  values (
    v_uid,
    v_today,
    case when v_duration_seconds > 0 then greatest(1, round(v_duration_seconds / 60.0)::integer) else greatest(1, coalesce(v_lesson.duration_minutes, 5)) end,
    1,
    v_xp_delta
  )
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

grant execute on function public.complete_lesson_secure(text, integer, integer) to authenticated;

drop function if exists public.get_teacher_course_analytics(uuid);

create or replace function public.get_teacher_course_analytics(p_course_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_is_owner boolean := false;
  v_is_admin boolean := false;
  v_course_id_text text := trim(coalesce(p_course_id, ''));
  v_enrolled_count integer := 0;
  v_active_students_7d integer := 0;
  v_avg_seconds_7d integer := 0;
  v_avg_minutes_7d integer := 0;
  v_total_lessons integer := 0;
  v_avg_completion_pct numeric := 0;
  v_total_mistakes integer := 0;
  v_top_mistakes jsonb := '[]'::jsonb;
  v_hardest_lessons jsonb := '[]'::jsonb;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- Check ownership or admin role
  select exists (
    select 1
    from public.courses c
    where c.id::text = v_course_id_text
      and c.created_by = v_uid
  ) into v_is_owner;

  select coalesce(public.is_current_user_admin(), false) into v_is_admin;

  if not v_is_owner and not v_is_admin then
    raise exception 'FORBIDDEN';
  end if;

  -- Total lessons in this course
  select count(*)::integer
  into v_total_lessons
  from public.lessons l
  where l.course_id::text = v_course_id_text;

  -- Enrolled students: union of user_courses (if present) and profiles.active_course_id
  with enrolled as (
    select uc.user_id
    from public.user_courses uc
    where uc.course_id::text = v_course_id_text
    union
    select p.id as user_id
    from public.profiles p
    where p.active_course_id::text = v_course_id_text
  )
  select count(*)::integer
  into v_enrolled_count
  from enrolled;

  -- Active students (last 7 days) & avg ACTIVE EXERCISE time strictly inside THIS course's lessons
  with enrolled as (
    select uc.user_id
    from public.user_courses uc
    where uc.course_id::text = v_course_id_text
    union
    select p.id as user_id
    from public.profiles p
    where p.active_course_id::text = v_course_id_text
  ),
  course_lesson_ids as (
    select l.id from public.lessons l where l.course_id::text = v_course_id_text
  ),
  course_progress_7d as (
    select
      ulp.user_id,
      coalesce(sum(ulp.time_spent_seconds), 0) as seconds_7d,
      count(*) as completed_7d
    from public.user_lesson_progress ulp
    where ulp.lesson_id in (select id from course_lesson_ids)
      and ulp.completed_at >= (now() - interval '7 days')
    group by ulp.user_id
  ),
  course_mistakes_7d as (
    select
      em.user_id,
      count(*) as mistakes_7d
    from public.user_exercise_mistakes em
    where em.lesson_id in (select id from course_lesson_ids)
      and em.created_at >= (now() - interval '7 days')
    group by em.user_id
  ),
  per_student as (
    select
      e.user_id,
      coalesce(cp.seconds_7d, 0) as seconds_7d,
      case when coalesce(cp.completed_7d, 0) > 0 or coalesce(cm.mistakes_7d, 0) > 0 then 1 else 0 end as is_active
    from enrolled e
    left join course_progress_7d cp on cp.user_id = e.user_id
    left join course_mistakes_7d cm on cm.user_id = e.user_id
  )
  select
    coalesce(sum(is_active), 0)::integer,
    coalesce(round(avg(seconds_7d)), 0)::integer,
    coalesce(round(avg(seconds_7d) / 60.0), 0)::integer
  into v_active_students_7d, v_avg_seconds_7d, v_avg_minutes_7d
  from per_student;

  -- Average completion percentage across enrolled students
  if v_total_lessons > 0 and v_enrolled_count > 0 then
    with enrolled as (
      select uc.user_id
      from public.user_courses uc
      where uc.course_id::text = v_course_id_text
      union
      select p.id as user_id
      from public.profiles p
      where p.active_course_id::text = v_course_id_text
    ),
    completions_per_student as (
      select
        e.user_id,
        count(distinct ulp.lesson_id)::numeric as completed_count
      from enrolled e
      left join public.user_lesson_progress ulp
        on ulp.user_id = e.user_id
       and ulp.status = 'completed'
       and ulp.lesson_id in (
         select l.id from public.lessons l where l.course_id::text = v_course_id_text
       )
      group by e.user_id
    )
    select coalesce(round((avg(completed_count) / v_total_lessons::numeric) * 100), 0)
    into v_avg_completion_pct
    from completions_per_student;
  else
    v_avg_completion_pct := 0;
  end if;

  -- Total mistakes for lessons in this course
  select count(*)::integer
  into v_total_mistakes
  from public.user_exercise_mistakes m
  where m.course_id::text = v_course_id_text
     or m.lesson_id in (
       select l.id from public.lessons l where l.course_id::text = v_course_id_text
     );

  -- Top 6 recurring mistakes grouped by (lesson_title, question_prompt)
  with course_mistakes as (
    select
      coalesce(nullif(trim(m.lesson_title), ''), 'Lektion') as lesson_title,
      coalesce(nullif(trim(m.question_prompt), ''), 'Aufgabe') as question_prompt,
      coalesce(nullif(trim(m.selected_answer), ''), '') as selected_answer
    from public.user_exercise_mistakes m
    where m.course_id::text = v_course_id_text
       or m.lesson_id in (
         select l.id from public.lessons l where l.course_id::text = v_course_id_text
       )
  ),
  grouped as (
    select
      lesson_title,
      question_prompt,
      count(*)::integer as mistake_count
    from course_mistakes
    group by lesson_title, question_prompt
    order by mistake_count desc
    limit 6
  ),
  with_common as (
    select
      g.lesson_title,
      g.question_prompt,
      g.mistake_count,
      coalesce((
        select cm.selected_answer
        from course_mistakes cm
        where cm.lesson_title = g.lesson_title
          and cm.question_prompt = g.question_prompt
          and cm.selected_answer <> ''
        group by cm.selected_answer
        order by count(*) desc
        limit 1
      ), '') as common_wrong_answer
    from grouped g
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'lesson_title', lesson_title,
      'question_prompt', question_prompt,
      'mistake_count', mistake_count,
      'common_wrong_answer', common_wrong_answer
    )
    order by mistake_count desc
  ), '[]'::jsonb)
  into v_top_mistakes
  from with_common;

  -- Top 6 hardest lessons ordered by mistake count desc, avg_score asc
  with lesson_stats as (
    select
      l.id as lesson_id,
      l.title as lesson_title,
      coalesce((
        select count(distinct ulp.user_id)::integer
        from public.user_lesson_progress ulp
        where ulp.lesson_id = l.id
          and ulp.status = 'completed'
      ), 0) as completions,
      coalesce((
        select round(avg(ulp.score))::integer
        from public.user_lesson_progress ulp
        where ulp.lesson_id = l.id
          and ulp.status = 'completed'
      ), 0) as avg_score,
      coalesce((
        select count(*)::integer
        from public.user_exercise_mistakes m
        where m.lesson_id = l.id
      ), 0) as mistake_count
    from public.lessons l
    where l.course_id::text = v_course_id_text
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'lesson_id', lesson_id,
      'lesson_title', lesson_title,
      'completions', completions,
      'avg_score', avg_score,
      'mistake_count', mistake_count
    )
    order by mistake_count desc, avg_score asc
  ), '[]'::jsonb)
  into v_hardest_lessons
  from (
    select *
    from lesson_stats
    order by mistake_count desc, avg_score asc
    limit 6
  ) t;

  return jsonb_build_object(
    'course_id', v_course_id_text,
    'enrolled_count', v_enrolled_count,
    'active_students_7d', v_active_students_7d,
    'avg_seconds_7d', v_avg_seconds_7d,
    'avg_minutes_7d', v_avg_minutes_7d,
    'avg_completion_pct', v_avg_completion_pct::integer,
    'total_mistakes', v_total_mistakes,
    'top_mistakes', v_top_mistakes,
    'hardest_lessons', v_hardest_lessons
  );
end;
$$;

grant execute on function public.get_teacher_course_analytics(text) to authenticated;
