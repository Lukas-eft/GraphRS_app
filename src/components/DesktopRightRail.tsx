import React from 'react';
import { useI18n } from '../lib/i18n';
import type { LeaderboardEntry, Profile } from '../types/database';
import type { MainNavTab } from './BottomNav';
import { PiMascot } from './mascot/PiMascot';

interface DesktopRightRailProps {
  profile: Profile;
  leaderboard: LeaderboardEntry[];
  currentUserId: string;
  streakDays: number;
  streakActive: boolean;
  completedTodayCount: number;
  dailyLessonsGoal: number;
  theme: 'dark' | 'light';
  onSelectTab: (tab: MainNavTab) => void;
}

const LEAGUE_NAMES = {
  de: ['Bronze-Liga', 'Silber-Liga', 'Gold-Liga', 'Rubin-Liga', 'Diamant-Liga'],
  en: ['Bronze League', 'Silver League', 'Gold League', 'Ruby League', 'Diamond League'],
  ru: ['Бронзовая лига', 'Серебряная лига', 'Золотая лига', 'Рубиновая лига', 'Алмазная лига'],
} as const;

export const DesktopRightRail: React.FC<DesktopRightRailProps> = ({
  profile,
  leaderboard,
  currentUserId,
  streakDays,
  streakActive,
  completedTodayCount,
  dailyLessonsGoal,
  theme,
  onSelectTab,
}) => {
  const { lang } = useI18n();
  const isLight = theme === 'light';
  const locale = lang === 'en' ? 'en-US' : lang === 'ru' ? 'ru-RU' : 'de-DE';

  const realUsers = leaderboard.filter((e) => Boolean(e.user_id));
  const myEntry = realUsers.find((e) => e.user_id === currentUserId);
  const activeTier = Math.max(1, Math.min(5, myEntry?.league_tier ?? 1));
  const sameTier = realUsers
    .filter((e) => Math.max(1, Math.min(5, e.league_tier ?? 1)) === activeTier)
    .sort((a, b) => b.weekly_xp - a.weekly_xp);
  const myRank = Math.max(1, sameTier.findIndex((e) => e.user_id === currentUserId) + 1);
  const leagueName = (LEAGUE_NAMES[lang] ?? LEAGUE_NAMES.de)[activeTier - 1];

  const goalPct = Math.min(100, Math.round((completedTodayCount / Math.max(1, dailyLessonsGoal)) * 100));

  return (
    <aside className="hidden xl:flex w-[320px] shrink-0 h-full border-l border-[#27272a] bg-[#09090b] flex-col gap-4 px-5 py-5 overflow-y-auto no-scrollbar select-none">
      {/* Quick Status Strip */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
              {lang === 'en' ? 'Streak' : lang === 'ru' ? 'Серия' : 'Serie'}
            </p>
            <p className="text-[16px] font-bold text-[#fafafa] tabular-nums mt-0.5">
              {streakDays} {lang === 'en' ? 'd' : lang === 'ru' ? 'д' : 'T.'}
            </p>
          </div>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill={streakActive ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={streakActive ? 'streak-flame-active text-[#ef4444]' : 'text-[#71717a]'}
          >
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
          </svg>
        </div>

        <div className="rounded-2xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
            {lang === 'en' ? 'Total XP' : lang === 'ru' ? 'Всего XP' : 'Gesamt-XP'}
          </p>
          <p className="text-[16px] font-bold text-[#fafafa] tabular-nums mt-0.5">
            {(profile.total_xp || 0).toLocaleString(locale)}
          </p>
        </div>
      </div>

      {/* Card 1: Ask Pi Card */}
      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              KI-Mathe-Tutor
            </span>
            <h3 className="text-[15px] font-bold text-[#fafafa] leading-snug">
              {lang === 'en'
                ? 'Stuck on a problem?'
                : lang === 'ru'
                ? 'Застрял на задаче?'
                : 'Hängst du bei einer Aufgabe?'}
            </h3>
            <p className="text-[12px] text-[#a1a1aa] leading-relaxed">
              {lang === 'en'
                ? 'Pi explains your mistake step by step or reads photos of exercises.'
                : lang === 'ru'
                ? 'Пи объяснит ошибку шаг за шагом и разберёт фото задачи.'
                : 'Pi analysiert deinen Fehler Schritt für Schritt oder liest Fotos deiner Aufgabe.'}
            </p>
          </div>
          <div className="shrink-0">
            <PiMascot state="default" size={44} theme={isLight ? 'light' : 'dark'} />
          </div>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('pi')}
          className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#09090b] py-2.5 text-[12.5px] font-semibold transition-colors cursor-pointer"
        >
          {lang === 'en' ? 'Open Ask Pi' : lang === 'ru' ? 'Открыть чат с Пи' : 'Frag Pi öffnen'}
        </button>
      </div>

      {/* Card 2: League Card */}
      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[#fafafa]">{leagueName}</h3>
          <button
            type="button"
            onClick={() => onSelectTab('liga')}
            className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
          >
            {lang === 'en' ? 'View' : lang === 'ru' ? 'Открыть' : 'Liga anzeigen'}
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl border border-[#27272a] bg-[#18181b] flex items-center justify-center text-[#fafafa] shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
              <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
              <path d="M4 22h16" />
              <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
              <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
              <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#fafafa]">
              {lang === 'en'
                ? `You are Rank #${myRank}`
                : lang === 'ru'
                ? `Ты на ${myRank}-м месте`
                : `Du bist auf Platz ${myRank}`}
            </p>
            <p className="text-[11.5px] text-[#a1a1aa] mt-0.5 tabular-nums">
              {(myEntry?.weekly_xp ?? profile.weekly_xp ?? 0).toLocaleString(locale)} XP{' '}
              {lang === 'en' ? 'this week' : lang === 'ru' ? 'за неделю' : 'diese Woche'}
            </p>
          </div>
        </div>
      </div>

      {/* Card 3: Daily Goal Card */}
      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold text-[#fafafa]">
            {lang === 'en' ? 'Daily Goal' : lang === 'ru' ? 'Цель дня' : 'Tagesziel'}
          </h3>
          <button
            type="button"
            onClick={() => onSelectTab('profil')}
            className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
          >
            {lang === 'en' ? 'Profile' : lang === 'ru' ? 'Профиль' : 'Profil'}
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-[#a1a1aa]">
              {lang === 'en'
                ? 'Lessons today'
                : lang === 'ru'
                ? 'Уроков сегодня'
                : 'Lektionen heute'}
            </span>
            <span className="font-semibold text-[#fafafa] tabular-nums">
              {completedTodayCount} / {dailyLessonsGoal}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#27272a] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#fafafa] transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
};
