import React, { useEffect, useState } from 'react';
import { fetchAdminCatalog } from '../../lib/api';
import type { Course, Lesson, Tutorial } from '../../types/database';
import { AdminLessonEditor } from './AdminLessonEditor';
import { AdminVideoManager } from './AdminVideoManager';

interface AdminPanelViewProps {
  onBack: () => void;
  onPreviewLesson: (lesson: Lesson) => void;
  onPreviewTutorial: (tutorial: Tutorial) => void;
  onCatalogSynced: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  onBack,
  onPreviewLesson,
  onPreviewTutorial,
  onCatalogSynced,
  onShowToast,
}) => {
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
      setLoadError(err instanceof Error ? err.message : 'Admin-Katalog konnte nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reloadCatalog();
  }, []);

  const uploadedVideoCount = tutorials.filter((t) => Boolean(t.video_url)).length;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#09090b]">
      {/* Header matching SettingsView & ProfilView */}
      <div className="shrink-0 px-5 pt-4 pb-3.5 border-b border-[#27272a] bg-[#09090b] space-y-3.5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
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
            <span>Zurück zum Profil</span>
          </button>

          {/* Refined inline monochrome metrics pill */}
          <div className="inline-flex items-center rounded-full border border-[#27272a] bg-[#141416] px-3.5 py-1.5 divide-x divide-[#27272a] text-[12px]">
            <div className="flex items-center gap-1.5 pr-3">
              <span className="font-mono font-semibold tabular-nums text-[#fafafa]">
                {courses.length}
              </span>
              <span className="text-[#a1a1aa]">Kurse</span>
            </div>
            <div className="flex items-center gap-1.5 px-3">
              <span className="font-mono font-semibold tabular-nums text-[#fafafa]">
                {lessons.length}
              </span>
              <span className="text-[#a1a1aa]">Lektionen</span>
            </div>
            <div className="flex items-center gap-1.5 pl-3">
              <span className="font-mono font-semibold tabular-nums text-[#fafafa]">
                {uploadedVideoCount}
              </span>
              <span className="text-[#a1a1aa]">
                {uploadedVideoCount === 1 ? 'Video' : 'Videos'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-tight">
              Admin Panel
            </h1>
            <p className="text-[12.5px] text-[#a1a1aa] mt-0.5">
              Lektionen gestalten, Aufgaben testen &amp; Erklärvideos verwalten
            </p>
          </div>

          {/* Sliding Segmented Control matching SettingsView */}
          <div className="theme-segmented-track relative grid grid-cols-2 rounded-xl border border-[#27272a] bg-[#141416] p-1 w-full sm:w-[320px]">
            <div
              aria-hidden="true"
              className="theme-segmented-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-[#27272a] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: tab === 'videos' ? 'translateX(100%)' : 'translateX(0%)',
              }}
            />
            <button
              type="button"
              onClick={() => setTab('lessons')}
              className={`relative z-10 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                tab === 'lessons' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
              <span>Lektionen</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('videos')}
              className={`relative z-10 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer ${
                tab === 'videos' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
              <span>Videos &amp; Tutorials</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split-Pane Workspace (fixed height on desktop, smooth independent scroll) */}
      <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden admin-scroll p-4 md:p-5">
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
              onClick={reloadCatalog}
              className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-4 py-2 text-[12.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
            >
              Erneut laden
            </button>
          </div>
        ) : tab === 'lessons' ? (
          <AdminLessonEditor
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
