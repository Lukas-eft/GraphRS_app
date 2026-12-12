import React, { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { getDoubleXpEventStatus, type DoubleXpEventStatus } from '../lib/liveEvents';

export const DoubleXpMarquee: React.FC = () => {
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
      ? `LIVE EVENT · DOUBLE XP TODAY — Every completed lesson awards 2× XP · Ends in ${timeStr}`
      : lang === 'ru'
      ? `LIVE-СОБЫТИЕ · ДВОЙНОЙ XP СЕГОДНЯ — За каждый пройденный урок ты получаешь 2× XP · Осталось ${timeStr}`
      : `LIVE-EVENT · HEUTE DOPPELTE XP — Jede abgeschlossene Lektion gibt heute 2× XP · Noch ${timeStr}`;

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-25 h-[30px] shrink-0 border-b border-[#27272a] bg-[#141416] flex items-center overflow-hidden select-none"
    >
      {/* Pinned Left Live Event Pill */}
      <div className="keep-dark-badge relative z-10 h-full shrink-0 bg-[#18181b] border-r border-[#27272a] px-2.5 flex items-center gap-1.5">
        <span className="relative flex h-1.5 w-1.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#fafafa] opacity-75" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#fafafa]" />
        </span>
        <span className="font-mono text-[10px] font-bold tracking-[0.08em] text-[#fafafa] whitespace-nowrap">
          2× XP
        </span>
      </div>

      {/* Smooth Continuous News-Ticker Marquee */}
      <div className="flex-1 min-w-0 overflow-hidden">
        <div className="animate-marquee-track flex items-center text-[11px] font-medium tracking-tight text-[#e4e4e7] whitespace-nowrap">
          <span className="pr-10">{tickerText}</span>
          <span aria-hidden="true" className="pr-10">
            {tickerText}
          </span>
        </div>
      </div>
    </div>
  );
};
