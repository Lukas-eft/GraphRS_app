import React, { useMemo, useState } from 'react';
import { CATEGORY_LABELS, useI18n } from '../lib/i18n';
import type {
  Lesson,
  Tutorial,
  UserLessonProgress,
  UserTutorialProgress,
} from '../types/database';
import { PiMascot } from './mascot/PiMascot';

interface TutorialsViewProps {
  tutorials: Tutorial[];
  tutorialProgress: Record<string, UserTutorialProgress>;
  activeCourseId?: string | null;
  lessons?: Lesson[];
  lessonProgress?: Record<string, UserLessonProgress>;
  onOpenVideo: (tutorial: Tutorial) => void;
}

const CATEGORIES = ['Alle', 'Terme', 'Gleichungen', 'Funktionen', 'Geometrie', 'Analysis', 'Stochastik'];

function formatDurationLabel(duration: string, lang: 'de' | 'en' | 'ru'): string {
  const clean = (duration || '0:00').trim().replace(/^0(\d:)/, '$1');
  if (lang === 'en') return `${clean} min`;
  if (lang === 'ru') return `${clean} мин`;
  return `${clean} Min.`;
}

function HeroChalkboardSVG({ formula }: { formula?: string }) {
  return (
    <svg viewBox="0 0 360 184" className="absolute inset-0 w-full h-full">
      {/* Subtle chalkboard vignette */}
      <defs>
        <radialGradient id="tutChalkBg" cx="45%" cy="42%" r="72%">
          <stop offset="0%" stopColor="#26262a" />
          <stop offset="100%" stopColor="#141417" />
        </radialGradient>
      </defs>
      <rect width="360" height="184" fill="url(#tutChalkBg)" />

      {/* Crisp chalk triangle with height h_a, right-angle mark, and base g */}
      <polygon
        points="38,144 106,36 188,144"
        fill="none"
        stroke="#e4e4e7"
        strokeWidth="2.2"
        strokeLinejoin="round"
        opacity="0.88"
      />
      <line
        x1="106"
        y1="36"
        x2="106"
        y2="144"
        stroke="#d4d4d8"
        strokeWidth="1.6"
        strokeDasharray="4 4"
        opacity="0.85"
      />
      <polyline
        points="106,130 120,130 120,144"
        fill="none"
        stroke="#d4d4d8"
        strokeWidth="1.5"
        opacity="0.85"
      />
      <circle cx="113" cy="137" r="1.4" fill="#e4e4e7" opacity="0.85" />

      <text
        x="114"
        y="94"
        fill="#e4e4e7"
        fontFamily="Inter, system-ui, sans-serif"
        fontSize="14"
        fontStyle="italic"
        opacity="0.9"
      >
        hₐ
      </text>
      <text
        x="112"
        y="164"
        textAnchor="middle"
        fill="#e4e4e7"
        fontFamily="Inter, system-ui, sans-serif"
        fontSize="14"
        fontStyle="italic"
        opacity="0.9"
      >
        g
      </text>

      {/* Formula top-right */}
      <text
        x="262"
        y="58"
        textAnchor="middle"
        fill="#f4f4f5"
        fontFamily="Inter, system-ui, sans-serif"
        fontSize="16"
        fontWeight="500"
        opacity="0.9"
      >
        {formula || 'A = ½ · g · h'}
      </text>
    </svg>
  );
}

