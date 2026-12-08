import { useEffect, useMemo, useState } from 'react';
import { PiMascot, type PiState } from './mascot/PiMascot';
import { playSectionCompleteSound, playTapSound } from '../lib/sounds';
import { useI18n } from '../lib/i18n';

export interface SectionCelebrationData {
  sectionIndex: number;
  sectionTitle: string;
  lessonsCompleted: number;
  xpEarnedInSection: number;
  totalXp: number;
  nextSectionIndex: number | null;
  nextSectionTitle: string | null;
}

interface SectionCelebrationModalProps {
  data: SectionCelebrationData;
  theme: 'dark' | 'light';
  onClose: () => void;
}

const SPARK_SYMBOLS = ['π', '∑', '√', '∞', '×', '÷', 'Δ', '=', '·', 'π', '∑', '√', '·', '∞'];

export function SectionCelebrationModal({
  data,
  theme,
  onClose,
}: SectionCelebrationModalProps) {
  const { t } = useI18n();
  const [piMood, setPiMood] = useState<PiState>('thinking');
  const [displayXp, setDisplayXp] = useState(0);
  const [burstKey, setBurstKey] = useState(0);

  const isLight = theme === 'light';
  const targetXp = Math.max(0, data.xpEarnedInSection);

  const sparks = useMemo(() => {
    const count = SPARK_SYMBOLS.length;
    return SPARK_SYMBOLS.map((symbol, index) => {
      const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
      const radius = index % 2 === 0 ? 116 : 92;
      const tx = Math.round(Math.cos(angle) * radius);
      const ty = Math.round(Math.sin(angle) * radius);
      const rot = Math.round((index % 2 === 0 ? 1 : -1) * (12 + (index % 4) * 9));
      const delayMs = 80 + (index % 5) * 35;
      const isMinor = symbol === '·';
      return { symbol, tx, ty, rot, delayMs, isMinor };
    });
  }, []);

  // Choreograph Pi transitions + sound + haptic on open
  useEffect(() => {
    playSectionCompleteSound();

    const t1 = window.setTimeout(() => setPiMood('happy'), 180);
    const t2 = window.setTimeout(() => setPiMood('default'), 1900);
    const t3 = window.setTimeout(() => setPiMood('happy'), 2260);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  // Smooth ease-out XP count-up
  useEffect(() => {
    if (targetXp <= 0) {
      setDisplayXp(0);
      return;
    }
    let rafId = 0;
    const duration = 900;
    const startDelay = 260;
    const startTime = performance.now() + startDelay;

    const tick = (now: number) => {
      if (now < startTime) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayXp(Math.round(targetXp * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetXp]);

  const handlePiTap = () => {
    playTapSound();
    setBurstKey((prev) => prev + 1);
    setPiMood((prev) => (prev === 'happy' ? 'default' : 'happy'));
    window.setTimeout(() => setPiMood('happy'), 240);
  };

  return (
    <div
      className="safe-area-modal animate-modal-enter absolute inset-0 z-50 flex flex-col bg-[#09090b] math-grid overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${t.secCelSectionPrefix} ${data.sectionIndex} ${t.secCelDoneSuffix}`}
    >
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between px-6 py-7 min-h-full">
        {/* Top section pill */}
        <div
          className="flex justify-center pt-1 animate-section-up"
          style={{ animationDelay: '60ms' }}
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#141416] border border-[#27272a]">
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center ${
                isLight ? 'bg-[#09090b] text-[#fafafa]' : 'bg-[#fafafa] text-[#09090b]'
              }`}
            >
              <svg
                viewBox="0 0 16 16"
                className="w-2.5 h-2.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3.5 8.5L6.5 11.5L12.5 4.5" className="animate-section-check" />
              </svg>
            </span>
            <span className="text-[11px] font-semibold tracking-wide uppercase text-[#fafafa]">
              {t.secCelSectionPrefix} {data.sectionIndex} · {t.secCelDoneSuffix}
            </span>
          </div>
        </div>

        {/* Center celebration stage */}
        <div className="flex flex-col items-center text-center my-auto py-5">
          {/* Pi stage with expanding rings + math sparks */}
          <button
            type="button"
            onClick={handlePiTap}
            aria-label="Pi"
            className="relative w-52 h-52 flex items-center justify-center focus:outline-none select-none cursor-pointer"
          >
            {/* Subtle ambient glow */}
            <div
              className="absolute inset-8 rounded-full pointer-events-none"
              style={{
                background: isLight
                  ? 'radial-gradient(circle, rgba(9,9,11,0.08) 0%, rgba(9,9,11,0) 70%)'
                  : 'radial-gradient(circle, rgba(250,250,250,0.12) 0%, rgba(250,250,250,0) 70%)',
              }}
            />

            {/* Two staggered pulse rings + radial math sparks */}
            <div key={burstKey} className="absolute inset-0 pointer-events-none">
              <div
                className="absolute inset-12 rounded-full border animate-section-ring"
                style={{
                  borderColor: isLight ? 'rgba(9,9,11,0.28)' : 'rgba(250,250,250,0.32)',
                }}
              />
              <div
                className="absolute inset-12 rounded-full border animate-section-ring"
                style={{
                  borderColor: isLight ? 'rgba(9,9,11,0.18)' : 'rgba(250,250,250,0.2)',
                  animationDelay: '220ms',
                }}
              />

              {sparks.map((spark, idx) => (
                <span
                  key={idx}
                  className={`absolute left-1/2 top-1/2 font-mono font-semibold animate-section-spark ${
                    spark.isMinor
                      ? 'text-lg text-[#a1a1aa]'
                      : 'text-sm text-[#fafafa]/90'
                  }`}
                  style={
                    {
                      '--tx': `${spark.tx}px`,
                      '--ty': `${spark.ty}px`,
                      '--rot': `${spark.rot}deg`,
                      animationDelay: `${spark.delayMs}ms`,
                    } as React.CSSProperties
                  }
                >
                  {spark.symbol}
                </span>
              ))}
            </div>

            {/* Pi Mascot */}
            <div className="relative z-10 animate-section-pi">
              <PiMascot state={piMood} theme={theme} size={146} />
            </div>
          </button>

          {/* Headline & completed section title */}
          <div
            className="animate-section-up space-y-1.5 mt-1"
            style={{ animationDelay: '180ms' }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a1a1aa]">
              {t.secCelCourseDoneEyebrow}
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-[#fafafa]">
              {t.secCelHeadline}
            </h1>
            <p className="text-sm font-medium text-[#a1a1aa] max-w-xs mx-auto leading-relaxed">
              {data.sectionTitle}
            </p>
          </div>

          {/* Monochrome stats row */}
          <div
            className="w-full grid grid-cols-2 gap-3 mt-6 animate-section-up"
            style={{ animationDelay: '280ms' }}
          >
            <div className="bg-[#141416] border border-[#27272a] rounded-2xl px-4 py-3.5 text-left">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-[#a1a1aa]">
                  {t.secCelLessonsLabel}
                </span>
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
                  className="text-[#a1a1aa]"
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              </div>
              <p className="text-2xl font-bold tracking-tight text-[#fafafa]">
                {data.lessonsCompleted}/{data.lessonsCompleted}
              </p>
            </div>

            <div className="bg-[#141416] border border-[#27272a] rounded-2xl px-4 py-3.5 text-left">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-[#a1a1aa]">
                  {t.secCelXpLabel}
                </span>
                <span className="text-[11px] font-mono font-semibold text-[#a1a1aa]">XP</span>
              </div>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl font-bold tracking-tight text-[#fafafa]">
                  {data.totalXp}
                </p>
                {targetXp > 0 && (
                  <span className="text-xs font-semibold text-[#a1a1aa]">
                    +{displayXp}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Next section unlocked card or course completed note */}
          <div
            className="w-full mt-3 animate-section-up"
            style={{ animationDelay: '360ms' }}
          >
            {data.nextSectionTitle && data.nextSectionIndex !== null ? (
              <div className="bg-[#141416] border border-[#27272a] rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 text-left">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a1a1aa]">
                    {t.secCelNextUnlocked} · {t.secCelSectionPrefix}{' '}
                    {data.nextSectionIndex}
                  </p>
                  <p className="text-sm font-semibold text-[#fafafa] truncate mt-0.5">
                    {data.nextSectionTitle}
                  </p>
                </div>
                <div className="w-8 h-8 rounded-full border border-[#27272a] flex items-center justify-center shrink-0 text-[#fafafa]">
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
                  >
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </div>
              </div>
            ) : (
              <div className="bg-[#141416] border border-[#27272a] rounded-2xl px-4 py-3 text-center">
                <p className="text-xs font-medium text-[#a1a1aa]">
                  {t.secCelCourseCompleteNote}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Bottom monochrome CTA */}
        <div
          className="pt-3 animate-section-up"
          style={{ animationDelay: '440ms' }}
        >
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className={`w-full py-4 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer ${
              isLight
                ? 'bg-[#09090b] text-[#fafafa] hover:opacity-90'
                : 'bg-[#fafafa] text-[#09090b] hover:opacity-90'
            }`}
          >
            <span>
              {data.nextSectionTitle ? t.secCelContinueNext : t.secCelContinuePath}
            </span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
