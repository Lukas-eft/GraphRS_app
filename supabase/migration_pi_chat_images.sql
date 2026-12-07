-- ============================================================================
-- Graph.rs(a) — Persist Uploaded Pi Chat Images in Supabase Storage & DB
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to run multiple times
-- ============================================================================

-- 1. Add image_url column to public.pi_chat_messages
alter table public.pi_chat_messages
  add column if not exists image_url text;

grant update (session_id, image_url) on public.pi_chat_messages to authenticated;

-- 2. Extend attach_pi_messages_to_session() to also persist p_user_image_url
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

  if nullif(trim(coalesce(p_user_image_url, '')), '') is not null then
    update public.pi_chat_messages
    set image_url = trim(p_user_image_url)
    where user_id = v_uid
      and role = 'user'
      and (
        id = any(p_message_ids)
        or (session_id = p_session_id and created_at >= now() - interval '2 minutes')
      );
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

-- 3. Public Storage Bucket for Pi Chat Images (max 5 MB, JPEG/PNG/WebP)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pi-chat-images',
  'pi-chat-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "pi_chat_images_public_read" on storage.objects;
create policy "pi_chat_images_public_read" on storage.objects
  for select to public
  using (bucket_id = 'pi-chat-images');

drop policy if exists "pi_chat_images_auth_insert" on storage.objects;
create policy "pi_chat_images_auth_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'pi-chat-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "pi_chat_images_auth_delete" on storage.objects;
create policy "pi_chat_images_auth_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'pi-chat-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
