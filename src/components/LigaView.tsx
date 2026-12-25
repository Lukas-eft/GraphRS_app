import React, { useEffect, useMemo, useState } from 'react';
import { fetchPublicUserProfile, submitUserReport } from '../lib/api';
import { DAY_NAMES_FULL, DAY_NAMES_SHORT, MONTH_NAMES_SHORT, useI18n } from '../lib/i18n';
import type { LeaderboardEntry, PublicUserProfile } from '../types/database';

const FAILED_AVATAR_URLS = new Set<string>();
const PRELOADED_AVATAR_URLS = new Set<string>();

function CachedAvatar({
  url,
  alt,
  initials,
  eager = false,
}: {
  url?: string | null;
  alt: string;
  initials: string;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState(() => (url ? FAILED_AVATAR_URLS.has(url) : false));

  useEffect(() => {
    setFailed(url ? FAILED_AVATAR_URLS.has(url) : false);
  }, [url]);

  if (!url || failed) {
    return <>{initials}</>;
  }

  return (
    <img
      src={url}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        FAILED_AVATAR_URLS.add(url);
        setFailed(true);
      }}
      className="w-full h-full object-cover"
    />
  );
}

interface LigaViewProps {
  entries: LeaderboardEntry[];
  currentUserId: string;
  currentUserRole?: 'admin' | 'developer' | 'teacher' | null;
  onRefresh: () => Promise<void>;
  onShowToast?: (msg: string) => void;
}

const LEAGUE_ROMANS = ['I', 'II', 'III', 'IV', 'V'] as const;

const LEAGUE_TIERS = {
  de: [
    { tier: 1, short: 'Bronze', title: 'Bronze-Liga' },
    { tier: 2, short: 'Silber', title: 'Silber-Liga' },
    { tier: 3, short: 'Gold', title: 'Gold-Liga' },
    { tier: 4, short: 'Rubin', title: 'Rubin-Liga' },
    { tier: 5, short: 'Diamant', title: 'Diamant-Liga' },
  ],
  en: [
    { tier: 1, short: 'Bronze', title: 'Bronze League' },
    { tier: 2, short: 'Silver', title: 'Silver League' },
    { tier: 3, short: 'Gold', title: 'Gold League' },
    { tier: 4, short: 'Ruby', title: 'Ruby League' },
    { tier: 5, short: 'Diamond', title: 'Diamond League' },
  ],
  ru: [
    { tier: 1, short: 'Бронза', title: 'Бронзовая лига' },
    { tier: 2, short: 'Серебро', title: 'Серебряная лига' },
    { tier: 3, short: 'Золото', title: 'Золотая лига' },
    { tier: 4, short: 'Рубин', title: 'Рубиновая лига' },
    { tier: 5, short: 'Алмаз', title: 'Алмазная лига' },
  ],
} as const;

function TrophyIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

