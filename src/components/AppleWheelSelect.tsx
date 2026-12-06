import React, { useEffect, useRef, useState } from 'react';

export interface AppleWheelOption {
  id: string;
  label: string;
}

interface AppleWheelSelectProps {
  label?: string;
  options: AppleWheelOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  compact?: boolean;
  disabled?: boolean;
}

const WHEEL_ITEM_H = 36;

export const AppleWheelSelect: React.FC<AppleWheelSelectProps> = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Auswählen',
  compact = false,
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const wheelRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const isProgrammaticRef = useRef(false);
  const programTimerRef = useRef<number | null>(null);

  const selectedIdx = Math.max(
    0,
    options.findIndex((o) => o.id === value)
  );
  const selectedOption = options.find((o) => o.id === value);

  useEffect(() => {
    if (!open || !wheelRef.current) return;
    isProgrammaticRef.current = true;
    wheelRef.current.scrollTop = selectedIdx * WHEEL_ITEM_H;
    if (programTimerRef.current) window.clearTimeout(programTimerRef.current);
    programTimerRef.current = window.setTimeout(() => {
      isProgrammaticRef.current = false;
    }, 120);
  }, [open, selectedIdx, options.length]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
      if (programTimerRef.current) window.clearTimeout(programTimerRef.current);
    };
  }, []);

  const handleScroll = () => {
    if (disabled || isProgrammaticRef.current || !wheelRef.current) return;
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      if (!wheelRef.current || isProgrammaticRef.current) return;
      const idx = Math.max(
        0,
        Math.min(options.length - 1, Math.round(wheelRef.current.scrollTop / WHEEL_ITEM_H))
      );
      const item = options[idx];
      if (item && item.id !== value) {
        onChange(item.id);
      }
    }, 150);
  };

  return (
    <div className="rounded-xl border border-[#27272a] bg-[#09090b] overflow-hidden transition-colors">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full ${
          compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
        } flex items-center justify-between gap-2 text-left hover:bg-[#141416] transition-colors cursor-pointer disabled:opacity-50`}
      >
        <div className="min-w-0 flex-1">
          {label && (
            <span className="block text-[11px] font-medium text-[#71717a] leading-tight">
              {label}
            </span>
          )}
          <span className="block text-[13px] font-medium text-[#fafafa] truncate">
            {selectedOption?.label || placeholder}
          </span>
        </div>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#71717a"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            open ? 'rotate-180' : ''
          }`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="animate-accordion-open relative h-[126px] border-t border-[#27272a] bg-[#141416] overflow-hidden">
          <div className="wheel-highlight pointer-events-none absolute left-2.5 right-2.5 top-1/2 -translate-y-1/2 h-[36px] rounded-xl bg-[#27272a]/70 border border-[#3f3f46]/70 z-0" />
          <div className="wheel-fade-top pointer-events-none absolute top-0 left-0 right-0 h-11 bg-gradient-to-b from-[#141416] via-[#141416]/85 to-transparent z-20" />
          <div className="wheel-fade-bottom pointer-events-none absolute bottom-0 left-0 right-0 h-11 bg-gradient-to-t from-[#141416] via-[#141416]/85 to-transparent z-20" />
          <div
            ref={wheelRef}
            onScroll={handleScroll}
            className="relative z-10 h-full overflow-y-auto no-scrollbar snap-y snap-mandatory py-[45px]"
          >
            {options.map((item, i) => {
              const dist = Math.abs(i - selectedIdx);
              const cls =
                dist === 0
                  ? 'text-[13.5px] font-semibold text-[#fafafa]'
                  : dist === 1
                  ? 'text-[12.5px] font-medium text-[#71717a]'
                  : 'text-[11.5px] font-normal text-[#52525b]';
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    if (disabled) return;
                    isProgrammaticRef.current = true;
                    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
                    if (programTimerRef.current) window.clearTimeout(programTimerRef.current);
                    wheelRef.current?.scrollTo({ top: i * WHEEL_ITEM_H, behavior: 'smooth' });
                    if (item.id !== value) onChange(item.id);
                    programTimerRef.current = window.setTimeout(() => {
                      isProgrammaticRef.current = false;
                      setOpen(false);
                    }, 220);
                  }}
                  className={`h-[36px] snap-center flex items-center justify-center px-4 truncate transition-all duration-200 cursor-pointer ${cls}`}
                >
                  {item.label}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
