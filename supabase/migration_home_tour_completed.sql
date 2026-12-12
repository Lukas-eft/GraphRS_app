-- ============================================================================
-- Graph.rs(a) — Persist First-Time Home Onboarding Tour State in Supabase
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Idempotent migration: safe to re-run in Supabase SQL Editor.
-- ============================================================================

alter table public.profiles
  add column if not exists home_tour_completed boolean not null default false;
