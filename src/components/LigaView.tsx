import React, { useMemo, useState } from 'react';
import { fetchPublicUserProfile, submitUserReport } from '../lib/api';
import { DAY_NAMES_FULL, DAY_NAMES_SHORT, MONTH_NAMES_SHORT, useI18n } from '../lib/i18n';
import type { LeaderboardEntry, PublicUserProfile } from '../types/database';

interface LigaViewProps {
  entries: LeaderboardEntry[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
  onShowToast?: (msg: string) => void;
}

const LEAGUE_ROMANS = ['I', 'II', 'III', 'IV', 'V'] as const;

const LEAGUE_TIER_NAMES: Record<'de' | 'en' | 'ru', readonly string[]> = {
  de: ['Fundament', 'Aufsteiger', 'Fortgeschritten', 'Meister', 'Legende'],
  en: ['Foundation', 'Challenger', 'Contender', 'Master', 'Legend'],
  ru: ['Фундамент', 'Претендент', 'Профи', 'Мастер', 'Легенда'],
};

function getCurrentLeagueWeekStartBerlinIso(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const year = Number(parts.find((p) => p.type === 'year')?.value);
    const month = Number(parts.find((p) => p.type === 'month')?.value);
    const day = Number(parts.find((p) => p.type === 'day')?.value);
    if (year && month && day) {
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      const dow = utcDate.getUTCDay(); // 0=Sun..6=Sat
      const offsetToSat = (dow + 1) % 7;
      utcDate.setUTCDate(utcDate.getUTCDate() - offsetToSat);
      return utcDate.toISOString().slice(0, 10);
    }
  } catch {
    // fallback to local calendar date
  }
  const d = new Date();
  const dow = d.getDay();
  d.setDate(d.getDate() - ((dow + 1) % 7));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function LeagueEmblem({
  tier,
  stroke,
  size = 24,
}: {
  tier: number;
  stroke: string;
  size?: number;
}) {
  // 5 distinct, iconic math-league emblems for Graph-Liga I..V
  switch (tier) {
    case 1:
      // Liga I: Coordinate Axes & Origin (Fundament)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 20h16" />
          <path d="M4 20V4" />
          <path d="m7 15 4-4 3 2 5-6" />
          <circle cx="19" cy="7" r="1.4" fill={stroke} stroke="none" />
        </svg>
      );
    case 2:
      // Liga II: Parabolic Arc & Vertex (Aufsteiger)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19C6.5 7 17.5 7 20 19" />
          <path d="M3 19h18" strokeOpacity="0.45" />
          <circle cx="12" cy="10" r="2" fill={stroke} stroke="none" />
        </svg>
      );
    case 3:
      // Liga III: Geometric Delta Prism (Fortgeschritten)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3 21 19H3L12 3Z" />
          <path d="M12 9 16.5 17H7.5L12 9Z" strokeOpacity="0.6" />
          <circle cx="12" cy="14.5" r="1.3" fill={stroke} stroke="none" />
        </svg>
      );
    case 4:
      // Liga IV: Master 4-Point Compass Star / Diamond (Meister)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={stroke}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 2 14.9 9.1 22 12l-7.1 2.9L12 22l-2.9-7.1L2 12l7.1-2.9L12 2Z" />
          <circle cx="12" cy="12" r="2.2" fill={stroke} stroke="none" />
        </svg>
      );
    case 5:
    default:
      // Liga V: Crowned Grandmaster Emblem (Legende)
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={stroke}
          strokeWidth="1.95"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 17 5.5 7.5 10 12l2-6 2 6 4.5-4.5L21 17H3Z" />
          <path d="M4.5 20.5h15" />
          <circle cx="12" cy="4.2" r="1.1" fill={stroke} stroke="none" />
        </svg>
      );
  }
}

