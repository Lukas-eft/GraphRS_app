-- ============================================================================
-- Graph.rs(a) — User Reporting System (Profiles -> Admin Platform Management)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reported_user_id uuid not null references public.profiles(id) on delete cascade,
  reporter_user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists user_reports_status_created_idx
  on public.user_reports (status, created_at desc);

create index if not exists user_reports_reported_user_idx
  on public.user_reports (reported_user_id);

alter table public.user_reports enable row level security;

drop policy if exists "user_reports_select_admin" on public.user_reports;
create policy "user_reports_select_admin"
  on public.user_reports
  for select
  to authenticated
  using (public.is_current_user_admin());

revoke insert, update, delete on public.user_reports from authenticated, anon;
grant select on public.user_reports to authenticated;

-- 1. Authenticated users can report another user
create or replace function public.submit_user_report(
  p_reported_user_id uuid,
  p_reason text,
  p_details text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
  v_details text := nullif(trim(coalesce(p_details, '')), '');
  v_recent_exists boolean := false;
  v_id uuid;
begin
  if v_caller is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if p_reported_user_id is null then
    raise exception 'TARGET_REQUIRED';
  end if;

  if p_reported_user_id = v_caller then
    raise exception 'CANNOT_REPORT_SELF';
  end if;

  if length(v_reason) < 2 then
    raise exception 'REASON_REQUIRED';
  end if;

  select exists(
    select 1
      from public.user_reports
     where reporter_user_id = v_caller
       and reported_user_id = p_reported_user_id
       and status = 'open'
       and created_at > now() - interval '24 hours'
  ) into v_recent_exists;

  if v_recent_exists then
    raise exception 'ALREADY_REPORTED';
  end if;

  insert into public.user_reports (reported_user_id, reporter_user_id, reason, details)
  values (p_reported_user_id, v_caller, left(v_reason, 120), left(v_details, 500))
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.submit_user_report(uuid, text, text) from public, anon;
grant execute on function public.submit_user_report(uuid, text, text) to authenticated;

-- 2. Admin RPC: list user reports
drop function if exists public.admin_list_user_reports(text);
create or replace function public.admin_list_user_reports(
  p_status text default 'open'
)
returns table (
  id uuid,
  reported_user_id uuid,
  reported_name text,
  reported_username text,
  reported_avatar_url text,
  reported_avatar_initials text,
  reported_is_admin boolean,
  reported_is_banned boolean,
  reported_warning_count integer,
  reporter_user_id uuid,
  reporter_name text,
  reporter_username text,
  reason text,
  details text,
  status text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text := lower(trim(coalesce(p_status, 'open')));
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  return query
  select
    r.id,
    r.reported_user_id,
    rp.full_name as reported_name,
    rp.username as reported_username,
    rp.avatar_url as reported_avatar_url,
    rp.avatar_initials as reported_avatar_initials,
    coalesce(rp.is_admin, false) as reported_is_admin,
    coalesce(rp.is_banned, false) as reported_is_banned,
    coalesce((select count(*)::integer from public.user_warnings w where w.user_id = r.reported_user_id), 0) as reported_warning_count,
    r.reporter_user_id,
    up.full_name as reporter_name,
    up.username as reporter_username,
    r.reason,
    r.details,
    r.status,
    r.created_at
  from public.user_reports r
  left join public.profiles rp on rp.id = r.reported_user_id
  left join public.profiles up on up.id = r.reporter_user_id
  where v_status = 'all' or r.status = v_status
  order by r.created_at desc
  limit 80;
end;
$$;

revoke all on function public.admin_list_user_reports(text) from public, anon;
grant execute on function public.admin_list_user_reports(text) to authenticated;

-- 3. Admin RPC: resolve or dismiss a report
create or replace function public.admin_resolve_user_report(
  p_report_id uuid,
  p_status text default 'resolved'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_next text := lower(trim(coalesce(p_status, 'resolved')));
begin
  if not public.is_current_user_admin() then
    raise exception 'ADMIN_REQUIRED';
  end if;

  if v_next not in ('resolved', 'dismissed', 'open') then
    raise exception 'INVALID_STATUS';
  end if;

  update public.user_reports
     set status = v_next,
         reviewed_by = v_caller,
         reviewed_at = now()
   where id = p_report_id;

  return jsonb_build_object('ok', true, 'id', p_report_id, 'status', v_next);
end;
$$;

revoke all on function public.admin_resolve_user_report(uuid, text) from public, anon;
grant execute on function public.admin_resolve_user_report(uuid, text) to authenticated;
