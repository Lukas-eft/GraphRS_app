import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useI18n } from '../lib/i18n';
import type { Course, ExerciseMistake, Lesson, UserLessonProgress } from '../types/database';

// Module-level session memory: smooth auto-scroll runs ONLY once per full page/app load;
// switching tabs and returning restores scrollTop instantaneously without re-animating.
let hasAnimatedInitialScroll = false;
const savedScrollByCourse = new Map<string, number>();

function computeActiveLessonScrollTop(
  container: HTMLDivElement,
  sectionEl: HTMLDivElement | null,
  target: HTMLButtonElement
): number {
  const containerRect = container.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  const targetBottom = targetRect.bottom - containerRect.top + container.scrollTop;

  if (sectionEl) {
    const secRect = sectionEl.getBoundingClientRect();
    const sectionTop = Math.max(0, secRect.top - containerRect.top + container.scrollTop - 8);
    const safeViewportHeight = Math.max(200, container.clientHeight - 125);
    return targetBottom <= sectionTop + safeViewportHeight
      ? sectionTop
      : Math.max(sectionTop, targetBottom - safeViewportHeight + 24);
  }

  const relativeTop = targetRect.top - containerRect.top + container.scrollTop;
  return Math.max(0, relativeTop - container.clientHeight / 2 + targetRect.height / 2);
}

interface HomeViewProps {
  course: Course | null;
  lessons: Lesson[];
  lessonProgress: Record<string, UserLessonProgress>;
  recentMistakes?: ExerciseMistake[];
  dailyLessonsGoal: number;
  completedTodayCount: number;
  scrollTrigger?: number;
  onStartLesson: (lesson: Lesson) => void;
  onStartMistakesPractice?: () => void;
  onRequestSectionSkip?: (section: { sectionIndex: number; title: string }) => void;
  onShowToast: (msg: string) => void;
}

interface MapSection {
  sectionIndex: number;
  title: string;
  lessons: Lesson[];
}

// Collision-free S-curve positions inside 350px canvas:
// Left-center (118) leaves 186px on right; right-center (232) leaves 186px on left;
// final bonus node sits cleanly centered (175) with label underneath.
const STEP_Y = 124;

function getNodePosition(
  localIdx: number,
  totalInSection: number,
  isBonus: boolean
): { x: number; y: number } {
  const y = 50 + localIdx * STEP_Y;
  if (isBonus && localIdx === totalInSection - 1) {
    return { x: 175, y };
  }
  const x = localIdx % 2 === 0 ? 112 : 238;
  return { x, y };
}

