import React, { useMemo, useRef, useState } from 'react';
import { computeStreakFromActivity } from '../lib/api';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  MONTH_NAMES_SHORT,
  useI18n,
  type AppLanguage,
} from '../lib/i18n';
import type { DailyActivity, Profile, TeacherRequest } from '../types/database';

interface ProfilViewProps {
  profile: Profile;
  dailyActivity: DailyActivity[];
  myTeacherRequest?: TeacherRequest | null;
  pendingTeacherRequestsCount?: number;
  onOpenSettings: (focusGoal?: boolean) => void;
  onOpenAdmin?: () => void;
  onOpenPlatform?: () => void;
  onOpenDeveloper?: () => void;
  onOpenTeacherStudio?: () => void;
  onOpenTeacherApplication?: () => void;
  onToggleReminder: () => void;
  onUploadAvatar?: (file: File) => Promise<void>;
}

function formatJoinedDate(iso: string, lang: AppLanguage, sinceLabel: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return `${sinceLabel} 2026`;
  }
  const months = MONTH_NAMES_SHORT[lang];
  return `${sinceLabel} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function formatLearningHours(totalMinutes: number, minShort: string, hrShort: string): string {
  if (totalMinutes < 60) {
    return `${totalMinutes} ${minShort}`;
  }
  const hrs = (totalMinutes / 60).toFixed(1).replace('.', ',');
  return `${hrs} ${hrShort}`;
}

function MiniSparkline({ mins, idx }: { mins: number; idx: number }) {
  const xs = [2, 22, 42, 62, 82, 102];
  if (mins <= 0) {
    return (
      <svg viewBox="0 0 106 24" className="w-[106px] h-[22px] mt-1.5 overflow-visible">
        <line x1="2" y1="18" x2="104" y2="18" stroke="#52525b" strokeWidth="1.3" strokeDasharray="3 3" />
        <circle cx="102" cy="18" r="2" fill="#71717a" />
      </svg>
    );
  }

  const peak = Math.max(4, 20 - Math.min(17, Math.round(mins / 2.5)));
  const pts = [20, 17, 14, 15, Math.min(18, peak + 4), peak];
  const poly = pts.map((y, i) => `${xs[i]},${y}`).join(' ');
  const area = `M ${xs[0]},24 ${pts.map((y, i) => `L ${xs[i]},${y}`).join(' ')} L ${xs[xs.length - 1]},24 Z`;

  return (
    <svg viewBox="0 0 106 24" className="w-[106px] h-[22px] mt-1.5 overflow-visible">
      <defs>
        <linearGradient id={`sparkGrad-${idx}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fafafa" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#fafafa" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sparkGrad-${idx})`} />
      <polyline
        points={poly}
        fill="none"
        stroke="#fafafa"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="sparkline-stroke"
      />
      <circle cx={xs[xs.length - 1]} cy={pts[pts.length - 1]} r="2.3" fill="#fafafa" className="sparkline-dot" />
    </svg>
  );
}

function XpTrendGraph({ dailyXp }: { dailyXp: number[] }) {
  const width = 148;
  const height = 46;
  const padX = 4;
  const padTop = 6;
  const padBottom = 6;

  // Build cumulative XP progression over the last 7 days
  const cumulative: number[] = [];
  let running = 0;
  for (const val of dailyXp) {
    running += Math.max(0, val);
    cumulative.push(running);
  }

  const maxVal = cumulative[cumulative.length - 1] ?? 0;
  const count = Math.max(2, cumulative.length);
  const stepX = (width - padX * 2) / (count - 1);

  if (maxVal <= 0) {
    const flatY = height - padBottom - 4;
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-[148px] h-[46px] shrink-0 overflow-visible"
        aria-hidden="true"
      >
        <line
          x1={padX}
          y1={flatY}
          x2={width - padX}
          y2={flatY}
          stroke="#3f3f46"
          strokeWidth="1.6"
          strokeDasharray="3 3"
          strokeLinecap="round"
        />
        <circle cx={width - padX} cy={flatY} r="2.5" fill="#71717a" />
      </svg>
    );
  }

  const usableH = height - padTop - padBottom;
  const coords = cumulative.map((val, idx) => {
    const x = padX + idx * stepX;
    const y = height - padBottom - (val / maxVal) * usableH;
    return { x, y };
  });

  // Smooth quadratic path
  let linePath = `M ${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = ((prev.x + curr.x) / 2).toFixed(1);
    linePath += ` Q ${prev.x.toFixed(1)},${prev.y.toFixed(1)} ${midX},${((prev.y + curr.y) / 2).toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  linePath += ` L ${last.x.toFixed(1)},${last.y.toFixed(1)}`;

  const areaPath = `${linePath} L ${last.x.toFixed(1)},${height} L ${coords[0].x.toFixed(1)},${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-[148px] h-[46px] shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="xpTrendGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fafafa" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#fafafa" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#xpTrendGrad)" />
      <path
        d={linePath}
        fill="none"
        stroke="#fafafa"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="sparkline-stroke"
      />
      <circle cx={last.x} cy={last.y} r="2.8" fill="#fafafa" className="sparkline-dot" />
    </svg>
  );
}

