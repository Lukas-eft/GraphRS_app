import { supabase } from './supabase';
import type {
  Course,
  DailyActivity,
  LeaderboardEntry,
  Lesson,
  OnboardingDraft,
  Profile,
  Tutorial,
  UserLessonProgress,
  UserTutorialProgress,
} from '../types/database';

export interface WorkspaceData {
  profile: Profile;
  courses: Course[];
  lessons: Lesson[];
  lessonProgress: Record<string, UserLessonProgress>;
  tutorials: Tutorial[];
  tutorialProgress: Record<string, UserTutorialProgress>;
  dailyActivity: DailyActivity[];
  leaderboard: LeaderboardEntry[];
}

export function computeInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'DU';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function computeUsername(name: string, email?: string): string {
  const raw = name.trim().split(/\s+/)[0] || email?.split('@')[0] || 'lerner';
  const base = raw
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9_]/g, '');
  return base || 'lerner';
}

function formatLocalIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getTodayIso(): string {
  return formatLocalIsoDate(new Date());
}

function getLast7DaysStartIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  return formatLocalIsoDate(d);
}

function computeConsecutiveStreak(activityDates: string[], todayIso: string): number {
  const activeSet = new Set(activityDates);
  activeSet.add(todayIso);
  let streak = 0;
  const cursor = new Date(`${todayIso}T12:00:00`);
  while (activeSet.has(formatLocalIsoDate(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return Math.max(1, streak);
}

/**
 * Fetches curriculum courses from Supabase matching school_type, branch, and grade_level.
 * Prioritizes exact grade + branch, then grade + ALL, then same grade in same school_type.
 */
async function fetchCurriculumCourses(
  schoolType: string,
  branch: string,
  gradeLevel: string
): Promise<{ matchedCourses: Course[]; primaryCourseId: string }> {
  const { data } = await supabase
    .from('courses')
    .select('*')
    .eq('school_type', schoolType)
    .order('sort_order', { ascending: true });

  const allMatchingSchool = (data || []) as Course[];
  const exactGradeBranch = allMatchingSchool.find(
    (c) => c.grade_level === gradeLevel && c.branch === branch
  );
  const exactGradeAll = allMatchingSchool.find(
    (c) => c.grade_level === gradeLevel && c.branch === 'ALL'
  );
  const exactGradeAnyBranch = allMatchingSchool.find((c) => c.grade_level === gradeLevel);
  const branchFallback = allMatchingSchool.find(
    (c) => c.branch === branch || c.branch === 'ALL'
  );
  const primary =
    exactGradeBranch ||
    exactGradeAll ||
    exactGradeAnyBranch ||
    branchFallback ||
    allMatchingSchool[0];

  if (!primary) {
    // Ultimate fallback if a combination has no dedicated curriculum course
    const { data: fallback } = await supabase
      .from('courses')
      .select('*')
      .eq('is_default', true)
      .order('sort_order', { ascending: true })
      .limit(1);
    const fb = (fallback || []) as Course[];
    return { matchedCourses: fb, primaryCourseId: fb[0]?.id || 'math-1' };
  }

  // Only include the user's current curriculum course (not all other grades)
  return { matchedCourses: [primary], primaryCourseId: primary.id };
}

export async function signUpWithOnboarding(params: {
  email: string;
  password: string;
  fullName: string;
  onboarding: OnboardingDraft;
}): Promise<{ userId: string }> {
  const { email, password, fullName, onboarding } = params;
  const cleanName = fullName.trim() || email.split('@')[0] || 'Lernender';
  const initials = computeInitials(cleanName);
  const username = computeUsername(cleanName, email);
  const lessonsGoal = Math.max(1, Math.min(10, Math.round(onboarding.dailyMinutes / 7)));

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: cleanName,
        school_type: onboarding.schoolType,
        branch: onboarding.branch,
        grade_level: onboarding.gradeLevel,
        learning_goals: onboarding.goals,
        daily_minutes_goal: onboarding.dailyMinutes,
        daily_reminder: onboarding.dailyReminder,
      },
    },
  });

  if (error) {
    throw new Error(translateAuthError(error.message));
  }

  const user = data.user;
  if (!user) {
    throw new Error('Konto konnte nicht erstellt werden. Bitte versuche es erneut.');
  }

  const { primaryCourseId } = await fetchCurriculumCourses(
    onboarding.schoolType,
    onboarding.branch,
    onboarding.gradeLevel
  );

  // Save full profile + onboarding curriculum data into public.profiles
  const { error: profileError } = await supabase.from('profiles').upsert({
    id: user.id,
    full_name: cleanName,
    username,
    avatar_initials: initials,
    school_type: onboarding.schoolType,
    branch: onboarding.branch,
    grade_level: onboarding.gradeLevel,
    learning_goals: onboarding.goals,
    daily_minutes_goal: onboarding.dailyMinutes,
    daily_lessons_goal: lessonsGoal,
    daily_reminder: onboarding.dailyReminder,
    sound_effects: true,
    haptic_feedback: true,
    theme: 'dark',
    active_course_id: primaryCourseId,
    streak_days: 1,
    best_streak_days: 1,
    weekly_xp: 0,
    total_xp: 0,
    total_minutes_week: 0,
    onboarding_completed: true,
  });

  if (profileError) {
    throw new Error(`Profil konnte nicht gespeichert werden: ${profileError.message}`);
  }

  // Register real user in Graph-Liga leaderboard
  await supabase.from('leaderboard_entries').upsert({
    id: `user-${user.id}`,
    user_id: user.id,
    display_name: cleanName.split(/\s+/)[0] || cleanName,
    avatar_initials: initials,
    streak_days: 1,
    weekly_xp: 0,
    trend: 'up',
    league_tier: 4,
    school_type: onboarding.schoolType,
    grade_level: onboarding.gradeLevel,
  });

  return { userId: user.id };
}

