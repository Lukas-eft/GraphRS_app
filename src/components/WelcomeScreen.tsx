import React, { useEffect, useRef, useState } from 'react';
import { LANGUAGE_OPTIONS, useI18n } from '../lib/i18n';
import type { LegalTab } from './LegalModal';

interface WelcomeScreenProps {
  onLoginClick: () => void;
  onStartOnboarding: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
  onShowToast: (msg: string) => void;
}

const HERO_FUNCTIONS = [
  { label: 'f(x) = sin(x)', fn: (x: number, phase: number) => Math.sin(x * 1.15 + phase) * 1.35 },
  { label: 'f(x) = 0.25x² - 1', fn: (x: number) => 0.25 * x * x - 1.1 },
  { label: 'f(x) = 0.65x + 0.3', fn: (x: number) => 0.65 * x + 0.3 },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onLoginClick,
  onStartOnboarding,
  onOpenLegal,
  onShowToast,
}) => {
  const { lang, setLang, t } = useI18n();
  const [heroFnIdx, setHeroFnIdx] = useState(0);
  const heroFnIdxRef = useRef(0);
  const curveRef = useRef<SVGPathElement>(null);
  const secondaryRef = useRef<SVGPathElement>(null);
  const areaRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<SVGCircleElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);
  const projXRef = useRef<SVGLineElement>(null);
  const projYRef = useRef<SVGLineElement>(null);

  heroFnIdxRef.current = heroFnIdx;

  useEffect(() => {
    const startTs = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      const elapsed = (now - startTs) / 1000;
      const idx = heroFnIdxRef.current;
      const spec = HERO_FUNCTIONS[idx];
      const phase = idx === 0 ? elapsed * 0.85 : 0;

      const xMin = -3.8;
      const xMax = 3.8;
      const cx = 195;
      const cy = 305;
      const scaleX = 54;
      const scaleY = 64;
      const samples = 72;

      let dCurve = '';
      let dSecondary = '';
      let dArea = '';

      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const x = xMin + t * (xMax - xMin);
        const y = spec.fn(x, phase);
        const y2 = Math.cos(x * 0.9 - elapsed * 0.5) * 0.9;
        const sx = cx + x * scaleX;
        const sy = Math.max(95, Math.min(500, cy - y * scaleY));
        const sy2 = Math.max(95, Math.min(500, cy - y2 * scaleY));

        dCurve += i === 0 ? `M ${sx.toFixed(1)} ${sy.toFixed(1)}` : ` L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        dSecondary += i === 0 ? `M ${sx.toFixed(1)} ${sy2.toFixed(1)}` : ` L ${sx.toFixed(1)} ${sy2.toFixed(1)}`;
        if (i === 0) dArea = `M ${sx.toFixed(1)} 560 L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        else dArea += ` L ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        if (i === samples) dArea += ` L ${sx.toFixed(1)} 560 Z`;
      }

      curveRef.current?.setAttribute('d', dCurve);
      areaRef.current?.setAttribute('d', dArea);
      secondaryRef.current?.setAttribute('d', dSecondary);

      const probeX = Math.sin(elapsed * 0.65) * 2.3;
      const probeY = spec.fn(probeX, phase);
      const px = cx + probeX * scaleX;
      const py = Math.max(95, Math.min(500, cy - probeY * scaleY));

      dotRef.current?.setAttribute('cx', px.toFixed(1));
      dotRef.current?.setAttribute('cy', py.toFixed(1));
      haloRef.current?.setAttribute('cx', px.toFixed(1));
      haloRef.current?.setAttribute('cy', py.toFixed(1));
      projXRef.current?.setAttribute('x1', px.toFixed(1));
      projXRef.current?.setAttribute('y1', py.toFixed(1));
      projXRef.current?.setAttribute('x2', px.toFixed(1));
      projXRef.current?.setAttribute('y2', String(cy));
      projYRef.current?.setAttribute('x1', String(cx));
      projYRef.current?.setAttribute('y1', py.toFixed(1));
      projYRef.current?.setAttribute('x2', px.toFixed(1));
      projYRef.current?.setAttribute('y2', py.toFixed(1));

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative flex-1 flex flex-col justify-end overflow-hidden bg-[#09090b]">
      {/* Full-Bleed Atmospheric Live Animated Math Canvas */}
        <div
          onClick={() => setHeroFnIdx((prev) => (prev + 1) % HERO_FUNCTIONS.length)}
          className="absolute inset-0 bg-[#09090b] math-grid overflow-hidden cursor-pointer"
          title={t.welCanvasTitle}
        >
        <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[380px] h-[380px] rounded-full bg-[#fafafa]/[0.05] blur-3xl" />
        <div className="pointer-events-none absolute top-[22%] -left-16 w-[240px] h-[240px] rounded-full bg-[#dc2626]/[0.06] blur-3xl" />
        <div className="pointer-events-none absolute top-[30%] -right-12 w-[240px] h-[240px] rounded-full bg-[#fafafa]/[0.04] blur-3xl" />

        <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full">
          <defs>
            <linearGradient id="heroCurveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fafafa" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#fafafa" stopOpacity="0" />
            </linearGradient>
            <filter id="softGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <line x1="0" y1="305" x2="390" y2="305" stroke="#27272a" strokeWidth="1" opacity="0.7" />
          <line x1="195" y1="80" x2="195" y2="540" stroke="#27272a" strokeWidth="1" opacity="0.7" />

          <path ref={secondaryRef} d="" fill="none" stroke="#52525b" strokeWidth="1.4" opacity="0.55" />
          <path ref={areaRef} d="" fill="url(#heroCurveFill)" />
          <path
            ref={curveRef}
            d=""
            fill="none"
            stroke="#fafafa"
            strokeWidth="2.4"
            strokeLinecap="round"
            filter="url(#softGlow)"
          />

          <line
            ref={projXRef}
            x1="195"
            y1="305"
            x2="195"
            y2="305"
            stroke="#71717a"
            strokeWidth="1"
            strokeDasharray="3 4"
            opacity="0.7"
          />
          <line
            ref={projYRef}
            x1="195"
            y1="305"
            x2="195"
            y2="305"
            stroke="#71717a"
            strokeWidth="1"
            strokeDasharray="3 4"
            opacity="0.7"
          />

          <circle ref={haloRef} cx="195" cy="305" r="14" fill="#fafafa" opacity="0.14" />
          <circle ref={dotRef} cx="195" cy="305" r="5" fill="#fafafa" stroke="#09090b" strokeWidth="2" />
        </svg>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/85 via-40% to-transparent" />
      </div>

      {/* Subtle Top-Right Language Switcher (DE / EN / RU) */}
      <div className="absolute top-4 right-4 z-20 inline-flex items-center rounded-full border border-[#27272a] bg-[#141416]/90 backdrop-blur-md p-0.5 shadow-lg">
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = lang === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLang(opt.id)}
              className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'keep-dark-btn bg-[#fafafa] text-[#09090b]'
                  : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              {opt.short}
            </button>
          );
        })}
      </div>

      {/* Lower Centered Brand, Bold Tagline, Social Proof & Side-by-Side Pill Buttons */}
      <div className="relative z-10 px-5 pb-9 flex flex-col items-center text-center">
        <div className="font-mono text-[32px] font-extrabold tracking-tight text-[#fafafa] leading-none">
          Graph.rs<sup className="text-[#dc2626] font-extrabold ml-0.5 text-[20px]">(a)</sup>
        </div>

        <h1 className="mt-3.5 text-[21px] font-extrabold uppercase tracking-[0.03em] text-[#fafafa] leading-[1.22]">
          {t.welTaglineLine1}
          <br />
          {t.welTaglineLine2}
        </h1>

        <div className="mt-4 flex items-center justify-center gap-2.5">
          <div className="flex items-center -space-x-2">
            <div className="w-7 h-7 rounded-full border-2 border-[#09090b] bg-[#27272a] flex items-center justify-center text-[9.5px] font-bold text-[#fafafa]">
              EM
            </div>
            <div className="w-7 h-7 rounded-full border-2 border-[#09090b] bg-[#3f3f46] flex items-center justify-center text-[9.5px] font-bold text-[#fafafa]">
              JK
            </div>
            <div className="w-7 h-7 rounded-full border-2 border-[#09090b] bg-[#1e1e22] flex items-center justify-center text-[9.5px] font-bold text-[#e4e4e7]">
              LE
            </div>
          </div>
          <span className="text-[12.5px] font-medium text-[#a1a1aa]">{t.welSocialProof}</span>
        </div>

        <div className="mt-7 w-full grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onLoginClick}
            className="rounded-full border border-[#27272a] bg-[#1a1a1e]/95 hover:bg-[#27272a] px-5 py-3.5 text-[14px] font-semibold text-[#fafafa] flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>{t.welLogin}</span>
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
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
              <polyline points="10 17 15 12 10 7" />
              <line x1="15" x2="3" y1="12" y2="12" />
            </svg>
          </button>

          <button
            type="button"
            onClick={onStartOnboarding}
            className="keep-dark-btn rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] px-5 py-3.5 text-[14px] font-semibold text-[#09090b] flex items-center justify-between shadow-xl transition-colors cursor-pointer"
          >
            <span>{t.welStart}</span>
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
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>

        <p className="mt-5 text-[12px] text-[#a1a1aa]">
          {t.welNeedHelp}
          <button
            type="button"
            onClick={() => onShowToast(t.welSupportToast)}
            className="text-[#e4e4e7] underline underline-offset-2 hover:text-[#fafafa] ml-1 cursor-pointer"
          >
            {t.welSupport}
          </button>
        </p>

        {onOpenLegal && (
          <div className="mt-2.5 flex items-center gap-2 text-[11px] text-[#71717a]">
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-[#d4d4d8] transition-colors cursor-pointer"
            >
              {lang === 'de' ? 'AGB' : 'Terms'}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-[#d4d4d8] transition-colors cursor-pointer"
            >
              {lang === 'de' ? 'Datenschutz' : 'Privacy'}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('imprint')}
              className="hover:text-[#d4d4d8] transition-colors cursor-pointer"
            >
              {lang === 'de' ? 'Impressum' : 'Imprint'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