function MiniThumbnailSVG({ type }: { type: string }) {
  switch (type) {
    case 'terms':
      return (
        <svg viewBox="0 0 116 68" className="w-full h-full">
          <rect width="116" height="68" fill="#1b1b1f" />
          <text
            x="58"
            y="36"
            textAnchor="middle"
            fill="#e4e4e7"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="12.5"
            fontWeight="600"
            opacity="0.85"
          >
            3x + 5x
          </text>
          <line
            x1="24"
            y1="47"
            x2="92"
            y2="47"
            stroke="#52525b"
            strokeWidth="1.4"
            strokeDasharray="3 3"
          />
        </svg>
      );
    case 'linear':
      return (
        <svg viewBox="0 0 116 68" className="w-full h-full">
          <rect width="116" height="68" fill="#1b1b1f" />
          <text
            x="58"
            y="24"
            textAnchor="middle"
            fill="#a1a1aa"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="9.5"
          >
            2x + 4 = 10
          </text>
          <text
            x="58"
            y="43"
            textAnchor="middle"
            fill="#e4e4e7"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="12"
            fontWeight="600"
            opacity="0.85"
          >
            x = 3
          </text>
        </svg>
      );
    case 'graph':
      return (
        <svg viewBox="0 0 116 68" className="w-full h-full">
          <rect width="116" height="68" fill="#1b1b1f" />
          <line x1="16" y1="54" x2="100" y2="54" stroke="#52525b" strokeWidth="1.1" />
          <line x1="28" y1="10" x2="28" y2="58" stroke="#52525b" strokeWidth="1.1" />
          <line
            x1="22"
            y1="56"
            x2="92"
            y2="14"
            stroke="#e4e4e7"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.85"
          />
        </svg>
      );
    case 'binom':
      return (
        <svg viewBox="0 0 116 68" className="w-full h-full">
          <rect width="116" height="68" fill="#1b1b1f" />
          <rect
            x="32"
            y="12"
            width="52"
            height="44"
            rx="3"
            fill="none"
            stroke="#71717a"
            strokeWidth="1.3"
          />
          <line x1="62" y1="12" x2="62" y2="56" stroke="#52525b" strokeWidth="1" />
          <line x1="32" y1="38" x2="84" y2="38" stroke="#52525b" strokeWidth="1" />
          <text x="47" y="29" textAnchor="middle" fill="#e4e4e7" fontSize="10">
            a²
          </text>
          <text x="73" y="50" textAnchor="middle" fill="#a1a1aa" fontSize="9">
            b²
          </text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 116 68" className="w-full h-full">
          <rect width="116" height="68" fill="#1b1b1f" />
          <polygon
            points="18,54 44,14 82,54"
            fill="none"
            stroke="#d4d4d8"
            strokeWidth="1.6"
            strokeLinejoin="round"
            opacity="0.82"
          />
          <line
            x1="44"
            y1="14"
            x2="44"
            y2="54"
            stroke="#a1a1aa"
            strokeWidth="1.1"
            strokeDasharray="2.5 2.5"
          />
          <text x="90" y="24" textAnchor="middle" fill="#d4d4d8" fontSize="8" opacity="0.78">
            A = ½·g·h
          </text>
        </svg>
      );
  }
}

