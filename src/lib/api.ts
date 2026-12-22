import { supabase, supabaseKey, supabaseUrl } from './supabase';
import { pickLang } from './i18n';
import {
  clearWorkspaceSnapshot,
  computeStreakFromActivity,
  getLastOfflineUserId,
  getOfflineQueue,
  isNetworkOfflineError,
  loadWorkspaceSnapshot,
  removeOfflineOp,
  saveWorkspaceSnapshot,
  type WorkspaceData,
} from './offlineStore';
import type {
  AdminCourseMember,
  AdminManagedUser,
  AdminUserReport,
  AdminUserSuggestion,
  Course,
  DailyActivity,
  ExerciseMistake,
  LeaderboardEntry,
  Lesson,
  LessonQuestion,
  OnboardingDraft,
  PiChatMessage,
  PiChatSession,
  PiNotebook,
  PiRateLimitStatus,
  Profile,
  PublicUserProfile,
  TeacherRequest,
  Tutorial,
  UserLessonProgress,
  UserTutorialProgress,
  UserWarning,
} from '../types/database';

export { computeStreakFromActivity, type WorkspaceData };

export class AccountRevokedError extends Error {
  constructor(
    message = pickLang(
      'Dein Konto existiert nicht mehr oder deine Sitzung wurde beendet.',
      'Your account no longer exists or your session has expired.',
      'Твой аккаунт больше не существует или сессия завершена.'
    )
  ) {
    super(message);
    this.name = 'AccountRevokedError';
  }
}

export async function forceLocalSignOut(): Promise<void> {
  clearWorkspaceSnapshot();
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // ignore signOut errors when session is already invalid
  }
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // ignore storage restrictions
  }
}

/**
 * Server-verified session check when online; falls back to cached offline session/snapshot when offline.
 */
export async function verifyActiveSession(): Promise<{ userId: string | null; revoked: boolean }> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const offlineUid = session?.user?.id || getLastOfflineUserId();
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (offlineUid && loadWorkspaceSnapshot(offlineUid)) {
      return { userId: offlineUid, revoked: false };
    }
    return { userId: null, revoked: false };
  }

  if (!session) {
    return { userId: null, revoked: false };
  }

  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError) {
      if (isNetworkOfflineError(userError) && offlineUid && loadWorkspaceSnapshot(offlineUid)) {
        return { userId: offlineUid, revoked: false };
      }
      await forceLocalSignOut();
      return { userId: null, revoked: true };
    }

    if (!user) {
      await forceLocalSignOut();
      return { userId: null, revoked: true };
    }

    const { data: profileRow, error: profileErr } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (profileErr) {
      if (isNetworkOfflineError(profileErr) && loadWorkspaceSnapshot(user.id)) {
        return { userId: user.id, revoked: false };
      }
      await forceLocalSignOut();
      return { userId: null, revoked: true };
    }

    if (!profileRow) {
      await forceLocalSignOut();
      return { userId: null, revoked: true };
    }

    return { userId: user.id, revoked: false };
  } catch (err) {
    if (isNetworkOfflineError(err) && offlineUid && loadWorkspaceSnapshot(offlineUid)) {
      return { userId: offlineUid, revoked: false };
    }
    return { userId: null, revoked: false };
  }
}

export async function flushOfflineQueue(userId: string): Promise<{
  syncedLessons: number;
  syncedTotal: number;
  remaining: number;
}> {
  if (!userId || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const q = userId ? getOfflineQueue(userId) : [];
    return { syncedLessons: 0, syncedTotal: 0, remaining: q.length };
  }

  const queue = getOfflineQueue(userId);
  if (queue.length === 0) {
    return { syncedLessons: 0, syncedTotal: 0, remaining: 0 };
  }

  let syncedLessons = 0;
  let syncedTotal = 0;

  for (const op of queue) {
    try {
      if (op.type === 'complete_lesson') {
        // Respect complete_lesson_secure()'s 8-second anti-bot cooldown between distinct lessons
        if (syncedLessons > 0) {
          await new Promise((resolve) => setTimeout(resolve, 8500));
        }

        let { error: rpcError } = await supabase.rpc('complete_lesson_secure', {
          p_lesson_id: op.lessonId,
          p_score: op.score,
        });

        // If user completed a lesson right before reconnecting, wait once for cooldown and retry
        if (rpcError && rpcError.message.includes('RATE_LIMITED')) {
          await new Promise((resolve) => setTimeout(resolve, 8500));
          const retryRes = await supabase.rpc('complete_lesson_secure', {
            p_lesson_id: op.lessonId,
            p_score: op.score,
          });
          rpcError = retryRes.error;
        }

        if (rpcError) {
          if (rpcError.message.includes('ACCOUNT_REVOKED')) {
            await forceLocalSignOut();
            throw new AccountRevokedError();
          }
          if (
            rpcError.message.includes('RATE_LIMITED') ||
            isNetworkOfflineError(rpcError)
          ) {
            // Keep op in queue for the next sync pass instead of dropping it
            break;
          }
          // Non-network permanent failure (e.g. deleted lesson) — drop op so queue isn't wedged
          removeOfflineOp(userId, op.id);
          continue;
        }
        syncedLessons += 1;
        syncedTotal += 1;
        removeOfflineOp(userId, op.id);
      } else if (op.type === 'delete_mistakes') {
        if (op.mistakeIds.length > 0) {
          const { error } = await supabase
            .from('user_exercise_mistakes')
            .delete()
            .eq('user_id', userId)
            .in('id', op.mistakeIds);
          if (error) {
            if (isNetworkOfflineError(error)) break;
            removeOfflineOp(userId, op.id);
            continue;
          }
        }
        syncedTotal += 1;
        removeOfflineOp(userId, op.id);
      } else if (op.type === 'record_mistake') {
        const { error } = await supabase.from('user_exercise_mistakes').insert({
          user_id: userId,
          course_id: op.payload.courseId,
          lesson_id: op.payload.lessonId,
          lesson_title: op.payload.lessonTitle,
          section_title: op.payload.sectionTitle,
          question_index: op.payload.questionIndex,
          question_prompt: op.payload.questionPrompt,
          question_formula: op.payload.questionFormula,
          selected_answer: op.payload.selectedAnswer,
          correct_answer: op.payload.correctAnswer,
          explanation: op.payload.explanation,
          is_review: op.payload.isReview,
        });
        if (error) {
          if (isNetworkOfflineError(error)) break;
          removeOfflineOp(userId, op.id);
          continue;
        }
        syncedTotal += 1;
        removeOfflineOp(userId, op.id);
      } else if (op.type === 'tutorial_progress') {
        try {
          await saveTutorialProgressInDb(userId, op.tutorialId, op.progressPercent);
          syncedTotal += 1;
          removeOfflineOp(userId, op.id);
        } catch (tutErr) {
          if (isNetworkOfflineError(tutErr)) break;
          removeOfflineOp(userId, op.id);
        }
      }
    } catch (err) {
      if (err instanceof AccountRevokedError) throw err;
      if (isNetworkOfflineError(err)) break;
      removeOfflineOp(userId, op.id);
    }
  }

  return {
    syncedLessons,
    syncedTotal,
    remaining: getOfflineQueue(userId).length,
  };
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
    .eq('is_teacher_course', false)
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
      .eq('is_teacher_course', false)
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
}): Promise<{ userId: string; needsEmailConfirmation: boolean }> {
  const { email, password, fullName, onboarding } = params;
  const cleanName = fullName.trim() || email.split('@')[0] || 'Lernender';
  const initials = computeInitials(cleanName);
  const lessonsGoal = Math.max(1, Math.min(10, Math.round(onboarding.dailyMinutes / 7)));
  const redirectUrl = typeof window !== 'undefined' ? window.location.origin : undefined;

  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: redirectUrl,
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
    throw new Error(
      pickLang(
        'Konto konnte nicht erstellt werden. Bitte versuche es erneut.',
        'Account could not be created. Please try again.',
        'Не удалось создать аккаунт. Попробуй ещё раз.'
      )
    );
  }

  // If Supabase requires email confirmation, session is null until the user clicks the link.
  // The on_auth_user_created DB trigger already created profiles & leaderboard_entries from user_metadata.
  if (!data.session) {
    return { userId: user.id, needsEmailConfirmation: true };
  }

  const { primaryCourseId } = await fetchCurriculumCourses(
    onboarding.schoolType,
    onboarding.branch,
    onboarding.gradeLevel
  );

  // Profile & leaderboard rows are created atomically by the on_auth_user_created DB trigger
  // (which already assigns a collision-free unique username).
  // Update only allowed onboarding/preference fields without overwriting username.
  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      full_name: cleanName,
      avatar_initials: initials,
      school_type: onboarding.schoolType,
      branch: onboarding.branch,
      grade_level: onboarding.gradeLevel,
      learning_goals: onboarding.goals,
      daily_minutes_goal: onboarding.dailyMinutes,
      daily_lessons_goal: lessonsGoal,
      daily_reminder: onboarding.dailyReminder,
      active_course_id: primaryCourseId,
      onboarding_completed: true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (profileError) {
    throw new Error(
      pickLang(
        `Profil konnte nicht gespeichert werden: ${profileError.message}`,
        `Could not save profile: ${profileError.message}`,
        `Не удалось сохранить профиль: ${profileError.message}`
      )
    );
  }

  await supabase
    .from('leaderboard_entries')
    .update({
      display_name: cleanName.split(/\s+/)[0] || cleanName,
      avatar_initials: initials,
      school_type: onboarding.schoolType,
      grade_level: onboarding.gradeLevel,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', user.id);

  return { userId: user.id, needsEmailConfirmation: false };
}

export async function resendConfirmationEmail(email: string): Promise<void> {
  const redirectUrl = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim(),
    options: {
      emailRedirectTo: redirectUrl,
    },
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  const redirectUrl = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: redirectUrl,
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
}

export async function updateUserPassword(newPassword: string): Promise<string> {
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error) {
    throw new Error(translateAuthError(error.message));
  }
  if (!data.user) {
    throw new Error(
      pickLang(
        'Passwort konnte nicht aktualisiert werden. Bitte fordere einen neuen Link an.',
        'Password could not be updated. Please request a new link.',
        'Не удалось обновить пароль. Запроси новую ссылку.'
      )
    );
  }
  return data.user.id;
}

/**
 * Quietly checks whether the user has confirmed their email and can now establish a session.
 * Returns { userId } once confirmed, or null while still awaiting confirmation.
 */
export async function tryCompleteConfirmedLogin(
  email: string,
  password: string
): Promise<{ userId: string } | null> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (!error && data.session && data.user) {
    return { userId: data.user.id };
  }
  return null;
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
    throw new Error(
      pickLang('Anmeldung fehlgeschlagen.', 'Sign in failed.', 'Ошибка входа.')
    );
  }
  return { userId: data.user.id };
}

const PENDING_OAUTH_ONBOARDING_KEY = 'graphrs_pending_oauth_onboarding';

