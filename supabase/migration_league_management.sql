-- ============================================================================
-- Graph.rs(a) — Allow Moving Users Between Leagues in Supabase (Table Editor & SQL)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
--
-- Behavior:
--   1. Ensures leaderboard_entries.league_tier is always valid (1..5).
--   2. Updates protect_leaderboard_stats() so Supabase Dashboard (postgres /
--      supabase_admin / service_role) and App Admins can freely move any user
--      between leagues (1..5), while normal users still cannot spoof XP/league.
--   3. Adds admin UPDATE RLS policy on public.leaderboard_entries.
--   4. Adds helper RPC public.set_user_league(p_user_id uuid, p_league_tier int).
-- ============================================================================

-- 1. Enforce valid league_tier range (1..5)
alter table public.leaderboard_entries
  drop constraint if exists leaderboard_entries_league_tier_check;

alter table public.leaderboard_entries
  add constraint leaderboard_entries_league_tier_check
  check (league_tier between 1 and 5);

-- 2. Update protect_leaderboard_stats() trigger
create or replace function public.protect_leaderboard_stats()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Always clamp league_tier to 1..5
  new.league_tier := greatest(1, least(5, coalesce(new.league_tier, 1)));

  -- Allow internal RPCs, Supabase Dashboard/SQL roles, and verified App Admins
  if current_setting('app.allow_stats_update', true) = 'on'
     or current_user not in ('authenticated', 'anon')
     or public.is_current_user_admin() then
    return new;
  end if;

  -- Block direct stat spoofing by regular authenticated/anon clients
  if tg_op = 'INSERT' then
    new.weekly_xp := 0;
    new.streak_days := 0;
    new.league_tier := 1;
  else
    new.weekly_xp := old.weekly_xp;
    new.streak_days := old.streak_days;
    new.league_tier := old.league_tier;
  end if;

  return new;
end;
$$;

-- 3. Allow verified App Admins to update leaderboard_entries (e.g. moving leagues)
drop policy if exists "leaderboard_admin_update" on public.leaderboard_entries;
create policy "leaderboard_admin_update" on public.leaderboard_entries
  for update to authenticated
  using (public.is_current_user_admin())
  with check (public.is_current_user_admin());

-- 4. Convenience RPC to move a user to a specific league tier (1..5)
create or replace function public.set_user_league(
  p_user_id uuid,
  p_league_tier integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tier integer := greatest(1, least(5, coalesce(p_league_tier, 1)));
  v_updated public.leaderboard_entries%rowtype;
begin
  if current_user in ('authenticated', 'anon') and not public.is_current_user_admin() then
    raise exception 'ADMIN_ONLY: Nur Admins dürfen Benutzer zwischen Ligen verschieben.';
  end if;

  perform set_config('app.allow_stats_update', 'on', true);

  update public.leaderboard_entries
  set
    league_tier = v_tier,
    trend = case
      when v_tier > league_tier then 'up'
      when v_tier < league_tier then 'down'
      else 'same'
    end,
    updated_at = now()
  where user_id = p_user_id
  returning * into v_updated;

  if not found then
    raise exception 'USER_NOT_FOUND_IN_LEADERBOARD';
  end if;

  return jsonb_build_object(
    'user_id', v_updated.user_id,
    'display_name', v_updated.display_name,
    'league_tier', v_updated.league_tier
  );
end;
$$;

grant execute on function public.set_user_league(uuid, integer) to authenticated;
