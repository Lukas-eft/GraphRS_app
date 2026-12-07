import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import type { Course } from '../types/database';

interface TopAppBarProps {
  courses: Course[];
  activeCourse: Course | null;
  streakDays: number;
  streakActive?: boolean;
  onSelectCourse: (course: Course) => void;
  onOpenAddCourse: () => void;
  onStreakClick: () => void;
}

export const TopAppBar: React.FC<TopAppBarProps> = ({
  courses,
  activeCourse,
  streakDays,
  streakActive = false,
  onSelectCourse,
  onOpenAddCourse,
  onStreakClick,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { t } = useI18n();

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const currentLabel = activeCourse?.title || 'Mathematik I.';
  const isCustomActive = activeCourse ? !activeCourse.is_default : false;

  return (
    <div className="relative z-20 flex items-center justify-between px-5 pt-4 pb-3 min-h-[54px] shrink-0">
      {/* Course Dropdown Pill */}
      <div ref={wrapperRef} className="relative">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-3 py-1.5 text-[12.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
        >
          <span
            className={
              isCustomActive ? 'text-[12px] font-semibold truncate max-w-[145px]' : 'truncate max-w-[145px]'
            }
          >
            {currentLabel}
          </span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#a1a1aa"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`shrink-0 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        {menuOpen && (
          <div className="absolute left-0 mt-1.5 w-44 rounded-xl border border-[#27272a] bg-[#141416] p-1 shadow-2xl z-40">
            <div className="space-y-0.5">
              {courses.map((course) => {
                const isSelected = course.id === activeCourse?.id;
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => {
                      onSelectCourse(course);
                      setMenuOpen(false);
                    }}
                    className={
                      isSelected
                        ? 'w-full text-left px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium text-[#fafafa] bg-[#27272a]/70 flex items-center justify-between gap-2 cursor-pointer'
                        : 'w-full text-left px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b] flex items-center justify-between gap-2 cursor-pointer'
                    }
                  >
                    <span className="truncate">{course.title}</span>
                    {isSelected && (
                      <svg
                        className="shrink-0 text-[#fafafa]"
                        xmlns="http://www.w3.org/2000/svg"
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen(false);
                onOpenAddCourse();
              }}
              className="mt-0.5 w-full text-left px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>{t.topAddCourse}</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0"
              >
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* Streak Only (always right-aligned, glows red-orange when active today) */}
      <button
        type="button"
        onClick={onStreakClick}
        className={`ml-auto flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition-all cursor-pointer ${
          streakActive
            ? 'streak-pill-active'
            : 'border-transparent hover:bg-[#18181b]'
        }`}
        title={`${streakDays} ${streakDays === 1 ? t.ligaDay : t.ligaDays} ${t.topStreakSuffix}`}
      >
        {streakActive ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="19"
            height="19"
            viewBox="0 0 24 24"
            className="streak-flame-active shrink-0"
          >
            <defs>
              <linearGradient id="topStreakFlameGrad" x1="12" y1="22" x2="12" y2="2" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#dc2626" />
                <stop offset="52%" stopColor="#f97316" />
                <stop offset="100%" stopColor="#fbbf24" />
              </linearGradient>
            </defs>
            <path
              d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
              fill="url(#topStreakFlameGrad)"
              stroke="#fb923c"
              strokeWidth="0.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M12 20a3 3 0 0 0 3-3c0-1.4-.9-2.4-2-3.5-.3 1.1-.8 1.9-1.8 2.2A2 2 0 0 0 9 17a3 3 0 0 0 3 3z"
              fill="#fef08a"
              opacity="0.88"
            />
          </svg>
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-[#71717a] shrink-0"
          >
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
          </svg>
        )}
        <span
          className={`text-[15px] font-bold ${
            streakActive ? 'streak-count-active' : 'text-[#a1a1aa]'
          }`}
        >
          {streakDays}
        </span>
      </button>
    </div>
  );
};
