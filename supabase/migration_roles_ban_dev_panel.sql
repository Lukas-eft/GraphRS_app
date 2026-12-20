-- ============================================================================
-- Graph.rs(a) — 4-Role System (Student, Teacher, Admin, Developer),
--               User Banning & Admin+Developer Panel RPCs
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Add developer role & ban metadata columns to public.profiles
alter table public.profiles
  add column if not exists is_developer boolean not null default false,
  add column if not exists is_banned boolean not null default false,
  add column if not exists ban_reason text,
  add column if not exists banned_at timestamptz;

-- Grant existing admins developer access initially so current admins aren't locked out
update public.profiles
   set is_developer = true
 where is_admin = true
   and is_developer = false;

-- 2. Harden profile privilege-escalation triggers
create or replace function public.protect_profile_admin_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.is_admin := false;
    new.is_teacher := false;
    new.is_developer := false;
    new.is_banned := false;
    new.ban_reason := null;
    new.banned_at := null;
    new.teacher_request_blocked := false;
  end if;
  return new;
end;
$$;

create or replace function public.protect_profile_admin_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if coalesce(current_setting('app.allow_role_update', true), '') <> 'on' then
      new.is_admin := old.is_admin;
      new.is_developer := old.is_developer;
      new.is_banned := old.is_banned;
      new.ban_reason := old.ban_reason;
      new.banned_at := old.banned_at;
    end if;
    if coalesce(current_setting('app.allow_teacher_role_update', true), '') <> 'on'
       and coalesce(current_setting('app.allow_role_update', true), '') <> 'on' then
      new.is_teacher := old.is_teacher;
      new.teacher_request_blocked := old.teacher_request_blocked;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_admin_insert on public.profiles;
create trigger trg_protect_profile_admin_insert
  before insert on public.profiles
  for each row
  execute function public.protect_profile_admin_insert();

drop trigger if exists trg_protect_profile_admin_update on public.profiles;
create trigger trg_protect_profile_admin_update
  before update on public.profiles
  for each row
  execute function public.protect_profile_admin_update();

