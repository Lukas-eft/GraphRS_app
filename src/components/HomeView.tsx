import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import type { Course, ExerciseMistake, Lesson, UserLessonProgress } from '../types/database';
import { PiMascot } from './mascot/PiMascot';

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

const THOUGHT_RULES: Array<{ pattern: RegExp; formulas: readonly string[] }> = [
  { pattern: /integral|stammfunktion|интеграл|antideriv/i, formulas: ['∫ 2x dx', '∫ x dx = x²/2'] },
  { pattern: /ableit|differenz|extrema|wendepunkt|kurvendisk|deriv|производн/i, formulas: ["f'(x) = 2x", "f'(x) = 0"] },
  { pattern: /vektor|geraden|ebenen|skalarprodukt|vector|вектор/i, formulas: ['a⃗ · b⃗ = 0', '|v⃗| = √(x²+y²)'] },
  { pattern: /trigon|sinus|kosinus|cos|tangens|bogenmaß|sine|cosine|тригоном|синус/i, formulas: ['sin 30° = ½', 'sin² + cos² = 1'] },
  { pattern: /pythagoras|katheten|höhensatz|rechtwinklig|пифагор/i, formulas: ['a² + b² = c²', 'c = √(a²+b²)'] },
  { pattern: /quadrat|parabel|scheitel|pq-formel|mitternacht|vieta|parabola|квадрат|парабол/i, formulas: ['f(x) = x²', 'x² - 9 = 0'] },
  { pattern: /logarithm|exponent|wachstum|zerfall|логарифм|показательн/i, formulas: ['2ˣ = 8', 'log₂ 8 = 3'] },
  { pattern: /wurzel|potenz|root|power|степен|корн/i, formulas: ['√81 = 9', '2⁴ = 16'] },
  { pattern: /kreis|zylinder|kegel|kugel|prisma|volumen|oberfläche|fläche|umfang|pyramide|circle|volume|sphere|круг|цилиндр|объём|площад/i, formulas: ['A = π · r²', 'U = 2π · r'] },
  { pattern: /wahrscheinlich|stochastik|zufall|laplace|binomial|kombinatorik|baumdiagramm|probab|вероятн|комбинат/i, formulas: ['P = 1/6', 'P(A) = 0,5'] },
  { pattern: /gleichung|lgs|system|ungleichung|equation|уравнен|систем/i, formulas: ['2x + 4 = 10', '3x = 12'] },
  { pattern: /linear|funktion|steigung|gerade|proportion|dreisatz|function|функц|пропорц/i, formulas: ['f(x) = 2x + 1', 'm = Δy / Δx'] },
  { pattern: /prozent|rabatt|zins|percent|процент|скидк/i, formulas: ['25% = 1/4', '10% · 80 = 8'] },
  { pattern: /bruch|brüche|rational|kuerzen|kürzen|fraction|дроб/i, formulas: ['1/2 + 1/4', '3/4 = 0,75'] },
  { pattern: /binom|term|klammer|variable|ausmultipl|term|выражен|бином/i, formulas: ['(a + b)²', '3a + 2a = 5a'] },
  { pattern: /winkel|dreieck|geometr|symmetr|konstruk|angle|triangle|geomet|геометр|треуголь|угол/i, formulas: ['α + β = 90°', 'α+β+γ = 180°'] },
  { pattern: /dezimal|komma|runden|groessen|größen|einheit|decimal|десятич/i, formulas: ['0,5 · 8 = 4', '1 km = 1000m'] },
];

const FALLBACK_THOUGHT_FORMULAS = ['3 · 4 = 12', 'x + 5 = 9', '7 + 8 = 15', '24 : 6 = 4'] as const;

function getSectionThoughtFormula(
  sectionTitle: string,
  lessonTitles: string[],
  sectionIndex: number
): string {
  const haystack = `${sectionTitle} ${lessonTitles.join(' ')}`;
  for (const rule of THOUGHT_RULES) {
    if (rule.pattern.test(haystack)) {
      return rule.formulas[Math.abs(sectionIndex) % rule.formulas.length];
    }
  }
  return FALLBACK_THOUGHT_FORMULAS[Math.abs(sectionIndex) % FALLBACK_THOUGHT_FORMULAS.length];
}

// Collision-free S-curve positions inside 350px canvas:
// Left-center (112) leaves generous open room on right; right-center (238) leaves open room on left;
// final bonus node sits cleanly centered (175) with label underneath.
const STEP_Y = 124;

