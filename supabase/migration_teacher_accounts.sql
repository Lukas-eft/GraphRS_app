-- ============================================================================
-- Graph.rs(a) — Teacher Accounts, Admin Approval/Blocking & Private Course Codes
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Extend public.profiles with teacher status & anti-spam request block flag
alter table public.profiles
  add column if not exists is_teacher boolean not null default false,
  add column if not exists teacher_request_blocked boolean not null default false;

-- Harden privilege escalation triggers: clients can never self-assign
-- is_admin, is_teacher, or clear teacher_request_blocked.
create or replace function public.protect_profile_admin_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.is_admin := false;
    new.is_teacher := false;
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
    new.is_admin := old.is_admin;
    if coalesce(current_setting('app.allow_teacher_role_update', true), '') <> 'on' then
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

-- Helper verifying caller is an active, approved teacher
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
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

grant execute on function public.is_current_user_teacher() to authenticated, anon;

-- 2. Teacher Requests Table + Strict RLS + Server RPCs
create table if not exists public.teacher_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  applicant_name text not null default '',
  applicant_username text not null default '',
  school_name text not null default '',
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'blocked')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists teacher_requests_user_idx
  on public.teacher_requests (user_id, created_at desc);

create index if not exists teacher_requests_status_idx
  on public.teacher_requests (status, created_at desc);

alter table public.teacher_requests enable row level security;

revoke all on public.teacher_requests from anon, authenticated;
grant select on public.teacher_requests to authenticated;

drop policy if exists "teacher_requests_select_own" on public.teacher_requests;
create policy "teacher_requests_select_own" on public.teacher_requests
  for select to authenticated
  using ((select auth.uid()) = user_id and public.is_active_account());

drop policy if exists "teacher_requests_select_admin" on public.teacher_requests;
create policy "teacher_requests_select_admin" on public.teacher_requests
  for select to authenticated
  using (public.is_current_user_admin());

-- Clean up teacher_requests when a profile is deleted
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
  delete from public.teacher_requests where user_id = old.id;
  return old;
end;
$$;

-- User submits a teacher application
create or replace function public.submit_teacher_request(
  p_school_name text default '',
  p_note text default ''
)
returns public.teacher_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_row public.teacher_requests%rowtype;
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'ACCOUNT_REVOKED';
  end if;

  if v_profile.is_teacher then
    raise exception 'ALREADY_TEACHER';
  end if;

  if v_profile.teacher_request_blocked then
    raise exception 'TEACHER_REQUEST_BLOCKED';
  end if;

  if exists (
    select 1
    from public.teacher_requests
    where user_id = v_uid and status = 'pending'
  ) then
    raise exception 'TEACHER_REQUEST_ALREADY_PENDING';
  end if;

  insert into public.teacher_requests (
    user_id,
    applicant_name,
    applicant_username,
    school_name,
    note,
    status
  )
  values (
    v_uid,
    coalesce(v_profile.full_name, ''),
    coalesce(v_profile.username, ''),
    left(trim(coalesce(p_school_name, '')), 120),
    left(trim(coalesce(p_note, '')), 400),
    'pending'
  )
  returning * into v_row;

  return v_row;
end;
$$;

