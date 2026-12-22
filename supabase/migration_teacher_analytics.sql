-- ============================================================================
-- Graph.rs(a) — Teacher Course Analytics RPC Migration
-- Idempotent migration defining public.get_teacher_course_analytics(text)
-- ============================================================================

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

  -- Active students (last 7 days) & avg study minutes (last 7 days)
  with enrolled as (
    select uc.user_id
    from public.user_courses uc
    where uc.course_id::text = v_course_id_text
    union
    select p.id as user_id
    from public.profiles p
    where p.active_course_id::text = v_course_id_text
  ),
  activity_7d as (
    select
      e.user_id,
      coalesce(sum(da.minutes_learned), 0) as minutes_7d,
      case when count(da.activity_date) > 0 then 1 else 0 end as is_active
    from enrolled e
    left join public.daily_activity da
      on da.user_id = e.user_id
     and da.activity_date >= (current_date - interval '6 days')
    group by e.user_id
  )
  select
    coalesce(sum(is_active), 0)::integer,
    coalesce(round(avg(minutes_7d)), 0)::integer
  into v_active_students_7d, v_avg_minutes_7d
  from activity_7d;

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
    'avg_minutes_7d', v_avg_minutes_7d,
    'avg_completion_pct', v_avg_completion_pct::integer,
    'total_mistakes', v_total_mistakes,
    'top_mistakes', v_top_mistakes,
    'hardest_lessons', v_hardest_lessons
  );
end;
$$;

grant execute on function public.get_teacher_course_analytics(text) to authenticated;
