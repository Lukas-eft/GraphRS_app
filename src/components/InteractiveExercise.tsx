import React, { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../lib/i18n';
import type { ExerciseQuestion } from '../types/database';

export interface InteractiveExerciseProps {
  question: ExerciseQuestion;
  disabled: boolean;
  checked: boolean;
  onChangeAnswer: (answer: string, isCorrect: boolean) => void;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function hashPairs(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const SlopeTriangleWidget: React.FC<InteractiveExerciseProps> = ({
  question,
  disabled,
  checked,
  onChangeAnswer,
}) => {
  const { lang } = useI18n();
  const cfg = question.interactiveConfig || {};
  const slope = cfg.slope ?? 1;
  const intercept = cfg.intercept ?? 0;
  const targetDx = cfg.targetDx ?? 1;
  const targetDy = cfg.targetDy ?? slope;

  const [dx, setDx] = useState(1);
  const [dy, setDy] = useState(0);

  useEffect(() => {
    setDx(1);
    setDy(0);
  }, [question.prompt, question.formula]);

  const userSlope = dx !== 0 ? dy / dx : 0;
  const targetSlope = targetDx !== 0 ? targetDy / targetDx : slope;
  const isCorrect =
    dx !== 0 &&
    Math.abs(userSlope - targetSlope) < 1e-4 &&
    (targetDx === 0 || (dx === targetDx && dy === targetDy) || gcd(Math.abs(dx), Math.abs(dy)) >= 1);

  useEffect(() => {
    if (disabled) return;
    const answerStr = `Δx=${dx}, Δy=${dy} (m=${Number((dx !== 0 ? dy / dx : 0).toFixed(2))})`;
    const exactMatch = Math.abs(userSlope - targetSlope) < 1e-4 && dx > 0;
    onChangeAnswer(answerStr, exactMatch);
  }, [dx, dy, disabled, userSlope, targetSlope, onChangeAnswer]);

  const size = 260;
  const pad = 22;
  const minC = -5;
  const maxC = 5;
  const toX = (x: number) => pad + ((x - minC) / (maxC - minC)) * (size - pad * 2);
  const toY = (y: number) => size - pad - ((y - minC) / (maxC - minC)) * (size - pad * 2);

  // Anchor triangle at (0, intercept) clamped nicely inside view
  const startX = 0;
  const startY = Math.max(-4, Math.min(4, intercept));
  const endX = startX + dx;
  const endY = startY + dy;

  // Compute line endpoints
  const linePts: Array<[number, number]> = [];
  for (let x = minC; x <= maxC; x += 0.5) {
    const y = slope * x + intercept;
    if (y >= minC - 0.2 && y <= maxC + 0.2) {
      linePts.push([toX(x), toY(y)]);
    }
  }
  const linePath =
    linePts.length >= 2
      ? linePts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
      : '';

  const strokeColor = checked ? (isCorrect ? '#22c55e' : '#ef4444') : '#fafafa';
  const gridTicks = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

  return (
    <div className="w-full max-w-[340px] mx-auto space-y-3">
      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-2.5 flex justify-center">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[260px] h-auto select-none">
          {/* Grid */}
          {gridTicks.map((t) => (
            <g key={t}>
              <line
                x1={toX(t)}
                y1={pad}
                x2={toX(t)}
                y2={size - pad}
                stroke="#27272a"
                strokeWidth="1"
              />
              <line
                x1={pad}
                y1={toY(t)}
                x2={size - pad}
                y2={toY(t)}
                stroke="#27272a"
                strokeWidth="1"
              />
            </g>
          ))}
          {/* Axes */}
          <line x1={pad} y1={toY(0)} x2={size - pad} y2={toY(0)} stroke="#71717a" strokeWidth="1.5" />
          <line x1={toX(0)} y1={pad} x2={toX(0)} y2={size - pad} stroke="#71717a" strokeWidth="1.5" />
          {/* Axis labels */}
          <text x={size - pad + 6} y={toY(0) + 4} fill="#a1a1aa" fontSize="10" fontFamily="Inter, sans-serif">
            x
          </text>
          <text x={toX(0) - 3} y={pad - 6} fill="#a1a1aa" fontSize="10" fontFamily="Inter, sans-serif">
            y
          </text>
          {/* Target Linear Function */}
          {linePath && (
            <path d={linePath} fill="none" stroke="#a1a1aa" strokeWidth="2.2" strokeLinecap="round" />
          )}
          {/* Slope Triangle */}
          <polygon
            points={`${toX(startX)},${toY(startY)} ${toX(endX)},${toY(startY)} ${toX(endX)},${toY(endY)}`}
            fill={checked ? (isCorrect ? 'rgba(34,197,94,0.16)' : 'rgba(239,68,68,0.16)') : 'rgba(250,250,250,0.10)'}
            stroke={strokeColor}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Δx label */}
          <text
            x={(toX(startX) + toX(endX)) / 2}
            y={toY(startY) + (dy >= 0 ? 14 : -6)}
            textAnchor="middle"
            fill={strokeColor}
            fontSize="11"
            fontWeight="600"
            fontFamily="Inter, sans-serif"
          >
            Δx = {dx}
          </text>
          {/* Δy label */}
          <text
            x={toX(endX) + 8}
            y={(toY(startY) + toY(endY)) / 2 + 4}
            fill={strokeColor}
            fontSize="11"
            fontWeight="600"
            fontFamily="Inter, sans-serif"
          >
            Δy = {dy}
          </text>
          {/* Anchor & end dots */}
          <circle cx={toX(startX)} cy={toY(startY)} r="4" fill="#fafafa" />
          <circle cx={toX(endX)} cy={toY(endY)} r="4.5" fill={strokeColor} />
        </svg>
      </div>

      {/* Sliders */}
      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3 space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11.5px] font-medium">
            <span className="text-[#a1a1aa]">
              {lang === 'en' ? 'Horizontal step (Δx)' : lang === 'ru' ? 'Шаг по x (Δx)' : 'Schritt nach rechts (Δx)'}
            </span>
            <span className="font-mono font-bold text-[#fafafa]">{dx}</span>
          </div>
          <input
            type="range"
            min={1}
            max={4}
            step={1}
            disabled={disabled}
            value={dx}
            onChange={(e) => setDx(Number(e.target.value))}
            className="w-full accent-[#fafafa] cursor-pointer disabled:opacity-50"
          />
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11.5px] font-medium">
            <span className="text-[#a1a1aa]">
              {lang === 'en' ? 'Vertical step (Δy)' : lang === 'ru' ? 'Шаг по y (Δy)' : 'Schritt nach oben/unten (Δy)'}
            </span>
            <span className="font-mono font-bold text-[#fafafa]">{dy > 0 ? `+${dy}` : dy}</span>
          </div>
          <input
            type="range"
            min={-4}
            max={4}
            step={1}
            disabled={disabled}
            value={dy}
            onChange={(e) => setDy(Number(e.target.value))}
            className="w-full accent-[#fafafa] cursor-pointer disabled:opacity-50"
          />
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-[#27272a] text-[11.5px]">
          <span className="text-[#a1a1aa]">
            {lang === 'en' ? 'Your slope' : lang === 'ru' ? 'Твой наклон' : 'Deine Steigung'} m = Δy / Δx
          </span>
          <span className="font-mono font-bold text-[#fafafa]">
            {dy}/{dx} = {Number((dy / dx).toFixed(2))}
          </span>
        </div>
      </div>
    </div>
  );
};

const AngleSliderWidget: React.FC<InteractiveExerciseProps> = ({
  question,
  disabled,
  checked,
  onChangeAnswer,
}) => {
  const { lang } = useI18n();
  const cfg = question.interactiveConfig || {};
  const targetAngle = cfg.targetAngle ?? 90;
  const givenAngle = cfg.givenAngle;
  const angleMode = cfg.angleMode ?? 'direct';

  const [angle, setAngle] = useState(60);

  useEffect(() => {
    setAngle(60);
  }, [question.prompt, question.formula]);

  const tolerance = 3;
  const isCorrect = Math.abs(angle - targetAngle) <= tolerance;

  useEffect(() => {
    if (disabled) return;
    onChangeAnswer(`${angle}°`, Math.abs(angle - targetAngle) <= tolerance);
  }, [angle, disabled, targetAngle, onChangeAnswer]);

  const cx = 130;
  const cy = 128;
  const r = 92;
  const rad = (angle * Math.PI) / 180;
  const endX = cx + r * Math.cos(rad);
  const endY = cy - r * Math.sin(rad);

  const arcR = 38;
  const arcX = cx + arcR * Math.cos(rad);
  const arcY = cy - arcR * Math.sin(rad);
  const largeArc = angle > 180 ? 1 : 0;

  const accent = checked ? (isCorrect ? '#22c55e' : '#ef4444') : '#fafafa';

  return (
    <div className="w-full max-w-[340px] mx-auto space-y-3">
      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3 flex justify-center">
        <svg viewBox="0 0 260 155" className="w-full max-w-[260px] h-auto select-none">
          {/* Supplementary baseline if applicable */}
          {angleMode === 'supplementary' && (
            <line x1="20" y1={cy} x2={cx} y2={cy} stroke="#52525b" strokeWidth="1.8" strokeDasharray="4 4" />
          )}
          {/* Complementary vertical guide */}
          {angleMode === 'complementary' && (
            <line x1={cx} y1="24" x2={cx} y2={cy} stroke="#52525b" strokeWidth="1.5" strokeDasharray="4 4" />
          )}
          {/* Base ray */}
          <line x1={cx} y1={cy} x2={cx + r} y2={cy} stroke="#a1a1aa" strokeWidth="2.4" strokeLinecap="round" />
          {/* Angle sector fill */}
          <path
            d={`M ${cx} ${cy} L ${cx + arcR} ${cy} A ${arcR} ${arcR} 0 ${largeArc} 0 ${arcX.toFixed(1)} ${arcY.toFixed(1)} Z`}
            fill={checked ? (isCorrect ? 'rgba(34,197,94,0.22)' : 'rgba(239,68,68,0.22)') : 'rgba(250,250,250,0.12)'}
            stroke={accent}
            strokeWidth="1.8"
          />
          {/* Movable ray */}
          <line
            x1={cx}
            y1={cy}
            x2={endX}
            y2={endY}
            stroke={accent}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Vertex & tip */}
          <circle cx={cx} cy={cy} r="4" fill="#fafafa" />
          <circle cx={endX} cy={endY} r="4.5" fill={accent} />
          {/* Angle label */}
          <text
            x={cx + (arcR + 18) * Math.cos(rad / 2)}
            y={cy - (arcR + 18) * Math.sin(rad / 2) + 4}
            textAnchor="middle"
            fill={accent}
            fontSize="12"
            fontWeight="700"
            fontFamily="Inter, sans-serif"
          >
            {angle}°
          </text>
          {givenAngle !== undefined && (
            <text
              x="28"
              y={cy - 10}
              fill="#a1a1aa"
              fontSize="10.5"
              fontFamily="Inter, sans-serif"
            >
              α = {givenAngle}°
            </text>
          )}
        </svg>
      </div>

      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3 space-y-1.5">
        <div className="flex items-center justify-between text-[12px] font-medium">
          <span className="text-[#a1a1aa]">
            {lang === 'en' ? 'Set angle' : lang === 'ru' ? 'Установи угол' : 'Winkel einstellen'}
          </span>
          <span className="font-mono font-bold text-[#fafafa]">{angle}°</span>
        </div>
        <input
          type="range"
          min={5}
          max={175}
          step={1}
          disabled={disabled}
          value={angle}
          onChange={(e) => setAngle(Number(e.target.value))}
          className="w-full accent-[#fafafa] cursor-pointer disabled:opacity-50"
        />
        <div className="flex justify-between text-[10px] font-mono text-[#71717a]">
          <span>5°</span>
          <span>90°</span>
          <span>175°</span>
        </div>
      </div>
    </div>
  );
};