const COMPLETED_QUOTES = {
  de: ['Stark gelöst', 'Sauber!', 'Läuft bei dir', 'Sitzt perfekt', 'Top Tempo', 'Drangeblieben'],
  en: ['Clean solve', 'Nailed it', 'On a roll', 'Locked in', 'Sharp work', 'Great pace'],
  ru: ['Чётко!', 'Отлично', 'В ритме', 'Уверенно', 'Сильно', 'Так держать'],
} as const;

const ACTIVE_QUOTES = {
  de: ['Du bist dran', 'Bleib im Flow', 'Nächster Schritt', 'Mach weiter so'],
  en: ['Your turn', 'Stay in flow', 'Next step', 'Keep the momentum'],
  ru: ['Твой ход', 'В потоке', 'Следующий шаг', 'Двигайся дальше'],
} as const;

const UPCOMING_QUOTES = {
  de: ['Gleich geschafft', 'Fast dort', 'Stück für Stück', 'Bleib neugierig'],
  en: ['Just ahead', 'Almost there', 'Step by step', 'Stay curious'],
  ru: ['Уже близко', 'Шаг за шагом', 'Почти у цели', 'Дальше интереснее'],
} as const;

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
  const [jumpDirection, setJumpDirection] = useState<'up' | 'down' | null>(null);
  const { lang, t } = useI18n();

  const updateJumpButton = (container: HTMLDivElement) => {
    const target = activeNodeRef.current;
    if (!target) {
      setJumpDirection(null);
      return;
    }
    const desiredTop = computeActiveLessonScrollTop(container, activeSectionRef.current, target);
    const delta = desiredTop - container.scrollTop;
    if (delta > 280) {
      setJumpDirection((prev) => (prev === 'down' ? prev : 'down'));
    } else if (delta < -280) {
      setJumpDirection((prev) => (prev === 'up' ? prev : 'up'));
    } else {
      setJumpDirection((prev) => (prev === null ? prev : null));
    }
  };

  const handleJumpToActiveLesson = () => {
    const container = scrollContainerRef.current;
    const target = activeNodeRef.current;
    if (!container || !target) return;
    const desiredTop = computeActiveLessonScrollTop(container, activeSectionRef.current, target);
    savedScrollByCourse.set(courseScrollKey, desiredTop);
    container.scrollTo({ top: desiredTop, behavior: 'smooth' });
  };
  const orderedLessons = useMemo(() => {
    return [...lessons].sort((a, b) => {
      const secDiff = (a.section_index ?? 1) - (b.section_index ?? 1);
      return secDiff !== 0 ? secDiff : a.sort_order - b.sort_order;
    });
  }, [lessons]);

  const uniqueMistakeCount = useMemo(() => {
    if (recentMistakes.length === 0 || !onStartMistakesPractice) return 0;
    return Math.min(
      6,
      new Set(recentMistakes.map((m) => `${m.lesson_id}:${m.question_index}`)).size
    );
  }, [recentMistakes, onStartMistakesPractice]);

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
    void dailyLessonsGoal;
    void completedTodayCount;
  }, [scrollTrigger, dailyLessonsGoal, completedTodayCount]);

  return (
    <div className="relative flex-1 flex flex-col overflow-hidden">
      {/* Fixed Top Section (does NOT scroll) */}
      <div className="shrink-0 px-5 pt-1 pb-3 bg-[#09090b] relative z-10 max-[360px]:px-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {t.homeEyebrow}
        </p>
        <h1 className="text-[22px] min-[360px]:text-[28px] font-bold tracking-tight text-[#fafafa] leading-tight mt-1">
          {allDone ? t.homeCourseDone : t.homeReady}
        </h1>
      </div>

      {/* Scrollable Multi-Section Duolingo Roadmap (full-width scroll container for iPad whitespace scrolling) */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          savedScrollByCourse.set(courseScrollKey, e.currentTarget.scrollTop);
          updateJumpButton(e.currentTarget);
        }}
        className="animate-view-enter flex-1 overflow-y-auto no-scrollbar overscroll-y-contain w-full"
      >
        <div className="px-5 pt-1 pb-36 space-y-6 max-w-[540px] mx-auto w-full max-[360px]:px-3">
        {/* Dedicated, collision-free Weaknesses Practice card above the path */}
        {uniqueMistakeCount > 0 && onStartMistakesPractice && (
          <button
            type="button"
            onClick={onStartMistakesPractice}
            className="w-full rounded-2xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] hover:border-[#3f3f46] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#fafafa] text-[#18181b] flex items-center justify-center shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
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
              </div>
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-[#fafafa] truncate">
                  {lang === 'en'
                    ? 'Practice weak spots'
                    : lang === 'ru'
                    ? 'Тренировка ошибок'
                    : 'Deine Schwächen üben'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {uniqueMistakeCount}{' '}
                  {lang === 'en' ? 'tasks' : lang === 'ru' ? 'зад.' : 'Aufgaben'} ·{' '}
                  {Math.max(3, uniqueMistakeCount)} Min.
                </p>
              </div>
            </div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-[#a1a1aa] shrink-0"
            >
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </button>
        )}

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
                        stroke={isDone ? '#a1a1aa' : '#27272a'}
                        strokeWidth={isDone ? '3' : '2.5'}
                        strokeLinecap="round"
                        strokeDasharray={isDone ? undefined : '6 8'}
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

                  const leftPct = `clamp(38px, ${(pos.x / 350) * 100}%, calc(100% - 38px))`;
                  const isCenteredNode = pos.x === 175;
                  const quotePoolLang = lang === 'en' ? 'en' : lang === 'ru' ? 'ru' : 'de';
                  const quoteSeed = section.sectionIndex * 7 + idx;

                  // Exactly ONE motivational quote per section: top right (opposite node 0)
                  const showTopRightQuote = idx === 0 && !isCenteredNode;
                  const topRightQuote = isCompleted
                    ? COMPLETED_QUOTES[quotePoolLang][
                        quoteSeed % COMPLETED_QUOTES[quotePoolLang].length
                      ]
                    : isActive
                    ? ACTIVE_QUOTES[quotePoolLang][quoteSeed % ACTIVE_QUOTES[quotePoolLang].length]
                    : UPCOMING_QUOTES[quotePoolLang][
                        quoteSeed % UPCOMING_QUOTES[quotePoolLang].length
                      ];

                  // Pi mascot on the middle left (opposite node 1, where "On a roll" was)
                  const showMiddleLeftPi = idx === 1 && !isCenteredNode;

                  // Daily goal widget on the bottom right (opposite node 2) in the active section
                  const showDailyGoalWidget =
                    idx === 2 &&
                    !isCenteredNode &&
                    (secHasActive || (allDone && section.sectionIndex === sections[0]?.sectionIndex));
                  const safeGoal = Math.max(1, dailyLessonsGoal);
                  const remainingToday = Math.max(0, safeGoal - completedTodayCount);
                  const goalPct = Math.min(100, Math.round((completedTodayCount / safeGoal) * 100));

                  const sideDecorations = (
                    <>
                      {showTopRightQuote && (
                        <p
                          style={{ left: '57%', right: '3%', top: `${pos.y}px` }}
                          className={`pointer-events-none absolute -translate-y-1/2 text-left text-[12.5px] font-medium leading-snug ${
                            isActive
                              ? 'text-[#a1a1aa]'
                              : isCompleted
                              ? 'text-[#71717a]'
                              : 'text-[#52525b]'
                          }`}
                        >
                          {topRightQuote}
                        </p>
                      )}

                      {showMiddleLeftPi && (
                        <div
                          style={{ left: '4%', right: '56%', top: `${pos.y}px` }}
                          className="pointer-events-none absolute -translate-y-1/2 flex flex-col items-center justify-center"
                        >
                          <div className="relative -mb-1 flex items-center justify-center max-w-full">
                            <svg
                              viewBox="0 0 120 68"
                              className="w-[106px] max-w-full h-[60px] max-[360px]:w-[86px] max-[360px]:h-auto overflow-visible"
                              aria-hidden="true"
                            >
                              <path
                                d="M30 42 C18 42 12 35 13 26 C13 18 20 12 29 12 C33 5 43 3 52 7 C59 2 72 3 78 10 C89 8 101 14 103 24 C109 29 107 40 97 42 C94 46 86 48 79 45 C73 49 62 49 56 45 C48 49 36 48 30 42 Z"
                                className="fill-[#141416] stroke-[#3f3f46]"
                                strokeWidth="1.6"
                                strokeLinejoin="round"
                              />
                              <circle
                                cx="49"
                                cy="54"
                                r="3.6"
                                className="fill-[#141416] stroke-[#3f3f46]"
                                strokeWidth="1.5"
                              />
                              <circle
                                cx="54"
                                cy="62"
                                r="2.2"
                                className="fill-[#141416] stroke-[#3f3f46]"
                                strokeWidth="1.4"
                              />
                            </svg>
                            <span className="absolute top-[17px] left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[9.5px] font-semibold tracking-tight text-[#fafafa]">
                              {getSectionThoughtFormula(
                                section.title,
                                section.lessons.map((l) => l.title),
                                section.sectionIndex
                              )}
                            </span>
                          </div>
                          <PiMascot
                            state="thinking"
                            theme="currentColor"
                            size={66}
                            className="text-[#fafafa]"
                          />
                        </div>
                      )}

                      {showDailyGoalWidget && (
                        <div
                          style={{ left: '56%', right: '2%', top: `${pos.y}px` }}
                          className="pointer-events-none absolute -translate-y-1/2 rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2"
                        >
                          <p className="text-[11px] font-semibold text-[#fafafa] leading-tight">
                            {t.homeDailyGoal}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#a1a1aa] leading-snug">
                            {remainingToday === 0
                              ? lang === 'en'
                                ? 'Goal reached!'
                                : lang === 'ru'
                                ? 'Цель выполнена!'
                                : 'Ziel erreicht!'
                              : lang === 'en'
                              ? `${remainingToday} ${remainingToday === 1 ? 'lesson' : 'lessons'} left`
                              : lang === 'ru'
                              ? `Осталось: ${remainingToday}`
                              : `Noch ${remainingToday} ${remainingToday === 1 ? 'Lektion' : 'Lektionen'}`}
                          </p>
                          <div className="mt-1.5 h-1 w-full rounded-full bg-[#27272a] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#fafafa] transition-all duration-300"
                              style={{ width: `${Math.max(goalPct, completedTodayCount > 0 ? 12 : 6)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </>
                  );

                  if (isActive) {
                    return (
                      <React.Fragment key={lesson.id}>
                        <button
                          ref={activeNodeRef}
                          type="button"
                          onClick={() => onStartLesson(lesson)}
                          style={{ left: leftPct, top: `${pos.y - 44}px` }}
                          className="absolute -translate-x-1/2 flex flex-col items-center group cursor-pointer z-10"
                        >
                          <div className="relative w-[76px] h-[76px] flex items-center justify-center">
                            <div className="home-star-btn relative z-10 w-[64px] h-[64px] rounded-full bg-[#fafafa] text-[#18181b] flex items-center justify-center tactile-star-shadow group-hover:scale-105 group-active:translate-y-0.5 transition-transform">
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
                            </div>
                          </div>
                          <span className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#fafafa]">
                            {t.homeStart}
                          </span>
                          <span className="mt-0.5 max-w-[168px] truncate text-[11px] font-medium text-[#a1a1aa]">
                            {lesson.title}
                          </span>
                        </button>
                        {sideDecorations}
                      </React.Fragment>
                    );
                  }

                  if (isCompleted) {
                    return (
                      <React.Fragment key={lesson.id}>
                        <div
                          style={{ left: leftPct, top: `${pos.y - 32}px` }}
                          title={`${lesson.title} · Abgeschlossen`}
                          aria-label={`${lesson.title} abgeschlossen`}
                          className="absolute -translate-x-1/2 w-16 h-16 rounded-full border border-[#52525b] bg-[#27272a] shadow-[0_3px_12px_rgba(0,0,0,0.35)] flex items-center justify-center text-[#fafafa] cursor-default"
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
                        {sideDecorations}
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
                        className="absolute -translate-x-1/2 w-16 h-16 rounded-full border border-[#27272a]/70 bg-[#0e0e10] opacity-75 hover:opacity-100 hover:border-[#3f3f46] flex items-center justify-center text-[#52525b] transition-all cursor-pointer"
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

                      {sideDecorations}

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
              </div>
            </div>
          );
        })}
        </div>
      </div>

      {/* Mobile-only floating button to jump back to the current lesson */}
      {jumpDirection && (
        <button
          type="button"
          onClick={handleJumpToActiveLesson}
          aria-label={
            lang === 'en'
              ? 'Jump to current lesson'
              : lang === 'ru'
              ? 'К текущему уроку'
              : 'Zur aktuellen Lektion'
          }
          className="sm:hidden fixed bottom-[92px] right-4 z-30 h-10 w-10 rounded-full border border-[#3f3f46] bg-[#18181b]/95 backdrop-blur-md text-[#fafafa] shadow-lg flex items-center justify-center active:scale-95 transition-all cursor-pointer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={jumpDirection === 'up' ? 'rotate-180' : ''}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}
    </div>
  );
};
