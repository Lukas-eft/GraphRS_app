import React, { useEffect, useState } from 'react';
import { fetchAdminCatalog } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import type { Course, Lesson, Tutorial } from '../../types/database';
import { AdminLessonEditor } from './AdminLessonEditor';
import { AdminVideoManager } from './AdminVideoManager';

interface AdminPanelViewProps {
  compact?: boolean;
  onBack: () => void;
  onPreviewLesson: (lesson: Lesson) => void;
  onPreviewTutorial: (tutorial: Tutorial) => void;
  onCatalogSynced: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  compact = false,
  onBack,
  onPreviewLesson,
  onPreviewTutorial,
  onCatalogSynced,
  onShowToast,
}) => {
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<'lessons' | 'videos'>('lessons');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tutorials, setTutorials] = useState<Tutorial[]>([]);

  const reloadCatalog = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchAdminCatalog();
      setCourses(data.courses);
      setLessons(data.lessons);
      setTutorials(data.tutorials);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Admin-Katalog konnte nicht geladen werden.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reloadCatalog();
  }, []);

  const tabIdx = tab === 'lessons' ? 0 : 1;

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
            <p className="text-[12.5px] text-[#a1a1aa] mt-0.5">
              {lang === 'en'
                ? 'Create and edit lessons, courses & videos'
                : lang === 'ru'
                ? 'Уроки, курсы и видеоматериалы'
                : 'Lektionen, Kurse & Videos erstellen und bearbeiten'}
            </p>
          </div>

          {/* 2-Tab Sliding Segmented Control */}
          <div
            className={`theme-segmented-track relative grid grid-cols-2 rounded-xl border border-[#27272a] bg-[#141416] p-1 ${
              compact ? 'w-full' : 'w-full sm:w-[280px]'
            }`}
          >
            <div
              aria-hidden="true"
              className="theme-segmented-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] rounded-lg bg-[#27272a] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translateX(${tabIdx * 100}%)`,
              }}
            />
            <button
              type="button"
              onClick={() => setTab('lessons')}
              className={`relative z-10 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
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
              className={`relative z-10 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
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
          </div>
        </div>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 overflow-hidden p-4 md:p-5">
        {loading ? (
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
