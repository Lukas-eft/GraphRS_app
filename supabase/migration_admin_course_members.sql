-- ============================================================================
-- Graph.rs(a) — Admin Course Membership & Leave Permission Control
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Add can_leave permission flag to public.user_courses
alter table public.user_courses
  add column if not exists can_leave boolean not null default true;

-- Index for fast case-insensitive username lookup
create index if not exists profiles_lower_username_idx
  on public.profiles (lower(username));

-- 2. Enforce can_leave in RLS on public.user_courses DELETE
--    Students can only leave a course themselves when can_leave = true.
drop policy if exists "user_courses_delete_own" on public.user_courses;
create policy "user_courses_delete_own" on public.user_courses
  for delete to authenticated
  using (
    (select auth.uid()) = user_id
    and public.is_active_account()
    and can_leave = true
  );

-- 3. Admin RPC: List enrolled members of a course
create or replace function public.admin_list_course_members(p_course_id text)
returns table (
  user_id uuid,
  course_id text,
  username text,
  full_name text,
  avatar_initials text,
  avatar_url text,
  can_leave boolean,
  joined_at timestamptz,
  is_creator boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  return query
  select
    uc.user_id,
    uc.course_id,
    coalesce(p.username, '') as username,
    coalesce(p.full_name, '') as full_name,
    coalesce(p.avatar_initials, 'DU') as avatar_initials,
    p.avatar_url,
    coalesce(uc.can_leave, true) as can_leave,
    uc.joined_at,
    (c.created_by is not null and c.created_by = uc.user_id) as is_creator
  from public.user_courses uc
  join public.courses c on c.id = uc.course_id
  left join public.profiles p on p.id = uc.user_id
  where uc.course_id = p_course_id
  order by uc.joined_at desc;
end;
$$;

grant execute on function public.admin_list_course_members(text) to authenticated;

-- 4. Admin RPC: Search users by username prefix/substring for quick selection
create or replace function public.admin_search_users_by_username(p_query text default '')
returns table (
  user_id uuid,
  username text,
  full_name text,
  avatar_initials text,
  avatar_url text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_q text := lower(ltrim(trim(coalesce(p_query, '')), '@'));
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  if v_q = '' then
    return query
    select
      p.id as user_id,
      coalesce(p.username, '') as username,
      coalesce(p.full_name, '') as full_name,
      coalesce(p.avatar_initials, 'DU') as avatar_initials,
      p.avatar_url
    from public.profiles p
    where coalesce(p.username, '') <> ''
    order by p.created_at desc
    limit 8;
    return;
  end if;

  return query
  select
    p.id as user_id,
    coalesce(p.username, '') as username,
    coalesce(p.full_name, '') as full_name,
    coalesce(p.avatar_initials, 'DU') as avatar_initials,
    p.avatar_url
  from public.profiles p
  where lower(coalesce(p.username, '')) like '%' || v_q || '%'
     or lower(coalesce(p.full_name, '')) like '%' || v_q || '%'
  order by
    case when lower(coalesce(p.username, '')) = v_q then 0
         when lower(coalesce(p.username, '')) like v_q || '%' then 1
         else 2
    end,
    lower(coalesce(p.username, '')) asc
  limit 8;
end;
$$;

grant execute on function public.admin_search_users_by_username(text) to authenticated;

-- 5. Admin RPC: Add a user to a course by username (with can_leave flag)
create or replace function public.admin_add_user_to_course_by_username(
  p_course_id text,
  p_username text,
  p_can_leave boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := lower(ltrim(trim(coalesce(p_username, '')), '@'));
  v_profile public.profiles%rowtype;
  v_can_leave boolean := coalesce(p_can_leave, true);
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  if v_clean = '' then
    raise exception 'USERNAME_REQUIRED';
  end if;

  if not exists (select 1 from public.courses where id = p_course_id) then
    raise exception 'COURSE_NOT_FOUND';
  end if;

  select * into v_profile
  from public.profiles
  where lower(coalesce(username, '')) = v_clean
  limit 1;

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

grant execute on function public.admin_add_user_to_course_by_username(text, text, boolean) to authenticated;

-- 6. Admin RPC: Toggle whether an enrolled user is allowed to leave the course
create or replace function public.admin_set_course_member_can_leave(
  p_course_id text,
  p_user_id uuid,
  p_can_leave boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_can_leave boolean := coalesce(p_can_leave, true);
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  update public.user_courses
  set can_leave = v_can_leave
  where course_id = p_course_id
    and user_id = p_user_id;

  if not found then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;

  return jsonb_build_object('ok', true, 'can_leave', v_can_leave);
end;
$$;

grant execute on function public.admin_set_course_member_can_leave(text, uuid, boolean) to authenticated;

-- 7. Admin RPC: Remove a user from a course (and reset active_course_id if needed)
create or replace function public.admin_remove_user_from_course(
  p_course_id text,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fallback_course_id text;
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  delete from public.user_courses
  where course_id = p_course_id
    and user_id = p_user_id;

  -- If this course was the user's active course, fall back to a default curriculum course
  if exists (
    select 1
    from public.profiles
    where id = p_user_id
      and active_course_id = p_course_id
  ) then
    select id into v_fallback_course_id
    from public.courses
    where is_default = true
      and is_teacher_course = false
    order by sort_order asc
    limit 1;

    update public.profiles
    set active_course_id = coalesce(v_fallback_course_id, 'math-1'),
        updated_at = now()
    where id = p_user_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.admin_remove_user_from_course(text, uuid) to authenticated;