export const TutorialsView: React.FC<TutorialsViewProps> = ({
  tutorials,
  tutorialProgress,
  activeCourseId = null,
  lessons = [],
  lessonProgress = {},
  onOpenVideo,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Alle');
  const [showAllVideos, setShowAllVideos] = useState(false);
  const { lang, t: tr } = useI18n();

  const currentLesson = useMemo(
    () => lessons.find((l) => lessonProgress[l.id]?.status !== 'completed') || lessons[0] || null,
    [lessons, lessonProgress]
  );

  const heroItem = useMemo<{
    tutorial: Tutorial;
    mode: 'continue' | 'suggestion';
  } | null>(() => {
    if (tutorials.length === 0) return null;

    // 1. Check if there is an actual in-progress video from the backend to continue watching
    const inProgressList = tutorials
      .filter((t) => {
        const prog = tutorialProgress[t.id];
        if (!prog) return false;
        const pct = prog.progress_percent ?? 0;
        return prog.status === 'in_progress' || (pct > 0 && pct < 100);
      })
      .sort((a, b) => {
        const aTime = tutorialProgress[a.id]?.updated_at
          ? Date.parse(tutorialProgress[a.id].updated_at!)
          : 0;
        const bTime = tutorialProgress[b.id]?.updated_at
          ? Date.parse(tutorialProgress[b.id].updated_at!)
          : 0;
        return bTime - aTime;
      });

    if (inProgressList.length > 0) {
      return { tutorial: inProgressList[0], mode: 'continue' };
    }

    // 2. Otherwise pick a real backend suggestion tailored to the user's current lesson / course
    const isUnwatched = (t: Tutorial) => {
      const prog = tutorialProgress[t.id];
      return !prog || (prog.status !== 'completed' && (prog.progress_percent ?? 0) === 0);
    };

    if (currentLesson?.related_tutorial_id) {
      const linked = tutorials.find((t) => t.id === currentLesson.related_tutorial_id);
      if (linked && isUnwatched(linked)) {
        return { tutorial: linked, mode: 'suggestion' };
      }
    }

    const unwatched = tutorials.filter(isUnwatched);

    if (activeCourseId) {
      const courseMatches = unwatched.filter((t) => t.course_id === activeCourseId);
      const bestCourseMatch =
        courseMatches.find((t) => t.is_featured) ||
        courseMatches.find((t) => Boolean(t.video_url)) ||
        courseMatches[0];
      if (bestCourseMatch) {
        return { tutorial: bestCourseMatch, mode: 'suggestion' };
      }
    }

    const bestGeneral =
      unwatched.find((t) => t.is_featured) ||
      unwatched.find((t) => Boolean(t.video_url)) ||
      unwatched[0] ||
      tutorials.find((t) => t.is_featured) ||
      tutorials[0];

    return bestGeneral ? { tutorial: bestGeneral, mode: 'suggestion' } : null;
  }, [tutorials, tutorialProgress, activeCourseId, currentLesson]);

  const featured = heroItem?.tutorial ?? null;
  const isContinueWatching = heroItem?.mode === 'continue';

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = tutorials.filter((t) => {
      const matchesCat = activeCategory === 'Alle' || t.category === activeCategory;
      const matchesQuery =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.subtitle.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
    if (!activeCourseId) return list;
    return [...list].sort((a, b) => {
      const aMatch = a.course_id === activeCourseId ? 0 : 1;
      const bMatch = b.course_id === activeCourseId ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [tutorials, activeCategory, searchQuery, activeCourseId]);

  const featuredProgress = featured
    ? tutorialProgress[featured.id]?.progress_percent ?? 0
    : 0;

  const activeSectionNumber = currentLesson?.section_index ?? null;
  const sectionHeaderText =
    activeCategory !== 'Alle'
      ? lang === 'en'
        ? `ALL VIDEOS · ${CATEGORY_LABELS[lang][activeCategory] || activeCategory}`
        : lang === 'ru'
        ? `ВСЕ ВИДЕО · ${CATEGORY_LABELS[lang][activeCategory] || activeCategory}`
        : `ALLE VIDEOS ZU ${CATEGORY_LABELS[lang][activeCategory] || activeCategory}`
      : activeSectionNumber
      ? lang === 'en'
        ? `ALL VIDEOS FOR SECTION ${activeSectionNumber}`
        : lang === 'ru'
        ? `ВСЕ ВИДЕО К РАЗДЕЛУ ${activeSectionNumber}`
        : `ALLE VIDEOS ZU ABSCHNITT ${activeSectionNumber}`
      : tr.tutCurrentSection;

  const heroSectionLabel = isContinueWatching
    ? tr.tutContinue
    : lang === 'en'
    ? 'MATCHED TO YOUR LESSON'
    : lang === 'ru'
    ? 'ПОДХОДИТ К ТВОЕМУ УРОКУ'
    : 'PASSEND ZU DEINER LEKTION';

  const watchedPercentLabel =
    lang === 'en'
      ? `${featuredProgress}% watched`
      : lang === 'ru'
      ? `${featuredProgress}% просмотрено`
      : `${featuredProgress}% angeschaut`;

  const visibleList = showAllVideos || searchQuery.trim() || activeCategory !== 'Alle'
    ? filtered
    : filtered.slice(0, 6);

  return (
    <div className="animate-view-enter flex-1 overflow-y-auto no-scrollbar px-5 pt-2.5 pb-32 space-y-4 max-w-[740px] mx-auto w-full">
      {/* Compact Header (no extra top whitespace) */}
      <div>
        <h1 className="text-[26px] font-bold tracking-tight text-[#fafafa] leading-tight">
          {tr.tutTitle}
        </h1>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#71717a"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            lang === 'en'
              ? 'Search topics or videos...'
              : lang === 'ru'
              ? 'Поиск тем или видео...'
              : 'Suche nach Themen oder Videos...'
          }
          className="w-full rounded-xl border border-[#27272a] bg-[#141416] pl-10 pr-9 py-2.5 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b] transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[#71717a] hover:text-[#fafafa] cursor-pointer"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {CATEGORIES.map((cat) => {
          const isActive = cat === activeCategory;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={
                isActive
                  ? 'keep-dark-btn shrink-0 rounded-full bg-[#fafafa] text-[#09090b] px-3.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer'
                  : 'shrink-0 rounded-full border border-[#27272a] bg-[#141416] hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] px-3.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer'
              }
            >
              {CATEGORY_LABELS[lang][cat] || cat}
            </button>
          );
        })}
      </div>

      {/* Hero Section: Matched to your lesson */}
      {featured && (
        <div className="space-y-2.5 pt-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
            {heroSectionLabel}
          </p>

          <div
            onClick={() => onOpenVideo(featured)}
            className="rounded-[20px] border border-[#27272a] bg-[#141416] overflow-hidden transition-colors hover:border-[#3f3f46] cursor-pointer group"
          >
            <div className="relative h-[182px] w-full bg-[#18181c] border-b border-[#27272a]/80 overflow-hidden flex items-center justify-center">
              {featured.thumbnail_url ? (
                <img
                  src={featured.thumbnail_url}
                  alt={featured.title}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <>
                  <HeroChalkboardSVG formula={featured.formula} />
                  {/* Expressive Pi mascot on chalkboard bottom-right */}
                  <div className="pointer-events-none absolute right-6 bottom-3 w-16 h-16 text-[#fafafa] opacity-95 drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
                    <PiMascot state="happy" theme="currentColor" size={64} />
                  </div>
                </>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#09090b]/40 via-transparent to-transparent" />

              {/* Centered circular white play button */}
              <div className="keep-dark-btn relative z-10 w-12 h-12 rounded-full bg-[#fafafa] text-[#09090b] flex items-center justify-center play-pill-shadow group-hover:scale-105 transition-transform">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="ml-0.5"
                >
                  <polygon points="6 4 20 12 6 20 6 4" />
                </svg>
              </div>

              {/* Duration badge bottom-right */}
              <span className="keep-dark-badge absolute bottom-2.5 right-2.5 z-10 rounded-md bg-[#09090b]/85 border border-[#27272a]/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#fafafa]">
                {formatDurationLabel(featured.duration, lang)}
              </span>
            </div>

            <div className="p-4 space-y-3">
              <div>
                <h2 className="text-[16px] font-bold tracking-tight text-[#fafafa] leading-snug">
                  {featured.title}
                </h2>
                <p className="text-[12.5px] text-[#a1a1aa] mt-0.5 line-clamp-1">
                  {featured.subtitle} · {CATEGORY_LABELS[lang][featured.category] || featured.category}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-1.5 rounded-full bg-[#27272a] overflow-hidden">
                  <div
                    className="progress-bar-fill h-full rounded-full bg-[#fafafa] transition-all"
                    style={{ width: `${Math.max(0, Math.min(100, featuredProgress))}%` }}
                  />
                </div>
                <span className="text-[11.5px] font-medium tabular-nums text-[#a1a1aa] shrink-0">
                  {watchedPercentLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video List Section Header */}
      <div className="flex items-center justify-between gap-2 pt-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa] truncate">
          {sectionHeaderText}
        </span>
        {(filtered.length > visibleList.length || activeCategory !== 'Alle' || searchQuery) && (
          <button
            type="button"
            onClick={() => {
              setActiveCategory('Alle');
              setSearchQuery('');
              setShowAllVideos(true);
            }}
            className="shrink-0 inline-flex items-center gap-1 text-[12px] font-medium text-[#d4d4d8] hover:text-[#fafafa] transition-colors cursor-pointer"
          >
            <span>
              {lang === 'en' ? 'Show all' : lang === 'ru' ? 'Показать все' : 'Alle anzeigen'}
            </span>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </button>
        )}
      </div>

      {/* Video List */}
      <div className="space-y-3">
        {visibleList.length === 0 ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-6 text-center">
            <p className="text-sm font-medium text-[#fafafa]">{tr.tutEmptyTitle}</p>
            <p className="text-xs text-[#a1a1aa] mt-1">{tr.tutEmptySub}</p>
          </div>
        ) : (
          visibleList.map((t, idx) => {
            const prog = tutorialProgress[t.id];
            const progressPct = prog?.progress_percent ?? 0;
            const status = prog?.status ?? 'new';

            return (
              <div
                key={t.id}
                onClick={() => onOpenVideo(t)}
                className="group rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] hover:bg-[#18181b] p-3 flex items-center gap-3.5 transition-all cursor-pointer"
              >
                {/* Left 16:9 Thumbnail with centered white Play circle + duration badge */}
                <div className="relative w-[114px] h-[68px] rounded-xl border border-[#27272a]/90 bg-[#1a1a1e] shrink-0 overflow-hidden flex items-center justify-center">
                  {t.thumbnail_url ? (
                    <img
                      src={t.thumbnail_url}
                      alt={t.title}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 w-full h-full">
                      <MiniThumbnailSVG type={t.thumb_type} />
                    </div>
                  )}

                  <div className="absolute inset-0 bg-black/15 group-hover:bg-black/5 transition-colors" />

                  <div className="keep-dark-btn relative z-10 w-7 h-7 rounded-full bg-[#fafafa] text-[#09090b] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="ml-0.5"
                    >
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                  </div>

                  <span className="keep-dark-badge absolute bottom-1 right-1 z-10 rounded bg-[#09090b]/90 px-1.5 py-0.5 text-[9.5px] font-semibold tabular-nums text-[#fafafa]">
                    {formatDurationLabel(t.duration, lang)}
                  </span>

                  {progressPct > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#27272a]">
                      <div
                        className="progress-bar-fill h-full bg-[#fafafa]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* Right Text Block */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-[14px] font-bold text-[#fafafa] leading-snug truncate">
                    {idx + 1}. {t.title}
                  </h3>
                  <p className="text-[12px] text-[#a1a1aa] mt-0.5 line-clamp-2 leading-snug">
                    {t.subtitle}
                  </p>

                  <div className="mt-1.5 flex items-center gap-2">
                    {status === 'completed' ? (
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#a1a1aa]">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="#a1a1aa"
                          className="shrink-0"
                        >
                          <circle cx="12" cy="12" r="10" fill="#52525b" />
                          <polyline
                            points="8.5 12.5 11 15 16 9.5"
                            fill="none"
                            stroke="#09090b"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        {tr.tutWatched}
                      </span>
                    ) : status === 'in_progress' ? (
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#d4d4d8] tabular-nums">
                        <span className="status-dot-accent w-1.5 h-1.5 rounded-full bg-[#fafafa]" />
                        {progressPct}%
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-[#71717a]">
                        {CATEGORY_LABELS[lang][t.category] || t.category}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
