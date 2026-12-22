import React from 'react';
import { useI18n } from '../lib/i18n';
import type { Profile } from '../types/database';
import type { MainNavTab } from './BottomNav';
import { PiMascot } from './mascot/PiMascot';

interface DesktopSidebarProps {
  activeView: string;
  profile: Profile;
  theme: 'dark' | 'light';
  pendingTeacherRequestsCount?: number;
  onSelectTab: (tab: MainNavTab) => void;
  onOpenSettings: () => void;
  onOpenTeacherStudio?: () => void;
  onOpenAdmin?: () => void;
  onOpenPlatform?: () => void;
  onOpenDeveloper?: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeView,
  profile,
  theme,
  pendingTeacherRequestsCount = 0,
  onSelectTab,
  onOpenSettings,
  onOpenTeacherStudio,
  onOpenAdmin,
  onOpenPlatform,
  onOpenDeveloper,
}) => {
  const { lang, t } = useI18n();
  const isLight = theme === 'light';

  const navItems: Array<{
    id: MainNavTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'home',
      label: t.navLearn,
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
          <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      ),
    },
    {
      id: 'tutorials',
      label: t.navTutorials,
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
          <path d="M22 10v6" />
          <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
        </svg>
      ),
    },
    {
      id: 'pi',
      label: t.navAskPi,
      icon: (
        <span className="w-[19px] h-[19px] flex items-center justify-center">
          <PiMascot state="default" size={20} theme={isLight ? 'light' : 'dark'} />
        </span>
      ),
    },
    {
      id: 'liga',
      label: t.navLiga,
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
          <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
          <path d="M4 22h16" />
          <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
          <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
          <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
        </svg>
      ),
    },
    {
      id: 'profil',
      label: t.navProfil,
      icon: (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
  ];

  const hasStaffTools = Boolean(
    onOpenTeacherStudio || onOpenAdmin || onOpenPlatform || onOpenDeveloper
  );

  return (
    <aside className="w-[238px] shrink-0 h-full border-r border-[#27272a] bg-[#09090b] flex flex-col justify-between px-3.5 py-5 select-none">
      <div className="space-y-6 overflow-y-auto no-scrollbar">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="px-2.5 flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl border border-[#27272a] bg-[#141416] flex items-center justify-center shrink-0">
            <PiMascot state="default" size={26} theme={isLight ? 'light' : 'dark'} />
          </div>
          <span className="text-[19px] font-extrabold tracking-tight text-[#fafafa]">
            Graph.rs<sup className="text-[#dc2626] font-extrabold ml-0.5 text-[11px]">(a)</sup>
          </span>
        </button>

        {/* Primary Navigation */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] transition-all cursor-pointer ${
                  active
                    ? 'border border-[#3f3f46] bg-[#18181b] text-[#fafafa] font-semibold shadow-sm'
                    : 'border border-transparent text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#141416] font-medium'
                }`}
              >
                <span className={active ? 'text-[#fafafa]' : 'text-[#71717a]'}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Teacher & Admin Quick Workspace Shortcuts */}
        {hasStaffTools && (
          <div className="pt-3 border-t border-[#27272a] space-y-1">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#71717a]">
              {lang === 'en' ? 'Workspace' : lang === 'ru' ? 'Инструменты' : 'Werkzeuge'}
            </p>

            {onOpenTeacherStudio && (
              <button
                type="button"
                onClick={onOpenTeacherStudio}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer ${
                  activeView === 'teacher'
                    ? 'border border-[#3f3f46] bg-[#18181b] text-[#fafafa] font-semibold'
                    : 'border border-transparent text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#141416] font-medium'
                }`}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
                <span className="truncate">
                  {lang === 'en' ? 'Teacher Studio' : lang === 'ru' ? 'Студия учителя' : 'Lehrer-Studio'}
                </span>
              </button>
            )}

            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer ${
                  activeView === 'admin'
                    ? 'border border-[#3f3f46] bg-[#18181b] text-[#fafafa] font-semibold'
                    : 'border border-transparent text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#141416] font-medium'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                  </svg>
                  <span className="truncate">Admin-Panel</span>
                </span>
                {pendingTeacherRequestsCount > 0 && (
                  <span className="shrink-0 rounded-full bg-[#dc2626] text-[#fafafa] px-1.5 py-0.5 text-[10px] font-bold leading-none">
                    {pendingTeacherRequestsCount}
                  </span>
                )}
              </button>
            )}

            {onOpenPlatform && (
              <button
                type="button"
                onClick={onOpenPlatform}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer ${
                  activeView === 'platform'
                    ? 'border border-[#3f3f46] bg-[#18181b] text-[#fafafa] font-semibold'
                    : 'border border-transparent text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#141416] font-medium'
                }`}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="7" height="9" x="3" y="3" rx="1" />
                  <rect width="7" height="5" x="14" y="3" rx="1" />
                  <rect width="7" height="9" x="14" y="12" rx="1" />
                  <rect width="7" height="5" x="3" y="16" rx="1" />
                </svg>
                <span className="truncate">
                  {lang === 'en' ? 'Platform' : lang === 'ru' ? 'Платформа' : 'Plattform'}
                </span>
              </button>
            )}

            {onOpenDeveloper && (
              <button
                type="button"
                onClick={onOpenDeveloper}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all cursor-pointer ${
                  activeView === 'developer'
                    ? 'border border-[#3f3f46] bg-[#18181b] text-[#fafafa] font-semibold'
                    : 'border border-transparent text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#141416] font-medium'
                }`}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="16 18 22 12 16 6" />
                  <polyline points="8 6 2 12 8 18" />
                </svg>
                <span className="truncate">Developer</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom Settings & Profile Pill */}
      <div className="pt-3 border-t border-[#27272a] space-y-1.5">
        <button
          type="button"
          onClick={onOpenSettings}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] transition-all cursor-pointer ${
            activeView === 'settings'
              ? 'border border-[#3f3f46] bg-[#18181b] text-[#fafafa] font-semibold'
              : 'border border-transparent text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#141416] font-medium'
          }`}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span className="truncate">{t.setTitle}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('profil')}
          className="w-full rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2.5 py-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
        >
          <div className="w-8 h-8 rounded-full border border-[#3f3f46] bg-[#1e1e22] flex items-center justify-center text-[11px] font-bold text-[#fafafa] shrink-0 overflow-hidden">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
            ) : (
              profile.avatar_initials
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold text-[#fafafa] truncate leading-tight">
              {profile.full_name || 'Lernender'}
            </p>
            <p className="text-[11px] text-[#71717a] truncate leading-tight mt-0.5">
              @{profile.username}
            </p>
          </div>
        </button>
      </div>
    </aside>
  );
};
