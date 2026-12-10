import React from 'react';
import { PiMascot } from './PiMascot';

interface PiThinkingLoaderProps {
  theme?: 'dark' | 'light';
  variant?: 'full' | 'inline';
  label?: string;
}

const FULL_MATH_SYMBOLS: Array<{
  glyph: string;
  left: string;
  top: string;
  size: string;
  delay: string;
  duration: string;
}> = [
  { glyph: '∑', left: '14%', top: '26%', size: '16px', delay: '0s', duration: '2.6s' },
  { glyph: '∫', left: '28%', top: '8%', size: '17px', delay: '0.45s', duration: '2.9s' },
  { glyph: '√', left: '50%', top: '3%', size: '16px', delay: '0.9s', duration: '2.5s' },
  { glyph: '∞', left: '72%', top: '10%', size: '16px', delay: '1.3s', duration: '2.8s' },
  { glyph: 'Δ', left: '84%', top: '30%', size: '14px', delay: '0.7s', duration: '2.7s' },
  { glyph: '±', left: '10%', top: '56%', size: '14px', delay: '1.6s', duration: '2.6s' },
  { glyph: 'f(x)', left: '78%', top: '58%', size: '12px', delay: '1.1s', duration: '3.0s' },
];

const INLINE_MATH_SYMBOLS: Array<{
  glyph: string;
  left: string;
  top: string;
  delay: string;
}> = [
  { glyph: '∑', left: '4%', top: '10%', delay: '0s' },
  { glyph: '√', left: '38%', top: '-4%', delay: '0.45s' },
  { glyph: '∞', left: '74%', top: '8%', delay: '0.9s' },
  { glyph: '∫', left: '80%', top: '54%', delay: '1.35s' },
];

export const PiThinkingLoader: React.FC<PiThinkingLoaderProps> = ({
  theme = 'dark',
  variant = 'full',
  label,
}) => {
  if (variant === 'inline') {
    return (
      <div className="inline-flex items-center gap-3 py-1">
        <div
          className="relative w-12 h-11 flex items-end justify-center shrink-0 select-none"
          aria-hidden="true"
        >
          {INLINE_MATH_SYMBOLS.map((sym, idx) => (
            <span
              key={idx}
              style={{
                left: sym.left,
                top: sym.top,
                animationDelay: sym.delay,
              }}
              className="pi-math-float-sm pointer-events-none absolute font-mono text-[10.5px] font-semibold text-[#a1a1aa]"
            >
              {sym.glyph}
            </span>
          ))}
          <div className="pi-think-bob">
            <PiMascot state="thinking" theme={theme} size={34} />
          </div>
        </div>
        {label && (
          <span className="text-[12.5px] font-medium text-[#a1a1aa] tracking-tight">
            {label}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-3 select-none">
      <div className="relative w-[184px] h-[146px] flex items-end justify-center">
        {/* Soft ambient halo behind Pi */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 w-24 h-24 rounded-full bg-[#fafafa]/[0.05] blur-2xl"
        />

        {/* Floating math symbols rising & pulsing around Pi's head */}
        {FULL_MATH_SYMBOLS.map((sym, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={{
              left: sym.left,
              top: sym.top,
              fontSize: sym.size,
              animationDelay: sym.delay,
              animationDuration: sym.duration,
            }}
            className="pi-math-float pointer-events-none absolute -translate-x-1/2 font-mono font-semibold text-[#d4d4d8]"
          >
            {sym.glyph}
          </span>
        ))}

        {/* Thought dots trailing from Pi toward the symbols */}
        <span
          aria-hidden="true"
          style={{ animationDelay: '0s' }}
          className="pi-think-dot pointer-events-none absolute right-[54px] top-[52px] w-1.5 h-1.5 rounded-full bg-[#71717a]"
        />
        <span
          aria-hidden="true"
          style={{ animationDelay: '0.28s' }}
          className="pi-think-dot pointer-events-none absolute right-[44px] top-[40px] w-2 h-2 rounded-full bg-[#a1a1aa]"
        />

        {/* Pi Mascot gently breathing in thinking pose */}
        <div className="pi-think-bob relative z-10 pb-1">
          <PiMascot state="thinking" theme={theme} size={88} />
        </div>
      </div>

      {label && (
        <p className="text-[12.5px] font-medium text-[#a1a1aa] tracking-tight">{label}</p>
      )}
    </div>
  );
};