export const ProfilView: React.FC<ProfilViewProps> = ({
  profile,
  dailyActivity,
  myTeacherRequest = null,
  pendingTeacherRequestsCount = 0,
  onOpenSettings,
  onOpenAdmin,
  onOpenPlatform,
  onOpenDeveloper,
  onOpenTeacherStudio,
  onOpenTeacherApplication,
  onToggleReminder,
  onUploadAvatar,
}) => {
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const { lang, t } = useI18n();

  const handleAvatarFile = async (file: File | undefined) => {
    if (!file || !onUploadAvatar) return;
    setUploadingAvatar(true);
    try {
      await onUploadAvatar(file);
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };
  const weekBars = useMemo(() => {
    const map = new Map<string, DailyActivity>();
    dailyActivity.forEach((a) => map.set(a.activity_date, a));

    const days = [];
    const today = new Date();
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const act = map.get(iso);
      const mins = act?.minutes_learned ?? 0;
      const lessons = act?.lessons_completed ?? 0;
      const xp = act?.xp_earned ?? 0;
      days.push({
        iso,
        day: DAY_NAMES_SHORT[lang][d.getDay()],
        full: DAY_NAMES_FULL[lang][d.getDay()],
        mins,
        lessons,
        xp,
        isToday: offset === 0,
      });
    }
    const maxMins = Math.max(20, ...days.map((d) => d.mins));
    return days.map((d) => ({
      ...d,
      pct: d.mins === 0 ? 18 : Math.max(28, Math.round((d.mins / maxMins) * 95)),
    }));
  }, [dailyActivity, lang]);

  const activeDaysCount = weekBars.filter((d) => d.mins > 0).length;
  const streakStatus = useMemo(() => computeStreakFromActivity(dailyActivity), [dailyActivity]);
  const displayStreakDays = streakStatus.streakDays;
  const isStreakGlowing = streakStatus.learnedToday && displayStreakDays > 0;
  const rollingWeekMinutes = useMemo(() => {
    const sum = weekBars.reduce((acc, d) => acc + d.mins, 0);
    return dailyActivity.length > 0 ? sum : profile.total_minutes_week;
  }, [weekBars, dailyActivity.length, profile.total_minutes_week]);

  return (
    <div className="animate-view-enter flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-32 space-y-5 max-w-[680px] mx-auto w-full">
      {/* Header */}
      <div className="pt-1 flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
            {t.profEyebrow}
          </p>
          <h1 className="text-[28px] font-bold tracking-tight text-[#fafafa] leading-tight mt-1">
            {t.profTitle}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onOpenSettings(false)}
          className="w-10 h-10 rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
          title={t.setTitle}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      </div>

      {/* User Identity Card */}
      <div className="rounded-[22px] border border-[#27272a] bg-[#141416] p-4 flex items-center gap-3.5">
        <div className="relative shrink-0">
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => void handleAvatarFile(e.target.files?.[0])}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingAvatar || !onUploadAvatar}
            onClick={() => avatarInputRef.current?.click()}
            title="Profilbild ändern"
            aria-label="Profilbild ändern"
            className="group relative w-14 h-14 rounded-full border border-[#3f3f46] bg-[#1e1e22] flex items-center justify-center overflow-hidden cursor-pointer transition-transform active:scale-95"
          >
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || 'Profilbild'}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                {profile.avatar_initials}
              </span>
            )}
            <div
              className={`absolute inset-0 bg-[#09090b]/60 flex items-center justify-center transition-opacity ${
                uploadingAvatar ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}
            >
              {uploadingAvatar ? (
                <div className="w-4 h-4 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#fafafa"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
              )}
            </div>
          </button>
          <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full border border-[#27272a] bg-[#141416] flex items-center justify-center text-[#e4e4e7]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
              <circle cx="12" cy="13" r="3" />
            </svg>
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-[17px] font-bold tracking-tight text-[#fafafa] truncate">
              {profile.full_name || 'Lernender'}
            </h2>
            {profile.is_admin ? (
              <span className="keep-dark-badge shrink-0 rounded-full border border-[#3f3f46] bg-[#fafafa] px-2 py-0.5 text-[10px] font-semibold text-[#18181b]">
                Admin
              </span>
            ) : profile.is_developer ? (
              <span className="keep-dark-badge shrink-0 rounded-full border border-[#3f3f46] bg-[#fafafa] px-2 py-0.5 text-[10px] font-semibold text-[#18181b]">
                Developer
              </span>
            ) : profile.is_teacher ? (
              <span className="keep-dark-badge shrink-0 rounded-full border border-[#3f3f46] bg-[#fafafa] px-2 py-0.5 text-[10px] font-semibold text-[#18181b]">
                {t.profTeacherBadge}
              </span>
            ) : null}
          </div>
          <p className="text-[12px] text-[#a1a1aa] mt-0.5 truncate">
            <span style={{ fontFamily: "'Roboto', sans-serif" }}>@</span>
            {profile.username}
          </p>
          <p className="text-[11px] text-[#71717a] mt-0.5">{formatJoinedDate(profile.created_at, lang, t.profSince)}</p>
        </div>
      </div>

      {/* Stats Section Header */}
      <div className="pt-0.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {t.profOverview}
        </span>
      </div>

      {/* 1x2 Stats Grid (Lernserie & Lernzeit) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
              {t.profStreak}
            </span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill={isStreakGlowing ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={isStreakGlowing ? 'streak-flame-active' : 'text-[#fafafa]'}
            >
              <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
            </svg>
          </div>
          <div>
            <p className="text-[20px] font-bold tracking-tight text-[#fafafa]">
              {displayStreakDays} {displayStreakDays === 1 ? t.ligaDay : t.ligaDays}
            </p>
            <p className="text-[11px] text-[#71717a] mt-0.5">
              {t.profRecord}: {Math.max(profile.best_streak_days || 0, displayStreakDays)}{' '}
              {Math.max(profile.best_streak_days || 0, displayStreakDays) === 1 ? t.ligaDay : t.ligaDays}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
              {t.profStudyTime}
            </span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-[#fafafa]"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div>
            <p className="text-[20px] font-bold tracking-tight text-[#fafafa]">
              {formatLearningHours(rollingWeekMinutes, t.profMinShort, t.profHrShort)}
            </p>
            <p className="text-[11px] text-[#71717a] mt-0.5">{t.profThisWeek}</p>
          </div>
        </div>

        <div className="col-span-2 rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
              {lang === 'en' ? 'Total XP' : lang === 'ru' ? 'Всего XP' : 'Gesamt-XP'}
            </span>
            <p className="text-[20px] font-bold tracking-tight text-[#fafafa] tabular-nums mt-1">
              {(profile.total_xp || 0).toLocaleString(
                lang === 'en' ? 'en-US' : lang === 'ru' ? 'ru-RU' : 'de-DE'
              )}{' '}
              XP
            </p>
            <p className="text-[11px] text-[#71717a] mt-0.5 tabular-nums">
              {(profile.weekly_xp || 0).toLocaleString(
                lang === 'en' ? 'en-US' : lang === 'ru' ? 'ru-RU' : 'de-DE'
              )}{' '}
              XP {t.profThisWeek}
            </p>
          </div>
          <XpTrendGraph dailyXp={weekBars.map((d) => d.xp)} />
        </div>
      </div>

      {/* Weekly Activity Card */}
      <div className="rounded-[22px] border border-[#27272a] bg-[#141416] p-4 space-y-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
            {t.profWeeklyActivity}
          </p>
          <p className="text-[15px] font-bold text-[#fafafa] mt-0.5">
            {activeDaysCount} {t.profActiveDaysOf7}
          </p>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-[132px] pt-[74px]">
          {weekBars.map((d, idx) => {
            const alignClass =
              idx === 0 ? 'left-0' : idx === weekBars.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2';
            const barClass =
              d.isToday && d.mins > 0
                ? 'activity-bar-today bg-[#fafafa]'
                : d.mins > 20
                ? 'bg-[#52525b]'
                : d.mins > 0
                ? 'bg-[#3f3f46]'
                : d.isToday
                ? 'bg-[#3f3f46]'
                : 'bg-[#27272a]';

            return (
              <div
                key={d.iso}
                tabIndex={0}
                className="group relative flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer outline-none"
              >
                <div
                  className={`pointer-events-none opacity-0 group-hover:opacity-100 group-focus:opacity-100 translate-y-1 group-hover:translate-y-0 group-focus:translate-y-0 transition-all duration-150 absolute -top-[70px] ${alignClass} z-30 whitespace-nowrap rounded-xl border border-[#3f3f46] bg-[#18181b] px-3 py-2 shadow-xl text-left`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-sans text-[11px] font-semibold text-[#fafafa] tracking-tight">
                      {d.full}
                    </p>
                    <span className="font-sans text-[10.5px] font-semibold text-[#e4e4e7]">
                      {d.mins} {t.profMinShort}
                    </span>
                  </div>
                  <p className="font-sans text-[10px] text-[#a1a1aa] mt-0.5">
                    {d.mins === 0
                      ? t.profRestDay
                      : `${d.lessons} ${d.lessons === 1 ? t.homeGoalLesson : t.homeGoalLessons} · ${d.xp} XP`}
                  </p>
                  <MiniSparkline mins={d.mins} idx={idx} />
                </div>

                <div
                  className={`w-full max-w-[20px] rounded-md ${barClass} group-hover:bg-[#fafafa] group-focus:bg-[#fafafa] group-hover:scale-x-110 transition-all duration-150`}
                  style={{ height: `${d.pct}%` }}
                />
                <span
                  className={`text-[10px] transition-colors ${
                    d.isToday
                      ? 'font-semibold text-[#fafafa]'
                      : 'font-medium text-[#71717a] group-hover:text-[#fafafa]'
                  }`}
                >
                  {d.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lernziel & Einstellungen */}
      <div className="pt-0.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {t.profGoalSettings}
        </span>
      </div>

      <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenSettings(true)}
          className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
        >
          <div className="text-left">
            <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setDailyGoal}</p>
            <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.profDailyGoalSub}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-semibold text-[#e4e4e7]">
              {profile.daily_lessons_goal} {t.profPerDay}
            </span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#71717a"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </div>
        </button>

        <div className="px-4 py-3.5 flex items-center justify-between">
          <div>
            <p className="text-[13.5px] font-medium text-[#fafafa]">{t.profReminder}</p>
            <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.profReminderSub}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile.daily_reminder}
            onClick={onToggleReminder}
            className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
              profile.daily_reminder ? 'bg-[#fafafa]' : 'bg-[#27272a]'
            }`}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                profile.daily_reminder ? 'right-0.5 bg-[#09090b]' : 'left-0.5 bg-[#a1a1aa]'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenSettings(false)}
          className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
        >
          <div className="text-left">
            <p className="text-[13.5px] font-medium text-[#fafafa]">{t.profAccountPrivacy}</p>
            <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.profAccountPrivacySub}</p>
          </div>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#71717a"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>

        {profile.is_teacher && onOpenTeacherStudio ? (
          <button
            type="button"
            onClick={onOpenTeacherStudio}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
          >
            <div className="text-left">
              <p className="text-[13.5px] font-semibold text-[#fafafa]">{t.profTeacherStudio}</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.profTeacherStudioSub}</p>
            </div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#71717a"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        ) : !profile.is_teacher && onOpenTeacherApplication ? (
          profile.teacher_request_blocked ? (
            <div className="w-full px-4 py-3.5 flex items-center justify-between opacity-60">
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#a1a1aa]">{t.profTeacherBlocked}</p>
                <p className="text-[11.5px] text-[#71717a] mt-0.5">{t.profTeacherBlockedSub}</p>
              </div>
            </div>
          ) : myTeacherRequest?.status === 'pending' ? (
            <div className="w-full px-4 py-3.5 flex items-center justify-between gap-2">
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">{t.profApplyTeacher}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.profTeacherPendingSub}</p>
              </div>
              <span className="shrink-0 rounded-full border border-[#3f3f46] bg-[#18181b] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#fafafa]">
                {t.profTeacherPending}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenTeacherApplication}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">{t.profApplyTeacher}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {myTeacherRequest?.status === 'rejected'
                    ? t.profTeacherRejectedSub
                    : t.profApplyTeacherSub}
                </p>
              </div>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#71717a"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          )
        ) : null}

        {profile.is_admin && onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
          >
            <div className="text-left">
              <p className="text-[13.5px] font-semibold text-[#fafafa]">{t.profAdminPanel}</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                {t.profAdminPanelSub}
              </p>
            </div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#71717a"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}

        {profile.is_admin && onOpenPlatform && (
          <button
            type="button"
            onClick={onOpenPlatform}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
          >
            <div className="text-left">
              <p className="text-[13.5px] font-semibold text-[#fafafa]">
                Platform Management
              </p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                {lang === 'en'
                  ? 'Users, roles, bans, course members & teachers'
                  : lang === 'ru'
                  ? 'Пользователи, роли, баны и учителя'
                  : 'Nutzer, Rollen, Bans, Kursmitglieder & Lehrer'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {pendingTeacherRequestsCount > 0 && (
                <span className="keep-dark-badge rounded-full bg-[#fafafa] text-[#18181b] px-2 py-0.5 text-[10.5px] font-bold tabular-nums">
                  {pendingTeacherRequestsCount}
                </span>
              )}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#71717a"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </div>
          </button>
        )}

        {profile.is_admin && profile.is_developer && onOpenDeveloper && (
          <button
            type="button"
            onClick={onOpenDeveloper}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
          >
            <div className="text-left">
              <p className="text-[13.5px] font-semibold text-[#fafafa]">
                Developer Panel
              </p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                {lang === 'en'
                  ? 'Self-reset onboarding, lessons, XP & diagnostics'
                  : lang === 'ru'
                  ? 'Сброс онбординга, уроков, XP и диагностика'
                  : 'Onboarding, eigene Lektionen, XP-Sandbox & Diagnose'}
              </p>
            </div>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#71717a"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};
