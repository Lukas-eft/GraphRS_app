export interface DoubleXpEventStatus {
  active: boolean;
  multiplier: 1 | 2;
  hoursLeft: number;
  minutesLeft: number;
}

const EPOCH_MONDAY_UTC_MS = Date.UTC(2024, 0, 1);
const MS_PER_DAY = 86_400_000;

function getBerlinClockParts(now: Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Berlin',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);

    const read = (type: Intl.DateTimeFormatPartTypes, fallback: number) => {
      const val = Number(parts.find((p) => p.type === type)?.value);
      return Number.isFinite(val) ? val : fallback;
    };

    const rawHour = read('hour', now.getHours());
    return {
      year: read('year', now.getFullYear()),
      month: read('month', now.getMonth() + 1),
      day: read('day', now.getDate()),
      hour: rawHour === 24 ? 0 : rawHour,
      minute: read('minute', now.getMinutes()),
    };
  } catch {
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      hour: now.getHours(),
      minute: now.getMinutes(),
    };
  }
}

/**
 * Deterministic 2-days-per-week Double XP live event schedule in Europe/Berlin.
 * Matches PostgreSQL `public.is_double_xp_day()` identically so client marquee UI
 * and server-side XP awards always agree without extra network calls.
 */
export function getDoubleXpEventStatus(now: Date = new Date()): DoubleXpEventStatus {
  const { year, month, day, hour, minute } = getBerlinClockParts(now);
  const utcTodayMs = Date.UTC(year, month - 1, day);
  const daysSince = Math.floor((utcTodayMs - EPOCH_MONDAY_UTC_MS) / MS_PER_DAY);
  const weekNum = Math.floor(daysSince / 7);
  const dow = ((daysSince % 7) + 7) % 7; // 0 = Monday .. 6 = Sunday

  const day1 = (((weekNum * 37 + 13) % 7) + 7) % 7;
  const gap = 2 + ((((weekNum * 19 + 5) % 4) + 4) % 4); // 2..5 days apart
  const day2 = (day1 + gap) % 7;

  const active = dow === day1 || dow === day2;
  const minsRemaining = Math.max(0, 24 * 60 - (hour * 60 + minute));
  const hoursLeft = Math.floor(minsRemaining / 60);
  const minutesLeft = minsRemaining % 60;

  return {
    active,
    multiplier: active ? 2 : 1,
    hoursLeft,
    minutesLeft,
  };
}