function LeagueShieldIcon({
  tier,
  state,
}: {
  tier: number;
  state: 'active' | 'passed' | 'locked';
}) {
  const roman = LEAGUE_ROMANS[tier - 1];

  // Distinct shield silhouettes that evolve from League I -> V
  const outerPath =
    tier === 5
      ? 'M32 2 L59 12 L56 38 L32 69 L8 38 L5 12 Z'
      : tier === 4
      ? 'M32 3 L57 14 L57 35 C57 50 45 62 32 68 C19 62 7 50 7 35 V14 Z'
      : tier === 3
      ? 'M32 4 L56 15 V41 L32 68 L8 41 V15 Z'
      : 'M32 4 L56 13 V34 C56 50 45 61.5 32 67.5 C19 61.5 8 50 8 34 V13 Z';

  const innerPath =
    tier === 5
      ? 'M32 8.5 L53 16.5 L50.5 36.5 L32 62 L13.5 36.5 L11 16.5 Z'
      : tier === 4
      ? 'M32 9.5 L51 18 V35 C51 47 42 56.5 32 61.5 C22 56.5 13 47 13 35 V18 Z'
      : tier === 3
      ? 'M32 10 L50 18.5 V39.5 L32 61 L14 39.5 V18.5 Z'
      : 'M32 10 L50 17 V34 C50 46.5 41.5 56 32 61 C22.5 56 14 46.5 14 34 V17 Z';

  if (state === 'active') {
    return (
      <div className="relative w-[68px] h-[76px] flex items-center justify-center drop-shadow-[0_0_22px_rgba(250,250,250,0.18)]">
        <svg viewBox="0 0 64 72" className="w-full h-full">
          <defs>
            <linearGradient id={`activeLeagueGrad-${tier}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fafafa" />
              <stop offset="100%" stopColor="#a1a1aa" />
            </linearGradient>
          </defs>
          <path
            d={outerPath}
            fill={`url(#activeLeagueGrad-${tier})`}
            stroke="#fafafa"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d={innerPath} fill="#141416" stroke="#27272a" strokeWidth="1" strokeLinejoin="round" />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center -mt-1">
          <LeagueEmblem tier={tier} stroke="#fafafa" size={23} />
          <span className="font-mono text-[9px] font-bold tracking-[0.14em] text-[#a1a1aa] mt-0.5 leading-none">
            {roman}
          </span>
        </div>
      </div>
    );
  }

  if (state === 'locked') {
    return (
      <div className="relative w-11 h-12 flex items-center justify-center opacity-55">
        <svg viewBox="0 0 64 72" className="w-full h-full">
          <path
            d={outerPath}
            fill="#121214"
            stroke="#27272a"
            strokeWidth="2.4"
            strokeDasharray="5 4"
            strokeLinejoin="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center -mt-0.5">
          <LeagueEmblem tier={tier} stroke="#52525b" size={14} />
          <span className="font-mono text-[7.5px] font-semibold text-[#52525b] mt-0.5 leading-none">
            {roman}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-11 h-12 flex items-center justify-center opacity-80">
      <svg viewBox="0 0 64 72" className="w-full h-full">
        <path
          d={outerPath}
          fill="#1e1e22"
          stroke="#52525b"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center -mt-0.5">
        <LeagueEmblem tier={tier} stroke="#d4d4d8" size={15} />
        <span className="font-mono text-[8px] font-semibold text-[#a1a1aa] mt-0.5 leading-none">
          {roman}
        </span>
      </div>
    </div>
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
  onRefresh,
  onShowToast,
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [previewTier, setPreviewTier] = useState<number | null>(null);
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
  const viewTier = previewTier ? Math.max(1, Math.min(5, previewTier)) : activeTier;
  const activeRoman = LEAGUE_ROMANS[activeTier - 1];
  const viewRoman = LEAGUE_ROMANS[viewTier - 1];
  const nextViewRoman = viewTier < 5 ? LEAGUE_ROMANS[viewTier] : null;
  const nextActiveRoman = activeTier < 5 ? LEAGUE_ROMANS[activeTier] : null;
  const viewTierName = LEAGUE_TIER_NAMES[lang][viewTier - 1];
  const isViewingOwnTier = viewTier === activeTier;

  const realUsers = allRealUsers
    .filter((e) => Math.max(1, Math.min(5, e.league_tier ?? 1)) === viewTier)
    .sort((a, b) => b.weekly_xp - a.weekly_xp);

  const myTierUsers = useMemo(
    () =>
      isViewingOwnTier
        ? realUsers
        : allRealUsers
            .filter((e) => Math.max(1, Math.min(5, e.league_tier ?? 1)) === activeTier)
            .sort((a, b) => b.weekly_xp - a.weekly_xp),
    [isViewingOwnTier, realUsers, allRealUsers, activeTier]
  );

  const myRank = myTierUsers.findIndex((e) => e.user_id === currentUserId) + 1;
  const myWeeklyXp = myEntry?.weekly_xp ?? 0;
  const thirdPlaceXp = myTierUsers[2]?.weekly_xp ?? 0;
  const inPromoZone = myRank > 0 && myRank <= 3 && myWeeklyXp > 0 && activeTier < 5;
  const xpToPromo =
    activeTier >= 5 || inPromoZone
      ? 0
      : myRank > 0 && myRank <= 3
      ? 1
      : Math.max(1, thirdPlaceXp - myWeeklyXp + (thirdPlaceXp > 0 ? 1 : 0));
  const promoProgressPct = inPromoZone
    ? 100
    : thirdPlaceXp > 0
    ? Math.min(95, Math.max(myWeeklyXp > 0 ? 14 : 6, Math.round((myWeeklyXp / (thirdPlaceXp + 1)) * 100)))
    : myWeeklyXp > 0
    ? 100
    : 6;

  const currentWeekStartIso = useMemo(() => getCurrentLeagueWeekStartBerlinIso(), []);
  const wasPromotedThisWeek = Boolean(
    myEntry?.last_promoted_week &&
      myEntry.last_promoted_week.slice(0, 10) === currentWeekStartIso &&
      activeTier > 1
  );

  const countdownLabel = useMemo(
    () => getWeekCountdownLabel(t.ligaDay, t.ligaDays, t.ligaHoursShort),
    [t.ligaDay, t.ligaDays, t.ligaHoursShort]
  );

  const top1 = realUsers[0];
  const top2 = realUsers[1];
  const top3 = realUsers[2];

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
    const tierRoman = LEAGUE_ROMANS[tierNum - 1];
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
                ) : null}
              </div>
              {publicProfile?.username && (
                <p className="text-[12px] text-[#a1a1aa] mt-0.5 truncate">
                  <span style={{ fontFamily: "'Roboto', sans-serif" }}>@</span>
                  {publicProfile.username}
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
                    <span className="font-mono text-[10.5px] font-bold text-[#a1a1aa]">XP</span>
                  </div>
                  <div>
                    <p className="font-mono text-[20px] font-bold tracking-tight text-[#fafafa]">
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
                      {t.ligaTitle} {tierRoman}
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
      <div className="px-5 pt-4 pb-32 space-y-4 max-w-[680px] mx-auto w-full">
        {/* Weekly Promotion Celebration Banner (shown during the week after advancing) */}
        {wasPromotedThisWeek && isViewingOwnTier && (
          <div className="animate-accordion-open rounded-2xl border border-[#3f3f46] bg-[#141416] px-4 py-3 flex items-center gap-3">
            <span className="keep-dark-btn w-8 h-8 rounded-xl bg-[#fafafa] text-[#18181b] flex items-center justify-center shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m18 15-6-6-6 6" />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-bold text-[#fafafa]">
                {lang === 'en'
                  ? `Promoted to ${t.ligaTitle} ${activeRoman}!`
                  : lang === 'ru'
                  ? `Повышение в ${t.ligaTitle} ${activeRoman}!`
                  : `Aufgestiegen in ${t.ligaTitle} ${activeRoman}!`}
              </p>
              <p className="text-[11px] text-[#a1a1aa] truncate">
                {lang === 'en'
                  ? 'You finished last week in the Top 3.'
                  : lang === 'ru'
                  ? 'Ты завершил прошлую неделю в топ-3.'
                  : 'Du hast letzte Woche unter den Top 3 beendet.'}
              </p>
            </div>
          </div>
        )}

        {/* Overhauled Interactive 5-Tier League Hero Card */}
        <div className="rounded-[26px] border border-[#27272a] bg-[#141416] px-4 pt-4 pb-4 space-y-4">
          {/* Interactive 5-Tier Shield Selector */}
          <div className="flex items-center justify-center gap-2 pt-0.5">
            {[1, 2, 3, 4, 5].map((tier) => {
              const tierState: 'active' | 'passed' | 'locked' =
                tier === viewTier ? 'active' : tier <= activeTier ? 'passed' : 'locked';
              const isMyOwnTier = tier === activeTier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setPreviewTier(tier === activeTier ? null : tier)}
                  title={`${t.ligaTitle} ${LEAGUE_ROMANS[tier - 1]}`}
                  aria-label={`${t.ligaTitle} ${LEAGUE_ROMANS[tier - 1]}`}
                  className="relative flex flex-col items-center cursor-pointer transition-transform active:scale-95"
                >
                  <LeagueShieldIcon tier={tier} state={tierState} />
                  {isMyOwnTier && viewTier !== activeTier && (
                    <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-[#fafafa]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* League Title, Tier Subtitle & Countdown */}
          <div className="flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                {viewTierName}
              </span>
              {!isViewingOwnTier && (
                <span className="rounded-full border border-[#3f3f46] bg-[#18181b] px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#a1a1aa]">
                  {lang === 'en' ? 'Preview' : lang === 'ru' ? 'Обзор' : 'Vorschau'}
                </span>
              )}
            </div>

            <h1 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-tight mt-0.5">
              {t.ligaTitle} {viewRoman}
            </h1>
            <p className="text-[12px] text-[#a1a1aa] mt-1">
              {nextViewRoman
                ? `${t.ligaPromotePrefix} ${nextViewRoman}${t.ligaPromoteSuffix ? ` ${t.ligaPromoteSuffix}` : ''}`
                : t.ligaMaxTier}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#27272a] bg-[#0e0e10] px-3 py-1 font-mono text-[11px] font-medium text-[#e4e4e7]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#a1a1aa"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>{countdownLabel}</span>
              </div>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="inline-flex items-center gap-1 rounded-full border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] px-2.5 py-1 text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                title={lang === 'en' ? 'Refresh rankings' : lang === 'ru' ? 'Обновить рейтинг' : 'Rangliste aktualisieren'}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={refreshing ? 'animate-spin' : ''}
                >
                  <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
                <span>Live</span>
              </button>

              {!isViewingOwnTier && (
                <button
                  type="button"
                  onClick={() => setPreviewTier(null)}
                  className="keep-dark-btn inline-flex items-center gap-1 rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <span>
                    {lang === 'en'
                      ? `Back to ${t.ligaTitle} ${activeRoman}`
                      : lang === 'ru'
                      ? `К лиге ${activeRoman}`
                      : `Zu ${t.ligaTitle} ${activeRoman}`}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Personal Weekly Promotion Status Strip */}
          {myEntry && isViewingOwnTier && (
            <div className="rounded-2xl border border-[#27272a] bg-[#0e0e10] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold text-[#fafafa]">
                    #{myRank > 0 ? myRank : '–'}
                  </span>
                  <span className="text-[#52525b]">·</span>
                  <span className="font-mono font-semibold text-[#e4e4e7]">
                    {myWeeklyXp} XP
                  </span>
                </div>

                {activeTier >= 5 ? (
                  <span className="text-[11px] font-semibold text-[#fafafa]">
                    {lang === 'en'
                      ? 'Top League'
                      : lang === 'ru'
                      ? 'Высшая лига'
                      : 'Höchste Liga'}
                  </span>
                ) : inPromoZone ? (
                  <span className="keep-dark-btn inline-flex items-center gap-1 rounded-full bg-[#fafafa] text-[#18181b] px-2.5 py-0.5 text-[10.5px] font-bold">
                    <span>↑</span>
                    <span>
                      {lang === 'en'
                        ? `On pace for ${t.ligaTitle} ${nextActiveRoman}`
                        : lang === 'ru'
                        ? `Вверх в ${t.ligaTitle} ${nextActiveRoman}`
                        : `Aufstiegsplatz · ${t.ligaTitle} ${nextActiveRoman}`}
                    </span>
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-[#a1a1aa]">
                    {lang === 'en'
                      ? `${xpToPromo} XP to Top 3`
                      : lang === 'ru'
                      ? `Ещё ${xpToPromo} XP до топ-3`
                      : `Noch ${xpToPromo} XP bis Platz 3`}
                  </span>
                )}
              </div>

              {activeTier < 5 && (
                <div className="h-1.5 w-full rounded-full bg-[#27272a] overflow-hidden">
                  <div
                    className="progress-bar-fill h-full rounded-full bg-[#fafafa] transition-all duration-300"
                    style={{ width: `${promoProgressPct}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top 3 Staggered Pedestal Podium (100% Real Users) */}
        <div className="grid grid-cols-3 gap-2.5 items-end pt-1 px-0.5">
          {/* #2 */}
          <div className="flex flex-col items-center">
            {top2 ? (
              <button
                type="button"
                onClick={() => void handleOpenProfile(top2)}
                className="flex flex-col items-center max-w-full group cursor-pointer"
              >
                <div className="w-11 h-11 rounded-full border border-[#52525b] group-hover:border-[#fafafa] bg-[#1e1e22] flex items-center justify-center text-xs font-bold text-[#fafafa] shadow-md overflow-hidden transition-colors">
                  {top2.avatar_url ? (
                    <img
                      src={top2.avatar_url}
                      alt={top2.display_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    top2.avatar_initials
                  )}
                </div>
                <p className="text-[12px] font-semibold text-[#fafafa] mt-2 truncate max-w-full">
                  {isMe(top2) ? t.ligaYou : top2.display_name}
                </p>
                <p className="font-mono text-[10.5px] text-[#a1a1aa] mb-2">{top2.weekly_xp} XP</p>
              </button>
            ) : (
              <>
                <div className="w-11 h-11 rounded-full border border-dashed border-[#27272a] bg-[#141416] flex items-center justify-center text-xs font-mono text-[#52525b]">
                  –
                </div>
                <p className="text-[11px] font-medium text-[#71717a] mt-2">{t.ligaOpenSpot}</p>
                <p className="font-mono text-[10px] text-[#52525b] mb-2">0 XP</p>
              </>
            )}
            <div className="liga-podium-2 w-full h-[58px] rounded-t-2xl rounded-b-lg border border-[#27272a] bg-gradient-to-b from-[#1f1f24] to-[#121214] flex flex-col items-center justify-center">
              <span className="font-mono text-[20px] font-bold text-[#a1a1aa] leading-none">2</span>
            </div>
          </div>

          {/* #1 */}
          <div className="flex flex-col items-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mb-1.5 text-[#fafafa]"
            >
              <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
              <path d="M5 21h14" />
            </svg>
            {top1 ? (
              <button
                type="button"
                onClick={() => void handleOpenProfile(top1)}
                className="flex flex-col items-center max-w-full group cursor-pointer"
              >
                <div className="w-14 h-14 rounded-full border-2 border-[#fafafa] bg-[#18181b] flex items-center justify-center text-sm font-bold text-[#fafafa] shadow-[0_0_24px_rgba(250,250,250,0.16)] group-hover:scale-105 transition-transform overflow-hidden">
                  {top1.avatar_url ? (
                    <img
                      src={top1.avatar_url}
                      alt={top1.display_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    top1.avatar_initials
                  )}
                </div>
                <p className="text-[13px] font-bold text-[#fafafa] mt-2 truncate max-w-full">
                  {isMe(top1) ? t.ligaYou : top1.display_name}
                </p>
                <span className="keep-dark-btn mt-0.5 mb-2 rounded-full bg-[#fafafa] text-[#18181b] px-2 py-0.5 font-mono text-[10px] font-bold">
                  {top1.weekly_xp} XP
                </span>
              </button>
            ) : (
              <>
                <div className="w-14 h-14 rounded-full border border-dashed border-[#3f3f46] bg-[#141416] flex items-center justify-center text-sm font-mono text-[#52525b]">
                  –
                </div>
                <p className="text-[12px] font-medium text-[#71717a] mt-2">{t.ligaStillOpen}</p>
                <p className="font-mono text-[10px] text-[#52525b] mb-2">0 XP</p>
              </>
            )}
            <div className="liga-podium-1 w-full h-[80px] rounded-t-2xl rounded-b-lg border border-[#3f3f46] bg-gradient-to-b from-[#2a2a30] to-[#141416] flex flex-col items-center justify-center">
              <span className="font-mono text-[26px] font-bold text-[#fafafa] leading-none">1</span>
            </div>
          </div>

          {/* #3 */}
          <div className="flex flex-col items-center">
            {top3 ? (
              <button
                type="button"
                onClick={() => void handleOpenProfile(top3)}
                className="flex flex-col items-center max-w-full group cursor-pointer"
              >
                <div className="w-11 h-11 rounded-full border-2 border-[#a1a1aa] group-hover:border-[#fafafa] bg-[#27272a] flex items-center justify-center text-xs font-bold text-[#fafafa] shadow-md overflow-hidden transition-colors">
                  {top3.avatar_url ? (
                    <img
                      src={top3.avatar_url}
                      alt={top3.display_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    top3.avatar_initials
                  )}
                </div>
                <p className="text-[12px] font-semibold text-[#fafafa] mt-2 truncate max-w-full">
                  {isMe(top3) ? t.ligaYou : top3.display_name}
                </p>
                <p className="font-mono text-[10.5px] text-[#e4e4e7] mb-2">{top3.weekly_xp} XP</p>
              </button>
            ) : (
              <>
                <div className="w-11 h-11 rounded-full border border-dashed border-[#27272a] bg-[#141416] flex items-center justify-center text-xs font-mono text-[#52525b]">
                  –
                </div>
                <p className="text-[11px] font-medium text-[#71717a] mt-2">{t.ligaOpenSpot}</p>
                <p className="font-mono text-[10px] text-[#52525b] mb-2">0 XP</p>
              </>
            )}
            <div className="liga-podium-3 w-full h-[46px] rounded-t-2xl rounded-b-lg border border-[#3f3f46] bg-gradient-to-b from-[#232329] to-[#121214] flex flex-col items-center justify-center">
              <span className="font-mono text-[18px] font-bold text-[#e4e4e7] leading-none">3</span>
            </div>
          </div>
        </div>

        {/* Leaderboard Section Header */}
        <div className="flex items-center justify-between pt-1 px-0.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
            {t.ligaRankings} · {realUsers.length} {realUsers.length === 1 ? t.ligaMember : t.ligaMembers}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
            {t.ligaXpWeek}
          </span>
        </div>

        {/* Grouped Leaderboard Card */}
        {realUsers.length === 0 ? (
          <div className="rounded-[22px] border border-[#27272a] bg-[#141416] p-6 text-center space-y-1.5">
            <p className="text-[13.5px] font-semibold text-[#fafafa]">
              {lang === 'en'
                ? `No learners in ${t.ligaTitle} ${viewRoman} yet`
                : lang === 'ru'
                ? `В ${t.ligaTitle} ${viewRoman} пока никого нет`
                : `Noch niemand in ${t.ligaTitle} ${viewRoman}`}
            </p>
            <p className="text-[12px] text-[#71717a]">
              {lang === 'en'
                ? 'Top 3 learners advance each Friday at 23:59.'
                : lang === 'ru'
                ? 'Топ-3 участников переходят выше каждую пятницу в 23:59.'
                : 'Die Top 3 steigen jeden Freitag um 23:59 Uhr auf.'}
            </p>
          </div>
        ) : (
          <div className="rounded-[22px] border border-[#27272a] bg-[#141416] overflow-hidden divide-y divide-[#27272a]/70">
            {realUsers.map((entry, idx) => {
              const rank = idx + 1;
              const me = isMe(entry);
              const inTopThree = rank <= 3;
              const trendSymbol = entry.trend === 'up' ? '↑' : entry.trend === 'down' ? '↓' : '•';

              return (
                <React.Fragment key={entry.id}>
                  {rank === 4 && viewTier < 5 && (
                    <div className="bg-[#0e0e10] px-3.5 py-2 flex items-center gap-2.5">
                      <div className="flex-1 h-px border-t border-dashed border-[#3f3f46]" />
                      <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                        {t.ligaPromoZone}
                      </span>
                      <div className="flex-1 h-px border-t border-dashed border-[#3f3f46]" />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleOpenProfile(entry)}
                    className={`w-full text-left relative overflow-hidden px-3.5 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      me
                        ? 'bg-[#1c1c21] hover:bg-[#222228]'
                        : inTopThree
                        ? 'bg-[#fafafa]/[0.025] hover:bg-[#18181b]'
                        : 'hover:bg-[#18181b]'
                    }`}
                  >
                    {me && (
                      <span className="liga-active-bar absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#fafafa]" />
                    )}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex flex-col items-center w-6 shrink-0">
                        <span
                          className={`font-mono text-xs ${
                            me || inTopThree ? 'font-bold text-[#fafafa]' : 'text-[#71717a]'
                          }`}
                        >
                          {String(rank).padStart(2, '0')}
                        </span>
                        <span
                          className={`text-[9px] leading-none mt-0.5 ${
                            me || inTopThree ? 'text-[#fafafa]' : 'text-[#71717a]'
                          }`}
                        >
                          {trendSymbol}
                        </span>
                      </div>

                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 overflow-hidden ${
                          me
                            ? 'border-2 border-[#fafafa] bg-[#27272a] text-[#fafafa]'
                            : inTopThree
                            ? 'border border-[#52525b] bg-[#18181b] text-[#fafafa]'
                            : 'border border-[#3f3f46] bg-[#18181b] text-[#e4e4e7]'
                        }`}
                      >
                        {entry.avatar_url ? (
                          <img
                            src={entry.avatar_url}
                            alt={entry.display_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          entry.avatar_initials
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-[13.5px] font-semibold text-[#fafafa] truncate">
                            {entry.display_name}
                          </p>
                          {me && (
                            <span className="keep-dark-btn rounded bg-[#fafafa] text-[#18181b] px-1.5 py-0.2 text-[9px] font-bold uppercase tracking-wider">
                              {t.ligaYou}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#71717a] truncate">
                          {entry.streak_days} {entry.streak_days === 1 ? t.ligaDay : t.ligaDays}{' '}
                          {t.ligaStreak}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-mono text-[13px] ${
                          me || inTopThree ? 'font-bold text-[#fafafa]' : 'font-medium text-[#a1a1aa]'
                        }`}
                      >
                        {entry.weekly_xp}
                      </span>
                      <span className="font-mono text-[10px] text-[#71717a] ml-0.5">XP</span>
                    </div>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
