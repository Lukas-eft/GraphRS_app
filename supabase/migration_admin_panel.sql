-- ============================================================================
-- Graph.rs(a) — Admin Panel, Video Storage & Strict Privilege Protection
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- ============================================================================

-- 1. Add is_admin flag to public.profiles (default false)
alter table public.profiles
  add column if not exists is_admin boolean not null default false;

-- 2. Strict Anti-Privilege-Escalation Triggers on public.profiles
--    Only Supabase Dashboard / SQL Editor (postgres / service_role) can set is_admin = true.
--    Any authenticated or anon client request is strictly prevented from setting or altering is_admin.
create or replace function public.protect_profile_admin_insert()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.is_admin := false;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_admin_insert on public.profiles;
create trigger trg_protect_profile_admin_insert
  before insert on public.profiles
  for each row
  execute function public.protect_profile_admin_insert();

create or replace function public.protect_profile_admin_update()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.is_admin := old.is_admin;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_admin_update on public.profiles;
create trigger trg_protect_profile_admin_update
  before update on public.profiles
  for each row
  execute function public.protect_profile_admin_update();

-- 3. Helper function to check admin status safely inside RLS policies
create or replace function public.is_current_user_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and is_admin = true
  );
$$;

grant execute on function public.is_current_user_admin() to authenticated, anon;

-- 4. Extend public.tutorials with real uploaded video fields
alter table public.tutorials
  add column if not exists video_url text,
  add column if not exists video_storage_path text;

-- 5. Admin-only RLS & grants on courses, lessons, and tutorials
grant select, insert, update, delete on public.courses, public.lessons, public.tutorials to authenticated;

drop policy if exists "courses_insert_authenticated" on public.courses;
drop policy if exists "courses_admin_insert" on public.courses;
create policy "courses_admin_insert" on public.courses
  for insert to authenticated
  with check (public.is_current_user_admin());

drop policy if exists "courses_admin_update" on public.courses;
create policy "courses_admin_update" on public.courses
  for update to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

drop policy if exists "courses_admin_delete" on public.courses;
create policy "courses_admin_delete" on public.courses
  for delete to authenticated
  using (public.is_current_user_admin());

drop policy if exists "lessons_insert_own_course" on public.lessons;
drop policy if exists "lessons_admin_insert" on public.lessons;
create policy "lessons_admin_insert" on public.lessons
  for insert to authenticated
  with check (public.is_current_user_admin());

drop policy if exists "lessons_admin_update" on public.lessons;
create policy "lessons_admin_update" on public.lessons
  for update to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

drop policy if exists "lessons_admin_delete" on public.lessons;
create policy "lessons_admin_delete" on public.lessons
  for delete to authenticated
  using (public.is_current_user_admin());

drop policy if exists "tutorials_admin_insert" on public.tutorials;
create policy "tutorials_admin_insert" on public.tutorials
  for insert to authenticated
  with check (public.is_current_user_admin());

drop policy if exists "tutorials_admin_update" on public.tutorials;
create policy "tutorials_admin_update" on public.tutorials
  for update to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

drop policy if exists "tutorials_admin_delete" on public.tutorials;
create policy "tutorials_admin_delete" on public.tutorials
  for delete to authenticated
  using (public.is_current_user_admin());

-- 6. Supabase Storage bucket `tutorial-videos` + Admin-only write RLS
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tutorial-videos',
  'tutorial-videos',
  true,
  209715200,
  array['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "tutorial_videos_select_public" on storage.objects;
create policy "tutorial_videos_select_public" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'tutorial-videos');

drop policy if exists "tutorial_videos_admin_insert" on storage.objects;
create policy "tutorial_videos_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tutorial-videos' and public.is_current_user_admin());

drop policy if exists "tutorial_videos_admin_update" on storage.objects;
create policy "tutorial_videos_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'tutorial-videos' and public.is_current_user_admin())
  with check (bucket_id = 'tutorial-videos' and public.is_current_user_admin());

drop policy if exists "tutorial_videos_admin_delete" on storage.objects;
create policy "tutorial_videos_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'tutorial-videos' and public.is_current_user_admin());