function RedFlameIcon({ size = 13 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="streak-flame-active text-[#ef4444] shrink-0"
      aria-hidden="true"
    >
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
}

function getWeekCountdownLabel(daySingle: string, dayPlural: string, hrsShort: string): string {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun, 1 = Mon ... 5 = Fri, 6 = Sat
  const daysUntilFriday = (5 - day + 7) % 7;
  const endOfWeek = new Date(now);
  endOfWeek.setDate(now.getDate() + daysUntilFriday);
  endOfWeek.setHours(23, 59, 59, 999);
  const diffMs = Math.max(0, endOfWeek.getTime() - now.getTime());
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  return `${days} ${days === 1 ? daySingle : dayPlural} ${hours} ${hrsShort}`;
}

export const LigaView: React.FC<LigaViewProps> = ({
  entries,
  currentUserId,
  currentUserRole = null,
  onRefresh,
  onShowToast,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [viewedTierOverride, setViewedTierOverride] = useState<number | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<LeaderboardEntry | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicUserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('inappropriate_name');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const { lang, t } = useI18n();

  const REPORT_REASONS = useMemo(
    () => [
      {
        id: 'inappropriate_name',
        label:
          lang === 'en'
            ? 'Inappropriate name'
            : lang === 'ru'
            ? 'Неподходящее имя'
            : 'Unangemessener Name',
      },
      {
        id: 'inappropriate_avatar',
        label:
          lang === 'en'
            ? 'Inappropriate avatar'
            : lang === 'ru'
            ? 'Неподходящий аватар'
            : 'Unangemessenes Profilbild',
      },
      {
        id: 'spam',
        label:
          lang === 'en'
            ? 'Spam or abuse'
            : lang === 'ru'
            ? 'Спам или нарушения'
            : 'Spam / Missbrauch',
      },
      {
        id: 'other',
        label: lang === 'en' ? 'Other' : lang === 'ru' ? 'Другое' : 'Sonstiges',
      },
    ],
    [lang]
  );

  const handleSubmitReport = async () => {
    const targetId = publicProfile?.id || selectedEntry?.user_id;
    if (!targetId) return;
    setSubmittingReport(true);
    setReportError(null);
    try {
      const reasonObj = REPORT_REASONS.find((r) => r.id === reportReason);
      await submitUserReport({
        reportedUserId: targetId,
        reason: reasonObj?.label || reportReason,
        details: reportDetails,
      });
      setReportModalOpen(false);
      setReportDetails('');
      onShowToast?.(
        lang === 'en'
          ? 'Report submitted. Thank you.'
          : lang === 'ru'
          ? 'Жалоба отправлена. Спасибо.'
          : 'Meldung gesendet. Danke!'
      );
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : 'Meldung konnte nicht gesendet werden.'
      );
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleOpenProfile = async (entry?: LeaderboardEntry) => {
    if (!entry?.user_id) return;
    setSelectedEntry(entry);
    setPublicProfile(null);
    setLoadingProfile(true);
    try {
      const data = await fetchPublicUserProfile(entry.user_id);
      setPublicProfile(data);
    } finally {
      setLoadingProfile(false);
    }
  };

  const formatMemberSince = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const months = MONTH_NAMES_SHORT[lang];
    return `${t.profSince} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const formatLearningHours = (totalMinutes: number) => {
    if (totalMinutes < 60) return `${totalMinutes} ${t.profMinShort}`;
    const hrs = (totalMinutes / 60).toFixed(1).replace('.', ',');
    return `${hrs} ${t.profHrShort}`;
  };

  const publicWeekData = useMemo(() => {
    const activityList = publicProfile?.daily_activity || [];
    const byDate = new Map(
      activityList.map((a) => [String(a.activity_date || '').slice(0, 10), a])
    );
    const today = new Date();
    const raw: Array<{
      iso: string;
      short: string;
      full: string;
      mins: number;
      lessons: number;
      xp: number;
      isToday: boolean;
    }> = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(today);
      d.setDate(today.getDate() - offset);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${day}`;
      const rec = byDate.get(iso);
      const dow = d.getDay();
      raw.push({
        iso,
        short: DAY_NAMES_SHORT[lang][dow],
        full: DAY_NAMES_FULL[lang][dow],
        mins: Number(rec?.minutes_spent ?? 0),
        lessons: Number(rec?.lessons_completed ?? 0),
        xp: Number(rec?.xp_earned ?? 0),
        isToday: offset === 0,
      });
    }
    const maxMins = Math.max(15, ...raw.map((b) => b.mins));
    const bars = raw.map((b) => ({
      ...b,
      pct: b.mins === 0 ? 18 : Math.min(100, Math.max(26, Math.round((b.mins / maxMins) * 100))),
    }));
    const rollingWeekMinutes = bars.reduce((acc, b) => acc + b.mins, 0);
    const activeDaysCount = bars.filter((b) => b.mins > 0 || b.lessons > 0).length;
    return { bars, rollingWeekMinutes, activeDaysCount };
  }, [publicProfile?.daily_activity, lang]);

  const allRealUsers = entries.filter((e) => Boolean(e.user_id));
  const myEntry = allRealUsers.find((e) => e.user_id === currentUserId);
  const activeTier = Math.max(1, Math.min(5, myEntry?.league_tier ?? 1));
  const displayedTier = viewedTierOverride ?? activeTier;
  const tierCatalog = LEAGUE_TIERS[lang] ?? LEAGUE_TIERS.de;
  const displayedTierMeta = tierCatalog[displayedTier - 1] ?? tierCatalog[0];

  const realUsers = allRealUsers
    .filter((e) => Math.max(1, Math.min(5, e.league_tier ?? 1)) === displayedTier)
    .sort((a, b) => b.weekly_xp - a.weekly_xp);

  // Quietly pre-warm league avatar URLs into browser/SW cache once per session
  useEffect(() => {
    const urls = realUsers
      .slice(0, 15)
      .map((u) => u.avatar_url)
      .filter(
        (u): u is string =>
          typeof u === 'string' &&
          u.length > 0 &&
          !PRELOADED_AVATAR_URLS.has(u) &&
          !FAILED_AVATAR_URLS.has(u)
      );
    if (urls.length === 0) return;
    urls.forEach((u) => {
      PRELOADED_AVATAR_URLS.add(u);
      const img = new Image();
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.src = u;
    });
  }, [realUsers]);

  const countdownLabel = useMemo(
    () => getWeekCountdownLabel(t.ligaDay, t.ligaDays, t.ligaHoursShort),
    [t.ligaDay, t.ligaDays, t.ligaHoursShort]
  );

  const xpLocale = lang === 'en' ? 'en-US' : lang === 'ru' ? 'ru-RU' : 'de-DE';
  const formatXp = (xp: number) => `${(xp || 0).toLocaleString(xpLocale)} XP`;
  const formatUserLabel = (entry: LeaderboardEntry) =>
    isMe(entry) ? `${t.ligaYou} (${entry.display_name})` : entry.display_name;
  const roleLabel =
    currentUserRole === 'admin'
      ? 'Admin'
      : currentUserRole === 'developer'
      ? 'Developer'
      : currentUserRole === 'teacher'
      ? t.profTeacherBadge
      : null;

  const top1 = realUsers[0];
  const top2 = realUsers[1];
  const top3 = realUsers[2];
  const restUsers = realUsers.slice(3);
  const myIndexInDisplayed = realUsers.findIndex((e) => e.user_id === currentUserId);
  const myRankInDisplayed = myIndexInDisplayed >= 0 ? myIndexInDisplayed + 1 : null;
  const nextTierMeta = displayedTier < 5 ? tierCatalog[displayedTier] : null;
  const xpToTop3 =
    myRankInDisplayed && myRankInDisplayed > 3 && top3
      ? Math.max(1, top3.weekly_xp - (realUsers[myIndexInDisplayed]?.weekly_xp ?? 0) + 1)
      : 0;

  const isMe = (entry?: LeaderboardEntry) => entry?.user_id === currentUserId;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  if (selectedEntry) {
    const streakDays = publicProfile?.streak_days ?? selectedEntry.streak_days;
    const bestStreak = Math.max(publicProfile?.best_streak_days ?? 0, streakDays);
    const tierNum = Math.max(
      1,
      Math.min(5, publicProfile?.league_tier ?? selectedEntry.league_tier ?? activeTier)
    );
    const tierLabel = tierCatalog[tierNum - 1]?.title ?? `${t.ligaTitle} ${LEAGUE_ROMANS[tierNum - 1]}`;
    const displayName = publicProfile?.full_name || selectedEntry.display_name;
    const avatarUrl = publicProfile?.avatar_url || selectedEntry.avatar_url;
    const avatarInitials = publicProfile?.avatar_initials || selectedEntry.avatar_initials;

    return (
      <div className="animate-view-enter flex-1 overflow-y-auto no-scrollbar overscroll-y-contain w-full">
        <div className="px-5 pt-4 pb-36 space-y-5 max-w-[680px] mx-auto w-full">
          {/* Back button + Header matching ProfilView */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => {
                setSelectedEntry(null);
                setPublicProfile(null);
              }}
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
              <span>
                {lang === 'en'
                  ? 'Back to League'
                  : lang === 'ru'
                  ? 'Назад к лиге'
                  : 'Zurück zur Liga'}
              </span>
            </button>

            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                  {lang === 'en'
                    ? 'Learner Profile'
                    : lang === 'ru'
                    ? 'Профиль ученика'
                    : 'Lernprofil'}
                </p>
                <h1 className="text-[28px] font-bold tracking-tight text-[#fafafa] leading-tight mt-0.5">
                  {t.navProfil}
                </h1>
              </div>

              {selectedEntry.user_id && selectedEntry.user_id !== currentUserId && (
                <button
                  type="button"
                  onClick={() => {
                    setReportReason('inappropriate_name');
                    setReportDetails('');
                    setReportError(null);
                    setReportModalOpen(true);
                  }}
                  aria-label={lang === 'en' ? 'Report user' : 'Nutzer melden'}
                  title={lang === 'en' ? 'Report user' : 'Nutzer melden'}
                  className="w-10 h-10 rounded-full border border-[#27272a] bg-[#141416] hover:border-[#dc2626]/50 hover:text-[#dc2626] flex items-center justify-center text-[#a1a1aa] transition-colors cursor-pointer shrink-0"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                    <line x1="4" x2="4" y1="22" y2="15" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Identity Card (View-Only, identical to ProfilView) */}
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full border border-[#3f3f46] bg-[#1e1e22] flex items-center justify-center text-base font-bold text-[#fafafa] shrink-0 overflow-hidden">
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                avatarInitials
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[16px] font-bold text-[#fafafa] truncate">{displayName}</p>
                {publicProfile?.is_admin ? (
                  <span className="keep-dark-badge shrink-0 rounded-full border border-[#3f3f46] bg-[#fafafa] px-2 py-0.5 text-[10px] font-semibold text-[#18181b]">
                    Admin
                  </span>
                ) : publicProfile?.is_developer ? (
                  <span className="keep-dark-badge shrink-0 rounded-full border border-[#3f3f46] bg-[#fafafa] px-2 py-0.5 text-[10px] font-semibold text-[#18181b]">
                    Developer
                  </span>
                ) : publicProfile?.is_teacher ? (
                  <span className="keep-dark-badge shrink-0 rounded-full border border-[#3f3f46] bg-[#fafafa] px-2 py-0.5 text-[10px] font-semibold text-[#18181b]">
                    {t.profTeacherBadge}
                  </span>
                ) : publicProfile?.is_demo ? (
                  <span className="shrink-0 rounded-full border border-[#3f3f46] bg-[#27272a] px-2 py-0.5 text-[10px] font-semibold text-[#d4d4d8]">
                    Demo
                  </span>
                ) : null}
              </div>
              {publicProfile?.username && (
                <p className="text-[12px] text-[#a1a1aa] mt-0.5 truncate">
                  @{publicProfile.username}
                </p>
              )}
              {publicProfile?.created_at && (
                <p className="text-[11px] text-[#71717a] mt-0.5">
                  {formatMemberSince(publicProfile.created_at)}
                </p>
              )}
            </div>
          </div>

          {loadingProfile ? (
            <div className="py-12 flex items-center justify-center">
              <span className="w-6 h-6 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
            </div>
          ) : (
            <>
              {/* Stats Section Header */}
              <div className="pt-0.5">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                  {t.profOverview}
                </span>
              </div>

              {/* 2x2 Stats Grid matching ProfilView */}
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
                      fill={streakDays > 0 ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={streakDays > 0 ? 'streak-flame-active' : 'text-[#fafafa]'}
                    >
                      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-[20px] font-bold tracking-tight text-[#fafafa]">
                      {streakDays} {streakDays === 1 ? t.ligaDay : t.ligaDays}
                    </p>
                    <p className="text-[11px] text-[#71717a] mt-0.5">
                      {t.profRecord}: {bestStreak} {bestStreak === 1 ? t.ligaDay : t.ligaDays}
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
                      {formatLearningHours(publicWeekData.rollingWeekMinutes)}
                    </p>
                    <p className="text-[11px] text-[#71717a] mt-0.5">{t.profThisWeek}</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                      {lang === 'en' ? 'Total XP' : lang === 'ru' ? 'Всего XP' : 'Gesamt-XP'}
                    </span>
                    <span className="text-[10.5px] font-bold text-[#a1a1aa]">XP</span>
                  </div>
                  <div>
                    <p className="text-[20px] font-bold tracking-tight text-[#fafafa] tabular-nums">
                      {publicProfile?.total_xp ?? selectedEntry.weekly_xp}
                    </p>
                    <p className="text-[11px] text-[#71717a] mt-0.5">
                      {publicProfile?.weekly_xp ?? selectedEntry.weekly_xp} XP · {t.profThisWeek}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                      {lang === 'en'
                        ? 'Current League'
                        : lang === 'ru'
                        ? 'Текущая лига'
                        : 'Aktuelle Liga'}
                    </span>
                  </div>
                  <div>
                    <p className="text-[20px] font-bold tracking-tight text-[#fafafa] truncate">
                      {tierLabel}
                    </p>
                    <p className="text-[11px] text-[#71717a] mt-0.5">
                      {publicProfile?.completed_lessons_count ?? 0}{' '}
                      {lang === 'en'
                        ? 'lessons completed'
                        : lang === 'ru'
                        ? 'уроков пройдено'
                        : 'Lektionen erledigt'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Weekly Activity Bar Chart (exact 1:1 match with ProfilView) */}
              <div className="rounded-[22px] border border-[#27272a] bg-[#141416] p-4 space-y-2">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                    {t.profWeeklyActivity}
                  </p>
                  <p className="text-[15px] font-bold text-[#fafafa] mt-0.5">
                    {publicWeekData.activeDaysCount} {t.profActiveDaysOf7}
                  </p>
                </div>

                <div className="grid grid-cols-7 gap-2 items-end h-[132px] pt-[74px]">
                  {publicWeekData.bars.map((d, idx) => {
                    const alignClass =
                      idx === 0
                        ? 'left-0'
                        : idx === publicWeekData.bars.length - 1
                        ? 'right-0'
                        : 'left-1/2 -translate-x-1/2';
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
                              : `${d.lessons} ${
                                  d.lessons === 1 ? t.homeGoalLesson : t.homeGoalLessons
                                } · ${d.xp} XP`}
                          </p>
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
                          {d.short}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Report User Modal */}
        {reportModalOpen && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && !submittingReport) setReportModalOpen(false);
            }}
            className="fixed inset-0 z-[85] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
          >
            <div className="animate-modal-enter w-full max-w-[340px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4">
              <div className="space-y-1">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#dc2626]">
                  {lang === 'en' ? 'Report' : lang === 'ru' ? 'Жалоба' : 'Melden'}
                </p>
                <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                  {lang === 'en'
                    ? `Report ${displayName}`
                    : lang === 'ru'
                    ? `Пожаловаться на ${displayName}`
                    : `${displayName} melden`}
                </h4>
                <p className="text-[12px] text-[#a1a1aa] leading-relaxed">
                  {lang === 'en'
                    ? 'Select a reason. Administrators will review your report.'
                    : lang === 'ru'
                    ? 'Выбери причину. Администраторы проверят жалобу.'
                    : 'Wähle einen Grund aus. Administratoren prüfen deine Meldung.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {REPORT_REASONS.map((r) => {
                  const active = reportReason === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setReportReason(r.id)}
                      className={`rounded-xl border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'keep-dark-btn border-[#fafafa] bg-[#fafafa] text-[#18181b]'
                          : 'border-[#27272a] bg-[#0e0e10] text-[#a1a1aa] hover:text-[#fafafa]'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-[#a1a1aa]">
                  {lang === 'en' ? 'Details (optional)' : lang === 'ru' ? 'Подробности (необязательно)' : 'Details (optional)'}
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder={
                    lang === 'en'
                      ? 'Add any helpful context...'
                      : 'Kurze Beschreibung hinzufügen...'
                  }
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-[#dc2626]/60 resize-none"
                />
              </div>

              {reportError && (
                <p className="text-[11.5px] text-[#dc2626] bg-[#dc2626]/10 border border-[#dc2626]/30 rounded-xl px-3 py-2">
                  {reportError}
                </p>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={submittingReport}
                  onClick={() => void handleSubmitReport()}
                  className="w-full rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-40 text-[#fafafa] py-2.5 text-[13px] font-semibold flex items-center justify-center transition-colors cursor-pointer"
                >
                  {submittingReport ? (
                    <span className="w-4 h-4 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
                  ) : lang === 'en' ? (
                    'Submit report'
                  ) : lang === 'ru' ? (
                    'Отправить жалобу'
                  ) : (
                    'Meldung absenden'
                  )}
                </button>
                <button
                  type="button"
                  disabled={submittingReport}
                  onClick={() => setReportModalOpen(false)}
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#fafafa] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  {lang === 'en' ? 'Cancel' : lang === 'ru' ? 'Отмена' : 'Abbrechen'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="animate-view-enter flex-1 overflow-y-auto no-scrollbar overscroll-y-contain w-full">
      <div className="px-5 pt-4 pb-32 space-y-5 max-w-[680px] mx-auto w-full">
        {/* Clean Header Row (No trophy icon next to title) */}
        <div className="pt-1 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              {lang === 'en' ? 'LEAGUE' : lang === 'ru' ? 'ЛИГА' : 'LIGA'}
            </p>
            <h1 className="text-[28px] font-bold tracking-tight text-[#fafafa] leading-tight mt-0.5 truncate">
              {displayedTierMeta.title}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title={
              lang === 'en'
                ? 'Refresh leaderboard'
                : lang === 'ru'
                ? 'Обновить рейтинг'
                : 'Rangliste aktualisieren'
            }
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-3 py-1.5 text-[11.5px] font-medium text-[#d4d4d8] transition-colors cursor-pointer"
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
              className={`text-[#a1a1aa] ${refreshing ? 'animate-spin' : ''}`}
            >
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2 2" />
              <path d="M9 2h6" />
              <path d="M12 2v3" />
            </svg>
            <span className="tabular-nums">
              {lang === 'en'
                ? `${countdownLabel} left`
                : lang === 'ru'
                ? `Осталось ${countdownLabel}`
                : `Noch ${countdownLabel}`}
            </span>
          </button>
        </div>

        {/* 5-Tier Horizontal Pill Strip */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2 py-0.5">
          {tierCatalog.map((item) => {
            const isSelected = item.tier === displayedTier;
            return (
              <button
                key={item.tier}
                type="button"
                onClick={() => setViewedTierOverride(item.tier)}
                className={`w-full inline-flex items-center justify-center rounded-full border px-2 py-1.5 text-[11.5px] sm:text-[12.5px] truncate transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#52525b] bg-[#202024] text-[#fafafa] font-semibold'
                    : 'border-[#27272a] bg-[#121215] text-[#71717a] hover:text-[#d4d4d8] hover:border-[#3f3f46] font-medium'
                }`}
              >
                {item.tier === 5 && lang === 'de' ? (
                  <>
                    <span className="sm:hidden">Dia</span>
                    <span className="hidden sm:inline">{item.short}</span>
                  </>
                ) : (
                  <span className="truncate">{item.short}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Empty League State (0 users in selected tier) */}
        {realUsers.length === 0 ? (
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] px-6 py-10 flex flex-col items-center text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl border border-[#27272a] bg-[#18181b] flex items-center justify-center text-[#a1a1aa]">
              <TrophyIcon size={22} />
            </div>
            <div className="space-y-1 max-w-[300px]">
              <p className="text-[15px] font-semibold text-[#fafafa]">
                {lang === 'en'
                  ? `No learners in ${displayedTierMeta.title} yet`
                  : lang === 'ru'
                  ? `В «${displayedTierMeta.title}» пока никого нет`
                  : `Noch niemand in der ${displayedTierMeta.title}`}
              </p>
              <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">
                {lang === 'en'
                  ? 'Finish in the Top 3 at the end of the week to promote into the next league.'
                  : lang === 'ru'
                  ? 'Попади в Топ-3 в конце недели, чтобы перейти в следующую лигу.'
                  : 'Schaffe es am Ende der Woche in die Top 3 deiner Liga, um aufzusteigen.'}
              </p>
            </div>
            {displayedTier !== activeTier && (
              <button
                type="button"
                onClick={() => setViewedTierOverride(activeTier)}
                className="mt-1 rounded-full border border-[#3f3f46] bg-[#1e1e22] hover:bg-[#27272a] px-4 py-1.5 text-[12px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
              >
                {lang === 'en'
                  ? 'Back to your league'
                  : lang === 'ru'
                  ? 'К моей лиге'
                  : 'Zurück zu deiner Liga'}
              </button>
            )}
          </div>
        ) : (
          <>
        {/* Top 3 Elevated Cards (2. | 1. 🏆 | 3.) */}
        <div className="grid grid-cols-3 gap-2.5 items-end pt-1">
          {/* #2 */}
          <button
            type="button"
            disabled={!top2}
            onClick={() => top2 && void handleOpenProfile(top2)}
            className="rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] disabled:hover:border-[#27272a] px-2.5 pt-4 pb-4 flex flex-col items-center text-center min-h-[172px] justify-between transition-colors cursor-pointer disabled:cursor-default"
          >
            <span className="text-[18px] font-bold text-[#fafafa] leading-none">2.</span>
            {top2 ? (
              <>
                <div className="w-12 h-12 rounded-full border border-[#3f3f46] bg-[#1e1e22] flex items-center justify-center text-xs font-bold text-[#fafafa] overflow-hidden my-2.5">
                  <CachedAvatar url={top2.avatar_url} alt={top2.display_name} initials={top2.avatar_initials} eager />
                </div>
                <div className="w-full min-w-0">
                  <p className="text-[13px] font-semibold text-[#fafafa] truncate">
                    {formatUserLabel(top2)}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] tabular-nums mt-0.5">
                    {formatXp(top2.weekly_xp)}
                  </p>
                  {isMe(top2) && top2.streak_days > 0 && (
                    <span className="mt-1 inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-[#fafafa] tabular-nums">
                      <RedFlameIcon size={12} />
                      <span>{top2.streak_days}</span>
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full border border-dashed border-[#27272a] bg-[#111113] flex items-center justify-center text-xs text-[#52525b] my-2.5">
                  –
                </div>
                <div className="w-full">
                  <p className="text-[12px] font-medium text-[#71717a] truncate">{t.ligaOpenSpot}</p>
                  <p className="text-[11px] text-[#52525b] tabular-nums mt-0.5">0 XP</p>
                </div>
              </>
            )}
          </button>

          {/* #1 (Center, Taller) */}
          <button
            type="button"
            disabled={!top1}
            onClick={() => top1 && void handleOpenProfile(top1)}
            className="rounded-2xl border border-[#3f3f46] bg-[#18181b] hover:border-[#52525b] disabled:hover:border-[#3f3f46] px-2.5 pt-4 pb-5 flex flex-col items-center text-center min-h-[192px] justify-between transition-colors cursor-pointer disabled:cursor-default"
          >
            <span className="inline-flex items-center justify-center gap-1.5 text-[19px] font-bold text-[#fafafa] leading-none">
              <span>1.</span>
              <TrophyIcon size={16} className="text-[#fafafa]" />
            </span>
            {top1 ? (
              <>
                <div className="w-14 h-14 rounded-full border border-[#52525b] bg-[#222226] flex items-center justify-center text-sm font-bold text-[#fafafa] overflow-hidden my-2.5">
                  <CachedAvatar url={top1.avatar_url} alt={top1.display_name} initials={top1.avatar_initials} eager />
                </div>
                <div className="w-full min-w-0">
                  <p className="text-[13.5px] font-bold text-[#fafafa] truncate">
                    {formatUserLabel(top1)}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] tabular-nums mt-0.5">
                    {formatXp(top1.weekly_xp)}
                  </p>
                  {isMe(top1) && top1.streak_days > 0 && (
                    <span className="mt-1 inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-[#fafafa] tabular-nums">
                      <RedFlameIcon size={12} />
                      <span>{top1.streak_days}</span>
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="w-14 h-14 rounded-full border border-dashed border-[#3f3f46] bg-[#141416] flex items-center justify-center text-sm text-[#52525b] my-2.5">
                  –
                </div>
                <div className="w-full">
                  <p className="text-[12px] font-medium text-[#71717a] truncate">{t.ligaStillOpen}</p>
                  <p className="text-[11px] text-[#52525b] tabular-nums mt-0.5">0 XP</p>
                </div>
              </>
            )}
          </button>

          {/* #3 */}
          <button
            type="button"
            disabled={!top3}
            onClick={() => top3 && void handleOpenProfile(top3)}
            className="rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] disabled:hover:border-[#27272a] px-2.5 pt-4 pb-4 flex flex-col items-center text-center min-h-[172px] justify-between transition-colors cursor-pointer disabled:cursor-default"
          >
            <span className="text-[18px] font-bold text-[#fafafa] leading-none">3.</span>
            {top3 ? (
              <>
                <div className="w-12 h-12 rounded-full border border-[#3f3f46] bg-[#1e1e22] flex items-center justify-center text-xs font-bold text-[#fafafa] overflow-hidden my-2.5">
                  <CachedAvatar url={top3.avatar_url} alt={top3.display_name} initials={top3.avatar_initials} eager />
                </div>
                <div className="w-full min-w-0">
                  <p className="text-[13px] font-semibold text-[#fafafa] truncate">
                    {formatUserLabel(top3)}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] tabular-nums mt-0.5">
                    {formatXp(top3.weekly_xp)}
                  </p>
                  {isMe(top3) && top3.streak_days > 0 && (
                    <span className="mt-1 inline-flex items-center justify-center gap-1 text-[11px] font-semibold text-[#fafafa] tabular-nums">
                      <RedFlameIcon size={12} />
                      <span>{top3.streak_days}</span>
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full border border-dashed border-[#27272a] bg-[#111113] flex items-center justify-center text-xs text-[#52525b] my-2.5">
                  –
                </div>
                <div className="w-full">
                  <p className="text-[12px] font-medium text-[#71717a] truncate">{t.ligaOpenSpot}</p>
                  <p className="text-[11px] text-[#52525b] tabular-nums mt-0.5">0 XP</p>
                </div>
              </>
            )}
          </button>
        </div>

        {/* Remaining Ranks (4.+) */}
        {restUsers.length > 0 && (
          <div className="pt-1">
            {restUsers.map((entry, idx) => {
              const rank = idx + 4;
              const me = isMe(entry);

              if (me) {
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => void handleOpenProfile(entry)}
                    className="w-full text-left rounded-2xl border border-[#27272a] bg-[#18181b] hover:bg-[#1f1f24] px-4 py-3.5 my-1.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-[13px] font-medium text-[#a1a1aa] w-6 shrink-0 tabular-nums">
                        {rank}.
                      </span>
                      <div className="w-9 h-9 rounded-full border border-[#3f3f46] bg-[#27272a] flex items-center justify-center text-[11px] font-bold text-[#fafafa] shrink-0 overflow-hidden">
                        <CachedAvatar url={entry.avatar_url} alt={entry.display_name} initials={entry.avatar_initials} />
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[14px] font-semibold text-[#fafafa] truncate">
                          {formatUserLabel(entry)}
                        </span>
                        {roleLabel && (
                          <span className="shrink-0 rounded-full bg-[#27272a] border border-[#3f3f46] px-2.5 py-0.5 text-[11px] font-medium text-[#d4d4d8]">
                            {roleLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0">
                      <span className="text-[13px] font-medium text-[#a1a1aa] tabular-nums">
                        {formatXp(entry.weekly_xp)}
                      </span>
                      {entry.streak_days > 0 && (
                        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#fafafa] tabular-nums mt-0.5">
                          <RedFlameIcon size={13} />
                          <span>{entry.streak_days}</span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              }

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => void handleOpenProfile(entry)}
                  className="w-full text-left border-b border-[#27272a]/70 last:border-b-0 hover:bg-[#141416]/70 px-3 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[13px] font-medium text-[#a1a1aa] w-6 shrink-0 tabular-nums">
                      {rank}.
                    </span>
                    <div className="w-9 h-9 rounded-full border border-[#27272a] bg-[#18181b] flex items-center justify-center text-[11px] font-bold text-[#e4e4e7] shrink-0 overflow-hidden">
                      <CachedAvatar url={entry.avatar_url} alt={entry.display_name} initials={entry.avatar_initials} />
                    </div>
                    <span className="text-[14px] font-medium text-[#fafafa] truncate">
                      {entry.display_name}
                    </span>
                  </div>

                  <span className="text-[13px] font-medium text-[#a1a1aa] tabular-nums shrink-0">
                    {formatXp(entry.weekly_xp)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Compact Status & League Info Cards when league has few users (< 7) */}
        {realUsers.length < 7 && (
          <div className="space-y-3 pt-1">
            {myEntry && displayedTier === activeTier && myRankInDisplayed !== null && myRankInDisplayed <= 3 && (
              <button
                type="button"
                onClick={() => void handleOpenProfile(myEntry)}
                className="w-full text-left rounded-2xl border border-[#27272a] bg-[#18181b] hover:bg-[#1f1f24] px-4 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-[13px] font-semibold text-[#fafafa] w-6 shrink-0 tabular-nums">
                    {myRankInDisplayed}.
                  </span>
                  <div className="w-9 h-9 rounded-full border border-[#3f3f46] bg-[#27272a] flex items-center justify-center text-[11px] font-bold text-[#fafafa] shrink-0 overflow-hidden">
                    {myEntry.avatar_url ? (
                      <img
                        src={myEntry.avatar_url}
                        alt={myEntry.display_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      myEntry.avatar_initials
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[14px] font-semibold text-[#fafafa] truncate">
                        {formatUserLabel(myEntry)}
                      </span>
                      {roleLabel && (
                        <span className="shrink-0 rounded-full bg-[#27272a] border border-[#3f3f46] px-2.5 py-0.5 text-[11px] font-medium text-[#d4d4d8]">
                          {roleLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#a1a1aa] truncate mt-0.5">
                      {nextTierMeta
                        ? lang === 'en'
                          ? `On promotion track · ${nextTierMeta.title}`
                          : lang === 'ru'
                          ? `На пути к повышению · ${nextTierMeta.title}`
                          : `Aufstiegskurs · ${nextTierMeta.title}`
                        : lang === 'en'
                        ? 'Top league reached'
                        : lang === 'ru'
                        ? 'Высшая лига достигнута'
                        : 'Höchste Liga erreicht'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <span className="text-[13px] font-medium text-[#a1a1aa] tabular-nums">
                    {formatXp(myEntry.weekly_xp)}
                  </span>
                  {myEntry.streak_days > 0 && (
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#fafafa] tabular-nums mt-0.5">
                      <RedFlameIcon size={13} />
                      <span>{myEntry.streak_days}</span>
                    </span>
                  )}
                </div>
              </button>
            )}

            <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a]/70">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-[12.5px] text-[#a1a1aa]">
                  {lang === 'en'
                    ? 'Weekly promotion'
                    : lang === 'ru'
                    ? 'Повышение за неделю'
                    : 'Wöchentlicher Aufstieg'}
                </span>
                <span className="text-[12.5px] font-semibold text-[#fafafa] text-right">
                  {nextTierMeta
                    ? lang === 'en'
                      ? `Top 3 → ${nextTierMeta.short}`
                      : lang === 'ru'
                      ? `Топ 3 → ${nextTierMeta.short}`
                      : `Top 3 → ${nextTierMeta.short}`
                    : lang === 'en'
                    ? 'Max tier'
                    : lang === 'ru'
                    ? 'Макс. лига'
                    : 'Höchste Stufe'}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-[12.5px] text-[#a1a1aa]">
                  {lang === 'en'
                    ? 'Active learners'
                    : lang === 'ru'
                    ? 'Участников в лиге'
                    : 'Teilnehmer in dieser Liga'}
                </span>
                <span className="text-[12.5px] font-semibold text-[#fafafa] tabular-nums">
                  {realUsers.length}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-[12.5px] text-[#a1a1aa]">
                  {lang === 'en'
                    ? 'Evaluation'
                    : lang === 'ru'
                    ? 'Итоги недели'
                    : 'Wochen-Auswertung'}
                </span>
                <span className="text-[12.5px] font-medium text-[#d4d4d8]">
                  {xpToTop3 > 0
                    ? lang === 'en'
                      ? `${formatXp(xpToTop3)} to Top 3`
                      : lang === 'ru'
                      ? `Ещё ${formatXp(xpToTop3)} до Топ 3`
                      : `Noch ${formatXp(xpToTop3)} bis Top 3`
                    : lang === 'en'
                    ? 'Every Friday · Weekly XP'
                    : lang === 'ru'
                    ? 'Каждую пятницу · XP за неделю'
                    : 'Jeden Freitag · Wochen-XP'}
                </span>
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
};
