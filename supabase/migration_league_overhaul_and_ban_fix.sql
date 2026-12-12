-- ============================================================================
-- Graph.rs(a) — Liga Overhaul: Reliable Weekly Top-3 Promotions,
--               Ban XP Preservation & Filtered Leaderboard RPC
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Ensure home onboarding tour flag exists on profiles (idempotent)
alter table public.profiles
  add column if not exists home_tour_completed boolean not null default false;

-- 2. Track the latest league promotion on leaderboard_entries for UI banner feedback
alter table public.leaderboard_entries
  add column if not exists last_promoted_week date,
  add column if not exists last_promoted_tier integer;

-- 3. Harden is_active_account() to reject banned profiles as well as banned auth.users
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
      and coalesce(p.is_banned, false) = false
      and (u.banned_until is null or u.banned_until <= now())
  );
$$;

grant execute on function public.is_active_account() to authenticated;

-- 4. Harden admin_set_user_ban() so banning or unbanning NEVER resets XP, streaks, or league_tier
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

  -- Only update ban metadata; explicitly preserve total_xp, weekly_xp, streak_days, best_streak_days, and daily_activity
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

-- 5. Fix process_league_week_rollover():
--    - Adds WHERE clause to profiles UPDATE so pg_safeupdate never rejects the RPC
--    - Computes ended Saturday->Friday week XP accurately from daily_activity
--      (with safe fallback for manually adjusted XP before Friday end)
--    - Excludes banned users from promotions while never touching anyone's total_xp
create or replace function public.process_league_week_rollover()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start date := public.current_league_week_start(now());
  v_last_friday date := v_week_start - 1;
  v_prev_week_start date := v_week_start - 7;
  v_promoted integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('graphrs_league_rollover'));

  if exists (
    select 1 from public.league_rollover_state where week_end_friday = v_last_friday
  ) then
    return jsonb_build_object(
      'processed', false,
      'last_friday', v_last_friday
    );
  end if;

  perform set_config('app.allow_stats_update', 'on', true);

  with ended_week_xp as (
    select
      le.id,
      le.user_id,
      le.league_tier,
      le.updated_at,
      greatest(
        coalesce((
          select sum(da.xp_earned)
          from public.daily_activity da
          where da.user_id = le.user_id
            and da.activity_date between v_prev_week_start and v_last_friday
        ), 0),
        case
          when (le.updated_at at time zone 'Europe/Berlin')::date <= v_last_friday
            then coalesce(le.weekly_xp, 0)
          else 0
        end
      ) as week_xp
    from public.leaderboard_entries le
    join public.profiles p on p.id = le.user_id
    where le.user_id is not null
      and coalesce(p.is_banned, false) = false
  ),
  ranked as (
    select
      id,
      league_tier,
      row_number() over (
        partition by league_tier
        order by week_xp desc, updated_at asc
      ) as rn
    from ended_week_xp
    where week_xp > 0
      and league_tier between 1 and 4
  ),
  promoted as (
    update public.leaderboard_entries le
       set league_tier = least(5, le.league_tier + 1),
           trend = 'up',
           last_promoted_week = v_week_start,
           last_promoted_tier = least(5, le.league_tier + 1),
           updated_at = now()
      from ranked r
     where le.id = r.id
       and r.rn <= 3
     returning le.id
  )
  select count(*) into v_promoted from promoted;

  -- Reset leaderboard weekly_xp for the new week (preserving current week's earned XP)
  update public.leaderboard_entries le
     set weekly_xp = coalesce((
           select sum(da.xp_earned)
           from public.daily_activity da
           where da.user_id = le.user_id
             and da.activity_date >= v_week_start
         ), 0),
         trend = case when le.last_promoted_week = v_week_start then 'up' else 'same' end,
         updated_at = now()
   where le.user_id is not null
     and exists (
       select 1
       from public.profiles p
       where p.id = le.user_id
         and coalesce(p.is_banned, false) = false
     );

  -- Reset profiles.weekly_xp with an explicit WHERE clause (pg_safeupdate safe), never touching total_xp
  update public.profiles p
     set weekly_xp = coalesce((
           select sum(da.xp_earned)
           from public.daily_activity da
           where da.user_id = p.id
             and da.activity_date >= v_week_start
         ), 0),
         updated_at = now()
   where p.id is not null
     and coalesce(p.is_banned, false) = false;

  insert into public.league_rollover_state (week_end_friday, promoted_count)
  values (v_last_friday, v_promoted)
  on conflict (week_end_friday) do nothing;

  return jsonb_build_object(
    'processed', true,
    'last_friday', v_last_friday,
    'promoted_count', v_promoted
  );
end;
$$;

revoke all on function public.process_league_week_rollover() from public, anon;
grant execute on function public.process_league_week_rollover() to authenticated;

-- 6. RPC for active leaderboard (excludes currently banned users without erasing their stored XP/tier)
drop function if exists public.get_league_leaderboard();
create or replace function public.get_league_leaderboard()
returns setof public.leaderboard_entries
language sql
security definer
stable
set search_path = public
as $$
  select le.*
  from public.leaderboard_entries le
  join public.profiles p on p.id = le.user_id
  where le.user_id is not null
    and coalesce(p.is_banned, false) = false
  order by le.weekly_xp desc, le.updated_at asc
  limit 100;
$$;

revoke all on function public.get_league_leaderboard() from public, anon;
grant execute on function public.get_league_leaderboard() to authenticated;

-- 7. Catch up the most recently ended Friday rollover immediately if it previously failed silently
do $$
declare
  v_last_friday date := public.current_league_week_start(now()) - 1;
begin
  if not exists (
    select 1 from public.league_rollover_state where week_end_friday = v_last_friday
  ) then
    perform public.process_league_week_rollover();
  end if;
end;
$$;
