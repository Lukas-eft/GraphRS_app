import { getDoubleXpEventStatus } from './liveEvents';
import type {
  Course,
  DailyActivity,
  ExerciseMistake,
  LeaderboardEntry,
  Lesson,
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
  recentMistakes: ExerciseMistake[];
}

export type OfflineOp =
  | {
      id: string;
      createdAt: string;
      type: 'complete_lesson';
      lessonId: string;
      score: number;
    }
  | {
      id: string;
      createdAt: string;
      type: 'delete_mistakes';
      mistakeIds: string[];
    }
  | {
      id: string;
      createdAt: string;
      type: 'record_mistake';
      payload: {
        courseId: string | null;
        lessonId: string;
        lessonTitle: string;
        sectionTitle: string;
        questionIndex: number;
        questionPrompt: string;
        questionFormula: string;
        selectedAnswer: string;
        correctAnswer: string;
        explanation: string;
        isReview: boolean;
      };
    }
  | {
      id: string;
      createdAt: string;
      type: 'tutorial_progress';
      tutorialId: string;
      progressPercent: number;
    };

export type OfflineOpInput =
  | { type: 'complete_lesson'; lessonId: string; score: number }
  | { type: 'delete_mistakes'; mistakeIds: string[] }
  | {
      type: 'record_mistake';
      payload: {
        courseId: string | null;
        lessonId: string;
        lessonTitle: string;
        sectionTitle: string;
        questionIndex: number;
        questionPrompt: string;
        questionFormula: string;
        selectedAnswer: string;
        correctAnswer: string;
        explanation: string;
        isReview: boolean;
      };
    }
  | { type: 'tutorial_progress'; tutorialId: string; progressPercent: number };

const WORKSPACE_PREFIX = 'graphrs_workspace_v1:';
const QUEUE_PREFIX = 'graphrs_offline_queue_v1:';
const LAST_USER_KEY = 'graphrs_last_offline_user_v1';

export function computeStreakFromActivity(dailyActivity: DailyActivity[]): {
  streakDays: number;
  learnedToday: boolean;
} {
  const toLocalIso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;

  const toDayNumber = (iso: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!m) return null;
    return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000);
  };

  const todayIso = toLocalIso(new Date());
  const todayNum = toDayNumber(todayIso);
  if (todayNum === null) {
    return { streakDays: 0, learnedToday: false };
  }

  const uniqueDates = new Set<string>();
  for (const row of dailyActivity) {
    if (
      ((row.lessons_completed || 0) > 0 || (row.minutes_learned || 0) > 0) &&
      row.activity_date <= todayIso
    ) {
      uniqueDates.add(row.activity_date);
    }
  }

  const dayNums = Array.from(uniqueDates)
    .map(toDayNumber)
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);

  if (dayNums.length === 0) {
    return { streakDays: 0, learnedToday: false };
  }

  // Chronological replay matching public.compute_user_streak_state():
  // every 7 consecutive active days silently grants 1 streak freeze; missed days spend freezes automatically.
  let prev = dayNums[0];
  let streak = 1;
  let consec = 1;
  let freezes = 0;

  for (let i = 1; i < dayNums.length; i++) {
    const curr = dayNums[i];
    const gap = curr - prev - 1;

    if (gap === 0) {
      streak += 1;
      consec += 1;
      if (consec >= 7) {
        freezes += 1;
        consec -= 7;
      }
    } else if (gap > 0 && gap <= freezes) {
      freezes -= gap;
      streak += 1;
      consec = 1;
    } else {
      streak = 1;
      consec = 1;
      freezes = 0;
    }

    prev = curr;
  }

  const learnedToday = prev === todayNum;
  const tailGap = todayNum - 1 - prev;
  if (tailGap > 0 && tailGap > freezes) {
    streak = 0;
  }

  return { streakDays: streak, learnedToday };
}

export function isNetworkOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }
  if (!err) return false;
  if (err instanceof TypeError) return true;
  const msg =
    typeof err === 'string'
      ? err
      : err instanceof Error
      ? err.message
      : typeof err === 'object' && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : '';
  const lower = msg.toLowerCase();
  if (!lower) return false;
  if (lower.includes('account_revoked')) return false;
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('err_internet_disconnected') ||
    lower.includes('err_network') ||
    lower.includes('fetch') ||
    lower.includes('timeout') ||
    lower.includes('offline')
  );
}

export function saveWorkspaceSnapshot(userId: string, data: WorkspaceData): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(`${WORKSPACE_PREFIX}${userId}`, JSON.stringify(data));
    window.localStorage.setItem(LAST_USER_KEY, userId);
  } catch {
    // ignore storage quota restrictions
  }
}