export async function signInWithGoogleOAuth(options?: {
  onboarding?: OnboardingDraft | null;
}): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      if (options?.onboarding) {
        window.localStorage.setItem(
          PENDING_OAUTH_ONBOARDING_KEY,
          JSON.stringify(options.onboarding)
        );
      } else {
        window.localStorage.removeItem(PENDING_OAUTH_ONBOARDING_KEY);
      }
    } catch {
      // ignore storage restrictions
    }
  }

  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    throw new Error(translateAuthError(error.message));
  }
}

export async function applyPendingOAuthOnboarding(userId: string): Promise<void> {
  if (typeof window === 'undefined') return;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PENDING_OAUTH_ONBOARDING_KEY);
    if (raw) {
      window.localStorage.removeItem(PENDING_OAUTH_ONBOARDING_KEY);
    }
  } catch {
    return;
  }
  if (!raw) return;

  let draft: OnboardingDraft | null = null;
  try {
    draft = JSON.parse(raw) as OnboardingDraft;
  } catch {
    return;
  }
  if (!draft || !draft.schoolType || !draft.gradeLevel) return;

  const lessonsGoal = Math.max(1, Math.min(10, Math.round((draft.dailyMinutes || 15) / 7)));
  const { primaryCourseId } = await fetchCurriculumCourses(
    draft.schoolType,
    draft.branch || 'ALL',
    draft.gradeLevel
  );

  await supabase
    .from('profiles')
    .update({
      school_type: draft.schoolType,
      branch: draft.branch || 'ALL',
      grade_level: draft.gradeLevel,
      learning_goals: Array.isArray(draft.goals) ? draft.goals : ['exams'],
      daily_minutes_goal: draft.dailyMinutes || 15,
      daily_lessons_goal: lessonsGoal,
      daily_reminder: Boolean(draft.dailyReminder),
      active_course_id: primaryCourseId,
      onboarding_completed: true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  await supabase
    .from('leaderboard_entries')
    .update({
      school_type: draft.schoolType,
      grade_level: draft.gradeLevel,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);
}

export async function signOutUser(): Promise<void> {
  await forceLocalSignOut();
}

export async function deleteOwnAccountInDb(userId: string): Promise<void> {
  // Best-effort paginated cleanup of all user-owned storage files (avatars, Pi chat images, teacher media)
  const cleanBucketFolder = async (bucket: string, folder: string) => {
    try {
      let offset = 0;
      const PAGE_SIZE = 100;
      for (let page = 0; page < 50; page++) {
        const { data: files, error } = await supabase.storage
          .from(bucket)
          .list(folder, { limit: PAGE_SIZE, offset });
        if (error || !files || files.length === 0) break;
        const paths = files
          .filter((f) => Boolean(f.name) && f.name !== '.emptyFolderPlaceholder')
          .map((f) => `${folder}/${f.name}`);
        if (paths.length > 0) {
          await supabase.storage.from(bucket).remove(paths);
        }
        if (files.length < PAGE_SIZE) break;
        offset += PAGE_SIZE;
      }
    } catch {
      // non-fatal
    }
  };

  await Promise.allSettled([
    cleanBucketFolder('avatars', userId),
    cleanBucketFolder('pi-chat-images', userId),
    cleanBucketFolder('tutorial-videos', `teacher/${userId}`),
    cleanBucketFolder('tutorial-thumbnails', `teacher/${userId}`),
  ]);

  const { error } = await supabase.rpc('delete_own_account_secure');
  if (error) {
    throw new Error(
      error.message ||
        pickLang(
          'Konto konnte nicht gelöscht werden.',
          'Could not delete account.',
          'Не удалось удалить аккаунт.'
        )
    );
  }

  clearWorkspaceSnapshot(userId);
  await forceLocalSignOut();
}

async function fetchActiveLeaderboardEntries(): Promise<LeaderboardEntry[]> {
  try {
    const { data, error } = await supabase.rpc('get_league_leaderboard');
    if (!error && Array.isArray(data)) {
      return data as LeaderboardEntry[];
    }
  } catch {
    // fallback if RPC is not yet deployed
  }

  const { data, error } = await supabase
    .from('leaderboard_entries')
    .select('*')
    .not('user_id', 'is', null)
    .order('weekly_xp', { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(error.message);
  }
  return (data || []) as LeaderboardEntry[];
}

export async function loadUserWorkspace(userId: string): Promise<WorkspaceData> {
  const cachedSnapshot = loadWorkspaceSnapshot(userId);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (cachedSnapshot) return cachedSnapshot;
    throw new Error(
      pickLang(
        'Keine Internetverbindung und noch keine Offline-Daten gespeichert.',
        'No internet connection and no offline data cached yet.',
        'Нет подключения к интернету и нет сохранённых офлайн-данных.'
      )
    );
  }

  try {
    // Always verify JWT with Supabase Auth server — never trust cached localStorage tokens
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr) {
      if (isNetworkOfflineError(authErr) && cachedSnapshot) return cachedSnapshot;
      await forceLocalSignOut();
      throw new AccountRevokedError();
    }

    if (!user || user.id !== userId) {
      await forceLocalSignOut();
      throw new AccountRevokedError();
    }

    const { data: profileData, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (profileErr) {
      if (isNetworkOfflineError(profileErr) && cachedSnapshot) return cachedSnapshot;
      await forceLocalSignOut();
      throw new AccountRevokedError();
    }

    // Security: NEVER recreate a deleted/missing profile row!
    if (!profileData) {
      await forceLocalSignOut();
      throw new AccountRevokedError();
    }

    if ((profileData as Profile).is_banned) {
      const reason = (profileData as Profile).ban_reason;
      await forceLocalSignOut();
      throw new AccountRevokedError(
        reason
          ? pickLang(
              `Dein Konto wurde gesperrt (${reason}).`,
              `Your account has been banned (${reason}).`,
              `Твой аккаунт заблокирован (${reason}).`
            )
          : pickLang(
              'Dein Konto wurde von einem Administrator gesperrt.',
              'Your account has been banned by an administrator.',
              'Твой аккаунт заблокирован администратором.'
            )
      );
    }

    let profile = profileData as Profile;

  // Sync Google OAuth avatar on first login when no custom avatar is set yet
  const metaAvatar =
    (typeof user.user_metadata?.avatar_url === 'string' && user.user_metadata.avatar_url) ||
    (typeof user.user_metadata?.picture === 'string' && user.user_metadata.picture) ||
    '';
  if (!profile.avatar_url && /^https:\/\/.+/i.test(metaAvatar)) {
    try {
      const { data: avatarProf } = await supabase
        .from('profiles')
        .update({ avatar_url: metaAvatar, updated_at: new Date().toISOString() })
        .eq('id', userId)
        .select('*')
        .maybeSingle();
      if (avatarProf) profile = avatarProf as Profile;
    } catch {
      // non-fatal avatar sync
    }
  }

  // 1. Pull curriculum courses matching user's Schulform + Zweig + Klasse from Supabase
  const { matchedCourses, primaryCourseId } = await fetchCurriculumCourses(
    profile.school_type || 'Gymnasium',
    profile.branch || 'NTG',
    profile.grade_level || '10. Klasse'
  );

  // 2. Also pull any courses the user joined or was enrolled into via user_courses
  const { data: userCourseRows } = await supabase
    .from('user_courses')
    .select('course_id, can_leave')
    .eq('user_id', userId);

  const canLeaveByCourseId = new Map<string, boolean>();
  const joinedIds: string[] = [];
  (userCourseRows || []).forEach((r: { course_id: string; can_leave?: boolean | null }) => {
    joinedIds.push(r.course_id);
    canLeaveByCourseId.set(r.course_id, r.can_leave !== false);
  });

  let customJoinedCourses: Course[] = [];
  if (joinedIds.length > 0) {
    const { data: joinedCourseData } = await supabase
      .from('courses')
      .select('*')
      .in('id', joinedIds);
    customJoinedCourses = ((joinedCourseData || []) as Course[]).map((c) => ({
      ...c,
      can_leave: canLeaveByCourseId.get(c.id) ?? true,
      enrolled_via_user_courses: true,
    }));
  }

  // Merge curriculum courses + joined teacher courses + teacher's own created courses
  let ownTeacherCourses: Course[] = [];
  if (profile.is_teacher) {
    const { data: ownCourseData } = await supabase
      .from('courses')
      .select('*')
      .eq('created_by', userId)
      .eq('is_teacher_course', true)
      .order('created_at', { ascending: false });
    ownTeacherCourses = (ownCourseData || []) as Course[];
  }

  const courseMap = new Map<string, Course>();
  matchedCourses.forEach((c) => courseMap.set(c.id, c));
  customJoinedCourses.forEach((c) => courseMap.set(c.id, c));
  ownTeacherCourses.forEach((c) => courseMap.set(c.id, c));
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

  // Keep existing leaderboard display metadata in sync (UPDATE only, never re-inserts deleted users)
  await supabase
    .from('leaderboard_entries')
    .update({
      display_name: profile.full_name.split(/\s+/)[0] || profile.full_name || 'Du',
      avatar_initials: profile.avatar_initials,
      avatar_url: profile.avatar_url ?? null,
      school_type: profile.school_type || 'Gymnasium',
      grade_level: profile.grade_level || '10. Klasse',
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId);

  const courseIds = courses.map((c) => c.id);

  // Trigger idempotent Friday end-of-week Top-3 promotion rollover if a Friday just passed
  // Best-effort server-side streak sync & Friday league rollover
  try {
    const [rolloverOutcome, streakOutcome] = await Promise.allSettled([
      supabase.rpc('process_league_week_rollover'),
      supabase.rpc('sync_user_streak'),
    ]);
    if (rolloverOutcome.status === 'fulfilled' && rolloverOutcome.value.error) {
      console.warn('League rollover warning:', rolloverOutcome.value.error.message);
    }
    if (streakOutcome.status === 'fulfilled' && streakOutcome.value.error) {
      console.warn('Streak sync warning:', streakOutcome.value.error.message);
    }
  } catch {
    // non-fatal if RPC is temporarily unreachable
  }

  // Pull lessons, progress, tutorials, activity, and 100% REAL leaderboard entries from Supabase
  const [
    lessonsRes,
    lessonProgRes,
    tutorialsRes,
    tutProgRes,
    activityRes,
    leaderboardEntries,
    mistakesRes,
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
    fetchActiveLeaderboardEntries().catch(() => [] as LeaderboardEntry[]),
    supabase
      .from('user_exercise_mistakes')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20),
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
  const computedStreak = computeStreakFromActivity(dailyActivity);
  profile = {
    ...profile,
    streak_days: computedStreak.streakDays,
    best_streak_days: Math.max(profile.best_streak_days || 0, computedStreak.streakDays),
    total_minutes_week: dailyActivity.length > 0 ? rollingWeekMinutes : profile.total_minutes_week,
  };

    const workspaceResult: WorkspaceData = {
      profile,
      courses,
      lessons: (lessonsRes.data || []) as Lesson[],
      lessonProgress,
      tutorials: (tutorialsRes.data || []) as Tutorial[],
      tutorialProgress,
      dailyActivity,
      leaderboard: leaderboardEntries,
      recentMistakes: mistakesRes.error ? [] : ((mistakesRes.data || []) as ExerciseMistake[]),
    };

    saveWorkspaceSnapshot(userId, workspaceResult);
    return workspaceResult;
  } catch (err) {
    if (err instanceof AccountRevokedError) throw err;
    if (isNetworkOfflineError(err) && cachedSnapshot) {
      return cachedSnapshot;
    }
    throw err;
  }
}

export async function fetchRealLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const { error: rolloverErr } = await supabase.rpc('process_league_week_rollover');
    if (rolloverErr) {
      console.warn('League rollover warning:', rolloverErr.message);
    }
  } catch {
    // non-fatal
  }

  return fetchActiveLeaderboardEntries();
}

export async function fetchTutorialsAndProgress(userId: string): Promise<{
  tutorials: Tutorial[];
  tutorialProgress: Record<string, UserTutorialProgress>;
}> {
  const [tutorialsRes, tutProgRes] = await Promise.all([
    supabase.from('tutorials').select('*').order('sort_order', { ascending: true }),
    supabase
      .from('user_tutorial_progress')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
  ]);

  if (tutorialsRes.error) {
    throw new Error(tutorialsRes.error.message);
  }

  const tutorialProgress: Record<string, UserTutorialProgress> = {};
  (tutProgRes.data || []).forEach((row) => {
    tutorialProgress[row.tutorial_id] = row as UserTutorialProgress;
  });

  return {
    tutorials: (tutorialsRes.data || []) as Tutorial[],
    tutorialProgress,
  };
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
  // Never allow client-side updates to modify server-managed role flags
  const {
    is_admin: _ignoredAdmin,
    is_teacher: _ignoredTeacher,
    teacher_request_blocked: _ignoredBlocked,
    ...safePatch
  } = patch;
  const { data, error } = await supabase
    .from('profiles')
    .update({ ...safePatch, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(
      error?.message ||
        pickLang(
          'Änderung konnte nicht gespeichert werden.',
          'Could not save changes.',
          'Не удалось сохранить изменения.'
        )
    );
  }

  if (patch.full_name || patch.avatar_initials || 'avatar_url' in patch) {
    const updated = data as Profile;
    await supabase
      .from('leaderboard_entries')
      .update({
        display_name: updated.full_name.split(/\s+/)[0] || updated.full_name,
        avatar_initials: updated.avatar_initials,
        avatar_url: updated.avatar_url ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);
  }

  return data as Profile;
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

async function compressAvatarToBlob(file: File): Promise<{ blob: Blob; ext: string; contentType: string }> {
  if (typeof document === 'undefined' || file.type === 'image/gif') {
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/gif' ? 'gif' : 'jpg';
    return { blob: file, ext, contentType: file.type || 'image/jpeg' };
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
      el.src = bitmapUrl;
    });

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };

    // Center-crop square
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.86)
    );
    if (blob) {
      return { blob, ext: 'webp', contentType: 'image/webp' };
    }
    const jpgBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.86)
    );
    if (jpgBlob) {
      return { blob: jpgBlob, ext: 'jpg', contentType: 'image/jpeg' };
    }
    return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadUserAvatar(userId: string, file: File): Promise<Profile> {
  if (!file.type.startsWith('image/')) {
    throw new Error(
      pickLang(
        'Bitte wähle eine gültige Bilddatei (JPG, PNG, WebP oder GIF).',
        'Please select a valid image file (JPG, PNG, WebP, or GIF).',
        'Выбери подходящее изображение (JPG, PNG, WebP или GIF).'
      )
    );
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error(
      pickLang(
        'Das Bild darf maximal 5 MB groß sein.',
        'Image must be at most 5 MB.',
        'Размер изображения не должен превышать 5 МБ.'
      )
    );
  }

  const { blob, ext, contentType } = await compressAvatarToBlob(file);
  const storagePath = `${userId}/avatar-${Date.now()}.${ext}`;

  // Clean up previous avatar files in user's folder (best effort)
  const { data: existingFiles } = await supabase.storage.from('avatars').list(userId);
  if (existingFiles && existingFiles.length > 0) {
    const oldPaths = existingFiles.map((f) => `${userId}/${f.name}`);
    await supabase.storage.from('avatars').remove(oldPaths);
  }

  const { error: uploadErr } = await supabase.storage
    .from('avatars')
    .upload(storagePath, blob, {
      cacheControl: '3600',
      upsert: true,
      contentType,
    });

  if (uploadErr) {
    throw new Error(
      pickLang(
        `Profilbild-Upload fehlgeschlagen: ${uploadErr.message}`,
        `Profile photo upload failed: ${uploadErr.message}`,
        `Ошибка загрузки фото: ${uploadErr.message}`
      )
    );
  }

  const { data: pub } = supabase.storage.from('avatars').getPublicUrl(storagePath);
  const publicUrl = `${pub.publicUrl}?v=${Date.now()}`;

  return updateProfileInDb(userId, { avatar_url: publicUrl });
}

