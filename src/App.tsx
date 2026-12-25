import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { DisclaimerModal } from './components/DisclaimerModal';
import { DoubleXpMarquee } from './components/DoubleXpMarquee';
import { BottomNav, type MainNavTab } from './components/BottomNav';
import { HomeTourOverlay } from './components/HomeTourOverlay';
import { HomeView } from './components/HomeView';
import type { LegalTab } from './components/LegalModal';
import type { LessonMistakePayload } from './components/LessonModal';
import { PiMascot } from './components/mascot/PiMascot';
import { PiThinkingLoader } from './components/mascot/PiThinkingLoader';
import type { SectionCelebrationData } from './components/SectionCelebrationModal';
import { TopAppBar } from './components/TopAppBar';
import { WelcomeScreen } from './components/WelcomeScreen';

const AddCourseModal = lazy(() =>
  import('./components/AddCourseModal').then((m) => ({ default: m.AddCourseModal }))
);
const AdminPanelView = lazy(() =>
  import('./components/admin/AdminPanelView').then((m) => ({ default: m.AdminPanelView }))
);
const DeveloperPanelView = lazy(() =>
  import('./components/admin/DeveloperPanelView').then((m) => ({ default: m.DeveloperPanelView }))
);
const PlatformManagementView = lazy(() =>
  import('./components/admin/PlatformManagementView').then((m) => ({
    default: m.PlatformManagementView,
  }))
);
const DesktopRightRail = lazy(() =>
  import('./components/DesktopRightRail').then((m) => ({ default: m.DesktopRightRail }))
);
const DesktopSidebar = lazy(() =>
  import('./components/DesktopSidebar').then((m) => ({ default: m.DesktopSidebar }))
);
const LegalModal = lazy(() =>
  import('./components/LegalModal').then((m) => ({ default: m.LegalModal }))
);
const LessonModal = lazy(() =>
  import('./components/LessonModal').then((m) => ({ default: m.LessonModal }))
);
const LigaView = lazy(() =>
  import('./components/LigaView').then((m) => ({ default: m.LigaView }))
);
const OnboardingFlow = lazy(() =>
  import('./components/OnboardingFlow').then((m) => ({ default: m.OnboardingFlow }))
);
const PiChatView = lazy(() =>
  import('./components/PiChatView').then((m) => ({ default: m.PiChatView }))
);
const ProfilView = lazy(() =>
  import('./components/ProfilView').then((m) => ({ default: m.ProfilView }))
);
const SectionCelebrationModal = lazy(() =>
  import('./components/SectionCelebrationModal').then((m) => ({
    default: m.SectionCelebrationModal,
  }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const TeacherApplicationModal = lazy(() =>
  import('./components/TeacherApplicationModal').then((m) => ({
    default: m.TeacherApplicationModal,
  }))
);
const TeacherStudioView = lazy(() =>
  import('./components/teacher/TeacherStudioView').then((m) => ({ default: m.TeacherStudioView }))
);
const TutorialsView = lazy(() =>
  import('./components/TutorialsView').then((m) => ({ default: m.TutorialsView }))
);
const VideoPlayerModal = lazy(() =>
  import('./components/VideoPlayerModal').then((m) => ({ default: m.VideoPlayerModal }))
);
import {
  AccountRevokedError,
  acknowledgeUserWarning,
  adminDevResetOwnProgress,
  adminDevSetOwnStats,
  adminDevUnlockCourseLessons,
  applyPendingOAuthOnboarding,
  completeLessonInDb,
  computeStreakFromActivity,
  deleteExerciseMistakesInDb,
  deleteOwnAccountInDb,
  fetchAdminTeacherRequests,
  fetchMyTeacherRequests,
  fetchMyUnacknowledgedWarnings,
  fetchRealLeaderboard,
  fetchTutorialsAndProgress,
  flushOfflineQueue,
  joinCourseByCode,
  leaveTeacherCourse,
  loadUserWorkspace,
  recordExerciseMistakeInDb,
  removeUserAvatar,
  saveTutorialProgressInDb,
  signOutUser,
  skipToSectionInDb,
  submitTeacherRequest,
  updateCurriculumInDb,
  updateProfileInDb,
  uploadUserAvatar,
  verifyActiveSession,
  type WorkspaceData,
} from './lib/api';
import {
  applyOfflineLessonCompletion,
  enqueueOfflineOp,
  getOfflineQueue,
  isNetworkOfflineError,
  saveWorkspaceSnapshot,
} from './lib/offlineStore';
import {
  getLocalizedBranchShortLabel,
  getLocalizedGradeLabel,
  getLocalizedSchoolLabel,
} from './lib/curriculum';
import { playTabSwitchSound, playTapSound, playToggleSound, setAudioPreferences } from './lib/sounds';
import { localizeCourse, localizeLesson } from './lib/localizeContent';
import { pickLang, useI18n } from './lib/i18n';
import { supabase } from './lib/supabase';
import type {
  AppView,
  Course,
  Lesson,
  OnboardingDraft,
  Profile,
  TeacherRequest,
  Tutorial,
  UserWarning,
} from './types/database';

const DEFAULT_ONBOARDING: OnboardingDraft = {
  goals: [],
  schoolType: 'Gymnasium',
  branch: 'NTG',
  gradeLevel: '10. Klasse',
  dailyMinutes: 15,
  dailyReminder: true,
};

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function detectTouchMobileOrTablet(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouch = navigator.maxTouchPoints || 0;
  const hasTouchEvents = typeof document !== 'undefined' && 'ontouchend' in document;
  // iPadOS 13+ Safari (including iPad Pro + Magic Keyboard / Trackpad / "Request Desktop Website")
  // reports Macintosh / MacIntel while exposing touch support (maxTouchPoints > 0 or ontouchend).
  const isAppleTouch =
    /iPad|iPhone|iPod/i.test(ua) ||
    ((/Macintosh|Mac OS X/i.test(ua) || /Mac/i.test(platform)) &&
      (maxTouch > 0 || hasTouchEvents));
  const isAndroidOrTablet = /Android|Tablet|PlayBook|Silk/i.test(ua);
  const isCoarseTouchOnly =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse) and (hover: none)').matches;
  const isAnyCoarseTablet =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(any-pointer: coarse)').matches &&
    maxTouch > 1 &&
    window.innerWidth <= 1440;
  const isStandaloneTouch =
    maxTouch > 0 &&
    ((typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  return (
    isAppleTouch ||
    isAndroidOrTablet ||
    isCoarseTouchOnly ||
    isAnyCoarseTablet ||
    isStandaloneTouch
  );
}

export function App() {
  const { lang, t } = useI18n();
  const [booting, setBooting] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [view, setView] = useState<AppView>('welcome');

  const [onboardingDraft, setOnboardingDraft] = useState<OnboardingDraft>(DEFAULT_ONBOARDING);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState<boolean>(() => {
    try {
      return localStorage.getItem('graphrs_disclaimer_accepted_v2') === '1';
    } catch {
      return false;
    }
  });
  const handleAcceptDisclaimer = () => {
    setDisclaimerAccepted(true);
    try {
      localStorage.setItem('graphrs_disclaimer_accepted_v2', '1');
    } catch {
      // ignore storage restrictions
    }
  };

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthModalMode>('login');
  const isPasswordRecoveryRef = useRef(false);
  const [addCourseOpen, setAddCourseOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalTab | null>(null);
  const [teacherAppOpen, setTeacherAppOpen] = useState(false);
  const [pendingCourseSwitch, setPendingCourseSwitch] = useState<Course | null>(null);
  const [pendingLeaveCourse, setPendingLeaveCourse] = useState<Course | null>(null);
  const [leavingCourse, setLeavingCourse] = useState(false);
  const [pendingSkipSection, setPendingSkipSection] = useState<{
    sectionIndex: number;
    title: string;
    questionCount: number;
    skippedLessonCount: number;
  } | null>(null);
  const [startedLessonInCourse, setStartedLessonInCourse] = useState<{
    courseId: string;
    lessonId: string;
    title: string;
  } | null>(null);
  const [myTeacherRequest, setMyTeacherRequest] = useState<TeacherRequest | null>(null);
  const [pendingTeacherRequestsCount, setPendingTeacherRequestsCount] = useState(0);
  const [activeLessonModal, setActiveLessonModal] = useState<Lesson | null>(null);
  const [previewLessonModal, setPreviewLessonModal] = useState<Lesson | null>(null);
  const [sectionCelebration, setSectionCelebration] = useState<SectionCelebrationData | null>(null);
  const [activeVideoModal, setActiveVideoModal] = useState<Tutorial | null>(null);
  const [piExplainPrompt, setPiExplainPrompt] = useState<string | null>(null);
  const [settingsFocusGoal, setSettingsFocusGoal] = useState(false);
  const [homeScrollTrigger, setHomeScrollTrigger] = useState(0);
  const [homeTourOpen, setHomeTourOpen] = useState(false);
  const [pendingWarnings, setPendingWarnings] = useState<UserWarning[]>([]);
  const [ackingWarning, setAckingWarning] = useState(false);
  const [lessonExitSignal, setLessonExitSignal] = useState(0);
  const activeUserIdRef = useRef<string | null>(null);
  const viewRef = useRef<AppView>('welcome');
  const activeLessonRef = useRef<Lesson | null>(null);
  const previewLessonRef = useRef<Lesson | null>(null);
  const sectionCelebrationRef = useRef<SectionCelebrationData | null>(null);
  const activeVideoRef = useRef<Tutorial | null>(null);
  const addCourseOpenRef = useRef(false);
  const teacherAppOpenRef = useRef(false);
  const pendingCourseSwitchRef = useRef<Course | null>(null);
  const pendingLeaveCourseRef = useRef<Course | null>(null);
  const authModalOpenRef = useRef(false);
  const isAdminRef = useRef(false);
  const isTeacherRef = useRef(false);

  activeUserIdRef.current = userId;
  viewRef.current = view;
  activeLessonRef.current = activeLessonModal;
  previewLessonRef.current = previewLessonModal;
  sectionCelebrationRef.current = sectionCelebration;
  activeVideoRef.current = activeVideoModal;
  addCourseOpenRef.current = addCourseOpen;
  teacherAppOpenRef.current = teacherAppOpen;
  pendingCourseSwitchRef.current = pendingCourseSwitch;
  pendingLeaveCourseRef.current = pendingLeaveCourse;
  authModalOpenRef.current = authModalOpen;
  isAdminRef.current = Boolean(workspace?.profile.is_admin);
  isTeacherRef.current = Boolean(workspace?.profile.is_teacher);
  const [deviceMode, setDeviceMode] = useState<'phone' | 'ipad'>(() => {
    try {
      return localStorage.getItem('graphrs_device_mode') === 'ipad' ? 'ipad' : 'phone';
    } catch {
      return 'phone';
    }
  });
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(() => {
    try {
      return localStorage.getItem('graphrs_device_orientation') === 'landscape'
        ? 'landscape'
        : 'portrait';
    } catch {
      return 'portrait';
    }
  });
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  const [isRealTouchDevice, setIsRealTouchDevice] = useState<boolean>(() =>
    detectTouchMobileOrTablet()
  );

  useEffect(() => {
    const syncViewport = () => {
      setViewportWidth(window.innerWidth);
      setIsRealTouchDevice(detectTouchMobileOrTablet());
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  const [devDeviceSimulator, setDevDeviceSimulator] = useState<boolean>(() => {
    try {
      return localStorage.getItem('graphrs_dev_device_simulator') === '1';
    } catch {
      return false;
    }
  });
  const isDesktopViewport = !isRealTouchDevice && viewportWidth >= 1024;
  const isDesktopSimulator = isDesktopViewport && devDeviceSimulator;
  const isDesktopFullscreen = isDesktopViewport && !devDeviceSimulator;

  const handleToggleDevDeviceSimulator = () => {
    playTapSound();
    setDevDeviceSimulator((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('graphrs_dev_device_simulator', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSetDeviceMode = (next: 'phone' | 'ipad') => {
    playTapSound();
    setDeviceMode(next);
    try {
      localStorage.setItem('graphrs_device_mode', next);
    } catch {
      // ignore storage restrictions
    }
  };

  const handleToggleOrientation = () => {
    playTapSound();
    setOrientation((prev) => {
      const next = prev === 'portrait' ? 'landscape' : 'portrait';
      try {
        localStorage.setItem('graphrs_device_orientation', next);
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastToastMsg, setLastToastMsg] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setLastToastMsg(msg);
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  }, []);

  const handleRevokedSession = useCallback(
    (msg = 'Deine Sitzung wurde beendet oder dein Konto existiert nicht mehr.') => {
      setUserId(null);
      setWorkspace(null);
      setActiveLessonModal(null);
      setPreviewLessonModal(null);
      setActiveVideoModal(null);
      setAddCourseOpen(false);
      setTeacherAppOpen(false);
      setPendingCourseSwitch(null);
      setPendingLeaveCourse(null);
      setStartedLessonInCourse(null);
      setMyTeacherRequest(null);
      setPendingTeacherRequestsCount(0);
      setView('welcome');
      showToast(msg);
    },
    [showToast]
  );

  const hydrateUser = useCallback(
    async (uid: string, targetView: AppView = 'home') => {
      try {
        try {
          await applyPendingOAuthOnboarding(uid);
        } catch {
          // non-fatal onboarding sync
        }
        const data = await loadUserWorkspace(uid);
        const isAlreadyActiveSameUser = activeUserIdRef.current === uid;
        const currentView = viewRef.current;
        setUserId(uid);
        setWorkspace(data);
        if (!isAlreadyActiveSameUser || currentView === 'welcome' || currentView === 'onboarding') {
          setView(targetView);
        }

        if (typeof navigator === 'undefined' || navigator.onLine) {
          if (!data.profile.is_teacher) {
            fetchMyTeacherRequests(uid)
              .then((rows) => setMyTeacherRequest(rows[0] ?? null))
              .catch(() => {});
          } else {
            setMyTeacherRequest(null);
          }
          if (data.profile.is_admin) {
            fetchAdminTeacherRequests()
              .then((rows) =>
                setPendingTeacherRequestsCount(rows.filter((r) => r.status === 'pending').length)
              )
              .catch(() => {});
          } else {
            setPendingTeacherRequestsCount(0);
          }
        }
      } catch (err) {
        if (err instanceof AccountRevokedError) {
          handleRevokedSession(err.message);
        } else {
          showToast(err instanceof Error ? err.message : t.toastLoadFailed);
        }
      } finally {
        setBooting(false);
      }
    },
    [showToast, handleRevokedSession, t.toastLoadFailed]
  );

  useEffect(() => {
    let mounted = true;

    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hashStr = window.location.hash.startsWith('#')
        ? window.location.hash.slice(1)
        : window.location.hash;
      const hashParams = new URLSearchParams(hashStr);
      const oauthErr =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');
      if (oauthErr) {
        showToast(oauthErr);
        try {
          window.history.replaceState(
            window.history.state,
            document.title,
            window.location.pathname
          );
        } catch {
          // ignore history errors
        }
      }
    }

    // Detect Supabase password recovery link on initial load
    if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
      isPasswordRecoveryRef.current = true;
      setAuthMode('reset');
      setAuthModalOpen(true);
    }

    // Server-verified boot check (uses auth.getUser() + profiles check, never resurrects deleted users)
    verifyActiveSession()
      .then(({ userId: verifiedUid, revoked }) => {
        if (!mounted) return;
        if (verifiedUid) {
          hydrateUser(verifiedUid, 'home');
        } else {
          if (revoked) {
            handleRevokedSession();
          }
          setBooting(false);
        }
      })
      .catch(() => {
        if (!mounted) return;
        setBooting(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        isPasswordRecoveryRef.current = true;
        setAuthMode('reset');
        setAuthModalOpen(true);
        setBooting(false);
      } else if (event === 'SIGNED_OUT') {
        isPasswordRecoveryRef.current = false;
        setUserId(null);
        setWorkspace(null);
        setActiveLessonModal(null);
        setPreviewLessonModal(null);
        setActiveVideoModal(null);
        setView('welcome');
      } else if (event === 'SIGNED_IN' && session?.user) {
        if (isPasswordRecoveryRef.current) {
          return;
        }
        // Supabase re-emits SIGNED_IN on browser tab focus/visibilitychange; do NOT reset active view or lesson!
        if (activeUserIdRef.current === session.user.id) {
          return;
        }
        setAuthModalOpen(false);
        hydrateUser(session.user.id, 'home');
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [hydrateUser, handleRevokedSession]);

  // Intercept Android / Samsung hardware & navbar Back button inside PWA so it navigates back in-app instead of closing
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      if (!window.history.state?.graphrsPwaGuard) {
        window.history.pushState({ graphrsPwaGuard: true }, '', window.location.href);
      }
    } catch {
      // ignore history API restrictions
    }

    const handlePopState = () => {
      try {
        window.history.pushState({ graphrsPwaGuard: true }, '', window.location.href);
      } catch {
        // ignore
      }

      if (activeLessonRef.current) {
        setLessonExitSignal((n) => n + 1);
        return;
      }
      if (sectionCelebrationRef.current) {
        playTapSound();
        setSectionCelebration(null);
        return;
      }
      if (previewLessonRef.current) {
        playTapSound();
        setPreviewLessonModal(null);
        return;
      }
      if (activeVideoRef.current) {
        playTapSound();
        setActiveVideoModal(null);
        return;
      }
      if (pendingCourseSwitchRef.current) {
        playTapSound();
        setPendingCourseSwitch(null);
        return;
      }
      if (pendingLeaveCourseRef.current) {
        playTapSound();
        setPendingLeaveCourse(null);
        return;
      }
      if (addCourseOpenRef.current) {
        playTapSound();
        setAddCourseOpen(false);
        return;
      }
      if (teacherAppOpenRef.current) {
        playTapSound();
        setTeacherAppOpen(false);
        return;
      }
      if (authModalOpenRef.current) {
        playTapSound();
        setAuthModalOpen(false);
        return;
      }

      const currView =
        (viewRef.current === 'admin' && !isAdminRef.current) ||
        (viewRef.current === 'teacher' && !isTeacherRef.current)
          ? 'home'
          : viewRef.current;

      if (currView === 'settings' || currView === 'admin' || currView === 'teacher') {
        playTapSound();
        setSwipeAnimDir('from-left');
        setView('profil');
        return;
      }

      if (
        currView === 'tutorials' ||
        currView === 'pi' ||
        currView === 'liga' ||
        currView === 'profil'
      ) {
        playTabSwitchSound();
        setSwipeAnimDir('from-left');
        setHomeScrollTrigger((n) => n + 1);
        setView('home');
        return;
      }

      if (currView === 'onboarding') {
        playTapSound();
        setView('welcome');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Continuous session & deleted-account guard (focus, visibility, interval, and Realtime DELETE)
  useEffect(() => {
    if (!userId) return;
    let lastCheck = Date.now();

    const checkSession = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastCheck < 15_000) return;
      lastCheck = now;
      try {
        const { userId: verifiedUid, revoked } = await verifyActiveSession();
        if (revoked || verifiedUid !== userId) {
          handleRevokedSession();
        }
      } catch {
        // transient network failure — do not force logout offline
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkSession(false);
      }
    };
    const onFocus = () => {
      void checkSession(false);
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    const intervalId = window.setInterval(() => {
      void checkSession(true);
    }, 60_000);

    const channel = supabase
      .channel(`account-guard-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${userId}`,
        },
        () => {
          void signOutUser().finally(() => handleRevokedSession());
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(intervalId);
      void supabase.removeChannel(channel);
    };
  }, [userId, handleRevokedSession]);

  const theme: 'dark' | 'light' = workspace?.profile.theme || 'dark';
  const isLight = theme === 'light';

  useEffect(() => {
    setAudioPreferences(
      workspace?.profile.sound_effects ?? true,
      workspace?.profile.haptic_feedback ?? true
    );
  }, [workspace?.profile.sound_effects, workspace?.profile.haptic_feedback]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.body.style.backgroundColor = isLight ? '#fafafa' : '#09090b';
    document.body.style.color = isLight ? '#09090b' : '#fafafa';
  }, [theme, isLight]);

  const localizedCourses: Course[] = useMemo(
    () => (workspace ? workspace.courses.map((c) => localizeCourse(c, lang)) : []),
    [workspace, lang]
  );

  const activeCourse: Course | null = useMemo(() => {
    if (!workspace || localizedCourses.length === 0) return null;
    return (
      localizedCourses.find((c) => c.id === workspace.profile.active_course_id) ||
      localizedCourses[0]
    );
  }, [workspace, localizedCourses]);

  const localizedLessons: Lesson[] = useMemo(
    () => (workspace ? workspace.lessons.map((l) => localizeLesson(l, lang)) : []),
    [workspace, lang]
  );

  const activeCourseLessons: Lesson[] = useMemo(() => {
    if (!activeCourse) return [];
    return localizedLessons
      .filter((l) => l.course_id === activeCourse.id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [localizedLessons, activeCourse]);

  const localizedActiveLessonModal = useMemo(
    () => (activeLessonModal ? localizeLesson(activeLessonModal, lang) : null),
    [activeLessonModal, lang]
  );

  const localizedPreviewLessonModal = useMemo(
    () => (previewLessonModal ? localizeLesson(previewLessonModal, lang) : null),
    [previewLessonModal, lang]
  );

  const completedTodayCount = useMemo(() => {
    if (!workspace) return 0;
    const today = getTodayIso();
    const row = workspace.dailyActivity.find((a) => a.activity_date === today);
    return row?.lessons_completed || 0;
  }, [workspace]);

  const handleAuthSuccess = async (uid: string, isSignup: boolean) => {
    setAuthModalOpen(false);
    setBooting(true);
    await hydrateUser(uid, 'home');
    showToast(isSignup ? t.toastWelcomeSignup : t.toastLoggedIn);
  };

  const handleUpdateProfile = async (patch: Partial<Profile>, toast?: string) => {
    if (!userId || !workspace) return;
    const previousProfile = workspace.profile;
    const nextSound = patch.sound_effects ?? previousProfile.sound_effects;
    const nextHaptic = patch.haptic_feedback ?? previousProfile.haptic_feedback;
    setAudioPreferences(nextSound, nextHaptic);

    if (typeof patch.sound_effects === 'boolean') {
      playToggleSound(patch.sound_effects, patch.sound_effects);
    } else if (
      typeof patch.daily_reminder === 'boolean' ||
      typeof patch.haptic_feedback === 'boolean'
    ) {
      playToggleSound(Boolean(patch.daily_reminder ?? patch.haptic_feedback));
    } else if (patch.theme) {
      playTapSound();
    }

    // Optimistic update
    setWorkspace((prev) =>
      prev ? { ...prev, profile: { ...prev.profile, ...patch } } : prev
    );

    try {
      const updated = await updateProfileInDb(userId, patch);
      setWorkspace((prev) => {
        if (!prev) return prev;
        const nextLeaderboard = prev.leaderboard.map((e) =>
          e.user_id === userId
            ? {
                ...e,
                display_name: updated.full_name.split(/\s+/)[0] || updated.full_name,
                avatar_initials: updated.avatar_initials,
              }
            : e
        );
        return { ...prev, profile: updated, leaderboard: nextLeaderboard };
      });
      if (toast) showToast(toast);
    } catch (err) {
      // Rollback optimistic update on failure
      setAudioPreferences(previousProfile.sound_effects, previousProfile.haptic_feedback);
      setWorkspace((prev) => (prev ? { ...prev, profile: previousProfile } : prev));
      showToast(err instanceof Error ? err.message : t.toastSaveFailed);
    }
  };

  const handleUploadAvatar = async (file: File) => {
    if (!userId) return;
    try {
      const updated = await uploadUserAvatar(userId, file);
      setWorkspace((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          profile: updated,
          leaderboard: prev.leaderboard.map((e) =>
            e.user_id === userId ? { ...e, avatar_url: updated.avatar_url ?? null } : e
          ),
        };
      });
      showToast(t.toastAvatarUpdated);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.toastAvatarUploadFailed);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!userId) return;
    try {
      const updated = await removeUserAvatar(userId);
      setWorkspace((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          profile: updated,
          leaderboard: prev.leaderboard.map((e) =>
            e.user_id === userId ? { ...e, avatar_url: null } : e
          ),
        };
      });
      showToast(t.toastAvatarRemoved);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.toastAvatarRemoveFailed);
    }
  };

  const [mistakesPausedAfterPractice, setMistakesPausedAfterPractice] = useState(false);
  const practicedMistakeIdsRef = useRef<string[]>([]);

  const activeCourseMistakes = useMemo(() => {
    if (!workspace || !activeCourse) return [];
    return workspace.recentMistakes.filter((m) => m.course_id === activeCourse.id);
  }, [workspace, activeCourse]);

  const hasUnfinishedLessonInCurrentCourse = Boolean(
    activeLessonModal ||
      (startedLessonInCourse &&
        activeCourse &&
        startedLessonInCourse.courseId === activeCourse.id) ||
      (!mistakesPausedAfterPractice && activeCourseMistakes.length > 0)
  );

  const clearUnfinishedLessonForCourse = async (courseId: string | null) => {
    setActiveLessonModal(null);
    setPiExplainPrompt(null);
    setSectionCelebration(null);
    setStartedLessonInCourse(null);
    setMistakesPausedAfterPractice(false);
    practicedMistakeIdsRef.current = [];

    if (!userId || !workspace || !courseId) return;
    const idsToClear = workspace.recentMistakes
      .filter((m) => m.course_id === courseId)
      .map((m) => m.id);

    if (idsToClear.length === 0) return;

    const clearedSet = new Set(idsToClear);
    setWorkspace((prev) => {
      if (!prev) return prev;
      const nextWs: WorkspaceData = {
        ...prev,
        recentMistakes: prev.recentMistakes.filter((m) => !clearedSet.has(m.id)),
      };
      saveWorkspaceSnapshot(userId, nextWs);
      return nextWs;
    });

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const nextQ = enqueueOfflineOp(userId, { type: 'delete_mistakes', mistakeIds: idsToClear });
      setPendingSyncCount(nextQ.length);
      return;
    }

    try {
      await deleteExerciseMistakesInDb(userId, idsToClear);
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        const nextQ = enqueueOfflineOp(userId, { type: 'delete_mistakes', mistakeIds: idsToClear });
        setPendingSyncCount(nextQ.length);
      }
    }
  };

  const executeCourseSwitch = async (course: Course) => {
    setPendingCourseSwitch(null);
    await clearUnfinishedLessonForCourse(activeCourse?.id ?? null);
    await handleUpdateProfile(
      { active_course_id: course.id },
      `${t.toastCourseSwitched} ${course.title}`
    );
  };

  const handleSelectCourse = async (course: Course) => {
    if (course.id === activeCourse?.id) return;
    if (hasUnfinishedLessonInCurrentCourse) {
      playTapSound();
      setPendingCourseSwitch(course);
      return;
    }
    await executeCourseSwitch(course);
  };

  const handleJoinCourse = async (code: string) => {
    if (!userId) return;
    const prevCourseId = activeCourse?.id ?? null;
    const { course, lessons, tutorials } = await joinCourseByCode(userId, code);
    if (prevCourseId && prevCourseId !== course.id) {
      await clearUnfinishedLessonForCourse(prevCourseId);
    } else {
      setActiveLessonModal(null);
      setStartedLessonInCourse(null);
    }
    setWorkspace((prev) => {
      if (!prev) return prev;
      const hasCourse = prev.courses.some((c) => c.id === course.id);
      const nextCourses = hasCourse ? prev.courses : [...prev.courses, course];
      const existingLessonIds = new Set(prev.lessons.map((l) => l.id));
      const newLessons = lessons.filter((l) => !existingLessonIds.has(l.id));
      const existingTutIds = new Set(prev.tutorials.map((tut) => tut.id));
      const newTuts = tutorials.filter((tut) => !existingTutIds.has(tut.id));
      const nextWs: WorkspaceData = {
        ...prev,
        profile: { ...prev.profile, active_course_id: course.id },
        courses: nextCourses,
        lessons: [...prev.lessons, ...newLessons],
        tutorials: [...prev.tutorials, ...newTuts],
      };
      saveWorkspaceSnapshot(userId, nextWs);
      return nextWs;
    });
    showToast(`${t.toastCourseAddedPrefix}${course.title}${t.toastCourseAddedSuffix}`);
  };

  const handleConfirmLeaveCourse = async (course: Course) => {
    if (!userId || !workspace) return;
    setLeavingCourse(true);
    try {
      await leaveTeacherCourse(userId, course);
      await clearUnfinishedLessonForCourse(course.id);

      const remainingCourses = workspace.courses.filter((c) => c.id !== course.id);
      const fallbackCourse =
        remainingCourses.find((c) => !c.is_teacher_course) || remainingCourses[0] || null;
      const nextActiveId =
        workspace.profile.active_course_id === course.id && fallbackCourse
          ? fallbackCourse.id
          : workspace.profile.active_course_id;

      if (nextActiveId !== workspace.profile.active_course_id) {
        await updateProfileInDb(userId, { active_course_id: nextActiveId });
      }

      setWorkspace((prev) => {
        if (!prev) return prev;
        const nextWs: WorkspaceData = {
          ...prev,
          profile: { ...prev.profile, active_course_id: nextActiveId },
          courses: prev.courses.filter((c) => c.id !== course.id),
          lessons: prev.lessons.filter((l) => l.course_id !== course.id),
          tutorials: prev.tutorials.filter((tut) => tut.course_id !== course.id),
          recentMistakes: prev.recentMistakes.filter((m) => m.course_id !== course.id),
        };
        saveWorkspaceSnapshot(userId, nextWs);
        return nextWs;
      });

      setPendingLeaveCourse(null);
      showToast(`${t.leaveCourseToast} ${course.title}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setLeavingCourse(false);
    }
  };

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const syncingOfflineRef = useRef(false);

  useEffect(() => {
    setPendingSyncCount(userId ? getOfflineQueue(userId).length : 0);
  }, [userId]);

  const syncPendingOfflineData = useCallback(
    async (uid: string, showResultToast = true) => {
      if (!uid || syncingOfflineRef.current) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const queued = getOfflineQueue(uid);
      if (queued.length === 0) {
        setPendingSyncCount(0);
        return;
      }
      syncingOfflineRef.current = true;
      try {
        const res = await flushOfflineQueue(uid);
        setPendingSyncCount(res.remaining);
        if (res.syncedTotal > 0) {
          try {
            const fresh = await loadUserWorkspace(uid);
            setWorkspace(fresh);
          } catch {
            // ignore transient reload error; state already optimistically updated
          }
          if (showResultToast) {
            const suffix = t.toastSyncedSuffix ? ` ${t.toastSyncedSuffix}` : '';
            showToast(`${t.toastSyncedPrefix} ${res.syncedTotal}${suffix}`);
          }
        }
      } catch (err) {
        if (err instanceof AccountRevokedError) {
          handleRevokedSession(err.message);
        }
      } finally {
        syncingOfflineRef.current = false;
      }
    },
    [handleRevokedSession, showToast, t.toastSyncedPrefix, t.toastSyncedSuffix]
  );

  // Flush any buffered offline lessons whenever user loads workspace while online
  useEffect(() => {
    if (userId && !isOffline && getOfflineQueue(userId).length > 0) {
      void syncPendingOfflineData(userId, true);
    }
  }, [userId, isOffline, syncPendingOfflineData]);

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => {
      setIsOffline(false);
      const uid = activeUserIdRef.current;
      if (uid && getOfflineQueue(uid).length > 0) {
        void syncPendingOfflineData(uid, true);
      } else {
        showToast(t.toastBackOnline);
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [showToast, syncPendingOfflineData, t.toastBackOnline]);

  const handleStartMistakesPractice = () => {
    if (!workspace || activeCourseMistakes.length === 0) return;
    playTapSound();

    const seenKeys = new Set<string>();
    const practicedKeys = new Set<string>();
    const questions: Lesson['questions'] = [];

    for (const m of activeCourseMistakes) {
      const key = `${m.lesson_id}:${m.question_index}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      practicedKeys.add(key);

      // Prefer the original full question (with all 4 choices & tableData) from loaded lessons
      const sourceLesson = localizedLessons.find((l) => l.id === m.lesson_id);
      const sourceQ = sourceLesson?.questions?.[m.question_index];
      if (sourceQ) {
        questions.push(sourceQ);
      } else {
        const fallbackOptions = Array.from(
          new Set([m.correct_answer, m.selected_answer].filter(Boolean))
        );
        if (fallbackOptions.length < 2) fallbackOptions.push('Keine davon');
        questions.push({
          prompt: m.question_prompt,
          formula: m.question_formula || '',
          options: fallbackOptions,
          correctAnswer: m.correct_answer,
          explanation:
            m.explanation || `Die richtige Lösung ist ${m.correct_answer}.`,
        });
      }
      if (questions.length >= 6) break;
    }

    if (questions.length === 0) return;
    // Collect ALL mistake rows matching the practiced questions (including duplicates)
    practicedMistakeIdsRef.current = activeCourseMistakes
      .filter((m) => practicedKeys.has(`${m.lesson_id}:${m.question_index}`))
      .map((m) => m.id);

    const practiceLesson: Lesson = {
      id: '__mistakes_practice__',
      course_id: activeCourse?.id || workspace.profile.active_course_id || 'math-1',
      section_index: 0,
      section_title:
        lang === 'en'
          ? 'Weakness Training'
          : lang === 'ru'
          ? 'Работа над ошибками'
          : 'Schwächen-Training',
      unit_label: lang === 'en' ? 'Review' : lang === 'ru' ? 'Повтор' : 'Wiederholung',
      title:
        lang === 'en'
          ? 'Practice your weak spots'
          : lang === 'ru'
          ? 'Тренировка твоих ошибок'
          : 'Deine Schwächen üben',
      subtitle:
        lang === 'en'
          ? 'Targeted review of your recent mistakes'
          : lang === 'ru'
          ? 'Целенаправленное повторение недавних ошибок'
          : 'Gezielte Wiederholung deiner letzten Fehler',
      duration_minutes: Math.max(3, questions.length),
      xp_reward: 30,
      node_type: 'lesson',
      related_tutorial_id: null,
      sort_order: 0,
      questions,
    };

    setActiveLessonModal(practiceLesson);
  };

  const buildSectionSkipQuestions = (targetSectionIndex: number): {
    questions: Lesson['questions'];
    skippedLessonCount: number;
  } => {
    const priorLessons = activeCourseLessons
      .filter(
        (l) =>
          (l.section_index ?? 1) < targetSectionIndex &&
          workspace?.lessonProgress[l.id]?.status !== 'completed'
      )
      .sort(
        (a, b) =>
          (a.section_index ?? 1) - (b.section_index ?? 1) || a.sort_order - b.sort_order
      );

    // Group questions by lesson so we sample evenly across every skipped section & lesson
    const pools = priorLessons
      .map((l) =>
        (l.questions || []).filter((q) => q && (q.prompt || q.formula) && q.correctAnswer)
      )
      .filter((pool) => pool.length > 0);

    const targetCount = 12;
    const picked: Lesson['questions'] = [];
    const seenKeys = new Set<string>();
    const cursors = pools.map(() => 0);

    let madeProgress = true;
    while (picked.length < targetCount && madeProgress) {
      madeProgress = false;
      for (let i = 0; i < pools.length && picked.length < targetCount; i++) {
        const pool = pools[i];
        while (cursors[i] < pool.length) {
          const candidate = pool[cursors[i]];
          cursors[i] += 1;
          const key = `${candidate.prompt}|${candidate.formula}|${candidate.correctAnswer}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            picked.push(candidate);
            madeProgress = true;
            break;
          }
        }
      }
    }

    return {
      questions: picked,
      skippedLessonCount: priorLessons.length,
    };
  };

  const handleRequestSectionSkip = (section: { sectionIndex: number; title: string }) => {
    if (!workspace) return;
    playTapSound();
    const { questions, skippedLessonCount } = buildSectionSkipQuestions(section.sectionIndex);
    if (questions.length === 0) {
      showToast(
        lang === 'en'
          ? 'No test questions available for this chapter yet.'
          : lang === 'ru'
          ? 'Для этого раздела пока нет тестовых заданий.'
          : 'Für dieses Kapitel sind noch keine Testaufgaben verfügbar.'
      );
      return;
    }
    setPendingSkipSection({
      sectionIndex: section.sectionIndex,
      title: section.title,
      questionCount: questions.length,
      skippedLessonCount,
    });
  };

  const handleStartSectionSkipTest = () => {
    if (!workspace || !pendingSkipSection) return;
    playTapSound();
    const { sectionIndex, title } = pendingSkipSection;
    const { questions } = buildSectionSkipQuestions(sectionIndex);
    if (questions.length === 0) {
      setPendingSkipSection(null);
      return;
    }

    const skipLesson: Lesson = {
      id: `__skip_test__:${sectionIndex}`,
      course_id: activeCourse?.id || workspace.profile.active_course_id || 'math-1',
      section_index: sectionIndex,
      section_title: title,
      unit_label:
        lang === 'en' ? 'Chapter Test' : lang === 'ru' ? 'Тест раздела' : 'Kapitel-Test',
      title:
        lang === 'en'
          ? `Skip to: ${title}`
          : lang === 'ru'
          ? `Переход к: ${title}`
          : `Sprung zu: ${title}`,
      subtitle:
        lang === 'en'
          ? 'Pass with at most 3 mistakes to unlock this chapter.'
          : lang === 'ru'
          ? 'Пройди тест (макс. 3 ошибки), чтобы открыть раздел.'
          : 'Bestehe mit max. 3 Fehlern, um dieses Kapitel freizuschalten.',
      duration_minutes: Math.max(5, Math.round(questions.length * 0.8)),
      xp_reward: 50,
      node_type: 'lesson',
      related_tutorial_id: null,
      sort_order: 0,
      questions,
    };

    setPendingSkipSection(null);
    setActiveLessonModal(skipLesson);
  };

  const handleCompleteLesson = async (
    lesson: Lesson,
    score: number,
    durationSeconds?: number
  ): Promise<boolean> => {
    if (!userId || !workspace) return false;

    // Chapter Skip / Placement Test passed: unlock all prior sections securely via RPC
    if (lesson.id.startsWith('__skip_test__:')) {
      const targetSecIdx = Number(lesson.id.split(':')[1] || lesson.section_index || 0);
      const res = await skipToSectionInDb(lesson.course_id, targetSecIdx, score);
      const nowIso = new Date().toISOString();

      setMistakesPausedAfterPractice(false);
      setStartedLessonInCourse(null);

      setWorkspace((prev) => {
        if (!prev) return prev;
        const nextProgress = { ...prev.lessonProgress };
        for (const lid of res.unlockedLessonIds) {
          nextProgress[lid] = {
            lesson_id: lid,
            status: 'completed',
            score,
            completed_at: nowIso,
          };
        }
        const nextWs: WorkspaceData = {
          ...prev,
          lessonProgress: nextProgress,
          profile: {
            ...prev.profile,
            streak_days: res.streakDays || prev.profile.streak_days,
            best_streak_days: Math.max(prev.profile.best_streak_days, res.streakDays || 0),
            weekly_xp: res.weeklyXp || prev.profile.weekly_xp,
            total_xp: res.totalXp || prev.profile.total_xp + res.xpReward,
          },
        };
        saveWorkspaceSnapshot(userId, nextWs);
        return nextWs;
      });

      showToast(
        lang === 'en'
          ? `Chapter "${lesson.section_title || ''}" unlocked! +${res.xpReward} XP`
          : lang === 'ru'
          ? `Раздел «${lesson.section_title || ''}» открыт! +${res.xpReward} XP`
          : `Kapitel „${lesson.section_title || ''}“ freigeschaltet! +${res.xpReward} XP`
      );
      return false;
    }

    // Targeted Weaknesses Practice session: clear practiced mistakes (buffer offline if needed)
    if (lesson.id === '__mistakes_practice__') {
      const idsToClear = practicedMistakeIdsRef.current;
      practicedMistakeIdsRef.current = [];
      setMistakesPausedAfterPractice(true);
      setStartedLessonInCourse(null);

      const applyClearedLocal = () => {
        const clearedSet = new Set(idsToClear);
        setWorkspace((prev) => {
          if (!prev) return prev;
          const next = {
            ...prev,
            recentMistakes: prev.recentMistakes.filter((m) => !clearedSet.has(m.id)),
          };
          saveWorkspaceSnapshot(userId, next);
          return next;
        });
      };

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (idsToClear.length > 0) {
          const nextQ = enqueueOfflineOp(userId, { type: 'delete_mistakes', mistakeIds: idsToClear });
          setPendingSyncCount(nextQ.length);
        }
        applyClearedLocal();
        showToast(t.toastMistakesDone);
        return false;
      }

      try {
        await deleteExerciseMistakesInDb(userId, idsToClear);
      } catch (err) {
        if (isNetworkOfflineError(err) && idsToClear.length > 0) {
          const nextQ = enqueueOfflineOp(userId, { type: 'delete_mistakes', mistakeIds: idsToClear });
          setPendingSyncCount(nextQ.length);
        }
      }
      applyClearedLocal();
      showToast(t.toastMistakesDone);
      return false;
    }

    // Completing a normal lesson re-enables weaknesses practice if new mistakes exist
    setMistakesPausedAfterPractice(false);
    setStartedLessonInCourse(null);

    // Detect transition from incomplete -> 100% completed for this lesson's section
    const currentSectionIndex = lesson.section_index ?? 1;
    const courseLessons = localizedLessons.filter((l) => l.course_id === lesson.course_id);
    const sectionLessons = courseLessons.filter(
      (l) => (l.section_index ?? 1) === currentSectionIndex
    );
    const wasSectionComplete =
      sectionLessons.length > 0 &&
      sectionLessons.every((l) => Boolean(workspace.lessonProgress[l.id]));
    const isNowSectionComplete =
      sectionLessons.length > 0 &&
      sectionLessons.every(
        (l) => l.id === lesson.id || Boolean(workspace.lessonProgress[l.id])
      );
    const justCompletedSection = !wasSectionComplete && isNowSectionComplete;

    const triggerSectionCelebrationIfNeeded = (updatedTotalXp: number): boolean => {
      if (!justCompletedSection) return false;
      const nextSectionLesson =
        courseLessons
          .filter((l) => (l.section_index ?? 1) > currentSectionIndex)
          .sort(
            (a, b) =>
              (a.section_index ?? 1) - (b.section_index ?? 1) ||
              a.sort_order - b.sort_order
          )[0] || null;

      const xpEarnedInSection = sectionLessons.reduce(
        (sum, l) => sum + (l.xp_reward || 0),
        0
      );

      setActiveLessonModal(null);
      setSectionCelebration({
        sectionIndex: currentSectionIndex,
        sectionTitle:
          sectionLessons[0]?.section_title ||
          lesson.section_title ||
          `${t.secCelSectionPrefix} ${currentSectionIndex}`,
        lessonsCompleted: sectionLessons.length,
        xpEarnedInSection,
        totalXp: updatedTotalXp,
        nextSectionIndex: nextSectionLesson ? nextSectionLesson.section_index ?? 1 : null,
        nextSectionTitle: nextSectionLesson ? nextSectionLesson.section_title ?? null : null,
      });
      return true;
    };

    const completeOfflineLocally = (): boolean => {
      const nextQ = enqueueOfflineOp(userId, {
        type: 'complete_lesson',
        lessonId: lesson.id,
        score,
      });
      setPendingSyncCount(nextQ.length);
      const { workspace: nextWs } = applyOfflineLessonCompletion(workspace, lesson, score);
      setWorkspace(nextWs);
      showToast(t.toastOfflineLessonSaved);
      return triggerSectionCelebrationIfNeeded(nextWs.profile.total_xp);
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return completeOfflineLocally();
    }

    try {
      const { profile, lessonProgress, todayActivity, leaderboard } = await completeLessonInDb({
        userId,
        lesson,
        score,
        durationSeconds,
        profile: workspace.profile,
      });

      setWorkspace((prev) => {
        if (!prev) return prev;
        const filteredAct = prev.dailyActivity.filter(
          (a) => a.activity_date !== todayActivity.activity_date
        );
        const nextWs: WorkspaceData = {
          ...prev,
          profile,
          lessonProgress: {
            ...prev.lessonProgress,
            [lesson.id]: lessonProgress,
          },
          dailyActivity: [...filteredAct, todayActivity],
          leaderboard,
        };
        saveWorkspaceSnapshot(userId, nextWs);
        return nextWs;
      });

      return triggerSectionCelebrationIfNeeded(profile.total_xp);
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        return completeOfflineLocally();
      }
      throw err;
    }
  };

  const handleRecordMistake = useCallback(
    (payload: LessonMistakePayload) => {
      if (!userId || payload.lesson.id === '__mistakes_practice__') return;

      const queueOfflineMistake = () => {
        const nextQ = enqueueOfflineOp(userId, {
          type: 'record_mistake',
          payload: {
            courseId: payload.lesson.course_id || null,
            lessonId: payload.lesson.id,
            lessonTitle: payload.lesson.title || '',
            sectionTitle: payload.lesson.section_title || '',
            questionIndex: payload.questionIndex,
            questionPrompt: payload.question.prompt || '',
            questionFormula: payload.question.formula || '',
            selectedAnswer: payload.selectedAnswer,
            correctAnswer: payload.question.correctAnswer || '',
            explanation: payload.question.explanation || '',
            isReview: payload.isReview,
          },
        });
        setPendingSyncCount(nextQ.length);
      };

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        queueOfflineMistake();
        return;
      }

      void recordExerciseMistakeInDb({
        userId,
        lesson: payload.lesson,
        questionIndex: payload.questionIndex,
        question: payload.question,
        selectedAnswer: payload.selectedAnswer,
        isReview: payload.isReview,
      })
        .then((saved) => {
          if (!saved) return;
          setWorkspace((prev) => {
            if (!prev) return prev;
            const nextWs: WorkspaceData = {
              ...prev,
              recentMistakes: [saved, ...prev.recentMistakes].slice(0, 20),
            };
            saveWorkspaceSnapshot(userId, nextWs);
            return nextWs;
          });
        })
        .catch((err) => {
          if (isNetworkOfflineError(err)) {
            queueOfflineMistake();
          }
        });
    },
    [userId]
  );

  const handleUpdateCurriculum = async (
    schoolType: string,
    branch: string,
    gradeLevel: string
  ) => {
    if (!userId) return;
    try {
      const fresh = await updateCurriculumInDb(userId, schoolType, branch, gradeLevel);
      setWorkspace(fresh);
      saveWorkspaceSnapshot(userId, fresh);
      showToast(
        `${t.toastCurriculumUpdated} ${getLocalizedSchoolLabel(schoolType, lang)} · ${getLocalizedBranchShortLabel(branch, lang)} · ${getLocalizedGradeLabel(gradeLevel, lang)}`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.toastCurriculumFailed);
    }
  };

  const handleRefreshLeaderboard = async () => {
    try {
      const leaderboard = await fetchRealLeaderboard();
      setWorkspace((prev) => (prev ? { ...prev, leaderboard } : prev));
      showToast(t.toastLeaderboardUpdated);
    } catch {
      showToast(t.toastLeaderboardFailed);
    }
  };

  const handleSaveTutorialProgress = async (tutorialId: string, pct: number) => {
    if (!userId) return;
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const localSaved = {
      tutorial_id: tutorialId,
      progress_percent: clamped,
      status: (clamped >= 95 ? 'completed' : clamped > 0 ? 'in_progress' : 'new') as
        | 'new'
        | 'in_progress'
        | 'completed',
      updated_at: new Date().toISOString(),
    };

    const bufferTutOffline = () => {
      const nextQ = enqueueOfflineOp(userId, {
        type: 'tutorial_progress',
        tutorialId,
        progressPercent: clamped,
      });
      setPendingSyncCount(nextQ.length);
      setWorkspace((prev) => {
        if (!prev) return prev;
        const nextWs: WorkspaceData = {
          ...prev,
          tutorialProgress: { ...prev.tutorialProgress, [tutorialId]: localSaved },
        };
        saveWorkspaceSnapshot(userId, nextWs);
        return nextWs;
      });
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      bufferTutOffline();
      return;
    }

    try {
      const saved = await saveTutorialProgressInDb(userId, tutorialId, pct);
      setWorkspace((prev) => {
        if (!prev) return prev;
        const nextWs: WorkspaceData = {
          ...prev,
          tutorialProgress: {
            ...prev.tutorialProgress,
            [tutorialId]: saved,
          },
        };
        saveWorkspaceSnapshot(userId, nextWs);
        return nextWs;
      });
    } catch (err) {
      if (isNetworkOfflineError(err)) {
        bufferTutOffline();
      }
    }
  };

  const handleOpenRelatedTutorial = (tutorialId: string | null) => {
    setActiveLessonModal(null);
    if (!workspace) return;
    const found =
      workspace.tutorials.find((t) => t.id === tutorialId) || workspace.tutorials[0] || null;
    if (found) {
      setView('tutorials');
      setActiveVideoModal(found);
    }
  };

  const handleStartMatchingLesson = (tutorial: Tutorial) => {
    setActiveVideoModal(null);
    if (!workspace) return;
    const matchInActiveCourse = activeCourseLessons.find(
      (l) =>
        l.related_tutorial_id === tutorial.id &&
        workspace.lessonProgress[l.id]?.status !== 'completed'
    );
    const matchAnyCourse =
      matchInActiveCourse ||
      workspace.lessons.find(
        (l) =>
          l.related_tutorial_id === tutorial.id &&
          workspace.lessonProgress[l.id]?.status !== 'completed'
      );
    setView('home');
    if (matchAnyCourse) {
      setActiveLessonModal(matchAnyCourse);
    } else {
      showToast(t.toastNoOpenLesson);
    }
  };

  const handleExportData = () => {
    if (!workspace) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: workspace.profile,
      courses: workspace.courses.map((c) => c.title),
      completedLessons: Object.keys(workspace.lessonProgress),
      dailyActivity: workspace.dailyActivity,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `graph-rs-export-${workspace.profile.username || 'profil'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t.toastExportDone);
  };

  const handleLogout = async () => {
    await signOutUser();
    setUserId(null);
    setWorkspace(null);
    setPendingCourseSwitch(null);
    setPendingLeaveCourse(null);
    setStartedLessonInCourse(null);
    setMyTeacherRequest(null);
    setPendingTeacherRequestsCount(0);
    setView('welcome');
    showToast(t.toastLoggedOut);
  };

  const handleDeleteAccount = async () => {
    if (!userId) return;
    await deleteOwnAccountInDb(userId);
    setUserId(null);
    setWorkspace(null);
    setPendingCourseSwitch(null);
    setPendingLeaveCourse(null);
    setPendingSkipSection(null);
    setStartedLessonInCourse(null);
    setMyTeacherRequest(null);
    setPendingTeacherRequestsCount(0);
    setView('welcome');
    showToast(
      lang === 'en'
        ? 'Your account and all data have been permanently deleted.'
        : lang === 'ru'
        ? 'Твой аккаунт и все данные навсегда удалены.'
        : 'Dein Konto und alle Daten wurden dauerhaft gelöscht.'
    );
  };

  const handleAdminCatalogSynced = async () => {
    if (!userId) return;
    try {
      const fresh = await loadUserWorkspace(userId);
      setWorkspace(fresh);
    } catch {
      // ignore transient sync errors
    }
  };

  const handleDevReplayTour = () => {
    if (!userId || !workspace?.profile.is_admin || !workspace?.profile.is_developer) return;
    try {
      localStorage.removeItem(`graphrs_home_tour_done:${userId}`);
    } catch {
      // ignore storage errors
    }
    setView('home');
    setHomeTourOpen(true);
  };

  const handleDevResetOnboarding = async () => {
    if (!userId || !workspace?.profile.is_admin || !workspace?.profile.is_developer) return;
    try {
      localStorage.removeItem(`graphrs_home_tour_done:${userId}`);
    } catch {
      // ignore storage errors
    }
    await handleUpdateProfile(
      { onboarding_completed: false },
      lang === 'en'
        ? 'Onboarding reset — starting setup.'
        : lang === 'ru'
        ? 'Онбординг сброшен.'
        : 'Onboarding zurückgesetzt.'
    );
    setView('onboarding');
  };

  const handleDevResetDisclaimer = () => {
    if (!workspace?.profile.is_admin || !workspace?.profile.is_developer) return;
    try {
      localStorage.removeItem('graphrs_disclaimer_accepted');
    } catch {
      // ignore storage errors
    }
    setDisclaimerAccepted(false);
  };

  const handleDevResetLessons = async (resetStats: boolean) => {
    if (!userId || !workspace?.profile.is_admin || !workspace?.profile.is_developer) return;
    try {
      await adminDevResetOwnProgress(resetStats);
      const fresh = await loadUserWorkspace(userId);
      setWorkspace(fresh);
      setStartedLessonInCourse(null);
      showToast(
        resetStats
          ? lang === 'en'
            ? 'Lessons, XP & streak reset to 0.'
            : lang === 'ru'
            ? 'Уроки, XP и серия сброшены на 0.'
            : 'Lektionen, XP & Streak auf 0 zurückgesetzt.'
          : lang === 'en'
          ? 'All own lessons & mistakes reset.'
          : lang === 'ru'
          ? 'Все твои уроки и ошибки сброшены.'
          : 'Alle eigenen Lektionen & Fehler zurückgesetzt.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reset fehlgeschlagen.');
    }
  };

  const handleDevUnlockActiveCourse = async () => {
    if (!userId || !workspace?.profile.is_admin || !workspace?.profile.is_developer) return;
    const courseId = activeCourse?.id || workspace.profile.active_course_id;
    if (!courseId) return;
    try {
      const count = await adminDevUnlockCourseLessons(courseId);
      const fresh = await loadUserWorkspace(userId);
      setWorkspace(fresh);
      showToast(
        lang === 'en'
          ? `Unlocked ${count} lessons in active course.`
          : `${count} Lektionen im aktiven Kurs freigeschaltet.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Freischalten fehlgeschlagen.');
    }
  };

  const handleDevSetOwnStats = async (params: {
    totalXp?: number | null;
    streakDays?: number | null;
  }) => {
    if (!userId || !workspace?.profile.is_admin || !workspace?.profile.is_developer) return;
    try {
      await adminDevSetOwnStats(params);
      const fresh = await loadUserWorkspace(userId);
      setWorkspace(fresh);
      showToast(
        lang === 'en' ? 'Own XP & streak updated.' : 'Eigene XP & Streak aktualisiert.'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update fehlgeschlagen.');
    }
  };

  const handleDevClearLocalFlags = () => {
    if (!workspace?.profile.is_admin || !workspace?.profile.is_developer) return;
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('graphrs_')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore storage errors
    }
    showToast(
      lang === 'en'
        ? 'Local app flags cleared.'
        : lang === 'ru'
        ? 'Локальные флаги очищены.'
        : 'Lokale App-Flags geleert.'
    );
  };

  // Load unacknowledged account warnings for the signed-in user
  useEffect(() => {
    if (!userId) {
      setPendingWarnings([]);
      return;
    }
    let cancelled = false;
    fetchMyUnacknowledgedWarnings(userId)
      .then((list) => {
        if (!cancelled) setPendingWarnings(list);
      })
      .catch(() => {
        // ignore transient network errors
      });
    return () => {
      cancelled = true;
    };
  }, [userId, view]);

  // Pull fresh tutorials & watch progress directly from Supabase whenever the Videos tab opens
  useEffect(() => {
    if (view !== 'tutorials' || !userId) return;
    let cancelled = false;
    fetchTutorialsAndProgress(userId)
      .then(({ tutorials, tutorialProgress }) => {
        if (cancelled) return;
        setWorkspace((prev) => (prev ? { ...prev, tutorials, tutorialProgress } : prev));
      })
      .catch(() => {
        // keep cached state on transient network error
      });
    return () => {
      cancelled = true;
    };
  }, [view, userId]);

  const effectiveView: AppView =
    ((view === 'admin' || view === 'platform') && !workspace?.profile.is_admin) ||
    (view === 'developer' && !(workspace?.profile.is_admin && workspace?.profile.is_developer)) ||
    (view === 'teacher' && !workspace?.profile.is_teacher)
      ? 'home'
      : view;
  const hideNav =
    effectiveView === 'welcome' ||
    effectiveView === 'onboarding' ||
    effectiveView === 'admin' ||
    effectiveView === 'platform' ||
    effectiveView === 'developer' ||
    effectiveView === 'teacher' ||
    !workspace;

  const isCompactAdmin = isDesktopSimulator
    ? deviceMode === 'phone' && orientation === 'portrait'
    : viewportWidth < 768;

  const handleFinishHomeTour = useCallback(() => {
    setHomeTourOpen(false);
    if (!userId) return;
    try {
      localStorage.setItem(`graphrs_home_tour_done:${userId}`, '1');
    } catch {
      // ignore storage errors
    }
    setWorkspace((prev) =>
      prev ? { ...prev, profile: { ...prev.profile, home_tour_completed: true } } : prev
    );
    void updateProfileInDb(userId, { home_tour_completed: true }).catch(() => {
      // ignore transient offline errors; local cache triggers backfill on next online session
    });
  }, [userId]);

  useEffect(() => {
    if (
      booting ||
      !disclaimerAccepted ||
      effectiveView !== 'home' ||
      !workspace ||
      !userId ||
      authModalOpen ||
      activeLessonModal ||
      previewLessonModal ||
      addCourseOpen ||
      activeVideoModal ||
      legalModalTab ||
      sectionCelebration ||
      piExplainPrompt ||
      pendingLeaveCourse ||
      pendingCourseSwitch ||
      pendingSkipSection ||
      teacherAppOpen
    ) {
      return;
    }

    if (workspace.profile.home_tour_completed) {
      try {
        localStorage.setItem(`graphrs_home_tour_done:${userId}`, '1');
      } catch {
        // ignore storage errors
      }
      return;
    }

    let localDone = false;
    try {
      localDone = localStorage.getItem(`graphrs_home_tour_done:${userId}`) === '1';
    } catch {
      localDone = false;
    }

    if (localDone) {
      setWorkspace((prev) =>
        prev ? { ...prev, profile: { ...prev.profile, home_tour_completed: true } } : prev
      );
      void updateProfileInDb(userId, { home_tour_completed: true }).catch(() => {});
      return;
    }

    const timer = window.setTimeout(() => {
      setHomeTourOpen(true);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    booting,
    disclaimerAccepted,
    effectiveView,
    workspace,
    userId,
    authModalOpen,
    activeLessonModal,
    previewLessonModal,
    addCourseOpen,
    activeVideoModal,
    legalModalTab,
    sectionCelebration,
    piExplainPrompt,
    pendingLeaveCourse,
    pendingCourseSwitch,
    pendingSkipSection,
    teacherAppOpen,
  ]);

  // Native mobile swipe gestures with 60fps real-time finger tracking:
  // 1) Horizontal swipe between main tabs (Lernen <-> Tutorials <-> Liga <-> Profil)
  // 2) Left-edge swipe right to go back from Settings / Admin / VideoPlayerModal
  const swipeStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    blocked: boolean;
    lockedAxis: 'x' | 'y' | null;
  } | null>(null);
  const [swipeDragX, setSwipeDragX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [swipeAnimDir, setSwipeAnimDir] = useState<'from-right' | 'from-left' | null>(null);

  const MAIN_TABS: MainNavTab[] = [
    'home',
    'tutorials',
    'pi',
    'liga',
    'profil',
  ];

  const handleShellTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) {
      swipeStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    let blocked = false;
    if (target) {
      if (target.closest('input, textarea, select, [role="slider"], canvas')) {
        blocked = true;
      } else {
        let el: HTMLElement | null = target;
        while (el && el !== e.currentTarget) {
          const style = window.getComputedStyle(el);
          if (
            (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
            el.scrollWidth > el.clientWidth + 4
          ) {
            blocked = true;
            break;
          }
          el = el.parentElement;
        }
      }
    }
    const t = e.touches[0];
    // Avoid colliding with iOS Safari / Android system edge-back gestures on main tabs
    const isEdgeBackView =
      effectiveView === 'settings' ||
      effectiveView === 'admin' ||
      effectiveView === 'teacher' ||
      Boolean(activeVideoModal);
    const screenW = typeof window !== 'undefined' ? window.innerWidth : 390;
    if (!isEdgeBackView && (t.clientX < 18 || t.clientX > screenW - 18)) {
      blocked = true;
    }
    if (!blocked) {
      setSwipeAnimDir(null);
    }
    swipeStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      time: Date.now(),
      blocked,
      lockedAxis: null,
    };
  };

  const handleShellTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start || start.blocked || e.touches.length !== 1) return;
    if (
      activeLessonModal ||
      sectionCelebration ||
      previewLessonModal ||
      pendingCourseSwitch ||
      pendingLeaveCourse ||
      addCourseOpen ||
      teacherAppOpen ||
      authModalOpen ||
      piExplainPrompt
    ) {
      return;
    }

    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (!start.lockedAxis) {
      if (absX < 10 && absY < 10) return;
      if (absX > absY * 1.2) {
        start.lockedAxis = 'x';
      } else {
        start.lockedAxis = 'y';
        return;
      }
    }

    if (start.lockedAxis !== 'x') return;

    // Edge-swipe back on Settings / Admin
    if (effectiveView === 'settings' || effectiveView === 'admin') {
      if (start.x <= 44 && dx > 0) {
        setIsSwiping(true);
        setSwipeDragX(Math.min(120, dx * 0.72));
      }
      return;
    }

    if (activeVideoModal) return;

    const currentIdx = MAIN_TABS.indexOf(effectiveView as MainNavTab);
    if (currentIdx === -1) return;

    const atLeftEdge = currentIdx === 0 && dx > 0;
    const atRightEdge = currentIdx === MAIN_TABS.length - 1 && dx < 0;
    const damped = atLeftEdge || atRightEdge ? dx * 0.2 : dx * 0.65;
    setIsSwiping(true);
    setSwipeDragX(Math.max(-110, Math.min(110, damped)));
  };

  const handleShellTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    setIsSwiping(false);

    if (!start || start.blocked || e.changedTouches.length !== 1) {
      setSwipeDragX(0);
      return;
    }

    const dt = Math.max(1, Date.now() - start.time);
    const end = e.changedTouches[0];
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const velocity = absX / dt;

    const isIntentionalHorizontal =
      start.lockedAxis === 'x' &&
      absX > absY * 1.15 &&
      (absX >= 46 || (absX >= 26 && velocity >= 0.32));

    if (!isIntentionalHorizontal) {
      setSwipeDragX(0);
      return;
    }

    // Edge-swipe back from left edge when VideoPlayerModal is open
    if (activeVideoModal) {
      setSwipeDragX(0);
      if (start.x <= 44 && dx > 0) {
        playTapSound();
        setActiveVideoModal(null);
      }
      return;
    }

    // Never hijack swipes while modals are open
    if (
      activeLessonModal ||
      sectionCelebration ||
      previewLessonModal ||
      pendingCourseSwitch ||
      pendingLeaveCourse ||
      addCourseOpen ||
      teacherAppOpen ||
      authModalOpen ||
      piExplainPrompt
    ) {
      setSwipeDragX(0);
      return;
    }

    // Edge-swipe back from Settings or Admin to Profil
    if ((effectiveView === 'settings' || effectiveView === 'admin') && start.x <= 44 && dx > 0) {
      playTapSound();
      setSwipeDragX(0);
      setSwipeAnimDir('from-left');
      setView('profil');
      return;
    }

    // Horizontal swipe between main tabs
    const currentIdx = MAIN_TABS.indexOf(effectiveView as MainNavTab);
    if (currentIdx === -1) {
      setSwipeDragX(0);
      return;
    }

    const nextIdx = dx < 0 ? currentIdx + 1 : currentIdx - 1;
    if (nextIdx >= 0 && nextIdx < MAIN_TABS.length) {
      const nextTab = MAIN_TABS[nextIdx];
      playTabSwitchSound();
      setSwipeDragX(0);
      setSwipeAnimDir(dx < 0 ? 'from-right' : 'from-left');
      if (nextTab === 'home') {
        setHomeScrollTrigger((n) => n + 1);
      }
      setView(nextTab);
    } else {
      setSwipeDragX(0);
    }
  };

  const handleShellTouchCancel = () => {
    swipeStartRef.current = null;
    setIsSwiping(false);
    setSwipeDragX(0);
  };

  return (
    <div
      className={
        isDesktopSimulator
          ? `app-desktop-backdrop desktop-sim-mode min-h-[100dvh] w-full flex flex-col items-center justify-center py-4 gap-3 ${
              isLight ? 'backdrop-light' : ''
            }`
          : `min-h-[100dvh] h-[100dvh] w-full flex flex-col ${
              isLight ? 'bg-[#fafafa]' : 'bg-[#09090b]'
            }`
      }
    >
      {/* Desktop PC Device Switcher: Handy <-> iPad + Rotate Screen (hidden on real iPads/tablets/phones) */}
      {isDesktopSimulator && (
        <div className="flex items-center gap-2">
          <div
            className={`inline-grid relative grid-cols-2 rounded-full border p-1 shadow-lg ${
              isLight
                ? 'border-[#d4d4d8] bg-[#ffffff]/90 backdrop-blur-md'
                : 'border-[#27272a] bg-[#141416]/90 backdrop-blur-md'
            }`}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isLight ? 'bg-[#18181b]' : 'bg-[#fafafa]'
              }`}
              style={{
                transform: deviceMode === 'ipad' ? 'translateX(100%)' : 'translateX(0%)',
              }}
            />
            <button
              type="button"
              onClick={() => handleSetDeviceMode('phone')}
              className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                deviceMode === 'phone'
                  ? isLight
                    ? 'text-[#fafafa]'
                    : 'text-[#18181b]'
                  : 'text-[#71717a] hover:text-[#a1a1aa]'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                <path d="M12 18h.01" />
              </svg>
              <span>{t.devicePhone}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetDeviceMode('ipad')}
              className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                deviceMode === 'ipad'
                  ? isLight
                    ? 'text-[#fafafa]'
                    : 'text-[#18181b]'
                  : 'text-[#71717a] hover:text-[#a1a1aa]'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="18" height="20" x="3" y="2" rx="2" ry="2" />
                <line x1="12" x2="12.01" y1="18" y2="18" />
              </svg>
              <span>iPad</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleOrientation}
            title={orientation === 'portrait' ? 'Ins Querformat drehen' : 'Ins Hochformat drehen'}
            aria-label="Bildschirm drehen"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium shadow-lg transition-all active:scale-95 cursor-pointer ${
              isLight
                ? 'border-[#d4d4d8] bg-[#ffffff]/90 hover:bg-[#f4f4f5] text-[#18181b]'
                : 'border-[#27272a] bg-[#141416]/90 hover:bg-[#18181b] text-[#e4e4e7]'
            }`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                orientation === 'landscape' ? 'rotate-90' : 'rotate-0'
              }`}
            >
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
            <span>{t.deviceRotate}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleDevDeviceSimulator}
            title={lang === 'en' ? 'Exit simulator to fullscreen desktop' : 'Vorschau beenden (Desktop Vollbild)'}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium shadow-lg transition-all active:scale-95 cursor-pointer ${
              isLight
                ? 'border-[#d4d4d8] bg-[#ffffff]/90 hover:bg-[#f4f4f5] text-[#18181b]'
                : 'border-[#27272a] bg-[#141416]/90 hover:bg-[#18181b] text-[#e4e4e7]'
            }`}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="14" x="2" y="3" rx="2" />
              <line x1="8" x2="16" y1="21" y2="21" />
              <line x1="12" x2="12" y1="17" y2="21" />
            </svg>
            <span>Desktop</span>
          </button>
        </div>
      )}

      <div
        onTouchStart={handleShellTouchStart}
        onTouchMove={handleShellTouchMove}
        onTouchEnd={handleShellTouchEnd}
        onTouchCancel={handleShellTouchCancel}
        className={`app-shell flex flex-col select-none ${
          isDesktopSimulator && deviceMode === 'ipad' ? 'app-shell-ipad' : ''
        } ${isDesktopSimulator && orientation === 'landscape' ? 'app-shell-landscape' : ''} ${
          isDesktopSimulator && (effectiveView === 'admin' || effectiveView === 'teacher')
            ? 'app-shell-admin'
            : ''
        } ${isLight ? 'phone-light' : ''}`}
      >
        {booting ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 bg-[#09090b]">
            <PiThinkingLoader theme={theme} variant="full" />
            <div className="font-mono text-[22px] font-extrabold tracking-tight text-[#fafafa]">
              Graph.rs<sup className="text-[#dc2626] font-extrabold ml-0.5 text-[14px]">(a)</sup>
            </div>
          </div>
        ) : (() => {
          const showDesktopChrome =
            isDesktopFullscreen &&
            Boolean(workspace) &&
            effectiveView !== 'welcome' &&
            effectiveView !== 'onboarding';
          const showDesktopRightRail =
            showDesktopChrome &&
            (effectiveView === 'home' || effectiveView === 'liga' || effectiveView === 'profil');
          const desktopStreakStatus = workspace
            ? computeStreakFromActivity(workspace.dailyActivity)
            : { streakDays: 0, learnedToday: false };
          return (
          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center bg-[#09090b]">
                <span className="w-6 h-6 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
              </div>
            }
          >
          <>
          <div className={showDesktopChrome ? 'flex-1 flex flex-row min-h-0 overflow-hidden' : 'flex-1 flex flex-col min-h-0 overflow-hidden'}>
            {showDesktopChrome && workspace && (
              <DesktopSidebar
                activeView={effectiveView}
                profile={workspace.profile}
                theme={theme}
                pendingTeacherRequestsCount={pendingTeacherRequestsCount}
                onSelectTab={(tab) => {
                  if (tab !== view) playTabSwitchSound();
                  setSwipeAnimDir(null);
                  if (tab === 'home') {
                    setHomeScrollTrigger((c) => c + 1);
                  }
                  setView(tab);
                }}
                onOpenSettings={() => {
                  setView('settings');
                }}
                onOpenTeacherStudio={
                  workspace.profile.is_teacher ? () => setView('teacher') : undefined
                }
                onOpenAdmin={workspace.profile.is_admin ? () => setView('admin') : undefined}
                onOpenPlatform={workspace.profile.is_admin ? () => setView('platform') : undefined}
                onOpenDeveloper={
                  workspace.profile.is_admin && workspace.profile.is_developer
                    ? () => setView('developer')
                    : undefined
                }
              />
            )}
            <div className="flex-1 min-w-0 flex flex-col min-h-0 overflow-hidden relative">
            {/* Floating Live Event Pill Ticker (above course dropdown on mobile/tablet; below TopAppBar on desktop so Course pill aligns with Streak/XP cards) */}
            {!showDesktopChrome && !hideNav && workspace && effectiveView === 'home' && (
              <DoubleXpMarquee hasTopBar />
            )}

            {/* Top App Bar: ONLY visible on Lernen (Home) tab */}
            {/* Subtle Offline / Pending Sync Status Banner */}
            {(isOffline || pendingSyncCount > 0) && (
              <div className="shrink-0 px-4 py-1.5 bg-[#18181b] border-b border-[#27272a] text-center text-[11px] font-medium text-[#a1a1aa]">
                {isOffline
                  ? `${t.offlineBanner}${
                      pendingSyncCount > 0
                        ? ` · ${pendingSyncCount} ${pendingSyncCount === 1 ? t.offlinePendingSingle : t.offlinePendingPlural}`
                        : ''
                    }`
                  : `${pickLang('Synchronisiere…', 'Syncing…', 'Синхронизация…', lang)} · ${pendingSyncCount} ${
                      pendingSyncCount === 1 ? t.offlinePendingSingle : t.offlinePendingPlural
                    }`}
              </div>
            )}

            {view === 'home' && workspace && (() => {
              const streakStatus = computeStreakFromActivity(workspace.dailyActivity);
              const liveStreakDays = streakStatus.streakDays;
              const isStreakActiveToday = streakStatus.learnedToday && liveStreakDays > 0;
              return (
                <TopAppBar
                  courses={localizedCourses}
                  activeCourse={activeCourse}
                  currentUserId={userId}
                  streakDays={liveStreakDays}
                  streakActive={isStreakActiveToday}
                  dailyLessonsGoal={workspace.profile.daily_lessons_goal}
                  completedTodayCount={completedTodayCount}
                  desktopMode={showDesktopChrome}
                  centerSlot={showDesktopChrome ? <DoubleXpMarquee inline /> : undefined}
                  onSelectCourse={handleSelectCourse}
                  onRequestLeaveCourse={(course) => {
                    playTapSound();
                    setPendingLeaveCourse(course);
                  }}
                  onOpenAddCourse={() => setAddCourseOpen(true)}
                  onDailyGoalClick={() => {
                    const goal = Math.max(1, workspace.profile.daily_lessons_goal);
                    const rem = Math.max(0, goal - completedTodayCount);
                    showToast(
                      rem === 0
                        ? `${t.homeGoalDoneTitle} (${completedTodayCount}/${goal})`
                        : `${t.homeDailyGoal}: ${completedTodayCount}/${goal} · ${t.homeGoalLeftPrefix} ${rem} ${rem === 1 ? t.homeGoalLesson : t.homeGoalLessons}`
                    );
                  }}
                  onStreakClick={() => {
                    if (isStreakActiveToday) {
                      showToast(
                        `${liveStreakDays} ${liveStreakDays === 1 ? t.ligaDay : t.ligaDays} ${t.topStreakSuffix} ${t.toastStreakActiveSuffix}`
                      );
                    } else if (liveStreakDays > 0) {
                      showToast(
                        `${liveStreakDays} ${liveStreakDays === 1 ? t.ligaDay : t.ligaDays} — ${t.toastStreakPending}`
                      );
                    } else {
                      showToast(t.toastStreakStart);
                    }
                  }}
                />
              );
            })()}

            {/* Views (stable outer drag container + separate inner transition wrapper so iOS WebKit never freezes/blackscreens) */}
            <div
              style={{
                transform: swipeDragX !== 0 ? `translate3d(${swipeDragX}px, 0, 0)` : undefined,
                transition: isSwiping ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className="flex-1 flex flex-col min-h-0"
            >
              <div
                onAnimationEnd={() => setSwipeAnimDir(null)}
                className={`flex-1 flex flex-col min-h-0 ${
                  swipeAnimDir === 'from-right'
                    ? 'animate-swipe-from-right'
                    : swipeAnimDir === 'from-left'
                    ? 'animate-swipe-from-left'
                    : ''
                }`}
              >
            {effectiveView === 'welcome' && (
              <WelcomeScreen
                onLoginClick={() => {
                  setAuthMode('login');
                  setAuthModalOpen(true);
                }}
                onStartOnboarding={() => setView('onboarding')}
                onOpenLegal={(tab) => setLegalModalTab(tab)}
                onShowToast={showToast}
              />
            )}

            {effectiveView === 'onboarding' && (
              <OnboardingFlow
                draft={onboardingDraft}
                onChangeDraft={setOnboardingDraft}
                onBackToWelcome={() => setView('welcome')}
                onComplete={() => {
                  setAuthMode('signup');
                  setAuthModalOpen(true);
                }}
              />
            )}

            {effectiveView === 'home' && workspace && (
              <HomeView
                course={activeCourse}
                lessons={activeCourseLessons}
                lessonProgress={workspace.lessonProgress}
                recentMistakes={
                  mistakesPausedAfterPractice || workspace.profile.show_weakness_practice === false
                    ? []
                    : activeCourseMistakes
                }
                dailyLessonsGoal={workspace.profile.daily_lessons_goal}
                completedTodayCount={completedTodayCount}
                scrollTrigger={homeScrollTrigger}
                onStartLesson={(lesson) => {
                  playTapSound();
                  setStartedLessonInCourse({
                    courseId: lesson.course_id,
                    lessonId: lesson.id,
                    title: lesson.title,
                  });
                  setActiveLessonModal(lesson);
                }}
                onStartMistakesPractice={handleStartMistakesPractice}
                onRequestSectionSkip={handleRequestSectionSkip}
                onShowToast={showToast}
              />
            )}

            {effectiveView === 'tutorials' && workspace && (
              <TutorialsView
                tutorials={workspace.tutorials}
                tutorialProgress={workspace.tutorialProgress}
                activeCourseId={activeCourse?.id ?? null}
                lessons={activeCourseLessons}
                lessonProgress={workspace.lessonProgress}
                onOpenVideo={(t) => setActiveVideoModal(t)}
              />
            )}

            {effectiveView === 'pi' && workspace && userId && (
              <PiChatView
                userId={userId}
                profile={workspace.profile}
                activeCourse={activeCourse}
                lessons={activeCourseLessons}
                lessonProgress={workspace.lessonProgress}
                tutorials={workspace.tutorials}
                recentMistakes={workspace.recentMistakes}
                theme={theme}
                onOpenVideo={(tut) => setActiveVideoModal(tut)}
                onShowToast={showToast}
                onSessionRevoked={handleRevokedSession}
              />
            )}

            {effectiveView === 'liga' && workspace && userId && (
              <LigaView
                entries={workspace.leaderboard}
                currentUserId={userId}
                currentUserRole={
                  workspace.profile.is_admin
                    ? 'admin'
                    : workspace.profile.is_developer
                    ? 'developer'
                    : workspace.profile.is_teacher
                    ? 'teacher'
                    : null
                }
                onRefresh={handleRefreshLeaderboard}
                onShowToast={showToast}
              />
            )}

            {effectiveView === 'profil' && workspace && (
              <ProfilView
                profile={workspace.profile}
                dailyActivity={workspace.dailyActivity}
                myTeacherRequest={myTeacherRequest}
                pendingTeacherRequestsCount={pendingTeacherRequestsCount}
                onOpenSettings={(focusGoal) => {
                  setSettingsFocusGoal(Boolean(focusGoal));
                  setView('settings');
                }}
                onOpenAdmin={() => setView('admin')}
                onOpenPlatform={() => setView('platform')}
                onOpenDeveloper={
                  workspace.profile.is_admin && workspace.profile.is_developer
                    ? () => setView('developer')
                    : undefined
                }
                onOpenTeacherStudio={() => setView('teacher')}
                onOpenTeacherApplication={() => setTeacherAppOpen(true)}
                onUploadAvatar={handleUploadAvatar}
                onToggleReminder={() => {
                  const nextVal = !workspace.profile.daily_reminder;
                  if (
                    nextVal &&
                    typeof window !== 'undefined' &&
                    'Notification' in window &&
                    Notification.permission === 'default'
                  ) {
                    void Notification.requestPermission().catch(() => {});
                  }
                  void handleUpdateProfile(
                    { daily_reminder: nextVal },
                    nextVal ? t.toastReminderOn : t.toastReminderOff
                  );
                }}
              />
            )}

            {effectiveView === 'settings' && workspace && (
              <SettingsView
                profile={workspace.profile}
                initialGoalExpanded={settingsFocusGoal}
                myTeacherRequest={myTeacherRequest}
                pendingTeacherRequestsCount={pendingTeacherRequestsCount}
                onBack={() => setView('profil')}
                onOpenAdmin={() => setView('admin')}
                onOpenPlatform={() => setView('platform')}
                onOpenDeveloper={
                  workspace.profile.is_admin && workspace.profile.is_developer
                    ? () => setView('developer')
                    : undefined
                }
                onOpenTeacherStudio={() => setView('teacher')}
                onOpenTeacherApplication={() => setTeacherAppOpen(true)}
                onOpenLegal={(tab) => setLegalModalTab(tab)}
                onUpdateProfile={handleUpdateProfile}
                onUpdateCurriculum={handleUpdateCurriculum}
                onUploadAvatar={handleUploadAvatar}
                onRemoveAvatar={handleRemoveAvatar}
                onExportData={handleExportData}
                onLogout={handleLogout}
                onDeleteAccount={handleDeleteAccount}
              />
            )}

            {effectiveView === 'admin' && workspace && workspace.profile.is_admin && (
              <AdminPanelView
                compact={isCompactAdmin}
                onBack={() => setView('profil')}
                onPreviewLesson={(lesson) => setPreviewLessonModal(lesson)}
                onPreviewTutorial={(tut) => setActiveVideoModal(tut)}
                onCatalogSynced={handleAdminCatalogSynced}
                onShowToast={showToast}
              />
            )}

            {effectiveView === 'platform' && workspace && userId && workspace.profile.is_admin && (
              <PlatformManagementView
                currentUserId={userId}
                compact={isCompactAdmin}
                onBack={() => setView('profil')}
                onCatalogSynced={handleAdminCatalogSynced}
                onPendingTeacherCountChange={setPendingTeacherRequestsCount}
                onShowToast={showToast}
              />
            )}

            {effectiveView === 'developer' &&
              workspace &&
              workspace.profile.is_admin &&
              workspace.profile.is_developer && (
                <DeveloperPanelView
                  profile={workspace.profile}
                  activeCourse={activeCourse}
                  completedLessonsCount={
                    activeCourseLessons.filter(
                      (l) => workspace.lessonProgress[l.id]?.status === 'completed'
                    ).length
                  }
                  totalLessonsCount={activeCourseLessons.length}
                  deviceSimulatorEnabled={devDeviceSimulator}
                  onToggleDeviceSimulator={
                    isDesktopViewport ? handleToggleDevDeviceSimulator : undefined
                  }
                  onBack={() => setView('settings')}
                  onReplayTour={handleDevReplayTour}
                  onResetOnboarding={handleDevResetOnboarding}
                  onResetDisclaimer={handleDevResetDisclaimer}
                  onResetLessons={handleDevResetLessons}
                  onUnlockActiveCourse={handleDevUnlockActiveCourse}
                  onSetOwnStats={handleDevSetOwnStats}
                  onClearLocalFlags={handleDevClearLocalFlags}
                  onShowToast={showToast}
                />
              )}

            {effectiveView === 'teacher' &&
              workspace &&
              userId &&
              workspace.profile.is_teacher && (
                <TeacherStudioView
                  userId={userId}
                  compact={isCompactAdmin}
                  onBack={() => setView('profil')}
                  onPreviewLesson={(lesson) => setPreviewLessonModal(lesson)}
                  onPreviewTutorial={(tut) => setActiveVideoModal(tut)}
                  onCatalogSynced={handleAdminCatalogSynced}
                  onShowToast={showToast}
                />
              )}
              </div>
            </div>
            </div>

            {showDesktopRightRail && workspace && userId && (
              <DesktopRightRail
                profile={workspace.profile}
                leaderboard={workspace.leaderboard}
                currentUserId={userId}
                streakDays={desktopStreakStatus.streakDays}
                streakActive={desktopStreakStatus.learnedToday && desktopStreakStatus.streakDays > 0}
                completedTodayCount={completedTodayCount}
                dailyLessonsGoal={workspace.profile.daily_lessons_goal}
                theme={theme}
                onSelectTab={(tab) => {
                  if (tab !== view) playTabSwitchSound();
                  setSwipeAnimDir(null);
                  if (tab === 'home') {
                    setHomeScrollTrigger((c) => c + 1);
                  }
                  setView(tab);
                }}
              />
            )}
          </div>

            {/* Floating Bottom Navigation (mobile, tablet, and simulator mode only) */}
            {!hideNav && !showDesktopChrome && (
              <BottomNav
                activeView={view}
                theme={theme}
                onSelectTab={(tab) => {
                  if (tab !== view) playTabSwitchSound();
                  setSwipeAnimDir(null);
                  if (tab === 'home') {
                    setHomeScrollTrigger((c) => c + 1);
                  }
                  setView(tab);
                }}
              />
            )}

            {/* Modals */}
            <AuthModal
              open={authModalOpen}
              mode={authMode}
              onboardingDraft={onboardingDraft}
              onModeChange={setAuthMode}
              onSwitchToOnboarding={() => {
                setAuthModalOpen(false);
                setView('onboarding');
              }}
              onOpenLegal={(tab) => setLegalModalTab(tab)}
              onClose={() => {
                isPasswordRecoveryRef.current = false;
                setAuthModalOpen(false);
              }}
              onSuccess={(uid, isSignup) => {
                const wasReset = authMode === 'reset' || isPasswordRecoveryRef.current;
                isPasswordRecoveryRef.current = false;
                if (wasReset) {
                  showToast(t.toastPasswordChanged);
                }
                handleAuthSuccess(uid, isSignup);
              }}
            />

            <LegalModal
              open={Boolean(legalModalTab)}
              initialTab={legalModalTab || 'terms'}
              onClose={() => setLegalModalTab(null)}
            />

            <AddCourseModal
              open={addCourseOpen}
              hasUnfinishedLesson={hasUnfinishedLessonInCurrentCourse}
              onClose={() => setAddCourseOpen(false)}
              onSubmitCode={handleJoinCourse}
            />

            {pendingSkipSection && (
              <div
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    playTapSound();
                    setPendingSkipSection(null);
                  }
                }}
                className="absolute inset-0 z-[65] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
              >
                <div className="animate-modal-enter w-full max-w-[336px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4 text-center">
                  <div className="mx-auto w-14 h-14 rounded-2xl border border-[#27272a] bg-[#09090b] flex items-center justify-center">
                    <PiMascot state="thinking" theme={theme} size={42} />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                      {lang === 'en'
                        ? `Chapter Test · Section ${String(pendingSkipSection.sectionIndex).padStart(2, '0')}`
                        : lang === 'ru'
                        ? `Тест раздела · Раздел ${String(pendingSkipSection.sectionIndex).padStart(2, '0')}`
                        : `Kapitel-Test · Abschnitt ${String(pendingSkipSection.sectionIndex).padStart(2, '0')}`}
                    </p>
                    <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                      {lang === 'en'
                        ? `Jump to "${pendingSkipSection.title}"?`
                        : lang === 'ru'
                        ? `Перейти к «${pendingSkipSection.title}»?`
                        : `Direkt zu „${pendingSkipSection.title}“ springen?`}
                    </h4>
                    <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">
                      {lang === 'en'
                        ? `Pass a comprehensive test (${pendingSkipSection.questionCount} tasks, max. 3 mistakes) covering all ${pendingSkipSection.skippedLessonCount} prior lessons to unlock this chapter.`
                        : lang === 'ru'
                        ? `Пройди подробный тест (${pendingSkipSection.questionCount} заданий, макс. 3 ошибки) по ${pendingSkipSection.skippedLessonCount} предыдущим урокам, чтобы открыть этот раздел.`
                        : `Bestehe einen ausführlichen Test (${pendingSkipSection.questionCount} Aufgaben, max. 3 Fehler) zu allen ${pendingSkipSection.skippedLessonCount} vorherigen Lektionen, um dieses Kapitel direkt freizuschalten.`}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-left">
                    <div className="rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-[#71717a]">
                        {lang === 'en' ? 'Tasks' : lang === 'ru' ? 'Задания' : 'Aufgaben'}
                      </p>
                      <p className="text-[13.5px] font-mono font-bold text-[#fafafa] mt-0.5">
                        {pendingSkipSection.questionCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2">
                      <p className="text-[10px] uppercase tracking-wider text-[#71717a]">
                        {lang === 'en' ? 'Allowed mistakes' : lang === 'ru' ? 'Макс. ошибок' : 'Max. Fehler'}
                      </p>
                      <p className="text-[13.5px] font-mono font-bold text-[#fafafa] mt-0.5">
                        3
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={handleStartSectionSkipTest}
                      className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                    >
                      {lang === 'en'
                        ? 'Start test'
                        : lang === 'ru'
                        ? 'Начать тест'
                        : 'Test starten'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setPendingSkipSection(null);
                      }}
                      className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                    >
                      {t.setCancel}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {pendingLeaveCourse && (
              <div
                onClick={(e) => {
                  if (e.target === e.currentTarget && !leavingCourse) {
                    playTapSound();
                    setPendingLeaveCourse(null);
                  }
                }}
                className="absolute inset-0 z-[65] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
              >
                <div className="animate-modal-enter w-full max-w-[330px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4 text-center">
                  <div className="mx-auto w-14 h-14 rounded-2xl border border-[#27272a] bg-[#09090b] flex items-center justify-center">
                    <PiMascot state="sad" theme={theme} size={42} />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                      {t.leaveCourseTitle}
                    </h4>
                    <p className="text-[12px] font-semibold text-[#fafafa]">
                      {pendingLeaveCourse.title}
                    </p>
                    <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">
                      {t.leaveCourseSub}
                    </p>
                  </div>
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      disabled={leavingCourse}
                      onClick={() => {
                        playTapSound();
                        setPendingLeaveCourse(null);
                      }}
                      className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                    >
                      {t.setCancel}
                    </button>
                    <button
                      type="button"
                      disabled={leavingCourse}
                      onClick={() => {
                        playTapSound();
                        void handleConfirmLeaveCourse(pendingLeaveCourse);
                      }}
                      className="w-full rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 disabled:opacity-50 text-[#dc2626] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                    >
                      {leavingCourse ? t.tsSaving : t.leaveCourseConfirm}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {pendingCourseSwitch && (
              <div
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    playTapSound();
                    setPendingCourseSwitch(null);
                  }
                }}
                className="absolute inset-0 z-[65] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
              >
                <div className="animate-modal-enter w-full max-w-[330px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4 text-center">
                  <div className="mx-auto w-14 h-14 rounded-2xl border border-[#27272a] bg-[#09090b] flex items-center justify-center">
                    <PiMascot state="sad" theme={theme} size={42} />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                      {t.courseSwitchWarnTitle}
                    </h4>
                    <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">
                      {t.courseSwitchWarnSub}
                    </p>
                  </div>
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setPendingCourseSwitch(null);
                      }}
                      className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                    >
                      {t.courseSwitchWarnStay}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        void executeCourseSwitch(pendingCourseSwitch);
                      }}
                      className="w-full rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 text-[#dc2626] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                    >
                      {t.courseSwitchWarnConfirm}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <TeacherApplicationModal
              open={teacherAppOpen}
              onClose={() => setTeacherAppOpen(false)}
              onSubmit={async (schoolName, note) => {
                const req = await submitTeacherRequest(schoolName, note);
                setMyTeacherRequest(req);
                showToast(t.tAppSentToast);
              }}
            />

            {localizedActiveLessonModal && (
              <LessonModal
                key={localizedActiveLessonModal.id}
                lesson={localizedActiveLessonModal}
                theme={theme}
                exitRequestSignal={lessonExitSignal}
                onClose={() => setActiveLessonModal(null)}
                onCompleteLesson={handleCompleteLesson}
                onRecordMistake={handleRecordMistake}
                onOpenRelatedTutorial={handleOpenRelatedTutorial}
                onAskPiExplain={(prompt) => setPiExplainPrompt(prompt)}
              />
            )}

            {localizedPreviewLessonModal && (
              <LessonModal
                key={`preview-${localizedPreviewLessonModal.id}`}
                lesson={localizedPreviewLessonModal}
                theme={theme}
                previewMode
                onClose={() => setPreviewLessonModal(null)}
                onCompleteLesson={async () => {}}
                onOpenRelatedTutorial={handleOpenRelatedTutorial}
                onAskPiExplain={(prompt) => setPiExplainPrompt(prompt)}
              />
            )}

            {sectionCelebration && (
              <SectionCelebrationModal
                data={sectionCelebration}
                theme={theme}
                onClose={() => setSectionCelebration(null)}
              />
            )}

            {piExplainPrompt && workspace && userId && (
              <div className="safe-area-modal animate-modal-enter absolute inset-0 z-[70] bg-[#09090b] flex flex-col">
                <div className="shrink-0 flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-[#27272a] bg-[#09090b]">
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setPiExplainPrompt(null);
                    }}
                    className="inline-flex items-center gap-1.5 py-1 pr-2 -ml-1 text-xs font-medium text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                    {t.lesBackToLesson}
                  </button>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                    {t.piTitle}
                  </span>
                  <span className="w-12" />
                </div>
                <PiChatView
                  userId={userId}
                  profile={workspace.profile}
                  activeCourse={activeCourse}
                  lessons={activeCourseLessons}
                  lessonProgress={workspace.lessonProgress}
                  tutorials={workspace.tutorials}
                  recentMistakes={workspace.recentMistakes}
                  theme={theme}
                  inModal
                  explainMode
                  initialPrompt={piExplainPrompt}
                  onOpenVideo={(tut) => setActiveVideoModal(tut)}
                  onShowToast={showToast}
                  onSessionRevoked={handleRevokedSession}
                />
              </div>
            )}

            <VideoPlayerModal
              tutorial={activeVideoModal}
              progress={
                activeVideoModal
                  ? workspace?.tutorialProgress[activeVideoModal.id]
                  : undefined
              }
              onClose={() => setActiveVideoModal(null)}
              onSaveProgress={handleSaveTutorialProgress}
              onStartMatchingLesson={handleStartMatchingLesson}
              onShowToast={showToast}
            />
          </>
          </Suspense>
          );
        })()}

        {/* First-time Coach-Mark Tour on Home Screen */}
        <HomeTourOverlay
          open={homeTourOpen && effectiveView === 'home' && !hideNav}
          onFinish={handleFinishHomeTour}
        />

        {/* Account Warning Modal (issued by Admin) */}
        {pendingWarnings.length > 0 && (() => {
          const currentWarning = pendingWarnings[0];
          return (
            <div className="fixed inset-0 z-[95] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5">
              <div className="animate-modal-enter w-full max-w-[340px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#fbbf24]">
                      {lang === 'en'
                        ? 'Account Warning'
                        : lang === 'ru'
                        ? 'Предупреждение'
                        : 'Verwarnung'}
                    </p>
                    {pendingWarnings.length > 1 && (
                      <span className="text-[10.5px] font-semibold text-[#a1a1aa]">
                        1 / {pendingWarnings.length}
                      </span>
                    )}
                  </div>
                  <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                    {lang === 'en'
                      ? 'Notice from an Administrator'
                      : lang === 'ru'
                      ? 'Сообщение от администратора'
                      : 'Hinweis von einem Administrator'}
                  </h4>
                </div>

                <div className="rounded-xl border border-[#27272a] bg-[#0e0e10] px-3.5 py-3 text-[13px] text-[#e4e4e7] leading-relaxed whitespace-pre-wrap">
                  {currentWarning.message}
                </div>

                <button
                  type="button"
                  disabled={ackingWarning}
                  onClick={async () => {
                    setAckingWarning(true);
                    try {
                      await acknowledgeUserWarning(currentWarning.id);
                      setPendingWarnings((prev) =>
                        prev.filter((w) => w.id !== currentWarning.id)
                      );
                    } catch (err) {
                      showToast(
                        err instanceof Error ? err.message : 'Bestätigung fehlgeschlagen.'
                      );
                    } finally {
                      setAckingWarning(false);
                    }
                  }}
                  className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-50 text-[#18181b] py-2.5 text-[13px] font-semibold flex items-center justify-center transition-colors cursor-pointer"
                >
                  {ackingWarning ? (
                    <span className="w-4 h-4 rounded-full border-2 border-[#18181b]/30 border-t-[#18181b] animate-spin" />
                  ) : lang === 'en' ? (
                    'I understand'
                  ) : lang === 'ru' ? (
                    'Понятно'
                  ) : (
                    'Verstanden'
                  )}
                </button>
              </div>
            </div>
          );
        })()}

        {/* Mandatory First-Visit School Project Disclaimer */}
        <DisclaimerModal open={!disclaimerAccepted} onAccept={handleAcceptDisclaimer} />

        {/* Toast Notification — Floating Monochrome Pill */}
        {(() => {
          const displayToast = toastMsg ?? lastToastMsg;
          const isErrorToast =
            /fehler|fehlgeschlagen|failed|error|gesperrt|nicht möglich|ungültig|denied|invalid|ошиб|не удалось/i.test(
              displayToast
            );
          return (
            <div
              role="status"
              aria-live="polite"
              className={`pointer-events-none absolute top-3.5 left-4 right-4 z-[60] flex justify-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                toastMsg
                  ? 'opacity-100 translate-y-0 scale-100'
                  : 'opacity-0 -translate-y-3 scale-95'
              }`}
            >
              <div className="toast-pill inline-flex max-w-full items-center gap-2.5 rounded-full border border-[#27272a] bg-[#141416]/95 backdrop-blur-xl pl-2 pr-3.5 py-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.55)]">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    isErrorToast
                      ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                      : 'keep-dark-btn bg-[#fafafa] text-[#09090b]'
                  }`}
                >
                  {isErrorToast ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 9v4" />
                      <path d="M12 17h.01" />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </span>
                <span className="text-[12.5px] font-medium leading-snug text-[#fafafa] truncate">
                  {displayToast}
                </span>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

export default App;
