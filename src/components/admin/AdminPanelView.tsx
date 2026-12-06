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
    <div className="flex-1 flex flex-col overflow-hidden bg-[#09090b]">
      {/* Top Header */}
      <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[#27272a] bg-[#09090b] space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-3 py-1.5 text-xs font-medium text-[#e4e4e7] cursor-pointer"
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
                <path d="m15 18-6-6 6-6" />
              </svg>
              <span>Zurück zur App</span>
            </button>

            <span className="keep-dark-badge rounded-full border border-[#3f3f46] bg-[#18181b] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#fafafa]">
              Admin
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-[#a1a1aa]">
            <span>{courses.length} Kurse</span>
            <span>·</span>
            <span>{lessons.length} Lektionen</span>
            <span>·</span>
            <span>
              {tutorials.length} Tutorials ({uploadedVideoCount} Videos)
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-[#fafafa]">
              Graph.rs(a) Studio
            </h1>
            <p className="text-xs text-[#a1a1aa]">
              Lektionen gestalten, Aufgaben testen &amp; Erklärvideos hochladen
            </p>
          </div>

          {/* Segmented Tab Switcher */}
          <div className="inline-grid grid-cols-2 rounded-xl border border-[#27272a] bg-[#141416] p-1">
            <button
              type="button"
              onClick={() => setTab('lessons')}
              className={
                tab === 'lessons'
                  ? 'keep-dark-btn rounded-lg bg-[#fafafa] text-[#18181b] px-3.5 py-1.5 text-xs font-semibold cursor-pointer'
                  : 'rounded-lg text-[#a1a1aa] hover:text-[#fafafa] px-3.5 py-1.5 text-xs font-medium cursor-pointer'
              }
            >
              Lektionseditor
            </button>
            <button
              type="button"
              onClick={() => setTab('videos')}
              className={
                tab === 'videos'
                  ? 'keep-dark-btn rounded-lg bg-[#fafafa] text-[#18181b] px-3.5 py-1.5 text-xs font-semibold cursor-pointer'
                  : 'rounded-lg text-[#a1a1aa] hover:text-[#fafafa] px-3.5 py-1.5 text-xs font-medium cursor-pointer'
              }
            >
              Videos &amp; Tutorials
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-5">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 py-12">
            <div className="w-6 h-6 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
            <p className="text-xs text-[#a1a1aa]">Lade Studio-Katalog...</p>
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-[#dc2626]/40 bg-[#dc2626]/10 p-5 text-center space-y-3">
            <p className="text-sm font-semibold text-[#dc2626]">{loadError}</p>
            <button
              type="button"
              onClick={reloadCatalog}
              className="rounded-xl border border-[#27272a] bg-[#141416] px-4 py-2 text-xs font-semibold text-[#fafafa] cursor-pointer"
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