export function loadWorkspaceSnapshot(userId: string): WorkspaceData | null {
  if (typeof window === 'undefined' || !userId) return null;
  try {
    const raw = window.localStorage.getItem(`${WORKSPACE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkspaceData;
    if (!parsed || !parsed.profile || !Array.isArray(parsed.lessons)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getLastOfflineUserId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const uid = window.localStorage.getItem(LAST_USER_KEY);
    return uid || null;
  } catch {
    return null;
  }
}

export function clearWorkspaceSnapshot(userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (userId) {
      window.localStorage.removeItem(`${WORKSPACE_PREFIX}${userId}`);
      window.localStorage.removeItem(`${QUEUE_PREFIX}${userId}`);
    } else {
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const key = window.localStorage.key(i);
        if (key && (key.startsWith(WORKSPACE_PREFIX) || key.startsWith(QUEUE_PREFIX))) {
          window.localStorage.removeItem(key);
        }
      }
    }
    window.localStorage.removeItem(LAST_USER_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getOfflineQueue(userId: string): OfflineOp[] {
  if (typeof window === 'undefined' || !userId) return [];
  try {
    const raw = window.localStorage.getItem(`${QUEUE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineOp[]) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(userId: string, queue: OfflineOp[]): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    if (queue.length === 0) {
      window.localStorage.removeItem(`${QUEUE_PREFIX}${userId}`);
    } else {
      window.localStorage.setItem(`${QUEUE_PREFIX}${userId}`, JSON.stringify(queue));
    }
  } catch {
    // ignore storage errors
  }
}

export function enqueueOfflineOp(userId: string, op: OfflineOpInput): OfflineOp[] {
  const queue = getOfflineQueue(userId);
  // Deduplicate rapid tutorial progress updates for the same tutorial
  if (op.type === 'tutorial_progress') {
    const existingIdx = queue.findIndex(
      (q) => q.type === 'tutorial_progress' && q.tutorialId === op.tutorialId
    );
    if (existingIdx >= 0) {
      const prev = queue[existingIdx] as Extract<OfflineOp, { type: 'tutorial_progress' }>;
      queue[existingIdx] = {
        ...prev,
        progressPercent: Math.max(prev.progressPercent, op.progressPercent),
      };
      writeOfflineQueue(userId, queue);
      return queue;
    }
  }
  const fullOp: OfflineOp = {
    ...op,
    id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  } as OfflineOp;
  const next = [...queue, fullOp];
  writeOfflineQueue(userId, next);
  return next;
}

export function removeOfflineOp(userId: string, opId: string): OfflineOp[] {
  const next = getOfflineQueue(userId).filter((op) => op.id !== opId);
  writeOfflineQueue(userId, next);
  return next;
}

export function clearOfflineQueue(userId: string): void {
  writeOfflineQueue(userId, []);
}

function getLocalTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Optimistically applies a lesson completion onto the cached WorkspaceData so
 * the user sees XP, streak, daily activity, and unlocked next lessons offline.
 */
export function applyOfflineLessonCompletion(
  workspace: WorkspaceData,
  lesson: Lesson,
  score: number
): {
  workspace: WorkspaceData;
  lessonProgress: UserLessonProgress;
  todayActivity: DailyActivity;
} {
  const today = getLocalTodayIso();
  const clampedScore = Math.max(0, Math.min(100, Math.round(score || 0)));
  const existingProg = workspace.lessonProgress[lesson.id];
  const alreadyCompleted = existingProg?.status === 'completed';
  const xpMult = getDoubleXpEventStatus().multiplier;
  const xpDelta = alreadyCompleted ? 0 : (lesson.xp_reward || 0) * xpMult;
  const minutesDelta = Math.max(1, lesson.duration_minutes || 5);

  const nextLessonProgress: UserLessonProgress = {
    lesson_id: lesson.id,
    status: 'completed',
    score: Math.max(existingProg?.score || 0, clampedScore),
    completed_at: new Date().toISOString(),
  };

  const prevToday = workspace.dailyActivity.find((a) => a.activity_date === today);
  const nextTodayActivity: DailyActivity = {
    activity_date: today,
    minutes_learned: (prevToday?.minutes_learned || 0) + minutesDelta,
    lessons_completed: (prevToday?.lessons_completed || 0) + 1,
    xp_earned: (prevToday?.xp_earned || 0) + xpDelta,
  };

  const nextDailyActivity = [
    ...workspace.dailyActivity.filter((a) => a.activity_date !== today),
    nextTodayActivity,
  ].sort((a, b) => a.activity_date.localeCompare(b.activity_date));

  const streakStatus = computeStreakFromActivity(nextDailyActivity);
  const nextStreak = Math.max(1, streakStatus.streakDays);

  const nextProfile: Profile = {
    ...workspace.profile,
    total_xp: (workspace.profile.total_xp || 0) + xpDelta,
    weekly_xp: (workspace.profile.weekly_xp || 0) + xpDelta,
    total_minutes_week: (workspace.profile.total_minutes_week || 0) + minutesDelta,
    streak_days: nextStreak,
    best_streak_days: Math.max(workspace.profile.best_streak_days || 0, nextStreak),
    updated_at: new Date().toISOString(),
  };

  const nextLeaderboard: LeaderboardEntry[] = workspace.leaderboard.map((entry) =>
    entry.user_id === nextProfile.id
      ? {
          ...entry,
          weekly_xp: nextProfile.weekly_xp,
          streak_days: nextStreak,
        }
      : entry
  );

  const nextWorkspace: WorkspaceData = {
    ...workspace,
    profile: nextProfile,
    lessonProgress: {
      ...workspace.lessonProgress,
      [lesson.id]: nextLessonProgress,
    },
    dailyActivity: nextDailyActivity,
    leaderboard: nextLeaderboard,
  };

  saveWorkspaceSnapshot(nextProfile.id, nextWorkspace);

  return {
    workspace: nextWorkspace,
    lessonProgress: nextLessonProgress,
    todayActivity: nextTodayActivity,
  };
}
