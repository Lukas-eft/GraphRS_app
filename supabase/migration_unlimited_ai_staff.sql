-- ============================================================================
-- Graph.rs(a) — Unlimited Frag-Pi AI Usage for Admins & Approved Teachers
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Update atomic server-side rate limiter RPC (service_role ONLY):
--    Admins (is_admin = true) and approved teachers (is_teacher = true)
--    have unlimited AI usage and bypass the 30/hour cap.
create or replace function public.consume_pi_rate_limit(
  p_user_id uuid,
  p_limit integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_safe_limit integer := greatest(1, least(30, coalesce(p_limit, 30)));
  v_now timestamptz := now();
  v_window_start timestamptz := v_now - interval '1 hour';
  v_count integer := 0;
  v_oldest timestamptz;
  v_log_id uuid;
  v_unlimited boolean := false;
begin
  if p_user_id is null then
    raise exception 'USER_REQUIRED';
  end if;

  select coalesce(is_admin, false) or coalesce(is_teacher, false)
  into v_unlimited
  from public.profiles
  where id = p_user_id;

  if coalesce(v_unlimited, false) then
    return jsonb_build_object(
      'allowed', true,
      'used', 0,
      'remaining', 999999,
      'limit', 999999,
      'unlimited', true,
      'reset_at', null,
      'log_id', null
    );
  end if;

  -- Serialize concurrent requests per user to prevent race-condition bypass
  perform pg_advisory_xact_lock(hashtext('pi_rl_' || p_user_id::text));

  -- Clean up expired log entries older than 24h for this user
  delete from public.pi_rate_limit_logs
  where user_id = p_user_id
    and created_at < (v_now - interval '24 hours');

  select count(*)::integer, min(created_at)
  into v_count, v_oldest
  from public.pi_rate_limit_logs
  where user_id = p_user_id
    and created_at > v_window_start;

  if v_count >= v_safe_limit then
    return jsonb_build_object(
      'allowed', false,
      'used', v_count,
      'remaining', 0,
      'limit', v_safe_limit,
      'unlimited', false,
      'reset_at', coalesce(v_oldest, v_now) + interval '1 hour',
      'log_id', null
    );
  end if;

  insert into public.pi_rate_limit_logs (user_id, created_at)
  values (p_user_id, v_now)
  returning id into v_log_id;

  return jsonb_build_object(
    'allowed', true,
    'used', v_count + 1,
    'remaining', greatest(0, v_safe_limit - (v_count + 1)),
    'limit', v_safe_limit,
    'unlimited', false,
    'reset_at', coalesce(v_oldest, v_now) + interval '1 hour',
    'log_id', v_log_id
  );
end;
$$;

revoke all on function public.consume_pi_rate_limit(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_pi_rate_limit(uuid, integer) to service_role;

-- 2. Update read-only rate limit status RPC for authenticated UI indicator
create or replace function public.get_pi_rate_limit_status()
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_limit integer := 30;
  v_now timestamptz := now();
  v_count integer := 0;
  v_oldest timestamptz;
  v_unlimited boolean := false;
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED: Nicht authentifiziert oder Konto entfernt.';
  end if;

  select coalesce(is_admin, false) or coalesce(is_teacher, false)
  into v_unlimited
  from public.profiles
  where id = v_uid;

  if coalesce(v_unlimited, false) then
    return jsonb_build_object(
      'used', 0,
      'remaining', 999999,
      'limit', 999999,
      'unlimited', true,
      'reset_at', null
    );
  end if;

  select count(*)::integer, min(created_at)
  into v_count, v_oldest
  from public.pi_rate_limit_logs
  where user_id = v_uid
    and created_at > (v_now - interval '1 hour');

  return jsonb_build_object(
    'used', v_count,
    'remaining', greatest(0, v_limit - v_count),
    'limit', v_limit,
    'unlimited', false,
    'reset_at', case when v_oldest is not null then v_oldest + interval '1 hour' else null end
  );
end;
$$;

revoke all on function public.get_pi_rate_limit_status() from public, anon;
grant execute on function public.get_pi_rate_limit_status() to authenticated;