export async function removeUserAvatar(userId: string): Promise<Profile> {
  const { data: existingFiles } = await supabase.storage.from('avatars').list(userId);
  if (existingFiles && existingFiles.length > 0) {
    const oldPaths = existingFiles.map((f) => `${userId}/${f.name}`);
    await supabase.storage.from('avatars').remove(oldPaths);
  }
  return updateProfileInDb(userId, { avatar_url: null });
}

export async function joinCourseByCode(
  _userId: string,
  rawCode: string
): Promise<{ course: Course; lessons: Lesson[]; tutorials: Tutorial[] }> {
  const cleanCode = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleanCode.replace(/-/g, '').length < 4) {
    throw new Error(
      pickLang(
        'Bitte gib einen gültigen Code ein (mind. 4 Zeichen, nur Buchstaben/Zahlen/-).',
        'Please enter a valid code (at least 4 characters, letters/numbers/- only).',
        'Введи корректный код (минимум 4 символа: буквы, цифры или -).'
      )
    );
  }

  const { data: joinedCourseId, error: rpcErr } = await supabase.rpc(
    'join_course_by_code_secure',
    { p_code: cleanCode }
  );

  if (rpcErr || !joinedCourseId) {
    const msg = rpcErr?.message || '';
    if (msg.includes('COURSE_NOT_FOUND')) {
      throw new Error(
        pickLang(
          'Kein Kurs mit diesem Code gefunden. Bitte prüfe den Code deiner Lehrkraft.',
          'No course found with this code. Please check the code from your teacher.',
          'Курс с таким кодом не найден. Проверь код, полученный от учителя.'
        )
      );
    }
    if (msg.includes('ACCOUNT_REVOKED')) {
      await forceLocalSignOut();
      throw new AccountRevokedError();
    }
    throw new Error(msg || 'Kurs konnte nicht hinzugefügt werden.');
  }

  const courseId = String(joinedCourseId);
  const [courseRes, lessonsRes, tutorialsRes] = await Promise.all([
    supabase.from('courses').select('*').eq('id', courseId).single(),
    supabase
      .from('lessons')
      .select('*')
      .eq('course_id', courseId)
      .order('section_index', { ascending: true })
      .order('sort_order', { ascending: true }),
    supabase
      .from('tutorials')
      .select('*')
      .eq('course_id', courseId)
      .order('sort_order', { ascending: true }),
  ]);

  if (courseRes.error || !courseRes.data) {
    throw new Error(
      courseRes.error?.message ||
        pickLang(
          'Kurs konnte nicht geladen werden.',
          'Could not load course.',
          'Не удалось загрузить курс.'
        )
    );
  }

  return {
    course: courseRes.data as Course,
    lessons: (lessonsRes.data || []) as Lesson[],
    tutorials: (tutorialsRes.data || []) as Tutorial[],
  };
}

export async function completeLessonInDb(params: {
  userId: string;
  lesson: Lesson;
  score: number;
  durationSeconds?: number;
  profile: Profile;
}): Promise<{
  profile: Profile;
  lessonProgress: UserLessonProgress;
  todayActivity: DailyActivity;
  leaderboard: LeaderboardEntry[];
}> {
  const { userId, lesson, score, durationSeconds } = params;
  const today = getTodayIso();
  const clampedSeconds = Math.max(0, Math.min(3600, Math.round(durationSeconds ?? 0)));

  // Prefer server-side SECURITY DEFINER RPC when installed
  const { error: rpcError } = await supabase.rpc('complete_lesson_secure', {
    p_lesson_id: lesson.id,
    p_score: score,
    p_duration_seconds: clampedSeconds,
  });

  if (rpcError) {
    if (rpcError.message.includes('ACCOUNT_REVOKED')) {
      await forceLocalSignOut();
      throw new AccountRevokedError();
    }
    throw new Error(rpcError.message);
  }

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

  if (profRes.error || !profRes.data) {
    await forceLocalSignOut();
    throw new AccountRevokedError();
  }

  return {
    profile: profRes.data as Profile,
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

  throw new Error(
    error?.message ||
      pickLang(
        'Videofortschritt konnte nicht gespeichert werden.',
        'Could not save video progress.',
        'Не удалось сохранить прогресс просмотра.'
      )
  );
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('email not confirmed')) {
    return pickLang(
      'Bitte bestätige zuerst deine E-Mail-Adresse über den Link in deinem Postfach.',
      'Please confirm your email address first via the link in your inbox.',
      'Пожалуйста, сначала подтверди свой email по ссылке из письма.'
    );
  }
  if (lower.includes('invalid login credentials')) {
    return pickLang(
      'E-Mail oder Passwort ist falsch.',
      'Email or password is incorrect.',
      'Неверный email или пароль.'
    );
  }
  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return pickLang(
      'Diese E-Mail-Adresse ist bereits registriert. Bitte melde dich an.',
      'This email address is already registered. Please sign in.',
      'Этот email уже зарегистрирован. Пожалуйста, войди.'
    );
  }
  if (lower.includes('password should be at least')) {
    return pickLang(
      'Das Passwort muss mindestens 6 Zeichen lang sein.',
      'Password must be at least 6 characters long.',
      'Пароль должен содержать минимум 6 символов.'
    );
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return pickLang(
      'Bitte gib eine gültige E-Mail-Adresse ein.',
      'Please enter a valid email address.',
      'Пожалуйста, введи корректный email.'
    );
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return pickLang(
      'Zu viele Versuche. Bitte warte kurz und versuche es erneut.',
      'Too many attempts. Please wait a moment and try again.',
      'Слишком много попыток. Подожди немного и попробуй снова.'
    );
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return pickLang(
      'Google-Anmeldung ist derzeit nicht aktiviert.',
      'Google sign-in is currently not enabled.',
      'Вход через Google сейчас недоступен.'
    );
  }
  if (isNetworkOfflineError(message)) {
    return pickLang(
      'Keine Internetverbindung. Bitte verbinde dich mit dem Internet.',
      'No internet connection. Please connect to the internet.',
      'Нет подключения к интернету.'
    );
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
  const [coursesRes, tutorialsRes] = await Promise.all([
    supabase.from('courses').select('*').order('sort_order', { ascending: true }),
    supabase.from('tutorials').select('*').order('sort_order', { ascending: true }),
  ]);

  if (coursesRes.error) throw new Error(coursesRes.error.message);
  if (tutorialsRes.error) throw new Error(tutorialsRes.error.message);

  // Paginate lessons beyond PostgREST's 1,000-row cap
  const allLessons: Lesson[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('lessons')
      .select('*')
      .order('course_id', { ascending: true })
      .order('section_index', { ascending: true })
      .order('sort_order', { ascending: true })
      .range(from, from + pageSize - 1);

    if (error) throw new Error(error.message);
    const batch = (data || []) as Lesson[];
    allLessons.push(...batch);
    if (batch.length < pageSize) break;
  }

  return {
    courses: (coursesRes.data || []) as Course[],
    lessons: allLessons,
    tutorials: (tutorialsRes.data || []) as Tutorial[],
  };
}

