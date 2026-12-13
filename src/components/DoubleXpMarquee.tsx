import React, { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { getDoubleXpEventStatus, type DoubleXpEventStatus } from '../lib/liveEvents';

interface DoubleXpMarqueeProps {
  hasTopBar?: boolean;
}

export const DoubleXpMarquee: React.FC<DoubleXpMarqueeProps> = ({ hasTopBar = false }) => {
  const { lang } = useI18n();
  const [status, setStatus] = useState<DoubleXpEventStatus>(() => getDoubleXpEventStatus());

  useEffect(() => {
    const sync = () => setStatus(getDoubleXpEventStatus());
    sync();
    const id = window.setInterval(sync, 60_000);
    return () => window.clearInterval(id);
  }, []);

  if (!status.active) return null;

  const timeStr = `${status.hoursLeft}h ${String(status.minutesLeft).padStart(2, '0')}m`;

  const tickerText =
    lang === 'en'
      ? `Live Event · Double XP today — Every lesson awards 2× XP · Ends in ${timeStr}`
      : lang === 'ru'
      ? `Live-событие · Двойной XP сегодня — Каждый урок даёт 2× XP · Осталось ${timeStr}`
      : `Live-Event · Heute doppelte XP — Jede Lektion gibt 2× XP · Noch ${timeStr}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`shrink-0 w-full max-w-[680px] mx-auto px-5 ${hasTopBar ? 'pb-2' : 'pt-4 pb-1'}`}
    >
      <div className="h-[30px] rounded-full border border-[#27272a] bg-[#141416] p-[3px] flex items-center gap-2 overflow-hidden select-none">
        {/* Pinned Left Live Event Pill */}
        <div className="keep-dark-badge h-full shrink-0 rounded-full bg-[#18181b] border border-[#27272a] px-2.5 flex items-center gap-1.5">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#fafafa] opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#fafafa]" />
          </span>
          <span className="font-mono text-[10px] font-bold tracking-[0.06em] text-[#fafafa] whitespace-nowrap leading-none">
            2× XP
          </span>
        </div>

        {/* Smooth Continuous Marquee with Soft Left & Right Edge Fade */}
        <div
          className="flex-1 min-w-0 overflow-hidden"
          style={{
            maskImage:
              'linear-gradient(to right, transparent 0px, black 14px, black calc(100% - 14px), transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0px, black 14px, black calc(100% - 14px), transparent 100%)',
          }}
        >
          <div className="animate-marquee-track flex items-center text-[11px] font-medium tracking-tight text-[#e4e4e7] whitespace-nowrap">
            <span className="pr-8 inline-flex items-center gap-8">
              <span>{tickerText}</span>
              <span aria-hidden="true" className="text-[#52525b]">
                ·
              </span>
            </span>
            <span aria-hidden="true" className="pr-8 inline-flex items-center gap-8">
              <span>{tickerText}</span>
              <span className="text-[#52525b]">·</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
