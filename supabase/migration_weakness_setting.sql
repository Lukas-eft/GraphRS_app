-- ============================================================================
-- Graph.rs(a) — Optional "Practice Weak Spots" Setting Stored in Supabase
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

alter table public.profiles
  add column if not exists show_weakness_practice boolean not null default true;
