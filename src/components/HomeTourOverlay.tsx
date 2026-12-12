import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { playTapSound } from '../lib/sounds';
import { PiMascot, type PiState } from './mascot/PiMascot';

interface HomeTourOverlayProps {
  open: boolean;
  onFinish: () => void;
}

type TourTargetId =
  | 'course-switcher'
  | 'streak-goal'
  | 'nav-home'
  | 'nav-tutorials'
  | 'nav-pi'
  | 'nav-liga'
  | 'nav-profil';

interface TourStepConfig {
  id: TourTargetId;
  placement: 'top' | 'bottom';
  piState: PiState;
  padX?: number;
  padY?: number;
  insetTop?: number;
  insetBottom?: number;
  radius?: number;
}

const TOUR_STEPS: TourStepConfig[] = [
  { id: 'course-switcher', placement: 'bottom', piState: 'default', padX: 4, padY: 3, radius: 999 },
  { id: 'streak-goal', placement: 'bottom', piState: 'happy', padX: 4, padY: 3, radius: 999 },
  { id: 'nav-home', placement: 'top', piState: 'thinking', padX: 2, padY: 2, insetTop: 26, insetBottom: 4, radius: 26 },
  { id: 'nav-tutorials', placement: 'top', piState: 'default', padX: 2, padY: 2, insetTop: 26, insetBottom: 4, radius: 26 },
  { id: 'nav-pi', placement: 'top', piState: 'happy', padX: 3, padY: 2, insetTop: 4, insetBottom: 4, radius: 28 },
  { id: 'nav-liga', placement: 'top', piState: 'thinking', padX: 2, padY: 2, insetTop: 26, insetBottom: 4, radius: 26 },
  { id: 'nav-profil', placement: 'top', piState: 'happy', padX: 2, padY: 2, insetTop: 26, insetBottom: 4, radius: 26 },
];

interface RectMetrics {
  x: number;
  y: number;
  width: number;
  height: number;
  shellWidth: number;
  shellHeight: number;
}