const NumberLineWidget: React.FC<InteractiveExerciseProps> = ({
  question,
  disabled,
  checked,
  onChangeAnswer,
}) => {
  const { lang } = useI18n();
  const cfg = question.interactiveConfig || {};
  const min = cfg.min ?? -5;
  const max = cfg.max ?? 5;
  const step = cfg.step ?? 0.5;
  const targetValue = cfg.targetValue ?? 0;
  const unit = cfg.unit ?? '';

  const initialVal = Number((((min + max) / 2)).toFixed(2));
  const [val, setVal] = useState(initialVal);

  useEffect(() => {
    setVal(initialVal);
  }, [question.prompt, question.formula, initialVal]);

  const isCorrect = Math.abs(val - targetValue) <= Math.max(0.01, step / 2.5);

  useEffect(() => {
    if (disabled) return;
    onChangeAnswer(`${val}${unit}`, Math.abs(val - targetValue) <= Math.max(0.01, step / 2.5));
  }, [val, disabled, targetValue, step, unit, onChangeAnswer]);

  const width = 300;
  const pad = 22;
  const y = 44;
  const toX = (v: number) => pad + ((v - min) / (max - min)) * (width - pad * 2);

  const ticks: number[] = [];
  const tickStep = (max - min) <= 10 ? 1 : Math.ceil((max - min) / 10);
  for (let t = Math.ceil(min); t <= Math.floor(max); t += tickStep) {
    ticks.push(t);
  }

  const accent = checked ? (isCorrect ? '#22c55e' : '#ef4444') : '#fafafa';

  return (
    <div className="w-full max-w-[340px] mx-auto space-y-3">
      <div className="rounded-2xl border border-[#27272a] bg-[#141416] px-2 py-4 flex justify-center">
        <svg viewBox={`0 0 ${width} 82`} className="w-full max-w-[300px] h-auto select-none">
          <line x1={pad - 8} y1={y} x2={width - pad + 8} y2={y} stroke="#71717a" strokeWidth="2" />
          <polygon points={`${width - pad + 12},${y} ${width - pad + 4},${y - 4} ${width - pad + 4},${y + 4}`} fill="#71717a" />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={toX(t)} y1={y - 6} x2={toX(t)} y2={y + 6} stroke="#a1a1aa" strokeWidth="1.5" />
              <text
                x={toX(t)}
                y={y + 20}
                textAnchor="middle"
                fill="#a1a1aa"
                fontSize="10"
                fontFamily="Inter, sans-serif"
              >
                {t}
              </text>
            </g>
          ))}
          {/* Marker */}
          <line x1={toX(val)} y1={y - 14} x2={toX(val)} y2={y} stroke={accent} strokeWidth="2" />
          <circle cx={toX(val)} cy={y} r="6" fill={accent} />
          <text
            x={toX(val)}
            y={y - 20}
            textAnchor="middle"
            fill={accent}
            fontSize="11.5"
            fontWeight="700"
            fontFamily="Inter, sans-serif"
          >
            {val}
            {unit}
          </text>
        </svg>
      </div>

      <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3 space-y-1.5">
        <div className="flex items-center justify-between text-[12px] font-medium">
          <span className="text-[#a1a1aa]">
            {lang === 'en' ? 'Position marker' : lang === 'ru' ? 'Положение точки' : 'Markierung setzen'}
          </span>
          <span className="font-mono font-bold text-[#fafafa]">
            {val}
            {unit}
          </span>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={val}
          onChange={(e) => setVal(Number(e.target.value))}
          className="w-full accent-[#fafafa] cursor-pointer disabled:opacity-50"
        />
      </div>
    </div>
  );
};

