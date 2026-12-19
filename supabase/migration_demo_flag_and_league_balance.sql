-- ============================================================================
-- Graph.rs(a) — Demo Flag (is_demo) & Balanced League Distribution (50 Demos)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

-- 1. Add is_demo flag on profiles so demo accounts are explicitly tagged
--    and excluded from any automatic streak resets.
alter table public.profiles
  add column if not exists is_demo boolean not null default false;

update public.profiles
   set is_demo = true
 where id::text like 'd0000000-0000-4000-8000-%';

-- 2. Rebalance the 50 demo users across all 5 leagues:
--    Tier 1 (Bronze):  13 users (#01..#13)
--    Tier 2 (Silber):  11 users (#14..#24)
--    Tier 3 (Gold):    10 users (#25..#34)
--    Tier 4 (Rubin):    9 users (#35..#43)
--    Tier 5 (Diamant):  7 users (#44..#50)
update public.leaderboard_entries
   set league_tier = case
     when right(user_id::text, 2)::int between 1 and 13 then 1
     when right(user_id::text, 2)::int between 14 and 24 then 2
     when right(user_id::text, 2)::int between 25 and 34 then 3
     when right(user_id::text, 2)::int between 35 and 43 then 4
     else 5
   end
 where user_id::text like 'd0000000-0000-4000-8000-%';

-- 3. Verify distribution per league
select league_tier, count(*) as user_count
  from public.leaderboard_entries
 where user_id::text like 'd0000000-0000-4000-8000-%'
 group by league_tier
 order by league_tier;