const MAX_TUTORIAL_VIDEO_BYTES = 200 * 1024 * 1024;
const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
  'video/ogg',
]);
const ALLOWED_VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv']);

function validateTutorialVideoFile(file: File): string {
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const mimeOk = file.type ? ALLOWED_VIDEO_MIMES.has(file.type.toLowerCase()) : false;
  const extOk = ALLOWED_VIDEO_EXTS.has(ext);
  if (!mimeOk && !extOk) {
    throw new Error(
      pickLang(
        'Bitte wähle eine gültige Videodatei (MP4, WebM oder MOV).',
        'Please select a valid video file (MP4, WebM, or MOV).',
        'Пожалуйста, выберите корректный видеофайл (MP4, WebM или MOV).'
      )
    );
  }
  if (file.size > MAX_TUTORIAL_VIDEO_BYTES) {
    throw new Error(
      pickLang(
        'Das Video darf maximal 200 MB groß sein.',
        'The video must be at most 200 MB.',
        'Размер видео не должен превышать 200 МБ.'
      )
    );
  }
  return ext || 'mp4';
}

export async function uploadTutorialVideo(
  file: File
): Promise<{ publicUrl: string; storagePath: string }> {
  const ext = validateTutorialVideoFile(file);
  const baseName = file.name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'video';
  const storagePath = `${Date.now()}-${baseName}.${ext}`;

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

async function compressThumbnailToBlob(
  file: File
): Promise<{ blob: Blob; ext: string; contentType: string }> {
  const MAX_W = 1280;
  const MAX_H = 720;
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Thumbnail konnte nicht geladen werden.'));
      el.src = imgUrl;
    });

    const scale = Math.min(1, MAX_W / Math.max(1, img.width), MAX_H / Math.max(1, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.85)
    );
    if (webpBlob && webpBlob.size > 0) {
      return { blob: webpBlob, ext: 'webp', contentType: 'image/webp' };
    }
    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
    );
    if (jpegBlob && jpegBlob.size > 0) {
      return { blob: jpegBlob, ext: 'jpg', contentType: 'image/jpeg' };
    }
    return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export async function uploadTutorialThumbnail(
  file: File
): Promise<{ publicUrl: string; storagePath: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Bitte wähle eine gültige Bilddatei (JPG, PNG, WebP oder GIF).');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Das Thumbnail darf maximal 5 MB groß sein.');
  }

  const { blob, ext, contentType } = await compressThumbnailToBlob(file);
  const baseName =
    file.name
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'thumb';
  const storagePath = `${Date.now()}-${baseName}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from('tutorial-thumbnails')
    .upload(storagePath, blob, {
      cacheControl: '3600',
      upsert: false,
      contentType,
    });

  if (uploadErr) {
    throw new Error(`Thumbnail-Upload fehlgeschlagen: ${uploadErr.message}`);
  }

  const { data } = supabase.storage.from('tutorial-thumbnails').getPublicUrl(storagePath);
  return {
    publicUrl: data.publicUrl,
    storagePath,
  };
}

export async function deleteTutorialThumbnailFromStorage(storagePath: string): Promise<void> {
  if (!storagePath) return;
  await supabase.storage.from('tutorial-thumbnails').remove([storagePath]);
}

export async function upsertTutorialAsAdmin(
  payload: Omit<Tutorial, 'id'> & { id?: string }
): Promise<Tutorial> {
  const safeVideoUrl = payload.video_url?.trim() || null;
  if (safeVideoUrl && !/^https:\/\/.+/i.test(safeVideoUrl)) {
    throw new Error('Ungültige Video-URL: Nur sichere HTTPS-Links sind erlaubt.');
  }
  const safeThumbUrl = payload.thumbnail_url?.trim() || null;
  if (safeThumbUrl && !/^https:\/\/.+/i.test(safeThumbUrl)) {
    throw new Error('Ungültige Thumbnail-URL: Nur sichere HTTPS-Links sind erlaubt.');
  }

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
    video_url: safeVideoUrl,
    video_storage_path: payload.video_storage_path || null,
    thumbnail_url: safeThumbUrl,
    thumbnail_storage_path: payload.thumbnail_storage_path || null,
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
  if (tutorial.thumbnail_storage_path) {
    await deleteTutorialThumbnailFromStorage(tutorial.thumbnail_storage_path);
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

export async function deleteCourseAsAdmin(courseId: string): Promise<void> {
  const { data: courseRow } = await supabase
    .from('courses')
    .select('id, is_teacher_course')
    .eq('id', courseId)
    .maybeSingle();

  if ((courseRow as { is_teacher_course?: boolean } | null)?.is_teacher_course) {
    const { data: courseTutorials } = await supabase
      .from('tutorials')
      .select('id, video_storage_path, thumbnail_storage_path')
      .eq('course_id', courseId);

    if (courseTutorials && courseTutorials.length > 0) {
      for (const tut of courseTutorials) {
        if (tut.video_storage_path) {
          await deleteTutorialVideoFromStorage(tut.video_storage_path);
        }
        if (tut.thumbnail_storage_path) {
          await deleteTutorialThumbnailFromStorage(tut.thumbnail_storage_path);
        }
      }
      await supabase.from('tutorials').delete().eq('course_id', courseId);
    }
  }

  const { error } = await supabase.from('courses').delete().eq('id', courseId);
  if (error) {
    throw new Error(error.message);
  }
}

export async function skipToSectionInDb(
  courseId: string,
  targetSectionIndex: number,
  score: number
): Promise<{
  unlockedLessonIds: string[];
  xpReward: number;
  streakDays: number;
  weeklyXp: number;
  totalXp: number;
  alreadyUnlocked: boolean;
}> {
  const { data, error } = await supabase.rpc('skip_to_section_secure', {
    p_course_id: courseId,
    p_target_section_index: targetSectionIndex,
    p_score: score,
  });

  if (error || !data) {
    if (error?.message?.includes('ACCOUNT_REVOKED')) {
      await forceLocalSignOut();
      throw new AccountRevokedError();
    }
    throw new Error(error?.message || 'Kapitel konnte nicht freigeschaltet werden.');
  }

  const res = data as {
    unlocked_lesson_ids?: string[];
    xp_reward?: number;
    streak_days?: number;
    weekly_xp?: number;
    total_xp?: number;
    already_unlocked?: boolean;
  };

  return {
    unlockedLessonIds: Array.isArray(res.unlocked_lesson_ids) ? res.unlocked_lesson_ids : [],
    xpReward: Number(res.xp_reward ?? 0),
    streakDays: Number(res.streak_days ?? 0),
    weeklyXp: Number(res.weekly_xp ?? 0),
    totalXp: Number(res.total_xp ?? 0),
    alreadyUnlocked: Boolean(res.already_unlocked),
  };
}

export async function leaveTeacherCourse(userId: string, course: Course): Promise<void> {
  if (course.can_leave === false) {
    throw new Error(
      pickLang(
        'Du hast keine Berechtigung, diesen Kurs zu verlassen.',
        'You do not have permission to leave this course.',
        'У тебя нет прав покинуть этот курс.'
      )
    );
  }

  const isRemovable =
    Boolean(course.is_teacher_course || course.enrolled_via_user_courses) &&
    !course.is_default &&
    course.created_by !== userId;

  if (!isRemovable) {
    throw new Error(
      pickLang(
        'Standardkurse können nicht verlassen werden.',
        'Default curriculum courses cannot be left.',
        'Обычные школьные курсы нельзя покинуть.'
      )
    );
  }

  const { data, error } = await supabase
    .from('user_courses')
    .delete()
    .eq('user_id', userId)
    .eq('course_id', course.id)
    .select('id');

  if (error) {
    throw new Error(error.message);
  }

  if (!data || data.length === 0) {
    throw new Error(
      pickLang(
        'Du hast keine Berechtigung, diesen Kurs zu verlassen.',
        'You do not have permission to leave this course.',
        'У тебя нет прав покинуть этот курс.'
      )
    );
  }
}

// ============================================================================
// ADMIN COURSE MEMBERSHIP MANAGEMENT APIs
// ============================================================================

export async function fetchAdminCourseMembers(courseId: string): Promise<AdminCourseMember[]> {
  const { data, error } = await supabase.rpc('admin_list_course_members', {
    p_course_id: courseId,
  });

  if (error) {
    throw new Error(error.message);
  }

  return (data || []) as AdminCourseMember[];
}

export async function searchAdminUsersByUsername(query: string): Promise<AdminUserSuggestion[]> {
  const { data, error } = await supabase.rpc('admin_search_users_by_username', {
    p_query: query.trim(),
  });

  if (error) {
    throw new Error(error.message);
  }

  return (data || []) as AdminUserSuggestion[];
}

export async function addUserToCourseAsAdmin(
  courseId: string,
  username: string,
  canLeave: boolean,
  targetUserId?: string
): Promise<{ user_id: string; username: string; full_name: string; can_leave: boolean }> {
  const { data, error } = targetUserId
    ? await supabase.rpc('admin_add_user_to_course_by_id', {
        p_course_id: courseId,
        p_user_id: targetUserId,
        p_can_leave: canLeave,
      })
    : await supabase.rpc('admin_add_user_to_course_by_username', {
        p_course_id: courseId,
        p_username: username.trim(),
        p_can_leave: canLeave,
      });

  if (error || !data) {
    const msg = error?.message || '';
    if (msg.includes('USER_NOT_FOUND')) {
      throw new Error(
        pickLang(
          'Kein Nutzer mit diesem Benutzernamen gefunden.',
          'No user found with that username.',
          'Пользователь с таким именем не найден.'
        )
      );
    }
    if (msg.includes('USERNAME_REQUIRED')) {
      throw new Error(
        pickLang(
          'Bitte gib einen Benutzernamen ein.',
          'Please enter a username.',
          'Пожалуйста, введите имя пользователя.'
        )
      );
    }
    if (msg.includes('COURSE_NOT_FOUND')) {
      throw new Error(
        pickLang(
          'Kurs wurde nicht gefunden.',
          'Course not found.',
          'Курс не найден.'
        )
      );
    }
    if (msg.includes('ADMIN_ONLY')) {
      throw new Error('Nur für Admins verfügbar.');
    }
    throw new Error(msg || 'Nutzer konnte nicht hinzugefügt werden.');
  }

  return data as { user_id: string; username: string; full_name: string; can_leave: boolean };
}

export async function setCourseMemberCanLeaveAsAdmin(
  courseId: string,
  targetUserId: string,
  canLeave: boolean
): Promise<void> {
  const { error } = await supabase.rpc('admin_set_course_member_can_leave', {
    p_course_id: courseId,
    p_user_id: targetUserId,
    p_can_leave: canLeave,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function removeUserFromCourseAsAdmin(
  courseId: string,
  targetUserId: string
): Promise<void> {
  const { error } = await supabase.rpc('admin_remove_user_from_course', {
    p_course_id: courseId,
    p_user_id: targetUserId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

// ============================================================================
// TEACHER REQUESTS & ADMIN APPROVAL / BLOCKING APIs
// ============================================================================

export async function fetchMyTeacherRequests(userId: string): Promise<TeacherRequest[]> {
  const { data, error } = await supabase
    .from('teacher_requests')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(5);

  if (error || !data) {
    return [];
  }
  return data as TeacherRequest[];
}

export async function submitTeacherRequest(
  schoolName: string,
  note: string
): Promise<TeacherRequest> {
  const { data, error } = await supabase.rpc('submit_teacher_request', {
    p_school_name: schoolName.trim(),
    p_note: note.trim(),
  });

  if (error || !data) {
    const msg = error?.message || '';
    if (msg.includes('ALREADY_TEACHER')) {
      throw new Error(
        pickLang(
          'Dein Konto ist bereits als Lehrer-Account freigeschaltet.',
          'Your account is already unlocked as a teacher account.',
          'Твой аккаунт уже подтверждён как аккаунт учителя.'
        )
      );
    }
    if (msg.includes('TEACHER_REQUEST_BLOCKED')) {
      throw new Error(
        pickLang(
          'Du wurdest für weitere Lehrer-Anfragen gesperrt.',
          'You have been blocked from submitting further teacher requests.',
          'Тебе заблокирована отправка новых заявок на статус учителя.'
        )
      );
    }
    if (msg.includes('TEACHER_REQUEST_ALREADY_PENDING')) {
      throw new Error(
        pickLang(
          'Deine Anfrage wird bereits von einem Admin geprüft.',
          'Your request is already pending admin review.',
          'Твоя заявка уже находится на рассмотрении администратора.'
        )
      );
    }
    if (msg.includes('ACCOUNT_REVOKED')) {
      await forceLocalSignOut();
      throw new AccountRevokedError();
    }
    throw new Error(
      msg ||
        pickLang(
          'Anfrage konnte nicht gesendet werden.',
          'Could not submit request.',
          'Не удалось отправить заявку.'
        )
    );
  }

  return data as TeacherRequest;
}

export async function fetchAdminTeacherRequests(): Promise<TeacherRequest[]> {
  const { data, error } = await supabase.rpc('admin_list_teacher_requests');
  if (error) {
    throw new Error(error.message);
  }
  return (data || []) as TeacherRequest[];
}

export async function reviewTeacherRequestAsAdmin(
  requestId: string,
  action: 'approve' | 'reject' | 'block'
): Promise<void> {
  const { error } = await supabase.rpc('admin_review_teacher_request', {
    p_request_id: requestId,
    p_action: action,
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function setTeacherUserFlagsAsAdmin(
  targetUserId: string,
  isTeacher: boolean,
  blocked: boolean
): Promise<void> {
  const { error } = await supabase.rpc('admin_set_teacher_user_flags', {
    p_target_user_id: targetUserId,
    p_is_teacher: isTeacher,
    p_blocked: blocked,
  });
  if (error) {
    throw new Error(error.message);
  }
}

// ============================================================================
// TEACHER STUDIO APIs (Strictly scoped to own courses, lessons & videos)
// ============================================================================

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateTeacherCourseCode(): string {
  const values = new Uint32Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < 6; i++) {
      values[i] = Math.floor(Math.random() * CODE_ALPHABET.length);
    }
  }
  const chars = Array.from(values, (v) => CODE_ALPHABET[v % CODE_ALPHABET.length]);
  return `${chars[0]}${chars[1]}${chars[2]}-${chars[3]}${chars[4]}${chars[5]}`;
}

export async function fetchTeacherStudioData(userId: string): Promise<{
  courses: Course[];
  lessons: Lesson[];
  tutorials: Tutorial[];
  studentCounts: Record<string, number>;
}> {
  const { data: courseData, error: courseErr } = await supabase
    .from('courses')
    .select('*')
    .eq('created_by', userId)
    .eq('is_teacher_course', true)
    .order('created_at', { ascending: false });

  if (courseErr) {
    throw new Error(courseErr.message);
  }

  const courses = (courseData || []) as Course[];
  const courseIds = courses.map((c) => c.id);

  if (courseIds.length === 0) {
    return { courses: [], lessons: [], tutorials: [], studentCounts: {} };
  }

  const [lessonsRes, tutorialsRes, countsRes] = await Promise.all([
    supabase
      .from('lessons')
      .select('*')
      .in('course_id', courseIds)
      .order('section_index', { ascending: true })
      .order('sort_order', { ascending: true }),
    supabase
      .from('tutorials')
      .select('*')
      .in('course_id', courseIds)
      .order('sort_order', { ascending: true }),
    supabase.rpc('get_teacher_course_student_counts'),
  ]);

  if (lessonsRes.error) throw new Error(lessonsRes.error.message);
  if (tutorialsRes.error) throw new Error(tutorialsRes.error.message);

  const studentCounts: Record<string, number> = {};
  ((countsRes.data || []) as Array<{ course_id: string; student_count: number }>).forEach((row) => {
    studentCounts[row.course_id] = Number(row.student_count) || 0;
  });

  return {
    courses,
    lessons: (lessonsRes.data || []) as Lesson[],
    tutorials: (tutorialsRes.data || []) as Tutorial[],
    studentCounts,
  };
}

export async function createCourseAsTeacher(
  userId: string,
  payload: { title: string; unit_title?: string; description?: string }
): Promise<Course> {
  const cleanTitle = payload.title.trim();
  const cleanUnit = payload.unit_title?.trim() || cleanTitle;
  const cleanDesc = payload.description?.trim() || '';

  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateTeacherCourseCode();
    const id = `tc-${code.toLowerCase().replace(/[^a-z0-9]/g, '')}-${Date.now().toString(36).slice(-4)}`;

    const { data, error } = await supabase
      .from('courses')
      .insert({
        id,
        title: cleanTitle,
        code,
        section_label: cleanUnit,
        unit_title: cleanUnit,
        description: cleanDesc,
        is_default: false,
        is_teacher_course: true,
        sort_order: 200,
        created_by: userId,
        school_type: null,
        branch: null,
        grade_level: null,
      })
      .select('*')
      .single();

    if (!error && data) {
      return data as Course;
    }
    lastErr = new Error(error?.message || 'Kurs konnte nicht erstellt werden.');
    if (!error?.message?.toLowerCase().includes('duplicate')) {
      break;
    }
  }

  throw lastErr || new Error('Kurs konnte nicht erstellt werden.');
}

export async function updateCourseAsTeacher(
  userId: string,
  courseId: string,
  patch: { title: string; unit_title: string; description: string }
): Promise<Course> {
  const cleanTitle = patch.title.trim();
  const cleanUnit = patch.unit_title.trim() || cleanTitle;
  const { data, error } = await supabase
    .from('courses')
    .update({
      title: cleanTitle,
      unit_title: cleanUnit,
      section_label: cleanUnit,
      description: patch.description.trim(),
    })
    .eq('id', courseId)
    .eq('created_by', userId)
    .eq('is_teacher_course', true)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Kurs konnte nicht gespeichert werden.');
  }
  return data as Course;
}

export async function deleteCourseAsTeacher(userId: string, courseId: string): Promise<void> {
  // Clean up teacher's tutorials and uploaded media for this course first
  const { data: courseTutorials } = await supabase
    .from('tutorials')
    .select('id, video_storage_path, thumbnail_storage_path')
    .eq('course_id', courseId)
    .eq('created_by', userId);

  if (courseTutorials && courseTutorials.length > 0) {
    for (const tut of courseTutorials) {
      if (tut.video_storage_path) {
        await deleteTutorialVideoFromStorage(tut.video_storage_path);
      }
      if (tut.thumbnail_storage_path) {
        await deleteTutorialThumbnailFromStorage(tut.thumbnail_storage_path);
      }
    }
    await supabase
      .from('tutorials')
      .delete()
      .eq('course_id', courseId)
      .eq('created_by', userId);
  }

  const { error } = await supabase
    .from('courses')
    .delete()
    .eq('id', courseId)
    .eq('created_by', userId)
    .eq('is_teacher_course', true);

  if (error) {
    throw new Error(error.message);
  }
}

export async function upsertLessonAsTeacher(
  payload: Omit<Lesson, 'id'> & { id?: string }
): Promise<Lesson> {
  const id =
    payload.id ||
    `tles-${payload.course_id.slice(0, 10)}-s${payload.section_index ?? 1}-${Date.now().toString(36)}`;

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

export async function deleteLessonAsTeacher(lessonId: string): Promise<void> {
  const { error } = await supabase.from('lessons').delete().eq('id', lessonId);
  if (error) {
    throw new Error(error.message);
  }
}

export interface TeacherCourseAnalytics {
  course_id: string;
  enrolled_count: number;
  active_students_7d: number;
  avg_minutes_7d: number;
  avg_seconds_7d?: number;
  avg_completion_pct: number;
  total_mistakes: number;
  top_mistakes: Array<{
    lesson_title: string;
    question_prompt: string;
    mistake_count: number;
    common_wrong_answer: string;
  }>;
  hardest_lessons: Array<{
    lesson_id: string;
    lesson_title: string;
    completions: number;
    avg_score: number;
    mistake_count: number;
  }>;
}

export async function fetchTeacherCourseAnalytics(
  courseId: string
): Promise<TeacherCourseAnalytics> {
  const { data, error } = await supabase.rpc('get_teacher_course_analytics', {
    p_course_id: courseId,
  });

  if (error) {
    throw new Error(
      error.message ||
        pickLang(
          'Kurs-Analyse konnte nicht geladen werden.',
          'Could not load course analytics.',
          'Не удалось загрузить аналитику курса.'
        )
    );
  }

  const raw = (data || {}) as Partial<TeacherCourseAnalytics>;
  return {
    course_id: raw.course_id || courseId,
    enrolled_count: Number(raw.enrolled_count) || 0,
    active_students_7d: Number(raw.active_students_7d) || 0,
    avg_minutes_7d: Number(raw.avg_minutes_7d) || 0,
    avg_completion_pct: Number(raw.avg_completion_pct) || 0,
    total_mistakes: Number(raw.total_mistakes) || 0,
    top_mistakes: Array.isArray(raw.top_mistakes) ? raw.top_mistakes : [],
    hardest_lessons: Array.isArray(raw.hardest_lessons) ? raw.hardest_lessons : [],
  };
}

interface RawAiCourseJson {
  version?: number;
  title?: string;
  unit_label?: string;
  description?: string;
  lessons?: Array<{
    section_index?: number;
    section_title?: string;
    title?: string;
    subtitle?: string;
    xp_reward?: number;
    questions?: Array<{
      prompt?: string;
      prompt_en?: string;
      prompt_ru?: string;
      formula?: string;
      options?: string[];
      correctAnswer?: string;
      explanation?: string;
      inputType?: string;
      acceptedAnswers?: string[];
      hint?: string;
      answerUnit?: string;
    }>;
  }>;
}

export async function importTeacherCourseFromJson(
  rawJson: string
): Promise<{ courseId: string; lessonsCreated: number }> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.id) {
    throw new Error(
      pickLang(
        'Bitte melde dich erneut an.',
        'Please sign in again.',
        'Пожалуйста, войди снова.'
      )
    );
  }

  let parsed: RawAiCourseJson;
  try {
    parsed = JSON.parse(rawJson.trim()) as RawAiCourseJson;
  } catch {
    throw new Error(
      pickLang(
        'Ungültige JSON-Datei. Bitte prüfe das Format.',
        'Invalid JSON file. Please check the format.',
        'Недопустимый JSON-файл. Проверь формат.'
      )
    );
  }

  if (!parsed || typeof parsed !== 'object' || !parsed.title?.trim()) {
    throw new Error(
      pickLang(
        'Kurstitel fehlt in der JSON-Datei ("title").',
        'Course title is missing in the JSON file ("title").',
        'В JSON-файле отсутствует название курса ("title").'
      )
    );
  }

  if (!Array.isArray(parsed.lessons) || parsed.lessons.length === 0) {
    throw new Error(
      pickLang(
        'Die JSON-Datei enthält keine Lektionen ("lessons").',
        'The JSON file contains no lessons ("lessons").',
        'В JSON-файле нет уроков ("lessons").'
      )
    );
  }

  const course = await createCourseAsTeacher(user.id, {
    title: parsed.title.trim(),
    unit_title: parsed.unit_label?.trim() || parsed.title.trim(),
    description: parsed.description?.trim() || '',
  });

  let lessonsCreated = 0;
  for (let i = 0; i < parsed.lessons.length; i++) {
    const rawLesson = parsed.lessons[i];
    const lessonTitle = rawLesson?.title?.trim();
    if (!lessonTitle || !Array.isArray(rawLesson.questions) || rawLesson.questions.length === 0) {
      continue;
    }

    const sanitizedQuestions: LessonQuestion[] = rawLesson.questions
      .filter((q) => q && typeof q.prompt === 'string' && q.prompt.trim().length > 0)
      .map((q) => {
        const opts = Array.isArray(q.options)
          ? Array.from(new Set(q.options.map((o) => String(o).trim()).filter(Boolean)))
          : [];
        const correct = String(q.correctAnswer ?? opts[0] ?? '').trim();
        const allowedInteractive = new Set([
          'text',
          'slope_triangle',
          'angle_slider',
          'number_line',
          'match_pairs',
        ]);
        const rawType = typeof q.inputType === 'string' ? q.inputType.trim() : 'choice';
        let inputType: LessonQuestion['inputType'] = allowedInteractive.has(rawType)
          ? (rawType as LessonQuestion['inputType'])
          : 'choice';
        // Guard: a multiple-choice question with fewer than 2 options falls back to free-text input
        if (inputType === 'choice' && opts.length < 2) {
          inputType = 'text';
        }
        const rawAny = q as Record<string, unknown>;
        return {
          prompt: q.prompt!.trim(),
          ...(typeof rawAny.prompt_en === 'string' ? { prompt_en: rawAny.prompt_en.trim() } : {}),
          ...(typeof rawAny.prompt_ru === 'string' ? { prompt_ru: rawAny.prompt_ru.trim() } : {}),
          formula: typeof q.formula === 'string' ? q.formula.trim() : '',
          options: opts.length > 0 ? opts : correct ? [correct] : [''],
          correctAnswer: correct || opts[0] || '',
          explanation:
            typeof q.explanation === 'string' && q.explanation.trim()
              ? q.explanation.trim()
              : correct,
          ...(typeof rawAny.explanation_en === 'string'
            ? { explanation_en: rawAny.explanation_en.trim() }
            : {}),
          ...(typeof rawAny.explanation_ru === 'string'
            ? { explanation_ru: rawAny.explanation_ru.trim() }
            : {}),
          inputType,
          ...(rawAny.interactiveConfig && typeof rawAny.interactiveConfig === 'object'
            ? { interactiveConfig: rawAny.interactiveConfig as LessonQuestion['interactiveConfig'] }
            : {}),
          ...(Array.isArray(q.acceptedAnswers)
            ? { acceptedAnswers: q.acceptedAnswers }
            : inputType === 'text' && correct
            ? { acceptedAnswers: [correct] }
            : {}),
          ...(typeof q.hint === 'string' ? { hint: q.hint.trim() } : {}),
          ...(typeof q.answerUnit === 'string' ? { answerUnit: q.answerUnit.trim() } : {}),
        };
      });

    if (sanitizedQuestions.length === 0) continue;

    const sectionIndex = Math.max(1, Number(rawLesson.section_index) || 1);
    const sortOrder = lessonsCreated + 1;
    const unitNum = String(sortOrder).padStart(2, '0');
    const xpReward = Math.max(20, Number(rawLesson.xp_reward) || sanitizedQuestions.length * 15);

    await upsertLessonAsTeacher({
      course_id: course.id,
      section_index: sectionIndex,
      section_title: rawLesson.section_title?.trim() || 'Grundlagen',
      sort_order: sortOrder,
      unit_label: `${sectionIndex}.${unitNum}`,
      title: lessonTitle,
      subtitle: rawLesson.subtitle?.trim() || '',
      duration_minutes: Math.max(2, sanitizedQuestions.length * 2),
      xp_reward: xpReward,
      node_type: 'lesson',
      related_tutorial_id: null,
      curriculum_ref: course.code || '',
      questions: sanitizedQuestions,
    });

    lessonsCreated += 1;
  }

  return { courseId: course.id, lessonsCreated };
}

export async function uploadTeacherTutorialVideo(
  userId: string,
  file: File
): Promise<{ publicUrl: string; storagePath: string }> {
  const ext = validateTutorialVideoFile(file);
  const baseName =
    file.name
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'video';
  const storagePath = `teacher/${userId}/${Date.now()}-${baseName}.${ext}`;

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

export async function uploadTeacherTutorialThumbnail(
  userId: string,
  file: File
): Promise<{ publicUrl: string; storagePath: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Bitte wähle eine gültige Bilddatei (JPG, PNG, WebP oder GIF).');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Das Thumbnail darf maximal 5 MB groß sein.');
  }

  const { blob, ext, contentType } = await compressThumbnailToBlob(file);
  const baseName =
    file.name
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'thumb';
  const storagePath = `teacher/${userId}/${Date.now()}-${baseName}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from('tutorial-thumbnails')
    .upload(storagePath, blob, {
      cacheControl: '3600',
      upsert: false,
      contentType,
    });

  if (uploadErr) {
    throw new Error(`Thumbnail-Upload fehlgeschlagen: ${uploadErr.message}`);
  }

  const { data } = supabase.storage.from('tutorial-thumbnails').getPublicUrl(storagePath);
  return {
    publicUrl: data.publicUrl,
    storagePath,
  };
}

