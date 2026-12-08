import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import type { Course } from '../types/database';

interface TopAppBarProps {
  courses: Course[];
  activeCourse: Course | null;
  currentUserId?: string | null;
  streakDays: number;
  streakActive?: boolean;
  onSelectCourse: (course: Course) => void;
  onRequestLeaveCourse?: (course: Course) => void;
  onOpenAddCourse: () => void;
  onStreakClick: () => void;
}

export const TopAppBar: React.FC<TopAppBarProps> = ({
  courses,
  activeCourse,
  currentUserId = null,
  streakDays,
  streakActive = false,
  onSelectCourse,
  onRequestLeaveCourse,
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
          <div className="absolute left-0 mt-1.5 w-56 rounded-xl border border-[#27272a] bg-[#141416] p-1 shadow-2xl z-40">
            <div className="space-y-0.5">
              {courses.map((course) => {
                const isSelected = course.id === activeCourse?.id;
                const isRemovableEnrollment =
                  Boolean(course.is_teacher_course || course.enrolled_via_user_courses) &&
                  !course.is_default &&
                  course.created_by !== currentUserId;
                const canLeaveCourse =
                  Boolean(onRequestLeaveCourse) &&
                  isRemovableEnrollment &&
                  course.can_leave !== false;
                const isLeaveLocked = isRemovableEnrollment && course.can_leave === false;
                return (
                  <div key={course.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCourse(course);
                        setMenuOpen(false);
                      }}
                      className={
                        isSelected
                          ? 'flex-1 min-w-0 text-left px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium text-[#fafafa] bg-[#27272a]/70 flex items-center justify-between gap-2 cursor-pointer'
                          : 'flex-1 min-w-0 text-left px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b] flex items-center justify-between gap-2 cursor-pointer'
                      }
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="truncate">{course.title}</span>
                        {course.is_teacher_course && (
                          <span className="shrink-0 rounded border border-[#27272a] bg-[#0e0e10] px-1 py-0 text-[9px] font-mono font-semibold text-[#a1a1aa]">
                            {course.code || t.topTeacherTag}
                          </span>
                        )}
                      </div>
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
                    {canLeaveCourse && (
                      <button
                        type="button"
                        aria-label={t.topLeaveCourseAria}
                        title={t.topLeaveCourseAria}
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuOpen(false);
                          onRequestLeaveCourse?.(course);
                        }}
                        className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-[#71717a] hover:text-[#dc2626] hover:bg-[#dc2626]/10 transition-colors cursor-pointer"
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
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                          <polyline points="16 17 21 12 16 7" />
                          <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                      </button>
                    )}
                    {isLeaveLocked && (
                      <span
                        title={t.topLeaveCourseLockedTitle}
                        aria-label={t.topLeaveCourseLockedTitle}
                        className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-[#52525b]"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12.5"
                          height="12.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      </span>
                    )}
                  </div>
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

      {/* Streak Only (always right-aligned, red flame SVG when active today) */}
      <button
        type="button"
        onClick={onStreakClick}
        className="ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 hover:bg-[#18181b] transition-colors cursor-pointer"
        title={`${streakDays} ${streakDays === 1 ? t.ligaDay : t.ligaDays} ${t.topStreakSuffix}`}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill={streakActive ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 ${streakActive ? 'streak-flame-active' : 'text-[#fafafa]'}`}
        >
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
        </svg>
        <span className="text-[15px] font-semibold text-[#fafafa]">{streakDays}</span>
      </button>
    </div>
  );
};