export async function signInWithEmail(email: string, password: string): Promise<{ userId: string }> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw new Error(translateAuthError(error.message));
  }
  if (!data.user) {
    throw new Error('Anmeldung fehlgeschlagen.');
  }
  return { userId: data.user.id };
}

export async function signOutUser(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' });
}

export async function loadUserWorkspace(userId: string): Promise<WorkspaceData> {
  let { data: profileData } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (!profileData) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const meta = user?.user_metadata || {};
    const fullName = (meta.full_name as string) || user?.email?.split('@')[0] || 'Lernender';
    const initials = computeInitials(fullName);
    const username = computeUsername(fullName, user?.email);
    const schoolType = (meta.school_type as string) || 'Gymnasium';
    const branch = (meta.branch as string) || 'NTG';
    const gradeLevel = (meta.grade_level as string) || '10. Klasse';
    const { primaryCourseId } = await fetchCurriculumCourses(schoolType, branch, gradeLevel);

    const { data: inserted, error: insertErr } = await supabase
      .from('profiles')
      .upsert({
        id: userId,
        full_name: fullName,
        username,
        avatar_initials: initials,
        school_type: schoolType,
        branch,
        grade_level: gradeLevel,
        learning_goals: Array.isArray(meta.learning_goals) ? meta.learning_goals : ['exams'],
        daily_minutes_goal: Number(meta.daily_minutes_goal) || 15,
        daily_lessons_goal: 2,
        daily_reminder: meta.daily_reminder !== false,
        active_course_id: primaryCourseId,
      })
      .select('*')
      .single();

    if (insertErr || !inserted) {
      throw new Error(insertErr?.message || 'Profil konnte nicht geladen werden.');
    }
    profileData = inserted;
  }

  let profile = profileData as Profile;

  // 1. Pull curriculum courses matching user's Schulform + Zweig + Klasse from Supabase
  const { matchedCourses, primaryCourseId } = await fetchCurriculumCourses(
    profile.school_type || 'Gymnasium',
    profile.branch || 'NTG',
    profile.grade_level || '10. Klasse'
  );

  // 2. Also pull any teacher-code courses the user explicitly joined via user_courses
  const { data: userCourseRows } = await supabase
    .from('user_courses')
    .select('course_id')
    .eq('user_id', userId);

  const joinedIds = (userCourseRows || []).map((r) => r.course_id);
  let customJoinedCourses: Course[] = [];
  if (joinedIds.length > 0) {
    const { data: joinedCourseData } = await supabase
      .from('courses')
      .select('*')
      .in('id', joinedIds);
    customJoinedCourses = (joinedCourseData || []) as Course[];
  }

  // Merge curriculum courses + joined teacher courses (deduplicated)
  const courseMap = new Map<string, Course>();
  matchedCourses.forEach((c) => courseMap.set(c.id, c));
  customJoinedCourses.forEach((c) => courseMap.set(c.id, c));
  const courses = Array.from(courseMap.values());

  // If user's active_course_id isn't in their curriculum/joined list yet, switch to primary curriculum course
  if (!courseMap.has(profile.active_course_id)) {
    const { data: updatedProf } = await supabase
      .from('profiles')
      .update({ active_course_id: primaryCourseId, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .select('*')
      .single();
    if (updatedProf) profile = updatedProf as Profile;
  }

  // Ensure real user's leaderboard entry is synced
  await supabase.from('leaderboard_entries').upsert(
    {
      id: `user-${userId}`,
      user_id: userId,
      display_name: profile.full_name.split(/\s+/)[0] || profile.full_name || 'Du',
      avatar_initials: profile.avatar_initials,
      streak_days: profile.streak_days,
      weekly_xp: profile.weekly_xp,
      trend: 'up',
      league_tier: 4,
      school_type: profile.school_type || 'Gymnasium',
      grade_level: profile.grade_level || '10. Klasse',
    },
    { onConflict: 'id' }
  );

  const courseIds = courses.map((c) => c.id);

  // Pull lessons, progress, tutorials, activity, and 100% REAL leaderboard entries from Supabase
  const [
    lessonsRes,
    lessonProgRes,
    tutorialsRes,
    tutProgRes,
    activityRes,
    leaderboardRes,
  ] = await Promise.all([
    supabase
      .from('lessons')
      .select('*')
      .in('course_id', courseIds.length > 0 ? courseIds : [primaryCourseId])
      .order('section_index', { ascending: true })
      .order('sort_order', { ascending: true }),
    supabase.from('user_lesson_progress').select('*').eq('user_id', userId),
    supabase.from('tutorials').select('*').order('sort_order', { ascending: true }),
    supabase.from('user_tutorial_progress').select('*').eq('user_id', userId),
    supabase
      .from('daily_activity')
      .select('*')
      .eq('user_id', userId)
      .order('activity_date', { ascending: true }),
    supabase
      .from('leaderboard_entries')
      .select('*')
      .not('user_id', 'is', null)
      .order('weekly_xp', { ascending: false })
      .limit(50),
  ]);

  const lessonProgress: Record<string, UserLessonProgress> = {};
  (lessonProgRes.data || []).forEach((row) => {
    lessonProgress[row.lesson_id] = row as UserLessonProgress;
  });

  const tutorialProgress: Record<string, UserTutorialProgress> = {};
  (tutProgRes.data || []).forEach((row) => {
    tutorialProgress[row.tutorial_id] = row as UserTutorialProgress;
  });

  const dailyActivity = (activityRes.data || []) as DailyActivity[];
  const weekStartIso = getLast7DaysStartIso();
  const rollingWeekMinutes = dailyActivity
    .filter((a) => a.activity_date >= weekStartIso)
    .reduce((sum, a) => sum + (a.minutes_learned || 0), 0);
  if (dailyActivity.length > 0) {
    profile = { ...profile, total_minutes_week: rollingWeekMinutes };
  }

  return {
    profile,
    courses,
    lessons: (lessonsRes.data || []) as Lesson[],
    lessonProgress,
    tutorials: (tutorialsRes.data || []) as Tutorial[],
    tutorialProgress,
    dailyActivity,
    leaderboard: (leaderboardRes.data || []) as LeaderboardEntry[],
  };
}

export async function fetchRealLeaderboard(): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase
    .from('leaderboard_entries')
    .select('*')
    .not('user_id', 'is', null)
    .order('weekly_xp', { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(error.message);
  }
  return (data || []) as LeaderboardEntry[];
}

export async function updateCurriculumInDb(
  userId: string,
  schoolType: string,
  branch: string,
  gradeLevel: string
): Promise<WorkspaceData> {
  const { primaryCourseId } = await fetchCurriculumCourses(schoolType, branch, gradeLevel);

  const { error } = await supabase
    .from('profiles')
    .update({
      school_type: schoolType,
      branch,
      grade_level: gradeLevel,
      active_course_id: primaryCourseId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) {
    throw new Error(error.message);
  }

  await supabase
    .from('leaderboard_entries')
    .update({
      school_type: schoolType,
      grade_level: gradeLevel,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);

  return loadUserWorkspace(userId);
}

export async function updateProfileInDb(
  userId: string,
  patch: Partial<Profile>
): Promise<Profile> {
  // Never allow client-side updates to modify is_admin
  const { is_admin: _ignoredAdmin, ...safePatch } = patch;
  const { data, error } = await supabase
    .from('profiles')
    .update({ ...safePatch, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Änderung konnte nicht gespeichert werden.');
  }

  if (patch.full_name || patch.avatar_initials) {
    const updated = data as Profile;
    await supabase
      .from('leaderboard_entries')
      .update({
        display_name: updated.full_name.split(/\s+/)[0] || updated.full_name,
        avatar_initials: updated.avatar_initials,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);
  }

  return data as Profile;
}

export async function joinCourseByCode(
  userId: string,
  rawCode: string
): Promise<{ course: Course; lessons: Lesson[] }> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleanCode.length < 4) {
    throw new Error('Bitte gib einen gültigen Code ein (mind. 4 Zeichen, nur Buchstaben/Zahlen/-).');
  }

  const { data: existingCourse, error: lookupErr } = await supabase
    .from('courses')
    .select('*')
    .eq('code', cleanCode)
    .maybeSingle();

  if (lookupErr) {
    throw new Error(lookupErr.message);
  }

  if (!existingCourse) {
    throw new Error('Kein Kurs mit diesem Code gefunden. Bitte prüfe den Code deiner Lehrkraft.');
  }

  const course = existingCourse as Course;

  const { error: enrollErr } = await supabase
    .from('user_courses')
    .upsert({ user_id: userId, course_id: course.id }, { onConflict: 'user_id,course_id' });

  if (enrollErr) {
    throw new Error(enrollErr.message);
  }

  const { error: profErr } = await supabase
    .from('profiles')
    .update({ active_course_id: course.id, updated_at: new Date().toISOString() })
    .eq('id', userId);

  if (profErr) {
    throw new Error(profErr.message);
  }

  const { data: courseLessons } = await supabase
    .from('lessons')
    .select('*')
    .eq('course_id', course.id)
    .order('section_index', { ascending: true })
    .order('sort_order', { ascending: true });

  return { course, lessons: (courseLessons || []) as Lesson[] };
}

export async function completeLessonInDb(params: {
  userId: string;
  lesson: Lesson;
  score: number;
  profile: Profile;
}): Promise<{
  profile: Profile;
  lessonProgress: UserLessonProgress;
  todayActivity: DailyActivity;
  leaderboard: LeaderboardEntry[];
}> {
  const { userId, lesson, score, profile } = params;
  const nowIso = new Date().toISOString();
  const today = getTodayIso();

  // Prefer server-side SECURITY DEFINER RPC when installed
  const { error: rpcError } = await supabase.rpc('complete_lesson_secure', {
    p_lesson_id: lesson.id,
    p_score: score,
  });

  if (!rpcError) {
    const [profRes, progRes, todayActRes, leaderboard] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).single(),
      supabase
        .from('user_lesson_progress')
        .select('*')
        .eq('user_id', userId)
        .eq('lesson_id', lesson.id)
        .single(),
      supabase
        .from('daily_activity')
        .select('*')
        .eq('user_id', userId)
        .eq('activity_date', today)
        .maybeSingle(),
      fetchRealLeaderboard(),
    ]);

    return {
      profile: (profRes.data || profile) as Profile,
      lessonProgress: progRes.data as UserLessonProgress,
      todayActivity: (todayActRes.data || {
        activity_date: today,
        minutes_learned: lesson.duration_minutes,
        lessons_completed: 1,
        xp_earned: lesson.xp_reward,
      }) as DailyActivity,
      leaderboard,
    };
  }

  // Fallback when complete_lesson_secure RPC is not yet deployed
  const isMissingRpc =
    rpcError.code === 'PGRST202' ||
    rpcError.message.toLowerCase().includes('complete_lesson_secure');
  if (!isMissingRpc) {
    throw new Error(rpcError.message);
  }

  // Guard: do not allow repeating / re-awarding XP for an already completed lesson
  const { data: existingProgress } = await supabase
    .from('user_lesson_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('lesson_id', lesson.id)
    .maybeSingle();

  if (existingProgress?.status === 'completed') {
    const leaderboard = await fetchRealLeaderboard();
    const { data: todayAct } = await supabase
      .from('daily_activity')
      .select('*')
      .eq('user_id', userId)
      .eq('activity_date', today)
      .maybeSingle();

    return {
      profile,
      lessonProgress: existingProgress as UserLessonProgress,
      todayActivity: (todayAct || {
        activity_date: today,
        minutes_learned: 0,
        lessons_completed: 0,
        xp_earned: 0,
      }) as DailyActivity,
      leaderboard,
    };
  }

  const { data: progRow, error: progErr } = await supabase
    .from('user_lesson_progress')
    .upsert(
      {
        user_id: userId,
        lesson_id: lesson.id,
        status: 'completed',
        score,
        completed_at: nowIso,
      },
      { onConflict: 'user_id,lesson_id' }
    )
    .select('*')
    .single();

  if (progErr || !progRow) {
    throw new Error(progErr?.message || 'Lektionsfortschritt konnte nicht gespeichert werden.');
  }

  const { data: existingToday } = await supabase
    .from('daily_activity')
    .select('*')
    .eq('user_id', userId)
    .eq('activity_date', today)
    .maybeSingle();

  const nextMinutes = (existingToday?.minutes_learned || 0) + lesson.duration_minutes;
  const nextLessons = (existingToday?.lessons_completed || 0) + 1;
  const nextDayXp = (existingToday?.xp_earned || 0) + lesson.xp_reward;

  const { data: todayAct } = await supabase
    .from('daily_activity')
    .upsert(
      {
        user_id: userId,
        activity_date: today,
        minutes_learned: nextMinutes,
        lessons_completed: nextLessons,
        xp_earned: nextDayXp,
      },
      { onConflict: 'user_id,activity_date' }
    )
    .select('*')
    .single();

  // Compute accurate streak and rolling 7-day weekly XP/minutes from daily_activity + fresh DB profile
  const [{ data: freshProfData }, { data: allActivities }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase
      .from('daily_activity')
      .select('activity_date, minutes_learned, lessons_completed, xp_earned')
      .eq('user_id', userId)
      .order('activity_date', { ascending: false }),
  ]);

  const baseProfile = (freshProfData as Profile | null) || profile;
  const activityRows = (allActivities || []) as DailyActivity[];
  const weekStartIso = getLast7DaysStartIso();
  const recentWeek = activityRows.filter((a) => a.activity_date >= weekStartIso);
  const nextWeeklyXp = recentWeek.reduce((sum, a) => sum + (a.xp_earned || 0), 0);
  const nextWeekMinutes = recentWeek.reduce((sum, a) => sum + (a.minutes_learned || 0), 0);
  const nextTotalXp = baseProfile.total_xp + lesson.xp_reward;
  const nextStreak = computeConsecutiveStreak(
    activityRows.filter((a) => a.lessons_completed > 0 || a.minutes_learned > 0).map((a) => a.activity_date),
    today
  );
  const nextBestStreak = Math.max(baseProfile.best_streak_days, nextStreak);

  const updatedProfile = await updateProfileInDb(userId, {
    weekly_xp: nextWeeklyXp,
    total_xp: nextTotalXp,
    total_minutes_week: nextWeekMinutes,
    streak_days: nextStreak,
    best_streak_days: nextBestStreak,
  });

  await supabase
    .from('leaderboard_entries')
    .upsert(
      {
        id: `user-${userId}`,
        user_id: userId,
        display_name: updatedProfile.full_name.split(/\s+/)[0] || updatedProfile.full_name,
        avatar_initials: updatedProfile.avatar_initials,
        streak_days: nextStreak,
        weekly_xp: nextWeeklyXp,
        trend: 'up',
        league_tier: 4,
        school_type: updatedProfile.school_type,
        grade_level: updatedProfile.grade_level,
        updated_at: nowIso,
      },
      { onConflict: 'id' }
    );

  const leaderboard = await fetchRealLeaderboard();

  return {
    profile: updatedProfile,
    lessonProgress: progRow as UserLessonProgress,
    todayActivity: (todayAct || {
      activity_date: today,
      minutes_learned: nextMinutes,
      lessons_completed: nextLessons,
      xp_earned: nextDayXp,
    }) as DailyActivity,
    leaderboard,
  };
}

