import React from 'react';
import { useI18n } from '../lib/i18n';
import { PiMascot } from './mascot/PiMascot';
import type { AppView } from '../types/database';

export type MainNavTab = 'home' | 'tutorials' | 'pi' | 'liga' | 'profil';

interface BottomNavProps {
  activeView: AppView;
  theme: 'dark' | 'light';
  onSelectTab: (tab: MainNavTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeView, theme, onSelectTab }) => {
  const { t } = useI18n();
  const activeIdx =
    activeView === 'home'
      ? 0
      : activeView === 'tutorials'
      ? 1
      : activeView === 'pi'
      ? 2
      : activeView === 'liga'
      ? 3
      : 4;

  const isPiActive = activeView === 'pi';
  const isProfilActive = activeView === 'profil' || activeView === 'settings';

  const tabClass = (isActive: boolean) =>
    `relative z-10 flex flex-col items-center justify-end gap-1.5 pb-[13px] h-full rounded-full transition-colors duration-200 cursor-pointer ${
      isActive ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
    }`;

  return (
    <>
      {!isPiActive && (
        <div className="bottom-fade-mask pointer-events-none absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-[#09090b] via-[#09090b]/90 to-transparent z-20" />
      )}

      <div className="absolute bottom-5 left-3.5 right-3.5 z-30 flex justify-center pointer-events-none">
        <nav className="pointer-events-auto relative w-full max-w-[380px] h-[84px] px-1.5 grid grid-cols-5 items-end">
          {/* Pill Bar with Smooth Integrated Center Dome for Pi Mascot */}
          <svg
            aria-hidden="true"
            viewBox="0 0 380 84"
            preserveAspectRatio="none"
            className="bottom-nav-svg pointer-events-none absolute inset-0 w-full h-full overflow-visible"
          >
            <path
              d="M 31.5 22 L 132 22 C 148 22 152 2.5 190 2.5 C 228 2.5 232 22 248 22 L 348.5 22 A 30.5 30.5 0 0 1 348.5 83 L 31.5 83 A 30.5 30.5 0 0 1 31.5 22 Z"
              className="bottom-nav-shell-path"
              strokeWidth="1.25"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Smooth Sliding Active Pill Indicator (hidden on center Pi orb which highlights itself) */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute left-1.5 top-[28px] bottom-[6px] w-[calc((100%-12px)/5)] rounded-full bg-[#27272a]/85 border border-[#3f3f46] shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isPiActive ? 'opacity-0 scale-90' : 'opacity-100 scale-100'
            }`}
            style={{ transform: `translateX(${activeIdx * 100}%)` }}
          />

          {/* Tab 1: Lernen */}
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
            <span className={`text-[10.5px] leading-none ${activeView === 'home' ? 'font-semibold' : 'font-medium'}`}>
              {t.navLearn}
            </span>
          </button>

          {/* Tab 2: Tutorials */}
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
              className={`text-[10.5px] leading-none ${activeView === 'tutorials' ? 'font-semibold' : 'font-medium'}`}
            >
              {t.navTutorials}
            </span>
          </button>

          {/* Tab 3 (Center Raised Orb): Frag Pi */}
          <button
            type="button"
            onClick={() => onSelectTab('pi')}
            aria-label={t.navAskPi}
            className={`relative z-10 flex flex-col items-center justify-end gap-1.5 pb-[11px] h-full transition-colors duration-200 cursor-pointer group ${
              isPiActive ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
            }`}
          >
            <span
              className={`w-[44px] h-[44px] rounded-full flex items-center justify-center transition-all duration-200 group-hover:scale-105 group-active:scale-95 ${
                isPiActive
                  ? 'keep-dark-btn bg-[#fafafa] text-[#09090b] border border-[#fafafa] shadow-[0_0_22px_rgba(255,255,255,0.22)]'
                  : 'bg-[#18181b] text-[#fafafa] border border-[#3f3f46] shadow-[0_0_16px_rgba(255,255,255,0.07),inset_0_1px_0_rgba(255,255,255,0.12)] group-hover:border-[#52525b]'
              }`}
            >
              <PiMascot
                state={isPiActive ? 'happy' : 'default'}
                theme={isPiActive ? 'currentColor' : theme}
                size={30}
              />
            </span>
            <span
              className={`text-[10.5px] leading-none whitespace-nowrap ${
                isPiActive ? 'font-semibold text-[#fafafa]' : 'font-medium'
              }`}
            >
              {t.navAskPi}
            </span>
          </button>

          {/* Tab 4: Liga */}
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
            <span className={`text-[10.5px] leading-none ${activeView === 'liga' ? 'font-semibold' : 'font-medium'}`}>
              {t.navLiga}
            </span>
          </button>

          {/* Tab 5: Profil */}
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
            <span className={`text-[10.5px] leading-none ${isProfilActive ? 'font-semibold' : 'font-medium'}`}>
              {t.navProfil}
            </span>
          </button>
        </nav>
      </div>
    </>
  );
};
