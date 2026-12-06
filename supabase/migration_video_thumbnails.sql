-- ============================================================================
-- Graph.rs(a) — Custom Video Thumbnails (Supabase Storage + Admin-Only RLS)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- ============================================================================

-- 1. Add thumbnail_url & thumbnail_storage_path columns to public.tutorials
alter table public.tutorials
  add column if not exists thumbnail_url text,
  add column if not exists thumbnail_storage_path text;

-- 2. Create public Storage bucket `tutorial-thumbnails` (max 5 MB, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tutorial-thumbnails',
  'tutorial-thumbnails',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 3. Strict RLS on `tutorial-thumbnails` bucket:
--    Everyone can read thumbnails; ONLY verified admins can upload/update/delete.
drop policy if exists "tutorial_thumbs_select_public" on storage.objects;
create policy "tutorial_thumbs_select_public" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'tutorial-thumbnails');

drop policy if exists "tutorial_thumbs_insert_admin" on storage.objects;
create policy "tutorial_thumbs_insert_admin" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'tutorial-thumbnails'
    and public.is_current_user_admin()
  );

drop policy if exists "tutorial_thumbs_update_admin" on storage.objects;
create policy "tutorial_thumbs_update_admin" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'tutorial-thumbnails'
    and public.is_current_user_admin()
  )
  with check (
    bucket_id = 'tutorial-thumbnails'
    and public.is_current_user_admin()
  );

drop policy if exists "tutorial_thumbs_delete_admin" on storage.objects;
create policy "tutorial_thumbs_delete_admin" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'tutorial-thumbnails'
    and public.is_current_user_admin()
  );