export async function saveTutorialProgressInDb(
  userId: string,
  tutorialId: string,
  progressPercent: number
): Promise<UserTutorialProgress> {
  const clamped = Math.max(0, Math.min(100, Math.round(progressPercent)));
  const status: 'new' | 'in_progress' | 'completed' =
    clamped >= 95 ? 'completed' : clamped > 0 ? 'in_progress' : 'new';
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from('user_tutorial_progress')
    .upsert(
      {
        user_id: userId,
        tutorial_id: tutorialId,
        progress_percent: clamped,
        status,
        updated_at: nowIso,
      },
      { onConflict: 'user_id,tutorial_id' }
    )
    .select('*')
    .maybeSingle();

  if (!error && data) {
    return data as UserTutorialProgress;
  }

  // Fallback on conflict / 409 if unique index on (user_id, tutorial_id) differs
  const { data: existing } = await supabase
    .from('user_tutorial_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('tutorial_id', tutorialId)
    .maybeSingle();

  if (existing) {
    const { data: updated, error: updErr } = await supabase
      .from('user_tutorial_progress')
      .update({
        progress_percent: clamped,
        status,
        updated_at: nowIso,
      })
      .eq('user_id', userId)
      .eq('tutorial_id', tutorialId)
      .select('*')
      .single();

    if (updErr || !updated) {
      throw new Error(updErr?.message || 'Videofortschritt konnte nicht aktualisiert werden.');
    }
    return updated as UserTutorialProgress;
  }

  throw new Error(error?.message || 'Videofortschritt konnte nicht gespeichert werden.');
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-Mail oder Passwort ist falsch.';
  }
  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return 'Diese E-Mail-Adresse ist bereits registriert. Bitte melde dich an.';
  }
  if (lower.includes('password should be at least')) {
    return 'Das Passwort muss mindestens 6 Zeichen lang sein.';
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return 'Bitte gib eine gültige E-Mail-Adresse ein.';
  }
  return message;
}

