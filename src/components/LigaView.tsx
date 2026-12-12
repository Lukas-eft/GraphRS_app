import React, { useMemo, useState } from 'react';
import { fetchPublicUserProfile } from '../lib/api';
import { MONTH_NAMES_SHORT, useI18n } from '../lib/i18n';
import type { LeaderboardEntry, PublicUserProfile } from '../types/database';

interface LigaViewProps {
  entries: LeaderboardEntry[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
}

const LEAGUE_ROMANS = ['I', 'II', 'III', 'IV', 'V'] as const;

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
}) => {
  const [refreshing, setRefreshing] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<LeaderboardEntry | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicUserProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const { lang, t } = useI18n();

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

  const allRealUsers = entries.filter((e) => Boolean(e.user_id));
  const myEntry = allRealUsers.find((e) => e.user_id === currentUserId);
  const activeTier = Math.max(1, Math.min(5, myEntry?.league_tier ?? 1));
  const activeRoman = LEAGUE_ROMANS[activeTier - 1];
  const nextRoman = activeTier < 5 ? LEAGUE_ROMANS[activeTier] : null;

  const realUsers = allRealUsers
    .filter((e) => Math.max(1, Math.min(5, e.league_tier ?? 1)) === activeTier)
    .sort((a, b) => b.weekly_xp - a.weekly_xp);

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

  return (
    <div className="animate-view-enter flex-1 overflow-y-auto no-scrollbar overscroll-y-contain w-full">
      <div className="px-5 pt-4 pb-32 space-y-5 max-w-[680px] mx-auto w-full">
      {/* Duolingo-Style Centered League Shield Header */}
      <div className="pt-1 pb-4 border-b border-[#27272a] flex flex-col items-center text-center">
        <div className="flex items-center justify-center gap-2.5 pt-1 pb-3.5">
          {[1, 2, 3, 4, 5].map((tier) => (
            <LeagueShieldIcon
              key={tier}
              tier={tier}
              state={tier === activeTier ? 'active' : tier > activeTier ? 'locked' : 'passed'}
            />
          ))}
        </div>

        <h1 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-tight">
          {t.ligaTitle} {activeRoman}
        </h1>
        <p className="text-[12.5px] text-[#a1a1aa] mt-1">
          {nextRoman
            ? `${t.ligaPromotePrefix} ${nextRoman}${t.ligaPromoteSuffix ? ` ${t.ligaPromoteSuffix}` : ''}`
            : t.ligaMaxTier}
        </p>

        <div className="mt-3 flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#27272a] bg-[#141416] px-3 py-1 font-mono text-[11px] font-medium text-[#e4e4e7]">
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
            className="inline-flex items-center gap-1 rounded-full border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2.5 py-1 text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
            title="Rangliste aktualisieren"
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
        </div>
      </div>

      {/* Top 3 Staggered Pedestal Podium (100% Real Users) */}
      <div className="grid grid-cols-3 gap-2.5 items-end pt-2 px-0.5">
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
          <div className="liga-podium-2 w-full h-[60px] rounded-t-2xl rounded-b-lg border border-[#27272a] bg-gradient-to-b from-[#1f1f24] to-[#121214] flex flex-col items-center justify-center">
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
          <div className="liga-podium-1 w-full h-[84px] rounded-t-2xl rounded-b-lg border border-[#3f3f46] bg-gradient-to-b from-[#2a2a30] to-[#141416] flex flex-col items-center justify-center">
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

      {/* Real-User Leaderboard List */}
      <div className="space-y-2">
        {realUsers.map((entry, idx) => {
          const rank = idx + 1;
          const me = isMe(entry);
          const trendSymbol = entry.trend === 'up' ? '↑' : entry.trend === 'down' ? '↓' : '•';

          return (
            <React.Fragment key={entry.id}>
              {rank === 4 && activeTier < 5 && (
                <div className="flex items-center gap-2.5 py-1.5 px-1">
                  <div className="flex-1 h-px border-t border-dashed border-[#3f3f46]" />
                  <span className="rounded-full border border-[#27272a] bg-[#141416] px-2.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                    {t.ligaPromoZone}
                  </span>
                  <div className="flex-1 h-px border-t border-dashed border-[#3f3f46]" />
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleOpenProfile(entry)}
                className={
                  me
                    ? 'w-full text-left relative overflow-hidden rounded-2xl border border-[#52525b] bg-[#1c1c21] hover:bg-[#222228] px-3.5 py-3 flex items-center justify-between gap-3 shadow-md transition-colors cursor-pointer'
                    : 'w-full text-left rounded-2xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] hover:border-[#3f3f46] px-3.5 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer'
                }
              >
                {me && (
                  <span className="liga-active-bar absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#fafafa]" />
                )}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex flex-col items-center w-6 shrink-0">
                    <span
                      className={`font-mono text-xs ${
                        me || rank <= 3 ? 'font-bold text-[#fafafa]' : 'text-[#71717a]'
                      }`}
                    >
                      {String(rank).padStart(2, '0')}
                    </span>
                    <span
                      className={`text-[9px] leading-none mt-0.5 ${
                        me ? 'text-[#fafafa]' : 'text-[#71717a]'
                      }`}
                    >
                      {trendSymbol}
                    </span>
                  </div>

                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 overflow-hidden ${
                      me
                        ? 'border-2 border-[#fafafa] bg-[#27272a] text-[#fafafa]'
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
                      {entry.streak_days} {entry.streak_days === 1 ? t.ligaDay : t.ligaDays} {t.ligaStreak}
                      {entry.school_type ? ` · ${entry.school_type}` : ''}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`font-mono text-[13px] ${
                      me || rank <= 3 ? 'font-bold text-[#fafafa]' : 'font-medium text-[#a1a1aa]'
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
      </div>

      {/* Public User Profile Modal */}
      {selectedEntry && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedEntry(null);
              setPublicProfile(null);
            }
          }}
          className="fixed inset-0 z-[75] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="animate-modal-enter w-full max-w-[350px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4 relative">
            <button
              type="button"
              onClick={() => {
                setSelectedEntry(null);
                setPublicProfile(null);
              }}
              aria-label="Close"
              className="absolute top-4 right-4 w-7 h-7 rounded-full border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>

            {/* Identity Header */}
            <div className="flex items-center gap-3.5 pr-7">
              <div className="w-14 h-14 rounded-full border border-[#3f3f46] bg-[#1e1e22] flex items-center justify-center text-base font-bold text-[#fafafa] shrink-0 overflow-hidden">
                {(publicProfile?.avatar_url || selectedEntry.avatar_url) ? (
                  <img
                    src={publicProfile?.avatar_url || selectedEntry.avatar_url || ''}
                    alt={publicProfile?.full_name || selectedEntry.display_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  publicProfile?.avatar_initials || selectedEntry.avatar_initials
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-[16px] font-bold tracking-tight text-[#fafafa] truncate">
                    {publicProfile?.full_name || selectedEntry.display_name}
                  </h3>
                  {publicProfile?.is_teacher && (
                    <span className="keep-dark-badge rounded-full bg-[#fafafa] text-[#18181b] px-2 py-0.5 text-[9.5px] font-semibold">
                      {t.profTeacherBadge}
                    </span>
                  )}
                  {publicProfile?.is_admin && (
                    <span className="rounded-full border border-[#3f3f46] bg-[#18181b] px-2 py-0.5 text-[9.5px] font-semibold text-[#e4e4e7]">
                      Admin
                    </span>
                  )}
                </div>
                {publicProfile?.username && (
                  <p className="text-[12px] text-[#a1a1aa] truncate mt-0.5">
                    <span style={{ fontFamily: "'Roboto', sans-serif" }}>@</span>
                    {publicProfile.username}
                    {publicProfile.school_type ? ` · ${publicProfile.school_type}` : ''}
                    {publicProfile.grade_level ? ` · ${publicProfile.grade_level}` : ''}
                  </p>
                )}
                {publicProfile?.created_at && (
                  <p className="text-[10.5px] text-[#71717a] mt-0.5">
                    {formatMemberSince(publicProfile.created_at)}
                  </p>
                )}
              </div>
            </div>

            {loadingProfile ? (
              <div className="py-8 flex items-center justify-center">
                <span className="w-5 h-5 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[#27272a] bg-[#0e0e10] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                    {t.profStreak}
                  </p>
                  <p className="text-[18px] font-bold text-[#fafafa] mt-1">
                    {publicProfile?.streak_days ?? selectedEntry.streak_days}{' '}
                    {(publicProfile?.streak_days ?? selectedEntry.streak_days) === 1
                      ? t.ligaDay
                      : t.ligaDays}
                  </p>
                  {publicProfile && (
                    <p className="text-[10.5px] text-[#71717a] mt-0.5">
                      {t.profRecord}: {Math.max(publicProfile.best_streak_days, publicProfile.streak_days)}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-[#27272a] bg-[#0e0e10] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                    {lang === 'en' ? 'Total XP' : lang === 'ru' ? 'Всего XP' : 'Gesamt-XP'}
                  </p>
                  <p className="font-mono text-[18px] font-bold text-[#fafafa] mt-1">
                    {publicProfile?.total_xp ?? selectedEntry.weekly_xp}
                  </p>
                  <p className="text-[10.5px] text-[#71717a] mt-0.5">
                    {publicProfile?.weekly_xp ?? selectedEntry.weekly_xp} XP · {t.profThisWeek}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#27272a] bg-[#0e0e10] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                    {lang === 'en' ? 'Lessons' : lang === 'ru' ? 'Уроки' : 'Lektionen'}
                  </p>
                  <p className="font-mono text-[18px] font-bold text-[#fafafa] mt-1">
                    {publicProfile?.completed_lessons_count ?? 0}
                  </p>
                  <p className="text-[10.5px] text-[#71717a] mt-0.5">
                    {lang === 'en' ? 'Completed' : lang === 'ru' ? 'Пройдено' : 'Abgeschlossen'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#27272a] bg-[#0e0e10] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                    {t.ligaTitle}
                  </p>
                  <p className="font-mono text-[18px] font-bold text-[#fafafa] mt-1">
                    {LEAGUE_ROMANS[Math.max(0, Math.min(4, (publicProfile?.league_tier ?? selectedEntry.league_tier ?? 1) - 1))]}
                  </p>
                  <p className="text-[10.5px] text-[#71717a] mt-0.5">
                    {publicProfile?.active_days_7 ?? 0}/7 {lang === 'en' ? 'active days' : 'aktive Tage'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
