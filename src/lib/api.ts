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
  const base = (name.trim().split(/\s+/)[0] || email?.split('@')[0] || 'lerner')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
  return base || 'lerner';
}

function getTodayIso(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Fetches curriculum courses from Supabase matching school_type, branch, and grade_level.
 * Returns the exact grade+branch match first, plus other grades in the same school_type/branch.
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
    .in('branch', [branch, 'ALL'])
    .order('sort_order', { ascending: true });

  const allMatchingSchool = (data || []) as Course[];
  const exactGrade = allMatchingSchool.find(
    (c) => c.grade_level === gradeLevel && c.branch === branch
  );
  const gradeFallback = allMatchingSchool.find((c) => c.grade_level === gradeLevel);
  const primary = exactGrade || gradeFallback || allMatchingSchool[0];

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
  await supabase.auth.signOut();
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
      .in('id', joinedIds)
      .eq('is_default', false);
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

  return {
    profile,
    courses,
    lessons: (lessonsRes.data || []) as Lesson[],
    lessonProgress,
    tutorials: (tutorialsRes.data || []) as Tutorial[],
    tutorialProgress,
    dailyActivity: (activityRes.data || []) as DailyActivity[],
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
  const { data, error } = await supabase
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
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
  const cleanCode = rawCode.trim().toUpperCase();
  if (cleanCode.length < 4) {
    throw new Error('Bitte gib einen gültigen Code ein (mind. 4 Zeichen).');
  }

  const { data: existingCourse } = await supabase
    .from('courses')
    .select('*')
    .ilike('code', cleanCode)
    .maybeSingle();

  let course: Course;

  if (existingCourse) {
    course = existingCourse as Course;
  } else {
    const slug = `custom-${cleanCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-4)}`;
    const { data: created, error: createErr } = await supabase
      .from('courses')
      .insert({
        id: slug,
        title: `Kurs ${cleanCode}`,
        code: cleanCode,
        section_label: 'Klassen-Kurs · Einheit 01',
        unit_title: 'Individuelle Übungen.',
        is_default: false,
        sort_order: 90,
        created_by: userId,
      })
      .select('*')
      .single();

    if (createErr || !created) {
      throw new Error(createErr?.message || 'Kurs konnte nicht erstellt werden.');
    }
    course = created as Course;

    await supabase.from('lessons').insert([
      {
        id: `${slug}-l1`,
        course_id: course.id,
        sort_order: 1,
        unit_label: 'Einheit 01',
        title: 'Grundlagen-Check',
        subtitle: `Startlektion für ${cleanCode}`,
        duration_minutes: 3,
        xp_reward: 50,
        node_type: 'lesson',
        related_tutorial_id: 't1',
        curriculum_ref: cleanCode,
        questions: [
          {
            prompt: 'Fasse den Term zusammen.',
            formula: '4x + 3x - 2x',
            options: ['5x', '7x', '9x', '5x²'],
            correctAnswer: '5x',
            explanation: '4 + 3 - 2 = 5, also 5x.',
          },
        ],
      },
      {
        id: `${slug}-l2`,
        course_id: course.id,
        sort_order: 2,
        unit_label: 'Einheit 02',
        title: 'Gleichungen meistern',
        subtitle: 'Äquivalenzumformungen üben',
        duration_minutes: 4,
        xp_reward: 55,
        node_type: 'lesson',
        related_tutorial_id: 't2',
        curriculum_ref: cleanCode,
        questions: [
          {
            prompt: 'Löse die Gleichung nach x auf.',
            formula: '3x + 6 = 21',
            options: ['x = 3', 'x = 5', 'x = 7', 'x = 9'],
            correctAnswer: 'x = 5',
            explanation: '3x = 15, also x = 5.',
          },
        ],
      },
    ]);
  }

  await supabase
    .from('user_courses')
    .upsert({ user_id: userId, course_id: course.id }, { onConflict: 'user_id,course_id' });

  await supabase
    .from('profiles')
    .update({ active_course_id: course.id, updated_at: new Date().toISOString() })
    .eq('id', userId);

  const { data: courseLessons } = await supabase
    .from('lessons')
    .select('*')
    .eq('course_id', course.id)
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

  const nextWeeklyXp = profile.weekly_xp + lesson.xp_reward;
  const nextTotalXp = profile.total_xp + lesson.xp_reward;
  const nextWeekMinutes = profile.total_minutes_week + lesson.duration_minutes;
  const nextStreak = Math.max(1, profile.streak_days);
  const nextBestStreak = Math.max(profile.best_streak_days, nextStreak);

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

  const { data, error } = await supabase
    .from('user_tutorial_progress')
    .upsert(
      {
        user_id: userId,
        tutorial_id: tutorialId,
        progress_percent: clamped,
        status,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,tutorial_id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Videofortschritt konnte nicht gespeichert werden.');
  }

  return data as UserTutorialProgress;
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