// ============================================================================
// ADMIN PANEL APIs (Protected server-side via is_current_user_admin() RLS)
// ============================================================================

export interface AdminCatalogData {
  courses: Course[];
  lessons: Lesson[];
  tutorials: Tutorial[];
}

export async function fetchAdminCatalog(): Promise<AdminCatalogData> {
  const [coursesRes, lessonsRes, tutorialsRes] = await Promise.all([
    supabase.from('courses').select('*').order('sort_order', { ascending: true }),
    supabase
      .from('lessons')
      .select('*')
      .order('course_id', { ascending: true })
      .order('section_index', { ascending: true })
      .order('sort_order', { ascending: true }),
    supabase.from('tutorials').select('*').order('sort_order', { ascending: true }),
  ]);

  if (coursesRes.error) throw new Error(coursesRes.error.message);
  if (lessonsRes.error) throw new Error(lessonsRes.error.message);
  if (tutorialsRes.error) throw new Error(tutorialsRes.error.message);

  return {
    courses: (coursesRes.data || []) as Course[],
    lessons: (lessonsRes.data || []) as Lesson[],
    tutorials: (tutorialsRes.data || []) as Tutorial[],
  };
}

export async function uploadTutorialVideo(
  file: File
): Promise<{ publicUrl: string; storagePath: string }> {
  const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
  const baseName = file.name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'video';
  const storagePath = `${Date.now()}-${baseName}.${ext || 'mp4'}`;

  const { error: uploadErr } = await supabase.storage
    .from('tutorial-videos')
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'video/mp4',
    });

  if (uploadErr) {
    throw new Error(`Video-Upload fehlgeschlagen: ${uploadErr.message}`);
  }

  const { data } = supabase.storage.from('tutorial-videos').getPublicUrl(storagePath);
  return {
    publicUrl: data.publicUrl,
    storagePath,
  };
}

