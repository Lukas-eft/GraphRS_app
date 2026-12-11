-- ============================================================================
-- Graph.rs(a) — User Warnings System + Hardened Ban RPC Fix
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Create public.user_warnings table (stores every warning per user)
create table if not exists public.user_warnings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  issued_by uuid references public.profiles(id) on delete set null,
  message text not null,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists user_warnings_user_id_idx
  on public.user_warnings (user_id, created_at desc);

alter table public.user_warnings enable row level security;

drop policy if exists "user_warnings_select_own_or_admin" on public.user_warnings;
create policy "user_warnings_select_own_or_admin"
  on public.user_warnings
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_current_user_admin());

revoke insert, update, delete on public.user_warnings from authenticated, anon;
grant select on public.user_warnings to authenticated;

-- 2. Admin RPC: issue a warning with message to a user
create or replace function public.admin_warn_user(
  p_target_user_id uuid,
  p_message text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_msg text := trim(coalesce(p_message, ''));
  v_id uuid;
  v_count integer := 0;
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  if p_target_user_id is null then
    raise exception 'TARGET_REQUIRED';
  end if;

  if length(v_msg) < 2 then
    raise exception 'WARNING_MESSAGE_REQUIRED';
  end if;

  insert into public.user_warnings (user_id, issued_by, message)
  values (p_target_user_id, v_caller, left(v_msg, 600))
  returning id into v_id;

  select count(*)::integer
    into v_count
    from public.user_warnings
   where user_id = p_target_user_id;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'warning_count', v_count
  );
end;
$$;

revoke all on function public.admin_warn_user(uuid, text) from public, anon;
grant execute on function public.admin_warn_user(uuid, text) to authenticated;

-- 3. User RPC: acknowledge own warning after reading it
create or replace function public.acknowledge_user_warning(
  p_warning_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  update public.user_warnings
     set acknowledged_at = now()
   where id = p_warning_id
     and user_id = v_uid
     and acknowledged_at is null;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.acknowledge_user_warning(uuid) from public, anon;
grant execute on function public.acknowledge_user_warning(uuid) to authenticated;

-- 4. Fix admin_set_user_ban so it NEVER fails on auth.users permissions
--    (updates public.profiles.is_banned reliably AND attempts auth.users.banned_until safely)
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

  begin
    update auth.users
       set banned_until = case when coalesce(p_banned, false) then '2999-12-31 00:00:00+00'::timestamptz else null end
     where id = p_target_user_id;
  exception when others then
    -- Fallback: public.profiles.is_banned enforces the ban even if auth.users is read-only
    null;
  end;

  return jsonb_build_object(
    'ok', true,
    'id', p_target_user_id,
    'is_banned', coalesce(p_banned, false)
  );
end;
$$;

revoke all on function public.admin_set_user_ban(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_user_ban(uuid, boolean, text) to authenticated;

-- 5. Update admin_list_users to also return warning_count per user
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
  warning_count integer,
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
    coalesce((select count(*)::integer from public.user_warnings w where w.user_id = p.id), 0) as warning_count,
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
