-- ============================================================================
-- Graph.rs(a) — Automatic Progressive Weekly XP for Demo/Bot Accounts
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
--
-- How it works:
--   - Every Saturday 00:00 (Europe/Berlin), process_league_week_rollover()
--     resets weekly_xp for the new week.
--   - sync_demo_bots_weekly_xp() deterministically computes realistic,
--     monotonically increasing weekly XP for each of the 50 demo accounts
--     (d0000000-0000-4000-8000-%) based on how many hours have elapsed in
--     the current 168-hour Saturday -> Friday league week.
--   - Called automatically inside get_league_leaderboard() so bots NEVER
--     sit at 0 XP in any new week — zero external cron required.
-- ============================================================================

create or replace function public.sync_demo_bots_weekly_xp()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_week_start date := public.current_league_week_start(now());
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_week_start_ts timestamptz := (v_week_start::timestamp at time zone 'Europe/Berlin');
  v_hours_elapsed numeric := greatest(1.0, least(168.0, extract(epoch from (now() - v_week_start_ts)) / 3600.0));
  v_updated integer := 0;
  rec record;
  v_hash bigint;
  v_tier_bonus integer;
  v_week_target integer;
  v_active_bias numeric;
  v_progress numeric;
  v_computed_xp integer;
  v_delta integer;
  v_today_xp integer;
  v_today_mins integer;
  v_today_lessons integer;
begin
  perform set_config('app.allow_stats_update', 'on', true);

  for rec in
    select
      le.id as entry_id,
      le.user_id,
      coalesce(le.league_tier, 1) as league_tier,
      coalesce(le.weekly_xp, 0) as current_weekly_xp
    from public.leaderboard_entries le
    join public.profiles p on p.id = le.user_id
    where le.user_id::text like 'd0000000-0000-4000-8000-%'
      and coalesce(p.is_banned, false) = false
  loop
    -- Deterministic per-bot, per-week hash so rankings naturally vary each week
    v_hash := abs(hashtext(rec.user_id::text || ':' || v_week_start::text)::bigint);

    -- Realistic Friday target XP scaled gently by league tier (1..5)
    v_tier_bonus := (greatest(1, least(5, rec.league_tier)) - 1) * 140;
    v_week_target := 180 + v_tier_bonus + (v_hash % 820)::integer; -- e.g. 180..1560 XP by Friday

    -- Some bots start learning earlier on Saturday, others ramp up mid-week
    v_active_bias := ((v_hash / 7) % 100)::numeric / 1000.0; -- 0.000 .. 0.099
    v_progress := least(1.0, greatest(0.05, power(v_hours_elapsed / 168.0, 0.82) + v_active_bias));

    -- Round to realistic multiples of 5 XP
    v_computed_xp := greatest(15, (round((v_week_target * v_progress) / 5.0) * 5)::integer);

    -- Monotonic within the week: only increase when time progresses
    if v_computed_xp > rec.current_weekly_xp then
      v_delta := v_computed_xp - rec.current_weekly_xp;

      update public.leaderboard_entries
         set weekly_xp = v_computed_xp,
             trend = case
               when v_delta >= 30 then 'up'
               when (v_hash % 5) = 0 then 'down'
               else 'same'
             end,
             updated_at = now()
       where id = rec.entry_id;

      update public.profiles
         set weekly_xp = v_computed_xp,
             total_xp = coalesce(total_xp, 0) + v_delta,
             updated_at = now()
       where id = rec.user_id;

      -- Keep today's daily_activity realistically populated for bot public profiles
      v_today_xp := greatest(20, least(180, v_delta));
      v_today_lessons := greatest(1, least(4, round(v_today_xp / 40.0)::integer));
      v_today_mins := v_today_lessons * (6 + (v_hash % 6)::integer);

      insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
      values (rec.user_id, v_today, v_today_mins, v_today_lessons, v_today_xp)
      on conflict (user_id, activity_date) do update set
        minutes_learned = greatest(public.daily_activity.minutes_learned, excluded.minutes_learned),
        lessons_completed = greatest(public.daily_activity.lessons_completed, excluded.lessons_completed),
        xp_earned = greatest(public.daily_activity.xp_earned, excluded.xp_earned);

      v_updated := v_updated + 1;
    end if;
  end loop;

  return v_updated;
end;
$$;

revoke all on function public.sync_demo_bots_weekly_xp() from public, anon;
grant execute on function public.sync_demo_bots_weekly_xp() to authenticated;

-- Hook sync_demo_bots_weekly_xp() into get_league_leaderboard() so every week
-- automatically progresses realistic bot XP whenever the leaderboard is loaded.
drop function if exists public.get_league_leaderboard();
create or replace function public.get_league_leaderboard()
returns setof public.leaderboard_entries
language plpgsql
security definer
volatile
set search_path = public
as $$
begin
  perform public.sync_demo_bots_weekly_xp();

  return query
  select le.*
  from public.leaderboard_entries le
  join public.profiles p on p.id = le.user_id
  where le.user_id is not null
    and coalesce(p.is_banned, false) = false
  order by le.weekly_xp desc, le.updated_at asc
  limit 100;
end;
$$;

revoke all on function public.get_league_leaderboard() from public, anon;
grant execute on function public.get_league_leaderboard() to authenticated;

-- Run immediately so current week's bot XP is populated right away
select public.sync_demo_bots_weekly_xp() as bots_updated;
