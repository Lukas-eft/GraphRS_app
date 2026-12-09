-- ============================================================================
-- Graph.rs(a) — Chapter Placement / Skip Test RPC
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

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
  v_profile public.profiles%rowtype;
  v_clamped_score integer := greatest(0, least(100, coalesce(p_score, 0)));
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_streak integer := 0;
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

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'ACCOUNT_REVOKED: Profil existiert nicht mehr.';
  end if;

  -- Verify target section exists in this course
  if not exists (
    select 1
    from public.lessons
    where course_id = p_course_id
      and coalesce(section_index, 1) >= p_target_section_index
  ) then
    raise exception 'SECTION_NOT_FOUND: Ziel-Kapitel existiert nicht in diesem Kurs.';
  end if;

  -- Collect all incomplete lessons strictly before target_section_index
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
      'streak_days', v_profile.streak_days,
      'weekly_xp', v_profile.weekly_xp,
      'total_xp', v_profile.total_xp
    );
  end if;

  -- Mark all prior lessons as completed so the target chapter is immediately unlocked
  insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at)
  select v_uid, unnest(v_unlocked_ids), 'completed', v_clamped_score, now()
  on conflict (user_id, lesson_id) do update set
    status = 'completed',
    score = greatest(public.user_lesson_progress.score, excluded.score),
    completed_at = excluded.completed_at;

  -- Award fair flat test XP + daily activity credit (prevents XP farming via skipping)
  insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
  values (v_uid, v_today, 10, 1, v_xp_reward)
  on conflict (user_id, activity_date) do update set
    minutes_learned = public.daily_activity.minutes_learned + excluded.minutes_learned,
    lessons_completed = public.daily_activity.lessons_completed + 1,
    xp_earned = public.daily_activity.xp_earned + excluded.xp_earned;

  v_streak := greatest(1, public.compute_user_streak(v_uid));

  select
    coalesce(sum(xp_earned), 0),
    coalesce(sum(minutes_learned), 0)
  into v_weekly_xp, v_week_minutes
  from public.daily_activity
  where user_id = v_uid
    and activity_date >= (v_today - 6);

  perform set_config('app.allow_stats_update', 'on', true);

  update public.profiles
  set
    weekly_xp = v_weekly_xp,
    total_xp = total_xp + v_xp_reward,
    total_minutes_week = v_week_minutes,
    streak_days = v_streak,
    best_streak_days = greatest(best_streak_days, v_streak),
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
    'streak_days', v_streak,
    'weekly_xp', v_weekly_xp,
    'total_xp', v_profile.total_xp + v_xp_reward
  );
end;
$$;

grant execute on function public.skip_to_section_secure(text, integer, integer) to authenticated;
