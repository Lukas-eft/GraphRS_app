import React from 'react';
import { useI18n } from '../lib/i18n';
import type { AppView } from '../types/database';

interface BottomNavProps {
  activeView: AppView;
  onSelectTab: (tab: 'home' | 'tutorials' | 'liga' | 'profil') => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeView, onSelectTab }) => {
  const { t } = useI18n();
  const activeIdx =
    activeView === 'home'
      ? 0
      : activeView === 'tutorials'
      ? 1
      : activeView === 'liga'
      ? 2
      : 3;

  const isProfilActive = activeView === 'profil' || activeView === 'settings';

  const tabClass = (isActive: boolean) =>
    `relative z-10 flex flex-col items-center justify-center gap-1 py-2 rounded-full transition-colors duration-200 cursor-pointer ${
      isActive ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
    }`;

  return (
    <>
      <div className="bottom-fade-mask pointer-events-none absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-[#09090b] via-[#09090b]/90 to-transparent z-20" />

      <div className="absolute bottom-6 left-4 right-4 z-30 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto relative w-full max-w-[380px] rounded-full border border-[#27272a] bg-[#141416]/90 backdrop-blur-xl p-1.5 grid grid-cols-4 items-center shadow-2xl">
          {/* Smooth Sliding Active Pill Indicator */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc((100%-12px)/4)] rounded-full bg-[#27272a]/85 border border-[#3f3f46] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(${activeIdx * 100}%)` }}
          />

          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className={tabClass(activeView === 'home')}
          >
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
            >
              <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
              <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            </svg>
            <span className={`text-[11px] ${activeView === 'home' ? 'font-semibold' : 'font-medium'}`}>
              {t.navLearn}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('tutorials')}
            className={tabClass(activeView === 'tutorials')}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
              <path d="M22 10v6" />
              <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
            </svg>
            <span
              className={`text-[11px] ${activeView === 'tutorials' ? 'font-semibold' : 'font-medium'}`}
            >
              {t.navTutorials}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('liga')}
            className={tabClass(activeView === 'liga')}
          >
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
            >
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
              <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
              <path d="M4 22h16" />
              <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
              <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
              <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
            <span className={`text-[11px] ${activeView === 'liga' ? 'font-semibold' : 'font-medium'}`}>
              {t.navLiga}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('profil')}
            className={tabClass(isProfilActive)}
          >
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
            >
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span className={`text-[11px] ${isProfilActive ? 'font-semibold' : 'font-medium'}`}>
              {t.navProfil}
            </span>
          </button>
        </nav>
      </div>
    </>
  );
};