export async function upsertTutorialAsTeacher(
  userId: string,
  payload: Omit<Tutorial, 'id'> & { id?: string }
): Promise<Tutorial> {
  if (!payload.course_id) {
    throw new Error('Bitte wähle einen Kurs für das Erklärvideo aus.');
  }
  const safeVideoUrl = payload.video_url?.trim() || null;
  if (safeVideoUrl && !/^https:\/\/.+/i.test(safeVideoUrl)) {
    throw new Error('Ungültige Video-URL: Nur sichere HTTPS-Links sind erlaubt.');
  }
  const safeThumbUrl = payload.thumbnail_url?.trim() || null;
  if (safeThumbUrl && !/^https:\/\/.+/i.test(safeThumbUrl)) {
    throw new Error('Ungültige Thumbnail-URL: Nur sichere HTTPS-Links sind erlaubt.');
  }

  const id =
    payload.id ||
    `ttut-${payload.title
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 22)}-${Date.now().toString(36).slice(-4)}`;

  const row = {
    id,
    course_id: payload.course_id,
    created_by: userId,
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
    is_featured: false,
    sort_order: payload.sort_order,
    chapters: payload.chapters,
    video_url: safeVideoUrl,
    video_storage_path: payload.video_storage_path || null,
    thumbnail_url: safeThumbUrl,
    thumbnail_storage_path: payload.thumbnail_storage_path || null,
  };

  const { data, error } = await supabase
    .from('tutorials')
    .upsert(row, { onConflict: 'id' })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Erklärvideo konnte nicht gespeichert werden.');
  }
  return data as Tutorial;
}

