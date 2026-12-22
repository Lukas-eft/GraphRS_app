import React, { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { getDoubleXpEventStatus, type DoubleXpEventStatus } from '../lib/liveEvents';

interface DoubleXpMarqueeProps {
  hasTopBar?: boolean;
  inline?: boolean;
}

export const DoubleXpMarquee: React.FC<DoubleXpMarqueeProps> = ({
  hasTopBar = false,
  inline = false,
}) => {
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

  const pillContent = (
    <div className="h-[32px] w-full rounded-full border border-[#27272a] bg-[#141416] px-2.5 flex items-center overflow-hidden select-none">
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
        <div className="animate-marquee-track flex items-center font-sans text-[12px] font-medium tracking-normal tabular-nums text-[#e4e4e7] whitespace-nowrap">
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
  );

  if (inline) {
    return (
      <div role="status" aria-live="polite" className="w-full max-w-[460px] min-w-0">
        {pillContent}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`shrink-0 w-full max-w-[680px] mx-auto px-5 ${hasTopBar ? 'pt-3.5 pb-0' : 'pt-4 pb-1'}`}
    >
      {pillContent}
    </div>
  );
};
