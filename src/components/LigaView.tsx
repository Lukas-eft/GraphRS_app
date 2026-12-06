import React, { useMemo, useState } from 'react';
import { useI18n } from '../lib/i18n';
import type { LeaderboardEntry } from '../types/database';

interface LigaViewProps {
  entries: LeaderboardEntry[];
  currentUserId: string;
  onRefresh: () => Promise<void>;
}

const LEAGUE_ROMANS = ['I', 'II', 'III', 'IV', 'V'] as const;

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
  const { t } = useI18n();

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
    <div className="animate-view-enter flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-32 space-y-5 max-w-[680px] mx-auto w-full">
      {/* Duolingo-Style Centered League Shield Header */}
      <div className="pt-1 pb-4 border-b border-[#27272a] flex flex-col items-center text-center">
        <div className="flex items-center justify-center gap-3 pt-1 pb-3.5">
          {[1, 2, 3, 4, 5].map((tier) => {
            const roman = ['I', 'II', 'III', 'IV', 'V'][tier - 1];
            if (tier === activeTier) {
              return (
                <div
                  key={tier}
                  className="w-[66px] h-[74px] flex items-center justify-center drop-shadow-[0_0_20px_rgba(250,250,250,0.16)]"
                >
                  <svg viewBox="0 0 64 72" className="w-full h-full">
                    <defs>
                      <linearGradient id="activeShieldGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fafafa" />
                        <stop offset="100%" stopColor="#d4d4d8" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M32 3 L58 13 V34 C58 51 46 63 32 69 C18 63 6 51 6 34 V13 Z"
                      fill="url(#activeShieldGrad)"
                      stroke="#fafafa"
                      strokeWidth="2"
                    />
                    <path
                      d="M32 9 L52 17 V34 C52 47.5 42.5 57.5 32 62.5 C21.5 57.5 12 47.5 12 34 V17 Z"
                      fill="#141416"
                    />
                    <g
                      transform="translate(20, 22)"
                      fill="none"
                      stroke="#fafafa"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
                      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
                      <path d="M4 22h16" />
                      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
                      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
                      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
                    </g>
                  </svg>
                </div>
              );
            }
            if (tier > activeTier) {
              return (
                <div key={tier} className="w-11 h-12 flex items-center justify-center opacity-55">
                  <svg viewBox="0 0 40 46" className="w-full h-full">
                    <path
                      d="M20 2 L36 8 V22 C36 33 28.5 40.5 20 44 C11.5 40.5 4 33 4 22 V8 Z"
                      fill="#121214"
                      stroke="#27272a"
                      strokeWidth="1.6"
                      strokeDasharray="3 2.5"
                    />
                    <g
                      transform="translate(13, 15) scale(0.58)"
                      fill="none"
                      stroke="#71717a"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </g>
                  </svg>
                </div>
              );
            }
            return (
              <div
                key={tier}
                className="w-10 h-11 flex items-center justify-center opacity-70"
              >
                <svg viewBox="0 0 40 46" className="w-full h-full">
                  <path
                    d="M20 2 L36 8 V22 C36 33 28.5 40.5 20 44 C11.5 40.5 4 33 4 22 V8 Z"
                    fill="#1e1e22"
                    stroke="#52525b"
                    strokeWidth="1.6"
                  />
                  <text
                    x="20"
                    y="27"
                    textAnchor="middle"
                    fill="#d4d4d8"
                    fontFamily="JetBrains Mono, monospace"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {roman}
                  </text>
                </svg>
              </div>
            );
          })}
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
            <>
              <div className="w-11 h-11 rounded-full border border-[#52525b] bg-[#1e1e22] flex items-center justify-center text-xs font-bold text-[#fafafa] shadow-md overflow-hidden">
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
            </>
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
            <>
              <div className="w-14 h-14 rounded-full border-2 border-[#fafafa] bg-[#18181b] flex items-center justify-center text-sm font-bold text-[#fafafa] shadow-[0_0_24px_rgba(250,250,250,0.16)] overflow-hidden">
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
            </>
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
            <>
              <div className="w-11 h-11 rounded-full border-2 border-[#a1a1aa] bg-[#27272a] flex items-center justify-center text-xs font-bold text-[#fafafa] shadow-md overflow-hidden">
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
            </>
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

              <div
                className={
                  me
                    ? 'relative overflow-hidden rounded-2xl border border-[#52525b] bg-[#1c1c21] px-3.5 py-3 flex items-center justify-between gap-3 shadow-md'
                    : 'rounded-2xl border border-[#27272a] bg-[#141416] px-3.5 py-3 flex items-center justify-between gap-3'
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
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
