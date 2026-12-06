-- ============================================================================
-- Graph.rs(a) — Custom Profile Avatars (Supabase Storage + Strict Owner RLS)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- ============================================================================

-- 1. Add avatar_url column to profiles & leaderboard_entries
alter table public.profiles
  add column if not exists avatar_url text;

alter table public.leaderboard_entries
  add column if not exists avatar_url text;

-- 2. Create public Storage bucket `avatars` (max 5 MB, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 3. Strict owner-scoped Storage RLS on `avatars` bucket:
--    Everyone can read avatars; each active user can ONLY write/delete inside `avatars/<auth.uid()>/...`
drop policy if exists "avatars_select_public" on storage.objects;
create policy "avatars_select_public" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and public.is_active_account()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and public.is_active_account()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and public.is_active_account()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and public.is_active_account()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- 4. Keep leaderboard_entries.avatar_url synced inside complete_lesson_secure()
create or replace function public.complete_lesson_secure(
  p_lesson_id text,
  p_score integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_lesson public.lessons%rowtype;
  v_profile public.profiles%rowtype;
  v_existing_status text;
  v_clamped_score integer := greatest(0, least(100, coalesce(p_score, 0)));
  v_today date := (now() at time zone 'Europe/Berlin')::date;
  v_cursor date := (now() at time zone 'Europe/Berlin')::date;
  v_streak integer := 0;
  v_weekly_xp integer := 0;
  v_week_minutes integer := 0;
begin
  if v_uid is null or not public.is_active_account() then
    raise exception 'ACCOUNT_REVOKED: Nicht authentifiziert oder Konto entfernt.';
  end if;

  select * into v_lesson from public.lessons where id = p_lesson_id;
  if not found then
    raise exception 'Lektion nicht gefunden.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'ACCOUNT_REVOKED: Profil existiert nicht mehr.';
  end if;

  select status into v_existing_status
  from public.user_lesson_progress
  where user_id = v_uid and lesson_id = p_lesson_id;

  if v_existing_status = 'completed' then
    return jsonb_build_object(
      'already_completed', true,
      'xp_reward', 0,
      'streak_days', v_profile.streak_days,
      'weekly_xp', v_profile.weekly_xp
    );
  end if;

  insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at)
  values (v_uid, p_lesson_id, 'completed', v_clamped_score, now())
  on conflict (user_id, lesson_id) do update set
    status = 'completed',
    score = excluded.score,
    completed_at = excluded.completed_at;

  insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
  values (v_uid, v_today, v_lesson.duration_minutes, 1, v_lesson.xp_reward)
  on conflict (user_id, activity_date) do update set
    minutes_learned = public.daily_activity.minutes_learned + excluded.minutes_learned,
    lessons_completed = public.daily_activity.lessons_completed + 1,
    xp_earned = public.daily_activity.xp_earned + excluded.xp_earned;

  v_streak := 0;
  loop
    exit when not exists (
      select 1 from public.daily_activity
      where user_id = v_uid
        and activity_date = v_cursor
        and (lessons_completed > 0 or minutes_learned > 0)
    );
    v_streak := v_streak + 1;
    v_cursor := v_cursor - 1;
  end loop;
  v_streak := greatest(1, v_streak);

  select
    coalesce(sum(xp_earned), 0),
    coalesce(sum(minutes_learned), 0)
  into v_weekly_xp, v_week_minutes
  from public.daily_activity
  where user_id = v_uid
    and activity_date >= (v_today - 6);

  perform set_config('app.allow_stats_update', 'on', true);

  update public.profiles
  set
    weekly_xp = v_weekly_xp,
    total_xp = total_xp + v_lesson.xp_reward,
    total_minutes_week = v_week_minutes,
    streak_days = v_streak,
    best_streak_days = greatest(best_streak_days, v_streak),
    updated_at = now()
  where id = v_uid;

  insert into public.leaderboard_entries (
    id, user_id, display_name, avatar_initials, avatar_url, streak_days, weekly_xp,
    trend, league_tier, school_type, grade_level, updated_at
  )
  values (
    'user-' || v_uid::text,
    v_uid,
    coalesce(nullif(split_part(v_profile.full_name, ' ', 1), ''), v_profile.full_name, 'Du'),
    v_profile.avatar_initials,
    v_profile.avatar_url,
    v_streak,
    v_weekly_xp,
    'up',
    4,
    v_profile.school_type,
    v_profile.grade_level,
    now()
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_initials = excluded.avatar_initials,
    avatar_url = excluded.avatar_url,
    streak_days = excluded.streak_days,
    weekly_xp = excluded.weekly_xp,
    trend = 'up',
    school_type = excluded.school_type,
    grade_level = excluded.grade_level,
    updated_at = now();

  return jsonb_build_object(
    'already_completed', false,
    'xp_reward', v_lesson.xp_reward,
    'streak_days', v_streak,
    'weekly_xp', v_weekly_xp
  );
end;
$$;