export async function deleteTutorialAsTeacher(tutorial: Tutorial): Promise<void> {
  const { error } = await supabase.from('tutorials').delete().eq('id', tutorial.id);
  if (error) {
    throw new Error(error.message);
  }
  if (tutorial.video_storage_path) {
    await deleteTutorialVideoFromStorage(tutorial.video_storage_path);
  }
  if (tutorial.thumbnail_storage_path) {
    await deleteTutorialThumbnailFromStorage(tutorial.thumbnail_storage_path);
  }
}

// ============================================================================
// EXERCISE MISTAKE TRACKING & FRAG PI AI TUTOR APIs
// ============================================================================

export class PiRateLimitError extends Error {
  rateLimit: PiRateLimitStatus;

  constructor(message: string, rateLimit: PiRateLimitStatus) {
    super(message);
    this.name = 'PiRateLimitError';
    this.rateLimit = rateLimit;
  }
}

export async function deleteExerciseMistakesInDb(
  userId: string,
  mistakeIds: string[]
): Promise<void> {
  if (mistakeIds.length === 0) return;
  const { error } = await supabase
    .from('user_exercise_mistakes')
    .delete()
    .eq('user_id', userId)
    .in('id', mistakeIds);
  if (error) {
    throw new Error(error.message);
  }
}

