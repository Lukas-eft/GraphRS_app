import React, { useEffect, useState } from 'react';
import { fetchAdminCatalog, fetchAdminTeacherRequests } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import type { Course, Lesson, Tutorial } from '../../types/database';
import { AdminCourseMembers } from './AdminCourseMembers';
import { AdminLessonEditor } from './AdminLessonEditor';
import { AdminTeacherRequests } from './AdminTeacherRequests';
import { AdminUsersManager } from './AdminUsersManager';
import { AdminVideoManager } from './AdminVideoManager';

interface AdminPanelViewProps {
  currentUserId: string;
  compact?: boolean;
  onBack: () => void;
  onPreviewLesson: (lesson: Lesson) => void;
  onPreviewTutorial: (tutorial: Tutorial) => void;
  onCatalogSynced: () => Promise<void>;
  onPendingTeacherCountChange?: (count: number) => void;
  onShowToast: (msg: string) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  currentUserId,
  compact = false,
  onBack,
  onPreviewLesson,
  onPreviewTutorial,
  onCatalogSynced,
  onPendingTeacherCountChange,
  onShowToast,
}) => {
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<'lessons' | 'videos' | 'members' | 'users' | 'teachers'>('lessons');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tutorials, setTutorials] = useState<Tutorial[]>([]);
  const [pendingTeacherCount, setPendingTeacherCount] = useState(0);

  const reloadCatalog = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [data, reqs] = await Promise.all([
        fetchAdminCatalog(),
        fetchAdminTeacherRequests().catch(() => []),
      ]);
      setCourses(data.courses);
      setLessons(data.lessons);
      setTutorials(data.tutorials);
      const pending = reqs.filter((r) => r.status === 'pending').length;
      setPendingTeacherCount(pending);
      onPendingTeacherCountChange?.(pending);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Admin-Katalog konnte nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reloadCatalog();
  }, []);

  const tabIdx =
    tab === 'lessons' ? 0 : tab === 'videos' ? 1 : tab === 'members' ? 2 : tab === 'users' ? 3 : 4;

  return (
    <div className="animate-view-enter flex-1 flex flex-col min-h-0 overflow-hidden bg-[#09090b]">
      {/* Clean Header matching SettingsView & ProfilView */}
      <div className="shrink-0 px-5 pt-4 pb-3.5 border-b border-[#27272a] bg-[#09090b] space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span>{t.admBackToProfile}</span>
        </button>

        <div
          className={`flex ${
            compact ? 'flex-col gap-3' : 'items-end justify-between gap-4 flex-wrap'
          }`}
        >
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-tight">
              Admin Panel
            </h1>
            <p className="text-[12.5px] text-[#a1a1aa] mt-0.5">{t.admSubtitle}</p>
          </div>

          {/* 5-Tab Sliding Segmented Control */}
          <div
            className={`theme-segmented-track relative grid grid-cols-5 rounded-xl border border-[#27272a] bg-[#141416] p-1 ${
              compact ? 'w-full' : 'w-full sm:w-[560px]'
            }`}
          >
            <div
              aria-hidden="true"
              className="theme-segmented-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/5)] rounded-lg bg-[#27272a] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translateX(${tabIdx * 100}%)`,
              }}
            />
            <button
              type="button"
              onClick={() => setTab('lessons')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 ${
                compact ? 'text-[11px]' : 'text-[12px]'
              } font-semibold transition-colors cursor-pointer ${
                tab === 'lessons' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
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
                className="shrink-0"
              >
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
              <span className="truncate">{t.admTabLessons}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('videos')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 ${
                compact ? 'text-[11px]' : 'text-[12px]'
              } font-semibold transition-colors cursor-pointer ${
                tab === 'videos' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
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
                className="shrink-0"
              >
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
              <span className="truncate">{t.admTabVideos}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('members')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 ${
                compact ? 'text-[11px]' : 'text-[12px]'
              } font-semibold transition-colors cursor-pointer ${
                tab === 'members' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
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
                className="shrink-0"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="19" y1="8" x2="19" y2="14" />
                <line x1="22" y1="11" x2="16" y2="11" />
              </svg>
              <span className="truncate">{t.admTabMembers}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('users')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 ${
                compact ? 'text-[10.5px]' : 'text-[12px]'
              } font-semibold transition-colors cursor-pointer ${
                tab === 'users' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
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
                className="shrink-0"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
              </svg>
              <span className="truncate">{lang === 'en' ? 'Users' : lang === 'ru' ? 'Люди' : 'Nutzer'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('teachers')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 ${
                compact ? 'text-[11px]' : 'text-[12px]'
              } font-semibold transition-colors cursor-pointer ${
                tab === 'teachers' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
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
                className="shrink-0"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span className="truncate">{t.admTabTeachers}</span>
              {pendingTeacherCount > 0 && (
                <span className="keep-dark-badge rounded-full bg-[#fafafa] text-[#18181b] px-1 py-0 text-[9.5px] font-bold leading-4 tabular-nums">
                  {pendingTeacherCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 overflow-hidden p-4 md:p-5">
        {tab === 'users' ? (
          <AdminUsersManager
            currentUserId={currentUserId}
            onShowToast={onShowToast}
          />
        ) : tab === 'teachers' ? (
          <AdminTeacherRequests
            onPendingCountChange={(count) => {
              setPendingTeacherCount(count);
              onPendingTeacherCountChange?.(count);
            }}
            onShowToast={onShowToast}
          />
        ) : loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 py-12">
            <div className="w-6 h-6 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
            <p className="text-[13px] text-[#a1a1aa]">Lade Katalog...</p>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-[#dc2626]/30 bg-[#dc2626]/10 p-5 text-center space-y-3 max-w-md mx-auto mt-6">
            <p className="text-[13.5px] font-semibold text-[#dc2626]">{loadError}</p>
            <button
              type="button"
              onClick={() => void reloadCatalog()}
              className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-4 py-2 text-[12.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
            >
              Erneut laden
            </button>
          </div>
        ) : tab === 'lessons' ? (
          <AdminLessonEditor
            compact={compact}
            courses={courses}
            lessons={lessons}
            tutorials={tutorials}
            onCoursesChange={setCourses}
            onLessonsChange={setLessons}
            onPreviewLesson={onPreviewLesson}
            onShowToast={onShowToast}
            onCatalogSynced={onCatalogSynced}
          />
        ) : tab === 'members' ? (
          <AdminCourseMembers
            compact={compact}
            courses={courses}
            onShowToast={onShowToast}
            onCatalogSynced={onCatalogSynced}
          />
        ) : (
          <AdminVideoManager
            compact={compact}
            courses={courses}
            tutorials={tutorials}
            onTutorialsChange={setTutorials}
            onPreviewTutorial={onPreviewTutorial}
            onShowToast={onShowToast}
            onCatalogSynced={onCatalogSynced}
          />
        )}
      </div>
    </div>
  );
};