export async function deleteTutorialVideoFromStorage(storagePath: string): Promise<void> {
  if (!storagePath) return;
  await supabase.storage.from('tutorial-videos').remove([storagePath]);
}

export async function upsertTutorialAsAdmin(
  payload: Omit<Tutorial, 'id'> & { id?: string }
): Promise<Tutorial> {
  const id =
    payload.id ||
    `tut-${payload.title
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24)}-${Date.now().toString(36).slice(-4)}`;

  const row = {
    id,
    course_id: payload.course_id || null,
    unit_label: payload.unit_label,
    section_label: payload.section_label,
    category: payload.category,
    title: payload.title,
    subtitle: payload.subtitle,
    description: payload.description,
    duration: payload.duration,
    duration_seconds: payload.duration_seconds,
    formula: payload.formula,
    thumb_type: payload.thumb_type,
    is_featured: payload.is_featured,
    sort_order: payload.sort_order,
    chapters: payload.chapters,
    video_url: payload.video_url || null,
    video_storage_path: payload.video_storage_path || null,
  };

  const { data, error } = await supabase
    .from('tutorials')
    .upsert(row, { onConflict: 'id' })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Tutorial konnte nicht gespeichert werden.');
  }

  return data as Tutorial;
}

export async function deleteTutorialAsAdmin(tutorial: Tutorial): Promise<void> {
  const { error } = await supabase.from('tutorials').delete().eq('id', tutorial.id);
  if (error) {
    throw new Error(error.message);
  }
  if (tutorial.video_storage_path) {
    await deleteTutorialVideoFromStorage(tutorial.video_storage_path);
  }
}