export const HomeView: React.FC<HomeViewProps> = ({
  course,
  lessons,
  lessonProgress,
  recentMistakes = [],
  dailyLessonsGoal,
  completedTodayCount,
  scrollTrigger = 0,
  onStartLesson,
  onStartMistakesPractice,
  onRequestSectionSkip,
  onShowToast,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const activeSectionRef = useRef<HTMLDivElement>(null);
  const activeNodeRef = useRef<HTMLButtonElement>(null);
  const { lang, t } = useI18n();
  const orderedLessons = useMemo(() => {
    const sorted = [...lessons].sort((a, b) => {
      const secDiff = (a.section_index ?? 1) - (b.section_index ?? 1);
      return secDiff !== 0 ? secDiff : a.sort_order - b.sort_order;
    });

    if (recentMistakes.length === 0 || !onStartMistakesPractice || sorted.length === 0) {
      return sorted;
    }

    const uniqueMistakeCount = Math.min(
      6,
      new Set(recentMistakes.map((m) => `${m.lesson_id}:${m.question_index}`)).size
    );
    if (uniqueMistakeCount === 0) return sorted;

    const firstIncompleteIdx = sorted.findIndex((l) => lessonProgress[l.id]?.status !== 'completed');
    const insertIdx = firstIncompleteIdx >= 0 ? firstIncompleteIdx : sorted.length;
    const anchorLesson = sorted[Math.min(insertIdx, sorted.length - 1)];

    const mistakesNode: Lesson = {
      id: '__mistakes_practice__',
      course_id: anchorLesson.course_id,
      section_index: anchorLesson.section_index ?? 1,
      section_title: anchorLesson.section_title,
      unit_label: lang === 'en' ? 'Review' : lang === 'ru' ? 'Повтор' : 'Wiederholung',
      title:
        lang === 'en'
          ? 'Practice weak spots'
          : lang === 'ru'
          ? 'Тренировка ошибок'
          : 'Deine Schwächen üben',
      subtitle: '',
      duration_minutes: Math.max(3, uniqueMistakeCount),
      xp_reward: 30,
      node_type: 'lesson',
      related_tutorial_id: null,
      sort_order: anchorLesson.sort_order - 0.5,
      questions: Array.from({ length: uniqueMistakeCount }, () => ({
        prompt: '',
        formula: '',
        options: [],
        correctAnswer: '',
        explanation: '',
      })),
    };

    return [...sorted.slice(0, insertIdx), mistakesNode, ...sorted.slice(insertIdx)];
  }, [lessons, recentMistakes, onStartMistakesPractice, lessonProgress, lang]);

  const sections = useMemo<MapSection[]>(() => {
    const map = new Map<number, MapSection>();
    orderedLessons.forEach((l) => {
      const idx = l.section_index ?? 1;
      const existing = map.get(idx);
      if (existing) {
        existing.lessons.push(l);
      } else {
        map.set(idx, {
          sectionIndex: idx,
          title: l.section_title || course?.unit_title || `Abschnitt 0${idx}`,
          lessons: [l],
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.sectionIndex - b.sectionIndex);
  }, [orderedLessons, course?.unit_title]);

  const totalCount = Math.max(orderedLessons.length, 1);
  const completedCount = orderedLessons.filter(
    (l) => lessonProgress[l.id]?.status === 'completed'
  ).length;
  const overallProgressPct = Math.round((completedCount / totalCount) * 100);

  const activeLesson =
    orderedLessons.find((l) => lessonProgress[l.id]?.status !== 'completed') || null;
  const allDone = orderedLessons.length > 0 && !activeLesson;

  // Restore scroll instantaneously on tab switch (no scroll animation); smooth-scroll ONLY on initial app load.
  const courseScrollKey = course?.id || '__default__';

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !hasAnimatedInitialScroll) return;

    const savedTop = savedScrollByCourse.get(courseScrollKey);
    if (typeof savedTop === 'number') {
      container.scrollTop = savedTop;
      return;
    }

    const target = activeNodeRef.current;
    if (!target) return;
    const desiredTop = computeActiveLessonScrollTop(container, activeSectionRef.current, target);
    container.scrollTop = desiredTop;
    savedScrollByCourse.set(courseScrollKey, desiredTop);
  }, [courseScrollKey, activeLesson?.id]);

  // Smooth scroll ONLY once when the app/website first loads
  useEffect(() => {
    if (hasAnimatedInitialScroll || !activeLesson) return;
    const timer = window.setTimeout(() => {
      const container = scrollContainerRef.current;
      const target = activeNodeRef.current;
      if (!container || !target) return;

      const desiredTop = computeActiveLessonScrollTop(container, activeSectionRef.current, target);
      hasAnimatedInitialScroll = true;
      savedScrollByCourse.set(courseScrollKey, desiredTop);
      container.scrollTo({ top: desiredTop, behavior: 'smooth' });
    }, 90);
    return () => window.clearTimeout(timer);
  }, [activeLesson?.id, courseScrollKey]);

  // Keep saved scroll position updated when switching course or clicking Home tab while on Home
  useEffect(() => {
    void scrollTrigger;
  }, [scrollTrigger]);

  const remainingToday = Math.max(0, dailyLessonsGoal - completedTodayCount);
  const dailyPct = Math.min(
    100,
    Math.round((completedTodayCount / Math.max(1, dailyLessonsGoal)) * 100)
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Fixed Top Section (does NOT scroll) */}
      <div className="shrink-0 px-5 pt-1 pb-3 bg-[#09090b] relative z-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {t.homeEyebrow}
        </p>
        <h1 className="text-[28px] font-bold tracking-tight text-[#fafafa] leading-tight mt-1">
          {allDone ? t.homeCourseDone : t.homeReady}
        </h1>
      </div>

      {/* Scrollable Multi-Section Duolingo Roadmap */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          savedScrollByCourse.set(courseScrollKey, e.currentTarget.scrollTop);
        }}
        className="animate-view-enter flex-1 overflow-y-auto no-scrollbar px-5 pt-1 pb-36 space-y-6 max-w-[540px] mx-auto w-full"
      >
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
            {t.homePath}
          </span>
        </div>

        {sections.length === 0 && (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-6 text-center space-y-1.5">
            <p className="text-[14.5px] font-semibold text-[#fafafa]">
              {t.homeEmptyCourseTitle}
            </p>
            <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">
              {t.homeEmptyCourseSub}
            </p>
          </div>
        )}

        {sections.map((section) => {
          const totalSec = section.lessons.length;
          const secCompletedCount = section.lessons.filter(
            (l) => lessonProgress[l.id]?.status === 'completed'
          ).length;
          const secDone = totalSec > 0 && secCompletedCount === totalSec;
          const secHasActive = section.lessons.some((l) => l.id === activeLesson?.id);
          const activeSecIdx = activeLesson?.section_index ?? Number.MAX_SAFE_INTEGER;
          const secLocked =
            !secDone && !secHasActive && Boolean(activeLesson) && section.sectionIndex > activeSecIdx;
          const secHeight = Math.max(248, totalSec * STEP_Y + 62);

          // Place "Dein Tagesziel" strictly on a non-bonus, non-active neighbor node
          const activeLocalIdx = section.lessons.findIndex((l) => l.id === activeLesson?.id);
          let dailyLocalIdx = -1;
          if (secHasActive && totalSec >= 3) {
            if (activeLocalIdx + 1 < totalSec - 1) {
              dailyLocalIdx = activeLocalIdx + 1;
            } else if (activeLocalIdx - 1 >= 0) {
              dailyLocalIdx = activeLocalIdx - 1;
            }
          }
          const dailyPos =
            dailyLocalIdx >= 0
              ? getNodePosition(
                  dailyLocalIdx,
                  totalSec,
                  section.lessons[dailyLocalIdx].node_type === 'bonus'
                )
              : null;
          const dailyOnRight = dailyPos ? dailyPos.x < 175 : false;

          return (
            <div key={section.sectionIndex} className="space-y-4">
              {/* Duolingo-Style Section Banner Card */}
              <div
                ref={secHasActive ? activeSectionRef : undefined}
                onClick={
                  secLocked && onRequestSectionSkip
                    ? () =>
                        onRequestSectionSkip({
                          sectionIndex: section.sectionIndex,
                          title: section.title,
                        })
                    : undefined
                }
                className={`rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                  secHasActive
                    ? 'border-[#3f3f46] bg-[#18181b]'
                    : secDone
                    ? 'border-[#27272a] bg-[#141416]'
                    : secLocked && onRequestSectionSkip
                    ? 'border-[#27272a] bg-[#141416]/70 hover:border-[#3f3f46] hover:bg-[#18181b]/80 cursor-pointer'
                    : 'border-[#27272a] bg-[#141416]/70'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                    {t.homeSection} {String(section.sectionIndex).padStart(2, '0')}
                  </p>
                  <p className="text-[14.5px] font-bold text-[#fafafa] truncate mt-0.5">
                    {section.title}
                  </p>
                </div>
                {secDone ? (
                  <span className="shrink-0 rounded-full px-2.5 py-1 font-sans text-[10.5px] font-semibold keep-dark-btn bg-[#fafafa] text-[#18181b]">
                    {t.homeDone}
                  </span>
                ) : secLocked && onRequestSectionSkip ? (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#3f3f46] bg-[#18181b] px-2.5 py-1 text-[10.5px] font-semibold text-[#fafafa]">
                    <span>
                      {lang === 'en' ? 'Jump here' : lang === 'ru' ? 'Перейти' : 'Überspringen'}
                    </span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="shrink-0"
                    >
                      <path d="m6 17 5-5-5-5" />
                      <path d="m13 17 5-5-5-5" />
                    </svg>
                  </span>
                ) : null}
              </div>

              {/* Collision-Free Winding S-Curve Path for this Section */}
              <div className="relative w-full" style={{ height: `${secHeight}px` }}>
                <svg
                  viewBox={`0 0 350 ${secHeight}`}
                  preserveAspectRatio="none"
                  fill="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  {section.lessons.slice(0, -1).map((lesson, idx) => {
                    const p1 = getNodePosition(idx, totalSec, lesson.node_type === 'bonus');
                    const nextLesson = section.lessons[idx + 1];
                    const p2 = getNodePosition(idx + 1, totalSec, nextLesson.node_type === 'bonus');
                    const midY = (p1.y + p2.y) / 2;
                    const isDone = lessonProgress[lesson.id]?.status === 'completed';
                    return (
                      <path
                        key={`${lesson.id}-path`}
                        d={`M${p1.x} ${p1.y + 30} C ${p1.x} ${midY + 14}, ${p2.x} ${midY - 14}, ${p2.x} ${p2.y - 30}`}
                        stroke={isDone ? '#52525b' : '#27272a'}
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray="6 8"
                      />
                    );
                  })}
                </svg>

                {section.lessons.map((lesson, idx) => {
                  const isBonus = lesson.node_type === 'bonus';
                  const pos = getNodePosition(idx, totalSec, isBonus);
                  const isCompleted = lessonProgress[lesson.id]?.status === 'completed';
                  const isActive = lesson.id === activeLesson?.id && !isCompleted;
                  const isLocked = !isCompleted && !isActive;

                  const leftPct = `${(pos.x / 350) * 100}%`;

                  if (isActive) {
                    const isMistakesNode = lesson.id === '__mistakes_practice__';
                    const handleOpenActive = () => {
                      if (isMistakesNode && onStartMistakesPractice) {
                        onStartMistakesPractice();
                      } else {
                        onStartLesson(lesson);
                      }
                    };
                    const calloutOnRight = pos.x <= 175;
                    const isFinalBonus = isBonus && idx === totalSec - 1;
                    const showSideCard = !isFinalBonus;
                    return (
                      <React.Fragment key={lesson.id}>
                        <button
                          ref={activeNodeRef}
                          type="button"
                          onClick={handleOpenActive}
                          style={{ left: leftPct, top: `${pos.y - 46}px` }}
                          className="absolute -translate-x-1/2 flex flex-col items-center group cursor-pointer z-10"
                        >
                          <div className="relative w-[92px] h-[92px] flex items-center justify-center">
                            <svg
                              viewBox="0 0 92 92"
                              className="absolute inset-0 w-full h-full -rotate-90"
                            >
                              <circle
                                cx="46"
                                cy="46"
                                r="43"
                                fill="none"
                                stroke="#27272a"
                                strokeWidth="2"
                                className="home-active-ring-track"
                              />
                              <circle
                                cx="46"
                                cy="46"
                                r="43"
                                fill="none"
                                stroke="#fafafa"
                                strokeWidth="2.5"
                                strokeDasharray="270"
                                strokeDashoffset={Math.round(
                                  270 - (270 * Math.max(8, overallProgressPct)) / 100
                                )}
                                strokeLinecap="round"
                                className="home-active-ring-fill"
                              />
                            </svg>
                            <div className="home-star-btn w-[62px] h-[58px] -mt-[5px] rounded-[24px] bg-[#fafafa] text-[#18181b] flex items-center justify-center tactile-star-shadow group-hover:scale-105 group-active:translate-y-0.5 transition-transform">
                              {isMistakesNode ? (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="23"
                                  height="23"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M14.4 14.4 9.6 9.6" />
                                  <path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z" />
                                  <path d="m21.5 21.5-1.4-1.4" />
                                  <path d="M3.9 3.9 2.5 2.5" />
                                  <path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z" />
                                </svg>
                              ) : (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="23"
                                  height="23"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  stroke="currentColor"
                                  strokeWidth="1.2"
                                  strokeLinejoin="round"
                                >
                                  <polygon points="12 2.5 14.9 8.4 21.4 9.3 16.7 13.9 17.8 20.4 12 17.3 6.2 20.4 7.3 13.9 2.6 9.3 9.1 8.4 12 2.5" />
                                </svg>
                              )}
                            </div>
                          </div>
                          <span className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#fafafa]">
                            {t.homeStart}
                          </span>
                          {isFinalBonus && (
                            <span className="mt-0.5 max-w-[200px] truncate text-[11px] font-medium text-[#a1a1aa]">
                              {lesson.title}
                            </span>
                          )}
                        </button>

                        {showSideCard && (
                          <button
                            type="button"
                            onClick={handleOpenActive}
                            style={{ top: `${Math.max(4, pos.y - 44)}px` }}
                            className={`absolute ${
                              calloutOnRight ? 'right-0' : 'left-0'
                            } w-[124px] sm:w-[132px] text-left rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] p-2.5 sm:p-3 transition-colors cursor-pointer z-10`}
                          >
                            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                              {isMistakesNode
                                ? lesson.unit_label
                                : lang === 'en'
                                ? 'Up next'
                                : lang === 'ru'
                                ? 'Далее'
                                : "Weiter geht's"}
                            </p>
                            <p className="text-[12px] sm:text-[12.5px] font-bold text-[#fafafa] mt-1 leading-snug break-words">
                              {lesson.title}
                            </p>
                            <div className="flex items-center justify-between gap-1 mt-2 text-[10.5px] text-[#a1a1aa]">
                              <span>
                                {lesson.questions.length}{' '}
                                {lang === 'en' ? 'tasks' : lang === 'ru' ? 'зад.' : 'Aufg.'} ·{' '}
                                {lesson.duration_minutes}m
                              </span>
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="12"
                                height="12"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="text-[#fafafa] shrink-0"
                              >
                                <path d="M5 12h14" />
                                <path d="m12 5 7 7-7 7" />
                              </svg>
                            </div>
                          </button>
                        )}
                      </React.Fragment>
                    );
                  }

                  if (isCompleted) {
                    const showCongrats =
                      idx === secCompletedCount - 1 && idx !== dailyLocalIdx && !(isBonus && idx === totalSec - 1);
                    return (
                      <React.Fragment key={lesson.id}>
                        <div
                          style={{ left: leftPct, top: `${pos.y - 32}px` }}
                          title={`${lesson.title} · Abgeschlossen`}
                          aria-label={`${lesson.title} abgeschlossen`}
                          className="absolute -translate-x-1/2 w-16 h-16 rounded-full border border-[#3f3f46] bg-[#27272a] flex items-center justify-center text-[#fafafa] cursor-default"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </div>
                        {showCongrats && (
                          <span
                            style={{ top: `${pos.y - 9}px` }}
                            className={`pointer-events-none absolute ${
                              pos.x < 175 ? 'right-4 text-right' : 'left-4 text-left'
                            } text-[12px] font-medium text-[#a1a1aa]`}
                          >
                            {t.homeWellDone}
                          </span>
                        )}
                      </React.Fragment>
                    );
                  }

                  return (
                    <React.Fragment key={lesson.id}>
                      <button
                        type="button"
                        onClick={() => {
                          if (secLocked && onRequestSectionSkip) {
                            onRequestSectionSkip({
                              sectionIndex: section.sectionIndex,
                              title: section.title,
                            });
                            return;
                          }
                          if (isLocked) {
                            onShowToast(
                              `${t.homeLockedPrefix}${activeLesson?.title || t.homeLockedFallback}${t.homeLockedSuffix}`
                            );
                          }
                        }}
                        style={{ left: leftPct, top: `${pos.y - 32}px` }}
                        className="absolute -translate-x-1/2 w-16 h-16 rounded-full border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] flex items-center justify-center text-[#71717a] transition-colors cursor-pointer"
                        title={lesson.title}
                      >
                        {isBonus ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect x="3" y="8" width="18" height="12" rx="2" />
                            <path d="M8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            <path d="M12 12v4" />
                            <path d="M10 14h4" />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                        )}
                      </button>

                      {isBonus && (
                        <span
                          style={{ top: `${pos.y + 38}px` }}
                          className="pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-[#71717a]"
                        >
                          {t.homeSectionBonus}
                        </span>
                      )}
                    </React.Fragment>
                  );
                })}

                {/* Side Widget: Dein Tagesziel (strictly opposite its anchor node, zero overlap) */}
                {secHasActive && dailyPos && (
                  <div
                    style={{ top: `${dailyPos.y - 26}px` }}
                    className={`absolute ${
                      dailyOnRight ? 'right-0 text-right' : 'left-0 text-left'
                    } w-[134px] space-y-1.5 pointer-events-none`}
                  >
                    <p className="text-[12px] font-semibold text-[#e4e4e7]">{t.homeDailyGoal}</p>
                    <p className="text-[11px] text-[#a1a1aa] leading-relaxed">
                      {remainingToday === 0 ? (
                        <>
                          {t.homeGoalDoneTitle}
                          <br />
                          {t.homeGoalDoneSub}
                        </>
                      ) : (
                        <>
                          {t.homeGoalLeftPrefix} {remainingToday} {remainingToday === 1 ? t.homeGoalLesson : t.homeGoalLessons}.
                          <br />
                          {t.homeGoalAlmostThere}
                        </>
                      )}
                    </p>
                    <div
                      className={`h-1.5 w-24 rounded-full bg-[#27272a] overflow-hidden mt-2 ${
                        dailyOnRight ? 'ml-auto' : ''
                      }`}
                    >
                      <div
                        className="progress-bar-fill h-full rounded-full bg-[#a1a1aa] transition-all duration-500"
                        style={{ width: `${Math.max(12, dailyPct)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