export async function compressChatImageToBase64(file: File): Promise<{
  base64: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  previewUrl: string;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error(
      pickLang(
        'Bitte wähle eine gültige Bilddatei (JPG, PNG oder WebP).',
        'Please select a valid image file (JPG, PNG, or WebP).',
        'Выбери подходящее изображение (JPG, PNG или WebP).'
      )
    );
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error(
      pickLang(
        'Das Bild darf maximal 10 MB groß sein.',
        'Image must be at most 10 MB.',
        'Размер изображения не должен превышать 10 МБ.'
      )
    );
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
      el.src = bitmapUrl;
    });

    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas nicht verfügbar.');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
    return {
      base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function recordExerciseMistakeInDb(params: {
  userId: string;
  lesson: Lesson;
  questionIndex: number;
  question: LessonQuestion;
  selectedAnswer: string;
  isReview: boolean;
}): Promise<ExerciseMistake | null> {
  const { userId, lesson, questionIndex, question, selectedAnswer, isReview } = params;
  const { data, error } = await supabase
    .from('user_exercise_mistakes')
    .insert({
      user_id: userId,
      course_id: lesson.course_id || null,
      lesson_id: lesson.id,
      lesson_title: lesson.title || '',
      section_title: lesson.section_title || '',
      question_index: questionIndex,
      question_prompt: question.prompt || '',
      question_formula: question.formula || '',
      selected_answer: selectedAnswer,
      correct_answer: question.correctAnswer || '',
      explanation: question.explanation || '',
      is_review: isReview,
    })
    .select('*')
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return data as ExerciseMistake;
}

export async function fetchPiNotebooks(userId: string): Promise<PiNotebook[]> {
  const { data, error } = await supabase
    .from('pi_notebooks')
    .select('id, user_id, title, notes, created_at, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(30);

  if (error || !data) {
    return [];
  }
  return data as PiNotebook[];
}

export async function createPiNotebook(userId: string, title: string): Promise<PiNotebook> {
  const cleanTitle = title.replace(/\s+/g, ' ').trim().slice(0, 64) || 'Neues Notebook';
  const { data, error } = await supabase
    .from('pi_notebooks')
    .insert({ user_id: userId, title: cleanTitle, notes: '' })
    .select('id, user_id, title, notes, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Notebook konnte nicht erstellt werden.');
  }
  return data as PiNotebook;
}

export async function updatePiNotebook(
  userId: string,
  notebookId: string,
  patch: { title?: string; notes?: string }
): Promise<PiNotebook> {
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof patch.title === 'string') {
    const clean = patch.title.replace(/\s+/g, ' ').trim().slice(0, 64);
    if (clean) payload.title = clean;
  }
  if (typeof patch.notes === 'string') {
    payload.notes = patch.notes;
  }
  const { data, error } = await supabase
    .from('pi_notebooks')
    .update(payload)
    .eq('user_id', userId)
    .eq('id', notebookId)
    .select('id, user_id, title, notes, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Notebook konnte nicht aktualisiert werden.');
  }
  return data as PiNotebook;
}

export async function deletePiNotebook(userId: string, notebookId: string): Promise<void> {
  const { error } = await supabase
    .from('pi_notebooks')
    .delete()
    .eq('user_id', userId)
    .eq('id', notebookId);
  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchPiChatSessions(userId: string): Promise<PiChatSession[]> {
  const { data, error } = await supabase
    .from('pi_chat_sessions')
    .select('id, user_id, notebook_id, title, created_at, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(40);

  if (error || !data) {
    return [];
  }
  return data as PiChatSession[];
}

export async function createPiChatSession(
  userId: string,
  title = 'Neuer Chat',
  notebookId: string | null = null
): Promise<PiChatSession> {
  const cleanTitle = title.replace(/\s+/g, ' ').trim().slice(0, 64) || 'Neuer Chat';
  const { data, error } = await supabase
    .from('pi_chat_sessions')
    .insert({
      user_id: userId,
      title: cleanTitle,
      notebook_id: notebookId,
    })
    .select('id, user_id, notebook_id, title, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Chat-Sitzung konnte nicht erstellt werden.');
  }
  return data as PiChatSession;
}

export async function assignPiSessionNotebook(
  userId: string,
  sessionId: string,
  notebookId: string | null
): Promise<PiChatSession> {
  const { data, error } = await supabase
    .from('pi_chat_sessions')
    .update({ notebook_id: notebookId })
    .eq('user_id', userId)
    .eq('id', sessionId)
    .select('id, user_id, notebook_id, title, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Chat konnte nicht zugeordnet werden.');
  }
  return data as PiChatSession;
}

export async function renamePiChatSession(
  userId: string,
  sessionId: string,
  newTitle: string
): Promise<PiChatSession> {
  const cleanTitle = newTitle.replace(/\s+/g, ' ').trim().slice(0, 64);
  if (!cleanTitle) {
    throw new Error('Bitte gib einen gültigen Namen ein.');
  }
  const { data, error } = await supabase
    .from('pi_chat_sessions')
    .update({ title: cleanTitle })
    .eq('user_id', userId)
    .eq('id', sessionId)
    .select('id, user_id, notebook_id, title, created_at, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Chat konnte nicht umbenannt werden.');
  }
  return data as PiChatSession;
}

export async function deletePiChatSession(userId: string, sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('pi_chat_sessions')
    .delete()
    .eq('user_id', userId)
    .eq('id', sessionId);
  if (error) {
    throw new Error(error.message);
  }
}

export interface PiGalleryImage {
  id: string;
  session_id: string | null;
  image_url: string;
  content: string;
  created_at: string;
}

function extractPiChatImagePath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\\')) return null;
  const marker = '/pi-chat-images/';
  const idx = trimmed.indexOf(marker);
  if (idx >= 0) {
    return decodeURIComponent(trimmed.slice(idx + marker.length).split('?')[0]).replace(/^\/+/, '');
  }
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return null;
  }
  return trimmed.replace(/^\/+/, '');
}

async function resolveSignedPiChatImages<T extends { image_url?: string | null }>(
  items: T[]
): Promise<T[]> {
  const pathByIndex = new Map<number, string>();
  const uniquePaths = new Set<string>();
  items.forEach((item, idx) => {
    const storagePath = extractPiChatImagePath(item.image_url);
    if (storagePath) {
      pathByIndex.set(idx, storagePath);
      uniquePaths.add(storagePath);
    }
  });
  if (uniquePaths.size === 0) return items;

  const pathList = Array.from(uniquePaths);
  const { data, error } = await supabase.storage
    .from('pi-chat-images')
    .createSignedUrls(pathList, 3600);

  if (error || !data) return items;

  const signedMap = new Map<string, string>();
  data.forEach((entry, i) => {
    if (entry.signedUrl) {
      signedMap.set(entry.path || pathList[i], entry.signedUrl);
    }
  });

  return items.map((item, idx) => {
    const p = pathByIndex.get(idx);
    if (!p) return item;
    const signed = signedMap.get(p);
    return signed ? { ...item, image_url: signed } : item;
  });
}