-- 3. Admin helper: list users with roles & ban status
drop function if exists public.admin_list_users(text);
create or replace function public.admin_list_users(
  p_query text default ''
)
returns table (
  id uuid,
  full_name text,
  username text,
  email text,
  total_xp integer,
  streak_days integer,
  is_teacher boolean,
  is_admin boolean,
  is_developer boolean,
  is_banned boolean,
  ban_reason text,
  banned_at timestamptz,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_q text := lower(trim(coalesce(p_query, '')));
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.username,
    u.email::text,
    coalesce(p.total_xp, 0)::integer as total_xp,
    coalesce(p.streak_days, 0)::integer as streak_days,
    coalesce(p.is_teacher, false) as is_teacher,
    coalesce(p.is_admin, false) as is_admin,
    coalesce(p.is_developer, false) as is_developer,
    (coalesce(p.is_banned, false) or (u.banned_until is not null and u.banned_until > now())) as is_banned,
    p.ban_reason,
    p.banned_at,
    p.created_at
  from public.profiles p
  left join auth.users u on u.id = p.id
  where v_q = ''
     or lower(coalesce(p.username, '')) like '%' || v_q || '%'
     or lower(coalesce(p.full_name, '')) like '%' || v_q || '%'
     or lower(coalesce(u.email::text, '')) like '%' || v_q || '%'
  order by
    coalesce(p.is_admin, false) desc,
    coalesce(p.is_developer, false) desc,
    coalesce(p.is_teacher, false) desc,
    p.created_at desc
  limit 80;
end;
$$;

revoke all on function public.admin_list_users(text) from public, anon;
grant execute on function public.admin_list_users(text) to authenticated;

-- 4. Admin RPC: update user roles (student = all false, teacher, admin, developer)
create or replace function public.admin_update_user_roles(
  p_target_user_id uuid,
  p_is_teacher boolean,
  p_is_admin boolean,
  p_is_developer boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  if p_target_user_id is null then
    raise exception 'TARGET_REQUIRED';
  end if;

  if p_target_user_id = v_caller and not coalesce(p_is_admin, false) then
    raise exception 'CANNOT_REVOKE_OWN_ADMIN';
  end if;

  perform set_config('app.allow_role_update', 'on', true);

  update public.profiles
     set is_teacher = coalesce(p_is_teacher, false),
         is_admin = coalesce(p_is_admin, false),
         is_developer = coalesce(p_is_developer, false),
         updated_at = now()
   where id = p_target_user_id;

  return jsonb_build_object(
    'ok', true,
    'id', p_target_user_id,
    'is_teacher', coalesce(p_is_teacher, false),
    'is_admin', coalesce(p_is_admin, false),
    'is_developer', coalesce(p_is_developer, false)
  );
end;
$$;

revoke all on function public.admin_update_user_roles(uuid, boolean, boolean, boolean) from public, anon;
grant execute on function public.admin_update_user_roles(uuid, boolean, boolean, boolean) to authenticated;

-- 5. Admin RPC: ban / unban a user (updates both public.profiles and auth.users.banned_until)
create or replace function public.admin_set_user_ban(
  p_target_user_id uuid,
  p_banned boolean,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_caller uuid := auth.uid();
  v_target_is_admin boolean := false;
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  if p_target_user_id is null then
    raise exception 'TARGET_REQUIRED';
  end if;

  if p_target_user_id = v_caller then
    raise exception 'CANNOT_BAN_SELF';
  end if;

  select coalesce(is_admin, false)
    into v_target_is_admin
    from public.profiles
   where id = p_target_user_id;

  if coalesce(p_banned, false) and v_target_is_admin then
    raise exception 'CANNOT_BAN_ADMIN';
  end if;

  perform set_config('app.allow_role_update', 'on', true);

  update public.profiles
     set is_banned = coalesce(p_banned, false),
         ban_reason = case when coalesce(p_banned, false) then nullif(trim(coalesce(p_reason, '')), '') else null end,
         banned_at = case when coalesce(p_banned, false) then now() else null end,
         updated_at = now()
   where id = p_target_user_id;

  update auth.users
     set banned_until = case when coalesce(p_banned, false) then '2999-12-31 00:00:00+00'::timestamptz else null end
   where id = p_target_user_id;

  return jsonb_build_object(
    'ok', true,
    'id', p_target_user_id,
    'is_banned', coalesce(p_banned, false)
  );
end;
$$;

revoke all on function public.admin_set_user_ban(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_user_ban(uuid, boolean, text) to authenticated;

-- 6. Developer Panel RPCs — STRICTLY require BOTH is_admin = true AND is_developer = true
create or replace function public.admin_dev_reset_own_progress(
  p_reset_stats boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_allowed boolean := false;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select (coalesce(is_admin, false) and coalesce(is_developer, false))
    into v_allowed
    from public.profiles
   where id = v_uid;

  if not coalesce(v_allowed, false) then
    raise exception 'DEV_ADMIN_REQUIRED';
  end if;

  if to_regclass('public.user_lesson_progress') is not null then
    delete from public.user_lesson_progress where user_id = v_uid;
  end if;

  if to_regclass('public.user_exercise_mistakes') is not null then
    delete from public.user_exercise_mistakes where user_id = v_uid;
  end if;

  if to_regclass('public.user_tutorial_progress') is not null then
    delete from public.user_tutorial_progress where user_id = v_uid;
  end if;

  if to_regclass('public.daily_activity') is not null then
    delete from public.daily_activity where user_id = v_uid;
  end if;

  if coalesce(p_reset_stats, false) then
    update public.profiles
       set total_xp = 0,
           weekly_xp = 0,
           streak_days = 0,
           best_streak_days = 0,
           total_minutes_week = 0,
           updated_at = now()
     where id = v_uid;

    if to_regclass('public.leaderboard_entries') is not null then
      update public.leaderboard_entries
         set weekly_xp = 0,
             streak_days = 0
       where user_id = v_uid;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'reset_stats', coalesce(p_reset_stats, false)
  );
end;
$$;

revoke all on function public.admin_dev_reset_own_progress(boolean) from public, anon;
grant execute on function public.admin_dev_reset_own_progress(boolean) to authenticated;

create or replace function public.admin_dev_set_own_stats(
  p_total_xp integer default null,
  p_streak_days integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_allowed boolean := false;
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_target_streak integer;
  v_xp integer;
  v_streak integer;
  v_freezes integer := 0;
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select (coalesce(is_admin, false) and coalesce(is_developer, false))
    into v_allowed
    from public.profiles
   where id = v_uid;

  if not coalesce(v_allowed, false) then
    raise exception 'DEV_ADMIN_REQUIRED';
  end if;

  -- Keep daily_activity aligned with the requested streak so sync_user_streak() preserves it
  if p_streak_days is not null then
    v_target_streak := least(3650, greatest(0, p_streak_days));

    if v_target_streak = 0 then
      delete from public.daily_activity
       where user_id = v_uid
         and activity_date >= (v_today - 1);
    else
      -- Break any older contiguous run right before the target streak window
      delete from public.daily_activity
       where user_id = v_uid
         and activity_date = (v_today - v_target_streak);

      insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
      select
        v_uid,
        (v_today - gs)::date,
        5,
        1,
        0
      from generate_series(0, v_target_streak - 1) as gs
      on conflict (user_id, activity_date) do update set
        minutes_learned = greatest(public.daily_activity.minutes_learned, 5),
        lessons_completed = greatest(public.daily_activity.lessons_completed, 1);
    end if;

    select coalesce(s.streak_freezes, 0)
      into v_freezes
      from public.compute_user_streak_state(v_uid, now()) s;
  end if;

  perform set_config('app.allow_stats_update', 'on', true);

  update public.profiles
     set total_xp = case when p_total_xp is not null then greatest(0, p_total_xp) else total_xp end,
         weekly_xp = case when p_total_xp is not null then greatest(0, p_total_xp) else weekly_xp end,
         streak_days = case when p_streak_days is not null then v_target_streak else streak_days end,
         streak_freezes = case when p_streak_days is not null then v_freezes else streak_freezes end,
         best_streak_days = case
           when p_streak_days is not null then greatest(coalesce(best_streak_days, 0), v_target_streak)
           else best_streak_days
         end,
         updated_at = now()
   where id = v_uid
  returning total_xp, streak_days into v_xp, v_streak;

  if to_regclass('public.leaderboard_entries') is not null then
    update public.leaderboard_entries
       set weekly_xp = case when p_total_xp is not null then greatest(0, p_total_xp) else weekly_xp end,
           streak_days = case when p_streak_days is not null then v_target_streak else streak_days end,
           updated_at = now()
     where user_id = v_uid;
  end if;

  return jsonb_build_object(
    'ok', true,
    'total_xp', v_xp,
    'streak_days', v_streak
  );
end;
$$;

revoke all on function public.admin_dev_set_own_stats(integer, integer) from public, anon;
grant execute on function public.admin_dev_set_own_stats(integer, integer) to authenticated;

create or replace function public.admin_dev_unlock_course_lessons(
  p_course_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_allowed boolean := false;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select (coalesce(is_admin, false) and coalesce(is_developer, false))
    into v_allowed
    from public.profiles
   where id = v_uid;

  if not coalesce(v_allowed, false) then
    raise exception 'DEV_ADMIN_REQUIRED';
  end if;

  insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at)
  select v_uid, l.id, 'completed', 100, now()
    from public.lessons l
   where l.course_id = p_course_id
  on conflict (user_id, lesson_id) do update
    set status = 'completed',
        score = greatest(public.user_lesson_progress.score, 100),
        completed_at = coalesce(public.user_lesson_progress.completed_at, now());

  get diagnostics v_count = row_count;

  return jsonb_build_object(
    'ok', true,
    'unlocked_count', v_count
  );
end;
$$;

revoke all on function public.admin_dev_unlock_course_lessons(text) from public, anon;
grant execute on function public.admin_dev_unlock_course_lessons(text) to authenticated;
