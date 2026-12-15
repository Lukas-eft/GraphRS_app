import React, { useEffect, useState } from 'react';
import {
  fetchAdminCatalog,
  fetchAdminTeacherRequests,
  fetchAdminUserReports,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import type { Course } from '../../types/database';
import { AdminCourseMembers } from './AdminCourseMembers';
import { AdminReportsManager } from './AdminReportsManager';
import { AdminTeacherRequests } from './AdminTeacherRequests';
import { AdminUsersManager } from './AdminUsersManager';

interface PlatformManagementViewProps {
  currentUserId: string;
  compact?: boolean;
  onBack: () => void;
  onCatalogSynced: () => Promise<void>;
  onPendingTeacherCountChange?: (count: number) => void;
  onShowToast: (msg: string) => void;
}

export const PlatformManagementView: React.FC<PlatformManagementViewProps> = ({
  currentUserId,
  compact = false,
  onBack,
  onCatalogSynced,
  onPendingTeacherCountChange,
  onShowToast,
}) => {
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<'users' | 'reports' | 'members' | 'teachers'>('users');
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [courses, setCourses] = useState<Course[]>([]);
  const [pendingTeacherCount, setPendingTeacherCount] = useState(0);
  const [openReportsCount, setOpenReportsCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadingCourses(true);
    Promise.all([
      fetchAdminCatalog().catch(() => ({ courses: [] as Course[] })),
      fetchAdminTeacherRequests().catch(() => []),
      fetchAdminUserReports('open').catch(() => []),
    ])
      .then(([data, reqs, reps]) => {
        if (cancelled) return;
        setCourses(data.courses);
        const pending = reqs.filter((r) => r.status === 'pending').length;
        setPendingTeacherCount(pending);
        setOpenReportsCount(reps.length);
        onPendingTeacherCountChange?.(pending);
      })
      .finally(() => {
        if (!cancelled) setLoadingCourses(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onPendingTeacherCountChange]);

  const tabIdx = tab === 'users' ? 0 : tab === 'reports' ? 1 : tab === 'members' ? 2 : 3;

  return (
    <div className="animate-view-enter flex-1 flex flex-col min-h-0 overflow-hidden bg-[#09090b]">
      {/* Header */}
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
              Platform Management
            </h1>
            <p className="text-[12.5px] text-[#a1a1aa] mt-0.5">
              {lang === 'en'
                ? 'Manage users, roles, bans, course members & teachers'
                : lang === 'ru'
                ? 'Пользователи, роли, баны, курсы и учителя'
                : 'Nutzer, Rollen, Bans, Kursmitglieder & Lehrer verwalten'}
            </p>
          </div>

          {/* 4-Tab Sliding Segmented Control */}
          <div
            className={`theme-segmented-track relative grid grid-cols-4 rounded-xl border border-[#27272a] bg-[#141416] p-1 ${
              compact ? 'w-full' : 'w-full sm:w-[480px]'
            }`}
          >
            <div
              aria-hidden="true"
              className="theme-segmented-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/4)] rounded-lg bg-[#27272a] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translateX(${tabIdx * 100}%)`,
              }}
            />

            <button
              type="button"
              onClick={() => setTab('users')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 ${
                compact ? 'text-[11px]' : 'text-[12px]'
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
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span className="truncate">
                {lang === 'en' ? 'Users' : lang === 'ru' ? 'Люди' : 'Nutzer'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('reports')}
              className={`relative z-10 flex items-center justify-center gap-1 rounded-lg py-1.5 ${
                compact ? 'text-[11px]' : 'text-[12px]'
              } font-semibold transition-colors cursor-pointer ${
                tab === 'reports' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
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
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                <line x1="4" x2="4" y1="22" y2="15" />
              </svg>
              <span className="truncate">Reports</span>
              {openReportsCount > 0 && (
                <span className="rounded-full bg-[#dc2626] text-[#fafafa] px-1 py-0 text-[9.5px] font-bold leading-4 tabular-nums">
                  {openReportsCount}
                </span>
              )}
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
              onClick={() => setTab('teachers')}
              className={`relative z-10 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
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
                <span className="keep-dark-badge rounded-full bg-[#fafafa] text-[#18181b] px-1.5 py-0 text-[9.5px] font-bold leading-4 tabular-nums">
                  {pendingTeacherCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Workspace */}
      <div className="flex-1 min-h-0 overflow-hidden p-4 md:p-5">
        {tab === 'users' ? (
          <AdminUsersManager currentUserId={currentUserId} onShowToast={onShowToast} />
        ) : tab === 'reports' ? (
          <AdminReportsManager
            currentUserId={currentUserId}
            onOpenCountChange={setOpenReportsCount}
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
        ) : loadingCourses ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 py-12">
            <div className="w-6 h-6 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
          </div>
        ) : (
          <AdminCourseMembers
            compact={compact}
            courses={courses}
            onShowToast={onShowToast}
            onCatalogSynced={onCatalogSynced}
          />
        )}
      </div>
    </div>
  );
};
