-- ============================================================================
-- Graph.rs(a) — Enterprise-Grade Security Hardening Migration (Idempotent)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
--
-- Hardens:
--   1. Prevents deleted-user account resurrection:
--      - Auto-creates profile & leaderboard ONLY on auth.users INSERT trigger
--      - Revokes direct client INSERT on public.profiles & leaderboard_entries
--      - Cascades cleanup when a profile row is deleted
--      - Requires an existing public.profiles row for all authenticated writes
--   2. Server-side privilege & stat integrity:
--      - Locks search_path = public on all security & trigger functions
--      - Restricts daily_activity & user_lesson_progress writes to RPC only
--      - Hardens complete_lesson_secure() to reject deleted/revoked users
--   3. Enterprise Admin Audit Log (immutable, admin-readable only)
-- ============================================================================

-- 1. Automatic profile & leaderboard creation ONLY when a real auth.users row is created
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

  -- Resolve matching curriculum course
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
    1, 0, 'up', 4,
    v_school, v_grade, now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

-- 2. Cascade cleanup if a profile is deleted directly from public.profiles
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
  return old;
end;
$$;

drop trigger if exists trg_cleanup_deleted_profile_data on public.profiles;
create trigger trg_cleanup_deleted_profile_data
  after delete on public.profiles
  for each row
  execute function public.cleanup_deleted_profile_data();

-- 3. Helper: Verify the caller has an active, non-deleted profile AND auth.users row
create or replace function public.is_active_account()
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
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

grant execute on function public.is_active_account() to authenticated;

-- 4. REVOKE client INSERT on public.profiles and public.leaderboard_entries
--    Deleted accounts can NEVER be resurrected by a cached JWT or PostgREST call!
drop policy if exists "profiles_insert_own" on public.profiles;
revoke insert on public.profiles from authenticated, anon;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id and public.is_active_account());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id and public.is_active_account())
  with check ((select auth.uid()) = id and public.is_active_account());

drop policy if exists "leaderboard_insert_own" on public.leaderboard_entries;
revoke insert on public.leaderboard_entries from authenticated, anon;

drop policy if exists "leaderboard_update_own" on public.leaderboard_entries;
create policy "leaderboard_update_own" on public.leaderboard_entries
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account())
  with check ((select auth.uid()) = user_id and public.is_active_account());

-- 5. Require active account on user_courses & user_tutorial_progress writes
drop policy if exists "user_courses_insert_own" on public.user_courses;
create policy "user_courses_insert_own" on public.user_courses
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "user_courses_delete_own" on public.user_courses;
create policy "user_courses_delete_own" on public.user_courses
  for delete to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "tutorial_progress_insert_own" on public.user_tutorial_progress;
create policy "tutorial_progress_insert_own" on public.user_tutorial_progress
  for insert to authenticated
  with check ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "tutorial_progress_update_own" on public.user_tutorial_progress;
create policy "tutorial_progress_update_own" on public.user_tutorial_progress
  for update to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account())
  with check ((select auth.uid()) = user_id and public.is_active_account());

-- 6. Lock down direct client writes to daily_activity & user_lesson_progress
--    All lesson completions & XP/streak/activity updates MUST flow through complete_lesson_secure()
drop policy if exists "lesson_progress_insert_own" on public.user_lesson_progress;
drop policy if exists "lesson_progress_update_own" on public.user_lesson_progress;
revoke insert, update, delete on public.user_lesson_progress from authenticated, anon;

drop policy if exists "daily_activity_insert_own" on public.daily_activity;
drop policy if exists "daily_activity_update_own" on public.daily_activity;
revoke insert, update, delete on public.daily_activity from authenticated, anon;

-- 7. Harden is_current_user_admin() to ALSO verify auth.users is not deleted/banned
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
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

-- 8. Lock search_path on all existing trigger functions (eliminates mutable search_path warnings)
alter function public.protect_profile_admin_insert() set search_path = public;
alter function public.protect_profile_admin_update() set search_path = public;
alter function public.protect_profile_stats() set search_path = public;
alter function public.protect_leaderboard_stats() set search_path = public;

-- 9. Harden complete_lesson_secure() to enforce is_active_account()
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
    and activity_date >= (v_today - 6);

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
    id, user_id, display_name, avatar_initials, streak_days, weekly_xp,
    trend, league_tier, school_type, grade_level, updated_at
  )
  values (
    'user-' || v_uid::text,
    v_uid,
    coalesce(nullif(split_part(v_profile.full_name, ' ', 1), ''), v_profile.full_name, 'Du'),
    v_profile.avatar_initials,
    v_streak,
    v_weekly_xp,
    'up',
    4,
    v_profile.school_type,
    v_profile.grade_level,
    now()
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_initials = excluded.avatar_initials,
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

grant execute on function public.complete_lesson_secure(text, integer) to authenticated;

-- 10. Immutable Enterprise Admin Audit Log
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  table_name text not null,
  action text not null,
  record_id text not null,
  created_at timestamptz not null default now()
);

alter table public.admin_audit_log enable row level security;

revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;

drop policy if exists "admin_audit_log_select_admin" on public.admin_audit_log;
create policy "admin_audit_log_select_admin" on public.admin_audit_log
  for select to authenticated
  using (public.is_current_user_admin());

create or replace function public.log_admin_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rec_id text;
begin
  if current_user in ('authenticated') then
    v_rec_id := case when tg_op = 'DELETE' then old.id::text else new.id::text end;
    insert into public.admin_audit_log (actor_id, table_name, action, record_id)
    values (auth.uid(), tg_table_name, tg_op, coalesce(v_rec_id, 'unknown'));
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists trg_audit_courses on public.courses;
create trigger trg_audit_courses
  after insert or update or delete on public.courses
  for each row execute function public.log_admin_mutation();

drop trigger if exists trg_audit_lessons on public.lessons;
create trigger trg_audit_lessons
  after insert or update or delete on public.lessons
  for each row execute function public.log_admin_mutation();

drop trigger if exists trg_audit_tutorials on public.tutorials;
create trigger trg_audit_tutorials
  after insert or update or delete on public.tutorials
  for each row execute function public.log_admin_mutation();