export async function upsertLessonAsAdmin(
  payload: Omit<Lesson, 'id'> & { id?: string }
): Promise<Lesson> {
  const id =
    payload.id ||
    `les-${payload.course_id.slice(0, 12)}-s${payload.section_index ?? 1}-${Date.now().toString(36)}`;

  const row = {
    id,
    course_id: payload.course_id,
    section_index: payload.section_index ?? 1,
    section_title: payload.section_title || 'Grundlagen',
    sort_order: payload.sort_order,
    unit_label: payload.unit_label,
    title: payload.title,
    subtitle: payload.subtitle,
    duration_minutes: payload.duration_minutes,
    xp_reward: payload.xp_reward,
    node_type: payload.node_type,
    related_tutorial_id: payload.related_tutorial_id || null,
    curriculum_ref: payload.curriculum_ref || '',
    questions: payload.questions,
  };

  const { data, error } = await supabase
    .from('lessons')
    .upsert(row, { onConflict: 'id' })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Lektion konnte nicht gespeichert werden.');
  }

  return data as Lesson;
}

export async function deleteLessonAsAdmin(lessonId: string): Promise<void> {
  const { error } = await supabase.from('lessons').delete().eq('id', lessonId);
  if (error) {
    throw new Error(error.message);
  }
}

export async function createCourseAsAdmin(payload: {
  title: string;
  code: string;
  school_type: string;
  branch: string;
  grade_level: string;
  section_label: string;
  unit_title: string;
}): Promise<Course> {
  const cleanCode = payload.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const id = `course-${cleanCode.toLowerCase() || Date.now().toString(36)}-${Date.now()
    .toString(36)
    .slice(-3)}`;

  const { data, error } = await supabase
    .from('courses')
    .insert({
      id,
      title: payload.title.trim(),
      code: cleanCode || null,
      school_type: payload.school_type || null,
      branch: payload.branch || null,
      grade_level: payload.grade_level || null,
      section_label: payload.section_label.trim() || 'Abschnitt 01 · Einheit 01',
      unit_title: payload.unit_title.trim() || 'Grundlagen.',
      is_default: false,
      sort_order: 80,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Kurs konnte nicht erstellt werden.');
  }

  return data as Course;
}