const MatchPairsWidget: React.FC<InteractiveExerciseProps> = ({
  question,
  disabled,
  checked,
  onChangeAnswer,
}) => {
  const { lang } = useI18n();
  const pairs = useMemo(() => question.interactiveConfig?.pairs ?? [], [question.interactiveConfig?.pairs]);

  const shuffledRights = useMemo(() => {
    const rights = pairs.map((p) => p.right);
    const seed = hashPairs(question.prompt + pairs.map((p) => p.left).join('|'));
    const copy = [...rights];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (seed + i * 7) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [pairs, question.prompt]);

  const [activeLeft, setActiveLeft] = useState<string | null>(null);
  const [matches, setMatches] = useState<Record<string, string>>({});

  useEffect(() => {
    setActiveLeft(null);
    setMatches({});
  }, [question.prompt]);

  useEffect(() => {
    if (disabled) return;
    const allMatched = pairs.length > 0 && pairs.every((p) => Boolean(matches[p.left]));
    const allCorrect = allMatched && pairs.every((p) => matches[p.left] === p.right);
    const summary = pairs
      .map((p) => `${p.left} → ${matches[p.left] ?? '?'}`)
      .join(', ');
    onChangeAnswer(summary, allCorrect);
  }, [matches, pairs, disabled, onChangeAnswer]);

  const handleTapLeft = (left: string) => {
    if (disabled) return;
    setActiveLeft((prev) => (prev === left ? null : left));
  };

  const handleTapRight = (right: string) => {
    if (disabled || !activeLeft) return;
    setMatches((prev) => {
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v !== right && k !== activeLeft) next[k] = v;
      }
      next[activeLeft] = right;
      return next;
    });
    setActiveLeft(null);
  };

  return (
    <div className="w-full max-w-[340px] mx-auto space-y-2">
      <p className="text-[11px] text-[#a1a1aa] text-center">
        {lang === 'en'
          ? 'Tap an item on the left, then its match on the right.'
          : lang === 'ru'
          ? 'Выбери элемент слева, затем пару справа.'
          : 'Tippe links auf einen Term und dann rechts auf das passende Gegenstück.'}
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-2">
          {pairs.map((p) => {
            const isActive = activeLeft === p.left;
            const assigned = matches[p.left];
            const isPairRight = checked && assigned === p.right;
            const isPairWrong = checked && assigned && assigned !== p.right;
            let cls =
              'w-full rounded-xl border px-3 py-2.5 text-[12.5px] font-medium text-left transition-all cursor-pointer ';
            if (isPairRight) {
              cls += 'border-[#22c55e] bg-[#22c55e]/15 text-[#fafafa]';
            } else if (isPairWrong) {
              cls += 'border-[#ef4444] bg-[#ef4444]/15 text-[#fafafa]';
            } else if (isActive) {
              cls += 'border-[#fafafa] bg-[#fafafa] text-[#09090b] font-semibold';
            } else if (assigned) {
              cls += 'border-[#3f3f46] bg-[#27272a] text-[#fafafa]';
            } else {
              cls += 'border-[#27272a] bg-[#141416] text-[#fafafa] hover:border-[#3f3f46]';
            }
            return (
              <button
                key={p.left}
                type="button"
                disabled={disabled}
                onClick={() => handleTapLeft(p.left)}
                className={cls}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate">{p.left}</span>
                  {assigned && <span className="text-[10px] font-mono opacity-75">→</span>}
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          {shuffledRights.map((right) => {
            const matchedLeft = Object.entries(matches).find(([, v]) => v === right)?.[0];
            const pairObj = pairs.find((p) => p.left === matchedLeft);
            const isPairRight = checked && pairObj && pairObj.right === right;
            const isPairWrong = checked && matchedLeft && pairObj?.right !== right;
            let cls =
              'w-full rounded-xl border px-3 py-2.5 text-[12.5px] font-medium text-left transition-all cursor-pointer ';
            if (isPairRight) {
              cls += 'border-[#22c55e] bg-[#22c55e]/15 text-[#fafafa]';
            } else if (isPairWrong) {
              cls += 'border-[#ef4444] bg-[#ef4444]/15 text-[#fafafa]';
            } else if (matchedLeft) {
              cls += 'border-[#3f3f46] bg-[#27272a] text-[#fafafa]';
            } else {
              cls += 'border-[#27272a] bg-[#141416] text-[#fafafa] hover:border-[#3f3f46]';
            }
            return (
              <button
                key={right}
                type="button"
                disabled={disabled}
                onClick={() => handleTapRight(right)}
                className={cls}
              >
                <span className="truncate block">{right}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const InteractiveExercise: React.FC<InteractiveExerciseProps> = (props) => {
  switch (props.question.inputType) {
    case 'slope_triangle':
      return <SlopeTriangleWidget {...props} />;
    case 'angle_slider':
      return <AngleSliderWidget {...props} />;
    case 'number_line':
      return <NumberLineWidget {...props} />;
    case 'match_pairs':
      return <MatchPairsWidget {...props} />;
    default:
      return null;
  }
};