export async function fetchPiChatImages(userId: string): Promise<PiGalleryImage[]> {
  const { data, error } = await supabase
    .from('pi_chat_messages')
    .select('id, session_id, image_url, content, created_at')
    .eq('user_id', userId)
    .not('image_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(60);

  if (error || !data) {
    return [];
  }
  const rows = (data as PiGalleryImage[]).filter((row) => Boolean(row.image_url));
  return resolveSignedPiChatImages(rows);
}

export async function deletePiChatImage(
  _userId: string,
  messageId: string,
  imageUrl: string
): Promise<void> {
  // 1. Remove file from private Supabase Storage bucket (best effort)
  try {
    const storagePath = extractPiChatImagePath(imageUrl);
    if (storagePath) {
      await supabase.storage.from('pi-chat-images').remove([storagePath]);
    }
  } catch {
    // non-fatal storage cleanup
  }

  // 2. Clear image_url on pi_chat_messages via secure RPC so it is removed from gallery & Pi context
  const { error } = await supabase.rpc('clear_pi_chat_message_image', {
    p_message_id: messageId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function uploadPiChatImageToStorage(
  userId: string,
  base64: string,
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png'
): Promise<string | null> {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType });
    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    const path = `${userId}/img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from('pi-chat-images')
      .upload(path, blob, {
        cacheControl: '31536000',
        upsert: false,
        contentType: mimeType,
      });

    if (uploadErr) return null;
    // Generate a 1-hour signed URL for immediate in-memory UI display (bucket is private)
    const { data: signed } = await supabase.storage
      .from('pi-chat-images')
      .createSignedUrl(path, 3600);
    return signed?.signedUrl || path;
  } catch {
    return null;
  }
}

export async function attachPiMessagesToSession(
  sessionId: string,
  messageIds: string[],
  title?: string,
  userImageUrl?: string | null
): Promise<void> {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const validIds = messageIds.filter((id) => uuidRegex.test(id));
  // Store only the clean, token-free storage path in PostgreSQL
  const cleanImagePath = extractPiChatImagePath(userImageUrl) || null;
  try {
    await supabase.rpc('attach_pi_messages_to_session', {
      p_session_id: sessionId,
      p_message_ids: validIds,
      p_title: title ? title.replace(/\s+/g, ' ').trim().slice(0, 64) : null,
      p_user_image_url: cleanImagePath,
    });
  } catch {
    // non-fatal best-effort session attachment
  }
}

export async function fetchPiChatHistory(
  userId: string,
  sessionId?: string | null
): Promise<PiChatMessage[]> {
  let query = supabase
    .from('pi_chat_messages')
    .select('id, session_id, role, content, image_url, off_topic, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(60);

  if (sessionId) {
    query = query.eq('session_id', sessionId);
  }

  const { data, error } = await query;

  if (error || !data) {
    return [];
  }
  const ordered = (data as PiChatMessage[]).reverse();
  return resolveSignedPiChatImages(ordered);
}

export async function clearPiChatHistory(userId: string): Promise<void> {
  const { error } = await supabase.from('pi_chat_messages').delete().eq('user_id', userId);
  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchPiRateLimitStatus(): Promise<PiRateLimitStatus> {
  const { data, error } = await supabase.rpc('get_pi_rate_limit_status');
  if (error || !data) {
    return { used: 0, remaining: 30, limit: 30, unlimited: false, resetAt: null };
  }
  const obj = data as {
    used?: number;
    remaining?: number;
    limit?: number;
    unlimited?: boolean;
    reset_at?: string | null;
  };
  return {
    used: obj.used ?? 0,
    remaining: obj.remaining ?? 30,
    limit: obj.limit ?? 30,
    unlimited: Boolean(obj.unlimited),
    resetAt: obj.reset_at ?? null,
  };
}

export async function sendPiChatMessage(params: {
  message: string;
  language: 'de' | 'en' | 'ru';
  sessionId?: string | null;
  imageBase64?: string | null;
  imageMimeType?: string | null;
  onDelta?: (textChunk: string) => void;
  onMeta?: (meta: { offTopic: boolean }) => void;
}): Promise<{
  reply: string;
  offTopic: boolean;
  userMessage: PiChatMessage;
  assistantMessage: PiChatMessage;
  rateLimit: PiRateLimitStatus;
}> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const accessToken = session?.access_token;
  if (!accessToken) {
    throw new AccountRevokedError();
  }

  const res = await fetch(`${supabaseUrl}/functions/v1/pi-chat`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      apikey: supabaseKey,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
    },
    body: JSON.stringify({
      message: params.message,
      language: params.language,
      ...(params.sessionId ? { sessionId: params.sessionId } : {}),
      ...(params.imageBase64 && params.imageMimeType
        ? { imageBase64: params.imageBase64, imageMimeType: params.imageMimeType }
        : {}),
    }),
  });

  const contentType = res.headers.get('content-type') || '';

  if (res.ok && contentType.includes('text/event-stream') && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let streamedText = '';
    let streamedOffTopic = false;
    let finalPayload: {
      reply: string;
      offTopic: boolean;
      userMessage: PiChatMessage;
      assistantMessage: PiChatMessage;
      rateLimit: PiRateLimitStatus;
    } | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let nlIdx = buffer.indexOf('\n');
      while (nlIdx !== -1) {
        const line = buffer.slice(0, nlIdx).replace(/\r$/, '');
        buffer = buffer.slice(nlIdx + 1);

        if (line.startsWith('data:')) {
          const raw = line.slice(5).trim();
          if (raw && raw !== '[DONE]') {
            let evt: Record<string, unknown> | null = null;
            try {
              evt = JSON.parse(raw) as Record<string, unknown>;
            } catch {
              evt = null;
            }
            if (evt) {
              if (evt.type === 'delta' && typeof evt.text === 'string') {
                streamedText += evt.text;
                params.onDelta?.(evt.text);
              } else if (evt.type === 'meta') {
                streamedOffTopic = Boolean(evt.offTopic);
                params.onMeta?.({ offTopic: streamedOffTopic });
              } else if (evt.type === 'error') {
    throw new Error(
      typeof evt.message === 'string'
        ? evt.message
        : pickLang(
            'Pi konnte gerade nicht antworten. Bitte versuche es erneut.',
            'Pi could not reply right now. Please try again.',
            'Пи сейчас не смог ответить. Попробуй ещё раз.'
          )
    );
              } else if (evt.type === 'done') {
                finalPayload = {
                  reply: typeof evt.reply === 'string' ? evt.reply : streamedText,
                  offTopic: Boolean(evt.offTopic ?? streamedOffTopic),
                  userMessage: (evt.userMessage as PiChatMessage) || {
                    id: `user-${Date.now()}`,
                    role: 'user',
                    content: params.message,
                    created_at: new Date().toISOString(),
                  },
                  assistantMessage: (evt.assistantMessage as PiChatMessage) || {
                    id: `pi-${Date.now()}`,
                    role: 'assistant',
                    content: streamedText,
                    off_topic: Boolean(evt.offTopic ?? streamedOffTopic),
                    created_at: new Date().toISOString(),
                  },
                  rateLimit: (evt.rateLimit as PiRateLimitStatus) || {
                    used: 1,
                    remaining: 29,
                    limit: 30,
                    resetAt: null,
                  },
                };
              }
            }
          }
        }

        nlIdx = buffer.indexOf('\n');
      }
    }

    if (finalPayload) {
      return finalPayload;
    }

    if (streamedText.trim()) {
      return {
        reply: streamedText.trim(),
        offTopic: streamedOffTopic,
        userMessage: {
          id: `user-${Date.now()}`,
          role: 'user',
          content: params.message,
          created_at: new Date().toISOString(),
        },
        assistantMessage: {
          id: `pi-${Date.now()}`,
          role: 'assistant',
          content: streamedText.trim(),
          off_topic: streamedOffTopic,
          created_at: new Date().toISOString(),
        },
        rateLimit: { used: 1, remaining: 29, limit: 30, resetAt: null },
      };
    }

    throw new Error(
      pickLang(
        'Pi konnte gerade nicht antworten. Bitte versuche es erneut.',
        'Pi could not reply right now. Please try again.',
        'Пи сейчас не смог ответить. Попробуй ещё раз.'
      )
    );
  }

  const payload = (await res.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
    reply?: string;
    offTopic?: boolean;
    userMessage?: PiChatMessage;
    assistantMessage?: PiChatMessage;
    rateLimit?: PiRateLimitStatus;
  };

  if (res.status === 401 || payload.error === 'ACCOUNT_REVOKED') {
    await forceLocalSignOut();
    throw new AccountRevokedError(payload.message);
  }

  if (res.status === 429 || payload.error === 'RATE_LIMIT_EXCEEDED') {
    throw new PiRateLimitError(
      payload.message ||
        pickLang(
          'Stundenlimit von 30 Anfragen erreicht.',
          'Hourly limit of 30 requests reached.',
          'Достигнут часовой лимит в 30 запросов.'
        ),
      payload.rateLimit || { used: 30, remaining: 0, limit: 30, resetAt: null }
    );
  }

  if (!res.ok || !payload.reply) {
    throw new Error(
      payload.message ||
        pickLang(
          'Pi konnte gerade nicht antworten. Bitte versuche es erneut.',
          'Pi could not reply right now. Please try again.',
          'Пи сейчас не смог ответить. Попробуй ещё раз.'
        )
    );
  }

  return {
    reply: payload.reply,
    offTopic: Boolean(payload.offTopic),
    userMessage: payload.userMessage || {
      id: `user-${Date.now()}`,
      role: 'user',
      content: params.message,
      created_at: new Date().toISOString(),
    },
    assistantMessage: payload.assistantMessage || {
      id: `pi-${Date.now()}`,
      role: 'assistant',
      content: payload.reply,
      off_topic: Boolean(payload.offTopic),
      created_at: new Date().toISOString(),
    },
    rateLimit: payload.rateLimit || { used: 1, remaining: 29, limit: 30, resetAt: null },
  };
}

export async function adminDevResetOwnProgress(resetStats = false): Promise<void> {
  const { error } = await supabase.rpc('admin_dev_reset_own_progress', {
    p_reset_stats: resetStats,
  });
  if (error) {
    throw new Error(error.message || 'Reset failed.');
  }
}

export async function adminDevSetOwnStats(params: {
  totalXp?: number | null;
  streakDays?: number | null;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_dev_set_own_stats', {
    p_total_xp: params.totalXp ?? null,
    p_streak_days: params.streakDays ?? null,
  });
  if (error) {
    throw new Error(error.message || 'Stats update failed.');
  }
}

export async function adminDevUnlockCourseLessons(courseId: string): Promise<number> {
  const { data, error } = await supabase.rpc('admin_dev_unlock_course_lessons', {
    p_course_id: courseId,
  });
  if (error) {
    throw new Error(error.message || 'Unlock failed.');
  }
  return Number((data as { unlocked_count?: number } | null)?.unlocked_count ?? 0);
}

export async function fetchAdminUsers(query = ''): Promise<AdminManagedUser[]> {
  const { data, error } = await supabase.rpc('admin_list_users', {
    p_query: query,
  });
  if (error) {
    throw new Error(error.message || 'Failed to load users.');
  }
  return (data || []) as AdminManagedUser[];
}

export async function updateAdminUserRoles(params: {
  targetUserId: string;
  isTeacher: boolean;
  isAdmin: boolean;
  isDeveloper: boolean;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_update_user_roles', {
    p_target_user_id: params.targetUserId,
    p_is_teacher: params.isTeacher,
    p_is_admin: params.isAdmin,
    p_is_developer: params.isDeveloper,
  });
  if (error) {
    throw new Error(error.message || 'Failed to update roles.');
  }
}

export async function setAdminUserBan(params: {
  targetUserId: string;
  banned: boolean;
  reason?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_set_user_ban', {
    p_target_user_id: params.targetUserId,
    p_banned: params.banned,
    p_reason: params.reason ?? null,
  });
  if (error) {
    throw new Error(error.message || 'Failed to update ban status.');
  }
}

export async function warnAdminUser(params: {
  targetUserId: string;
  message: string;
}): Promise<number> {
  const { data, error } = await supabase.rpc('admin_warn_user', {
    p_target_user_id: params.targetUserId,
    p_message: params.message,
  });
  if (error) {
    throw new Error(error.message || 'Failed to send warning.');
  }
  return Number((data as { warning_count?: number } | null)?.warning_count ?? 1);
}

export async function fetchMyUnacknowledgedWarnings(userId: string): Promise<UserWarning[]> {
  const { data, error } = await supabase
    .from('user_warnings')
    .select('id, user_id, message, acknowledged_at, created_at')
    .eq('user_id', userId)
    .is('acknowledged_at', null)
    .order('created_at', { ascending: true });
  if (error) {
    return [];
  }
  return (data || []) as UserWarning[];
}

export async function acknowledgeUserWarning(warningId: string): Promise<void> {
  const { error } = await supabase.rpc('acknowledge_user_warning', {
    p_warning_id: warningId,
  });
  if (error) {
    throw new Error(error.message || 'Failed to acknowledge warning.');
  }
}

export async function fetchPublicUserProfile(userId: string): Promise<PublicUserProfile | null> {
  const { data, error } = await supabase.rpc('get_public_user_profile', {
    p_user_id: userId,
  });
  if (error || !data) {
    return null;
  }
  return data as PublicUserProfile;
}

export async function submitUserReport(params: {
  reportedUserId: string;
  reason: string;
  details?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('submit_user_report', {
    p_reported_user_id: params.reportedUserId,
    p_reason: params.reason,
    p_details: params.details ?? null,
  });
  if (error) {
    if (error.message?.includes('ALREADY_REPORTED')) {
      throw new Error(
        pickLang(
          'Du hast diesen Nutzer bereits gemeldet.',
          'You have already reported this user.',
          'Ты уже отправил жалобу на этого пользователя.'
        )
      );
    }
    throw new Error(error.message || 'Report failed.');
  }
}

export async function fetchAdminUserReports(
  status: 'open' | 'resolved' | 'dismissed' | 'all' = 'open'
): Promise<AdminUserReport[]> {
  const { data, error } = await supabase.rpc('admin_list_user_reports', {
    p_status: status,
  });
  if (error) {
    throw new Error(error.message || 'Failed to load reports.');
  }
  return (data || []) as AdminUserReport[];
}

export async function resolveAdminUserReport(
  reportId: string,
  status: 'resolved' | 'dismissed' | 'open' = 'resolved'
): Promise<void> {
  const { error } = await supabase.rpc('admin_resolve_user_report', {
    p_report_id: reportId,
    p_status: status,
  });
  if (error) {
    throw new Error(error.message || 'Failed to update report.');
  }
}
