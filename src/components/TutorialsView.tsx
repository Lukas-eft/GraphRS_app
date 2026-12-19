import React, { useMemo, useState } from 'react';
import { CATEGORY_LABELS, useI18n } from '../lib/i18n';
import type {
  Lesson,
  Tutorial,
  UserLessonProgress,
  UserTutorialProgress,
} from '../types/database';

interface TutorialsViewProps {
  tutorials: Tutorial[];
  tutorialProgress: Record<string, UserTutorialProgress>;
  activeCourseId?: string | null;
  lessons?: Lesson[];
  lessonProgress?: Record<string, UserLessonProgress>;
  onOpenVideo: (tutorial: Tutorial) => void;
}

const CATEGORIES = ['Alle', 'Terme', 'Gleichungen', 'Funktionen', 'Geometrie', 'Analysis', 'Stochastik'];

function MiniThumbnailSVG({ type }: { type: string }) {
  switch (type) {
    case 'terms':
      return (
        <svg viewBox="0 0 112 68" className="w-full h-full">
          <text
            x="56"
            y="38"
            textAnchor="middle"
            fill="currentColor"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="13"
            fontWeight="600"
            className="text-[#fafafa]"
          >
            3x + 5x
          </text>
          <line
            x1="22"
            y1="48"
            x2="90"
            y2="48"
            stroke="#3f3f46"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        </svg>
      );
    case 'linear':
      return (
        <svg viewBox="0 0 112 68" className="w-full h-full">
          <text
            x="56"
            y="25"
            textAnchor="middle"
            fill="#a1a1aa"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="10"
          >
            2x + 4 = 10
          </text>
          <text
            x="48"
            y="42"
            textAnchor="middle"
            fill="currentColor"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="12.5"
            fontWeight="600"
            className="text-[#fafafa]"
          >
            x = 3
          </text>
        </svg>
      );
    case 'graph':
      return (
        <svg viewBox="0 0 112 68" className="w-full h-full">
          <line x1="18" y1="54" x2="96" y2="54" stroke="#3f3f46" strokeWidth="1" />
          <line x1="28" y1="12" x2="28" y2="58" stroke="#3f3f46" strokeWidth="1" />
          <line
            x1="22"
            y1="56"
            x2="88"
            y2="16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="text-[#fafafa]"
          />
          <circle cx="55" cy="36" r="2.8" fill="currentColor" className="text-[#fafafa]" />
        </svg>
      );
    case 'binom':
      return (
        <svg viewBox="0 0 112 68" className="w-full h-full">
          <rect
            x="34"
            y="14"
            width="44"
            height="40"
            rx="3"
            fill="none"
            stroke="#52525b"
            strokeWidth="1.2"
          />
          <line x1="60" y1="14" x2="60" y2="54" stroke="#3f3f46" strokeWidth="1" />
          <line x1="34" y1="38" x2="78" y2="38" stroke="#3f3f46" strokeWidth="1" />
          <text
            x="47"
            y="29"
            textAnchor="middle"
            fill="currentColor"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="10"
            className="text-[#fafafa]"
          >
            a²
          </text>
          <text
            x="69"
            y="49"
            textAnchor="middle"
            fill="#a1a1aa"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="9"
          >
            b²
          </text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 112 68" className="w-full h-full">
          <line
            x1="20"
            y1="52"
            x2="92"
            y2="16"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="text-[#fafafa]"
          />
          <polyline
            points="38,43 74,43 74,25"
            fill="none"
            stroke="#a1a1aa"
            strokeWidth="1.2"
            strokeDasharray="2.5 2.5"
          />
          <text
            x="56"
            y="54"
            textAnchor="middle"
            fill="#71717a"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="8.5"
          >
            Δx
          </text>
          <text
            x="84"
            y="37"
            textAnchor="middle"
            fill="#a1a1aa"
            fontFamily="Inter, system-ui, sans-serif"
            fontSize="8.5"
          >
            Δy
          </text>
        </svg>
      );
  }
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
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
  const { lang, t: tr } = useI18n();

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

    const currentLesson =
      lessons.find((l) => lessonProgress[l.id]?.status !== 'completed') || lessons[0] || null;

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
  }, [tutorials, tutorialProgress, activeCourseId, lessons, lessonProgress]);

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
  const featuredElapsed = featured
    ? formatSeconds((featured.duration_seconds * featuredProgress) / 100)
    : '0:00';
  const totalPlaylistMinutes = useMemo(
    () => Math.max(1, Math.round(tutorials.reduce((sum, t) => sum + (t.duration_seconds || 0), 0) / 60)),
    [tutorials]
  );

  return (
    <div className="animate-view-enter flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-32 space-y-5 max-w-[740px] mx-auto w-full">
      {/* Header */}
      <div className="pt-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {tr.tutEyebrow}
        </p>
        <h1 className="text-[28px] font-bold tracking-tight text-[#fafafa] leading-tight mt-1">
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
          placeholder={tr.tutSearch}
          className="w-full rounded-xl border border-[#27272a] bg-[#141416] pl-10 pr-4 py-2.5 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b] transition-colors"
        />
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
                  ? 'keep-dark-btn shrink-0 rounded-full bg-[#fafafa] text-[#18181b] px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer'
                  : 'shrink-0 rounded-full border border-[#27272a] bg-[#141416] hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer'
              }
            >
              {CATEGORY_LABELS[lang][cat] || cat}
            </button>
          );
        })}
      </div>

      {/* Featured / Continue Watching Card */}
      {featured && (
        <div
          onClick={() => onOpenVideo(featured)}
          className="rounded-[22px] border border-[#27272a] bg-[#141416] overflow-hidden transition-colors hover:border-[#3f3f46] cursor-pointer group"
        >
          <div className="relative h-[168px] w-full bg-[#111113] math-grid border-b border-[#27272a] overflow-hidden flex items-center justify-center">
            {featured.thumbnail_url ? (
              <img
                src={featured.thumbnail_url}
                alt={featured.title}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <svg viewBox="0 0 340 168" className="absolute inset-0 w-full h-full opacity-80">
                <line x1="40" y1="138" x2="310" y2="138" stroke="#3f3f46" strokeWidth="1.2" />
                <line x1="72" y1="22" x2="72" y2="152" stroke="#3f3f46" strokeWidth="1.2" />
                <polyline points="305,134 311,138 305,142" fill="none" stroke="#52525b" strokeWidth="1.2" />
                <polyline points="68,27 72,21 76,27" fill="none" stroke="#52525b" strokeWidth="1.2" />
                <line
                  x1="56"
                  y1="148"
                  x2="270"
                  y2="34"
                  stroke="#fafafa"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.65"
                  className="svg-accent-stroke"
                />
                <circle cx="110" cy="119" r="3.5" fill="#09090b" stroke="#fafafa" strokeWidth="1.8" className="svg-accent-stroke" />
                <circle cx="162" cy="91" r="3.5" fill="#09090b" stroke="#fafafa" strokeWidth="1.8" className="svg-accent-stroke" />
                <circle cx="214" cy="64" r="4" fill="#fafafa" className="svg-accent-fill" />
                <line x1="214" y1="64" x2="214" y2="138" stroke="#71717a" strokeWidth="1" strokeDasharray="3 3" />
                <line x1="72" y1="64" x2="214" y2="64" stroke="#71717a" strokeWidth="1" strokeDasharray="3 3" />
                <text x="220" y="124" fill="#a1a1aa" fontFamily="Inter, system-ui, sans-serif" fontSize="11">
                  {featured.formula}
                </text>
              </svg>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-[#141416] via-black/15 to-[#09090b]/45" />

            <span className="keep-dark-badge absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full border border-[#3f3f46] bg-[#09090b]/85 backdrop-blur-sm px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#fafafa]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#fafafa]" />
              {isContinueWatching ? tr.tutContinue : tr.tutSuggestion}
            </span>

            <div className="keep-dark-btn relative z-10 w-14 h-14 rounded-full bg-[#fafafa] text-[#18181b] flex items-center justify-center play-pill-shadow group-hover:scale-105 transition-transform">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="ml-0.5"
              >
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11.5px] font-medium text-[#a1a1aa]">
                  {featured.category} · {featured.duration}
                </p>
                <h2 className="text-[18px] font-bold tracking-tight text-[#fafafa] mt-0.5">
                  {featured.title}
                </h2>
              </div>
              <div className="w-9 h-9 rounded-xl border border-[#27272a] bg-[#1e1e22] flex items-center justify-center shrink-0 text-[#fafafa]">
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
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </div>
            </div>

            {isContinueWatching && (
              <div className="flex items-center gap-3">
                <div className="flex-1 h-1.5 rounded-full bg-[#27272a] overflow-hidden">
                  <div
                    className="progress-bar-fill h-full rounded-full bg-[#fafafa] transition-all"
                    style={{ width: `${featuredProgress}%` }}
                  />
                </div>
                <span className="font-sans text-[11px] font-medium tabular-nums text-[#a1a1aa] shrink-0">
                  {featuredElapsed} / {featured.duration.replace(/^0/, '')}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Section Header */}
      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {tr.tutCurrentSection}
        </span>
      </div>

      {/* Video List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-6 text-center">
            <p className="text-sm font-medium text-[#fafafa]">{tr.tutEmptyTitle}</p>
            <p className="text-xs text-[#a1a1aa] mt-1">
              {tr.tutEmptySub}
            </p>
          </div>
        ) : (
          filtered.map((t) => {
            const prog = tutorialProgress[t.id];
            const progressPct = prog?.progress_percent ?? 0;
            const status = prog?.status ?? 'new';

            return (
              <div
                key={t.id}
                onClick={() => onOpenVideo(t)}
                className="group rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] hover:bg-[#18181b] p-3 flex items-center gap-3.5 transition-all cursor-pointer"
              >
                <div className="relative w-[104px] h-[66px] rounded-xl border border-[#27272a] bg-[#0e0e10] math-grid shrink-0 overflow-hidden flex items-center justify-center">
                  {t.thumbnail_url ? (
                    <img
                      src={t.thumbnail_url}
                      alt={t.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <MiniThumbnailSVG type={t.thumb_type} />
                  )}
                  <div className="absolute inset-0 bg-black/15 group-hover:bg-black/0 transition-colors" />
                  <span className="keep-dark-badge absolute bottom-1 right-1 rounded bg-[#09090b]/90 border border-[#27272a] px-1.5 py-0.5 font-sans text-[9.5px] font-medium tabular-nums text-[#e4e4e7]">
                    {t.duration}
                  </span>
                  {progressPct > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#27272a]">
                      <div className="progress-bar-fill h-full bg-[#fafafa]" style={{ width: `${progressPct}%` }} />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                      {t.unit_label}
                    </span>
                    {status === 'completed' ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#a1a1aa]">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-[#fafafa]"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        {tr.tutWatched}
                      </span>
                    ) : status === 'in_progress' ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#fafafa]">
                        <span className="status-dot-accent w-1.5 h-1.5 rounded-full bg-[#fafafa]" />
                        {progressPct}%
                      </span>
                    ) : (
                      <span className="rounded border border-[#27272a] bg-[#18181b] px-1.5 py-0.5 text-[10px] font-medium text-[#a1a1aa]">
                        {tr.tutNew}
                      </span>
                    )}
                  </div>
                  <h3 className="text-[14px] font-semibold text-[#fafafa] truncate mt-0.5">
                    {t.title}
                  </h3>
                  <p className="text-[12px] text-[#a1a1aa] truncate mt-0.5">{t.subtitle}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Kompakt-Playlist Card */}
      {tutorials.length > 0 && (
        <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 flex items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
              {tr.tutPlaylistEyebrow}
            </p>
            <p className="text-[14px] font-semibold text-[#fafafa]">{tr.tutPlaylistTitle}</p>
            <p className="text-[12px] text-[#a1a1aa]">
              {tr.tutPlaylistMetaPrefix} {tutorials.length} {tr.tutPlaylistMetaMid} {totalPlaylistMinutes} {tr.tutPlaylistMin}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenVideo(tutorials[0])}
            className="keep-dark-btn shrink-0 rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
          >
            {tr.tutPlaylistStart}
          </button>
        </div>
      )}
    </div>
  );
};