export const HomeTourOverlay: React.FC<HomeTourOverlayProps> = ({ open, onFinish }) => {
  const { t } = useI18n();
  const maskId = useId();
  const overlayRef = useRef<HTMLDivElement>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<RectMetrics | null>(null);

  const steps = useMemo(
    () =>
      TOUR_STEPS.map((step) => {
        switch (step.id) {
          case 'course-switcher':
            return { ...step, title: t.tourCourseTitle, desc: t.tourCourseDesc };
          case 'streak-goal':
            return { ...step, title: t.tourGoalTitle, desc: t.tourGoalDesc };
          case 'nav-home':
            return { ...step, title: t.tourHomeTitle, desc: t.tourHomeDesc };
          case 'nav-tutorials':
            return { ...step, title: t.tourTutorialsTitle, desc: t.tourTutorialsDesc };
          case 'nav-pi':
            return { ...step, title: t.tourPiTitle, desc: t.tourPiDesc };
          case 'nav-liga':
            return { ...step, title: t.tourLigaTitle, desc: t.tourLigaDesc };
          case 'nav-profil':
            return { ...step, title: t.tourProfilTitle, desc: t.tourProfilDesc };
        }
      }),
    [t]
  );

  const visibleSteps = useMemo(() => {
    if (!open || typeof document === 'undefined') return steps;
    const shell = overlayRef.current?.closest('.app-shell') ?? document;
    const filtered = steps.filter((s) => shell.querySelector(`[data-tour="${s.id}"]`));
    return filtered.length > 0 ? filtered : steps;
  }, [open, steps]);

  const safeIdx = Math.min(stepIdx, Math.max(0, visibleSteps.length - 1));
  const currentStep = visibleSteps[safeIdx];

  useEffect(() => {
    if (open) {
      setStepIdx(0);
    }
  }, [open]);

  const measureTarget = useCallback(() => {
    if (!open || !currentStep) return;
    const overlayEl = overlayRef.current;
    if (!overlayEl) return;
    const shellEl = (overlayEl.closest('.app-shell') as HTMLElement | null) || overlayEl;
    const targetEl = shellEl.querySelector(`[data-tour="${currentStep.id}"]`) as HTMLElement | null;
    const overlayRect = overlayEl.getBoundingClientRect();
    const shellWidth = overlayEl.clientWidth || overlayRect.width;
    const shellHeight = overlayEl.clientHeight || overlayRect.height;

    if (!targetEl || shellWidth <= 0 || shellHeight <= 0) {
      setRect(null);
      return;
    }

    const targetRect = targetEl.getBoundingClientRect();
    const scaleX = shellWidth > 0 ? overlayRect.width / shellWidth : 1;
    const scaleY = shellHeight > 0 ? overlayRect.height / shellHeight : 1;

    setRect({
      x: (targetRect.left - overlayRect.left) / (scaleX || 1),
      y: (targetRect.top - overlayRect.top) / (scaleY || 1),
      width: targetRect.width / (scaleX || 1),
      height: targetRect.height / (scaleY || 1),
      shellWidth,
      shellHeight,
    });
  }, [open, currentStep]);

  useLayoutEffect(() => {
    if (!open) return;
    measureTarget();
    const raf = requestAnimationFrame(measureTarget);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('orientationchange', measureTarget);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('orientationchange', measureTarget);
    };
  }, [open, measureTarget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onFinish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onFinish]);

  if (!open || !currentStep) return null;

  const padX = currentStep.padX ?? 4;
  const padY = currentStep.padY ?? 3;
  const insetTop = currentStep.insetTop ?? 0;
  const insetBottom = currentStep.insetBottom ?? 0;
  const rawCutW = rect ? Math.max(24, rect.width + padX * 2) : 0;
  const rawCutH = rect ? Math.max(24, rect.height - insetTop - insetBottom + padY * 2) : 0;
  const spotRadius = Math.min(currentStep.radius ?? 18, rawCutH / 2, rawCutW / 2);

  const cutX = rect ? Math.max(4, rect.x - padX) : 0;
  const cutY = rect ? Math.max(4, rect.y + insetTop - padY) : 0;
  const cutW = rawCutW;
  const cutH = rawCutH;

  const shellW = rect?.shellWidth ?? 380;
  const shellH = rect?.shellHeight ?? 760;
  const bubbleW = Math.min(312, Math.max(240, shellW - 24));
  const targetCenterX = rect ? cutX + cutW / 2 : shellW / 2;
  const bubbleLeft = Math.round(
    Math.max(12, Math.min(shellW - bubbleW - 12, targetCenterX - bubbleW / 2))
  );
  const caretLeft = Math.round(
    Math.max(18, Math.min(bubbleW - 30, targetCenterX - bubbleLeft - 6))
  );

  const isBottomBubble = currentStep.placement === 'bottom';
  const bubbleStyle: React.CSSProperties = rect
    ? isBottomBubble
      ? {
          left: `${bubbleLeft}px`,
          top: `${Math.round(cutY + cutH + 10)}px`,
          width: `${bubbleW}px`,
        }
      : {
          left: `${bubbleLeft}px`,
          bottom: `${Math.max(20, Math.round(shellH - cutY + 10))}px`,
          width: `${bubbleW}px`,
        }
    : {
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
        width: `${bubbleW}px`,
      };

  const isLast = safeIdx >= visibleSteps.length - 1;

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={currentStep.title}
      className="absolute inset-0 z-[55] select-none"
    >
      {/* Dimmed Backdrop with Animated Spotlight Cutout */}
      <svg
        aria-hidden="true"
        className="pointer-events-auto absolute inset-0 w-full h-full"
        viewBox={`0 0 ${shellW} ${shellH}`}
        preserveAspectRatio="none"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width={shellW} height={shellH} fill="white" />
            {rect && (
              <rect
                x={cutX}
                y={cutY}
                width={cutW}
                height={cutH}
                rx={spotRadius}
                ry={spotRadius}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width={shellW}
          height={shellH}
          fill="rgba(9, 9, 11, 0.74)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Subtle Crisp Spotlight Frame */}
      {rect && (
        <div
          aria-hidden="true"
          style={{
            left: `${cutX}px`,
            top: `${cutY}px`,
            width: `${cutW}px`,
            height: `${cutH}px`,
            borderRadius: `${spotRadius}px`,
          }}
          className="pointer-events-none absolute border border-[#fafafa]/75 shadow-[0_0_0_3px_rgba(250,250,250,0.12)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
      )}

      {/* Compact Coach-Mark Speech Bubble */}
      <div
        key={currentStep.id}
        style={bubbleStyle}
        className="animate-modal-enter absolute rounded-2xl border border-[#3f3f46] bg-[#141416] pt-2.5 pb-3.5 px-4 shadow-2xl space-y-2"
      >
        {/* Caret pointing directly at highlighted menu target */}
        {rect && (
          <span
            aria-hidden="true"
            style={{ left: `${caretLeft}px` }}
            className={`pointer-events-none absolute w-3 h-3 rotate-45 bg-[#141416] ${
              isBottomBubble
                ? '-top-[6.5px] border-t border-l border-[#3f3f46]'
                : '-bottom-[6.5px] border-b border-r border-[#3f3f46]'
            }`}
          />
        )}

        {/* Bubble Header: Step Counter + Skip X Icon */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-mono font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
            {safeIdx + 1} / {visibleSteps.length}
          </span>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onFinish();
            }}
            aria-label={t.tourSkip}
            title={t.tourSkip}
            className="w-6 h-6 -mr-1 -mt-0.5 rounded-full hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer"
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
        </div>

        {/* Pi Mascot Guide + Title & Explanation */}
        <div className="flex items-center gap-3">
          <div className="shrink-0 flex items-center justify-center">
            <PiMascot
              state={currentStep.piState}
              theme="currentColor"
              size={54}
              className="text-[#fafafa]"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h4 className="text-[14.5px] font-bold tracking-tight text-[#fafafa] leading-snug">
              {currentStep.title}
            </h4>
            <p className="text-[12px] text-[#a1a1aa] leading-relaxed">{currentStep.desc}</p>
          </div>
        </div>

        {/* Footer: Dots + Back / Next */}
        <div className="pt-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1" aria-hidden="true">
            {visibleSteps.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  idx === safeIdx ? 'w-4 bg-[#fafafa]' : 'w-1.5 bg-[#3f3f46]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {safeIdx > 0 && (
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setStepIdx((prev) => Math.max(0, prev - 1));
                }}
                className="rounded-full border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] px-3 py-1.5 text-[11.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
              >
                {t.tourBack}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                playTapSound();
                if (isLast) {
                  onFinish();
                } else {
                  setStepIdx((prev) => Math.min(visibleSteps.length - 1, prev + 1));
                }
              }}
              className="keep-dark-btn rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] px-3.5 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer"
            >
              {isLast ? t.tourDone : t.tourNext}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