-- Admin lists all teacher requests with profile & auth email metadata
create or replace function public.admin_list_teacher_requests()
returns table (
  id uuid,
  user_id uuid,
  applicant_name text,
  applicant_username text,
  applicant_email text,
  school_name text,
  note text,
  status text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  current_is_teacher boolean,
  current_blocked boolean,
  avatar_initials text,
  avatar_url text,
  school_type text,
  grade_level text
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  return query
  select
    r.id,
    r.user_id,
    r.applicant_name,
    r.applicant_username,
    coalesce(u.email::text, '') as applicant_email,
    r.school_name,
    r.note,
    r.status,
    r.reviewed_by,
    r.reviewed_at,
    r.created_at,
    r.updated_at,
    coalesce(p.is_teacher, false) as current_is_teacher,
    coalesce(p.teacher_request_blocked, false) as current_blocked,
    coalesce(p.avatar_initials, 'DU') as avatar_initials,
    p.avatar_url,
    coalesce(p.school_type, '') as school_type,
    coalesce(p.grade_level, '') as grade_level
  from public.teacher_requests r
  left join public.profiles p on p.id = r.user_id
  left join auth.users u on u.id = r.user_id
  order by
    case when r.status = 'pending' then 0 else 1 end,
    r.created_at desc;
end;
$$;

-- Admin approves, rejects, or blocks a teacher request
create or replace function public.admin_review_teacher_request(
  p_request_id uuid,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.teacher_requests%rowtype;
  v_next_status text;
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  if p_action not in ('approve', 'reject', 'block') then
    raise exception 'INVALID_ACTION';
  end if;

  select * into v_req from public.teacher_requests where id = p_request_id;
  if not found then
    raise exception 'REQUEST_NOT_FOUND';
  end if;

  perform set_config('app.allow_teacher_role_update', 'on', true);

  if p_action = 'approve' then
    v_next_status := 'approved';
    update public.profiles
    set
      is_teacher = true,
      teacher_request_blocked = false,
      updated_at = now()
    where id = v_req.user_id;

    update public.teacher_requests
    set
      status = 'approved',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
    where id = p_request_id;

  elsif p_action = 'reject' then
    v_next_status := 'rejected';
    update public.teacher_requests
    set
      status = 'rejected',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
    where id = p_request_id;

  else
    v_next_status := 'blocked';
    update public.profiles
    set
      is_teacher = false,
      teacher_request_blocked = true,
      updated_at = now()
    where id = v_req.user_id;

    update public.teacher_requests
    set
      status = 'blocked',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
    where id = p_request_id
       or (user_id = v_req.user_id and status = 'pending');
  end if;

  return jsonb_build_object('ok', true, 'status', v_next_status);
end;
$$;

-- Admin adjusts teacher/block flags on a previously reviewed user
create or replace function public.admin_set_teacher_user_flags(
  p_target_user_id uuid,
  p_is_teacher boolean,
  p_blocked boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY';
  end if;

  perform set_config('app.allow_teacher_role_update', 'on', true);

  update public.profiles
  set
    is_teacher = coalesce(p_is_teacher, false),
    teacher_request_blocked = coalesce(p_blocked, false),
    updated_at = now()
  where id = p_target_user_id;

  if coalesce(p_blocked, false) = false then
    update public.teacher_requests
    set
      status = case when coalesce(p_is_teacher, false) then 'approved' else 'rejected' end,
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
    where user_id = p_target_user_id
      and status = 'blocked';
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.submit_teacher_request(text, text) to authenticated;
grant execute on function public.admin_list_teacher_requests() to authenticated;
grant execute on function public.admin_review_teacher_request(uuid, text) to authenticated;
grant execute on function public.admin_set_teacher_user_flags(uuid, boolean, boolean) to authenticated;

-- 3. Teacher Courses, Lessons & Tutorials Schema + Strict Isolation RLS
alter table public.courses
  add column if not exists is_teacher_course boolean not null default false,
  add column if not exists description text not null default '';

alter table public.tutorials
  add column if not exists created_by uuid references auth.users(id) on delete set null;

grant select, insert, update, delete on public.courses, public.lessons, public.tutorials to authenticated;

-- Courses visibility: official non-teacher courses are public;
-- teacher courses are ONLY visible to admins, the creating teacher, or enrolled students!
drop policy if exists "courses_select_all" on public.courses;
drop policy if exists "courses_select_visible" on public.courses;
create policy "courses_select_visible" on public.courses
  for select to anon, authenticated
  using (
    is_teacher_course = false
    or public.is_current_user_admin()
    or created_by = (select auth.uid())
    or exists (
      select 1
      from public.user_courses uc
      where uc.course_id = public.courses.id
        and uc.user_id = (select auth.uid())
    )
  );

drop policy if exists "courses_teacher_insert" on public.courses;
create policy "courses_teacher_insert" on public.courses
  for insert to authenticated
  with check (
    public.is_current_user_teacher()
    and created_by = (select auth.uid())
    and is_teacher_course = true
    and is_default = false
    and school_type is null
    and branch is null
    and grade_level is null
  );

drop policy if exists "courses_teacher_update" on public.courses;
create policy "courses_teacher_update" on public.courses
  for update to authenticated
  using (
    public.is_current_user_teacher()
    and is_teacher_course = true
    and created_by = (select auth.uid())
  )
  with check (
    public.is_current_user_teacher()
    and is_teacher_course = true
    and created_by = (select auth.uid())
    and is_default = false
    and school_type is null
    and branch is null
    and grade_level is null
  );

drop policy if exists "courses_teacher_delete" on public.courses;
create policy "courses_teacher_delete" on public.courses
  for delete to authenticated
  using (
    public.is_current_user_teacher()
    and is_teacher_course = true
    and created_by = (select auth.uid())
  );

-- Lessons visibility & teacher write policies (strictly own teacher courses only)
drop policy if exists "lessons_select_all" on public.lessons;
drop policy if exists "lessons_select_visible" on public.lessons;
create policy "lessons_select_visible" on public.lessons
  for select to anon, authenticated
  using (
    public.is_current_user_admin()
    or exists (
      select 1
      from public.courses c
      where c.id = public.lessons.course_id
        and (
          c.is_teacher_course = false
          or c.created_by = (select auth.uid())
          or exists (
            select 1
            from public.user_courses uc
            where uc.course_id = c.id
              and uc.user_id = (select auth.uid())
          )
        )
    )
  );

drop policy if exists "lessons_teacher_insert" on public.lessons;
create policy "lessons_teacher_insert" on public.lessons
  for insert to authenticated
  with check (
    public.is_current_user_teacher()
    and exists (
      select 1
      from public.courses c
      where c.id = course_id
        and c.is_teacher_course = true
        and c.created_by = (select auth.uid())
    )
  );

drop policy if exists "lessons_teacher_update" on public.lessons;
create policy "lessons_teacher_update" on public.lessons
  for update to authenticated
  using (
    public.is_current_user_teacher()
    and exists (
      select 1
      from public.courses c
      where c.id = public.lessons.course_id
        and c.is_teacher_course = true
        and c.created_by = (select auth.uid())
    )
  )
  with check (
    public.is_current_user_teacher()
    and exists (
      select 1
      from public.courses c
      where c.id = course_id
        and c.is_teacher_course = true
        and c.created_by = (select auth.uid())
    )
  );

drop policy if exists "lessons_teacher_delete" on public.lessons;
create policy "lessons_teacher_delete" on public.lessons
  for delete to authenticated
  using (
    public.is_current_user_teacher()
    and exists (
      select 1
      from public.courses c
      where c.id = public.lessons.course_id
        and c.is_teacher_course = true
        and c.created_by = (select auth.uid())
    )
  );

-- Tutorials visibility & teacher write policies (strictly own teacher courses + created_by = auth.uid())
drop policy if exists "tutorials_select_all" on public.tutorials;
drop policy if exists "tutorials_select_visible" on public.tutorials;
create policy "tutorials_select_visible" on public.tutorials
  for select to anon, authenticated
  using (
    public.is_current_user_admin()
    or created_by = (select auth.uid())
    or course_id is null
    or exists (
      select 1
      from public.courses c
      where c.id = public.tutorials.course_id
        and (
          c.is_teacher_course = false
          or c.created_by = (select auth.uid())
          or exists (
            select 1
            from public.user_courses uc
            where uc.course_id = c.id
              and uc.user_id = (select auth.uid())
          )
        )
    )
  );

drop policy if exists "tutorials_teacher_insert" on public.tutorials;
create policy "tutorials_teacher_insert" on public.tutorials
  for insert to authenticated
  with check (
    public.is_current_user_teacher()
    and created_by = (select auth.uid())
    and course_id is not null
    and exists (
      select 1
      from public.courses c
      where c.id = course_id
        and c.is_teacher_course = true
        and c.created_by = (select auth.uid())
    )
  );

drop policy if exists "tutorials_teacher_update" on public.tutorials;
create policy "tutorials_teacher_update" on public.tutorials
  for update to authenticated
  using (
    public.is_current_user_teacher()
    and created_by = (select auth.uid())
    and course_id is not null
    and exists (
      select 1
      from public.courses c
      where c.id = public.tutorials.course_id
        and c.is_teacher_course = true
        and c.created_by = (select auth.uid())
    )
  )
  with check (
    public.is_current_user_teacher()
    and created_by = (select auth.uid())
    and course_id is not null
    and exists (
      select 1
      from public.courses c
      where c.id = course_id
        and c.is_teacher_course = true
        and c.created_by = (select auth.uid())
    )
  );

drop policy if exists "tutorials_teacher_delete" on public.tutorials;
create policy "tutorials_teacher_delete" on public.tutorials
  for delete to authenticated
  using (
    public.is_current_user_teacher()
    and created_by = (select auth.uid())
    and course_id is not null
    and exists (
      select 1
      from public.courses c
      where c.id = public.tutorials.course_id
        and c.is_teacher_course = true
        and c.created_by = (select auth.uid())
    )
  );

-- 4. Storage RLS for Teachers: strictly scoped to `teacher/<uid>/...` inside
--    `tutorial-videos` and `tutorial-thumbnails` buckets
drop policy if exists "tutorial_videos_teacher_insert" on storage.objects;
create policy "tutorial_videos_teacher_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'tutorial-videos'
    and public.is_current_user_teacher()
    and (storage.foldername(name))[1] = 'teacher'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "tutorial_videos_teacher_update" on storage.objects;
create policy "tutorial_videos_teacher_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'tutorial-videos'
    and public.is_current_user_teacher()
    and (storage.foldername(name))[1] = 'teacher'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'tutorial-videos'
    and public.is_current_user_teacher()
    and (storage.foldername(name))[1] = 'teacher'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "tutorial_videos_teacher_delete" on storage.objects;
create policy "tutorial_videos_teacher_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'tutorial-videos'
    and public.is_current_user_teacher()
    and (storage.foldername(name))[1] = 'teacher'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "tutorial_thumbs_teacher_insert" on storage.objects;
create policy "tutorial_thumbs_teacher_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'tutorial-thumbnails'
    and public.is_current_user_teacher()
    and (storage.foldername(name))[1] = 'teacher'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "tutorial_thumbs_teacher_update" on storage.objects;
create policy "tutorial_thumbs_teacher_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'tutorial-thumbnails'
    and public.is_current_user_teacher()
    and (storage.foldername(name))[1] = 'teacher'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'tutorial-thumbnails'
    and public.is_current_user_teacher()
    and (storage.foldername(name))[1] = 'teacher'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

drop policy if exists "tutorial_thumbs_teacher_delete" on storage.objects;
create policy "tutorial_thumbs_teacher_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'tutorial-thumbnails'
    and public.is_current_user_teacher()
    and (storage.foldername(name))[1] = 'teacher'
    and (storage.foldername(name))[2] = (select auth.uid())::text
  );

-- 5. Secure Join-by-Code RPC (allows students to join hidden teacher courses ONLY by knowing the code)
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
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED';
  end if;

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

-- 6. Teacher Course Enrolled Student Count RPC (privacy-preserving aggregate count only)
create or replace function public.get_teacher_course_student_counts()
returns table (course_id text, student_count bigint)
language sql
security definer
stable
set search_path = public
as $$
  select
    c.id as course_id,
    count(uc.user_id) filter (where uc.user_id <> c.created_by) as student_count
  from public.courses c
  left join public.user_courses uc on uc.course_id = c.id
  where public.is_current_user_teacher()
    and c.is_teacher_course = true
    and c.created_by = auth.uid()
  group by c.id;
$$;

grant execute on function public.get_teacher_course_student_counts() to authenticated;
