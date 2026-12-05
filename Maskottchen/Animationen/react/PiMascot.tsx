import React, { useEffect, useMemo, useRef, useState } from "react";
import animationBundle from "../pi_animations.json";

export type PiState = "default" | "happy" | "mad" | "sad" | "thinking";

export type PiAnimationId =
  | "default_to_happy"
  | "happy_to_default"
  | "default_to_mad"
  | "mad_to_default"
  | "default_to_sad"
  | "sad_to_default"
  | "default_to_thinking"
  | "thinking_to_default";

export interface PiMascotProps {
  /**
   * Ziel-Zustand des Maskottchens. Wechselt automatisch flüssig über Default
   * (z. B. default -> sad, sad -> default, oder sad -> default -> happy).
   */
  state?: PiState;
  /**
   * Optional: Spielt gezielt genau EINE einzelne Übergangs-Animation ab
   * (überschreibt `state`, falls gesetzt).
   */
  animation?: PiAnimationId;
  /** Farbschema: "dark" (#FFFFFF), "light" (#242529) oder "currentColor" (erbt CSS `color`). */
  theme?: "dark" | "light" | "currentColor";
  /** Optionale explizite Füllfarbe (z. B. "#FFFFFF"). */
  color?: string;
  /** Breite & Höhe in px oder CSS-Einheit (Standard: 160). */
  size?: number | string;
  /** Abspielgeschwindigkeit (1 = Originaltempo). */
  speed?: number;
  /** Zusätzliche CSS-Klassen für das <svg>-Element. */
  className?: string;
  style?: React.CSSProperties;
  /** Callback, wenn eine Übergangs-Animation abgeschlossen ist. */
  onAnimationComplete?: (finishedAnimation: PiAnimationId) => void;
}

interface RawAnimDef {
  from: string;
  to: string;
  durationMs: number;
  keyframeCount: number;
  // [pathIdx][subpathIdx][keyframeIdx][segIdx * 6] -> [p0x, p0y, c1x, c1y, c2x, c2y]
  paths: number[][][][];
}

const BUNDLE = animationBundle as unknown as {
  viewBox: [number, number, number, number];
  colors: { dark: string; light: string };
  staticStates: Record<PiState, string[]>;
  animations: Record<PiAnimationId, RawAnimDef>;
};

/** Interpoliert alle Pfade einer Animation zu einem beliebigen Fortschritt t in [0, 1]. */
export function sampleAnimationPaths(animId: PiAnimationId, progress: number): string[] {
  const anim = BUNDLE.animations[animId];
  const clamped = Math.max(0, Math.min(1, progress));
  const maxIdx = anim.keyframeCount - 1;
  const scaled = clamped * maxIdx;
  const idx0 = Math.min(maxIdx - 1, Math.floor(scaled));
  const idx1 = idx0 + 1;
  const alpha = scaled - idx0;
  const inv = 1 - alpha;

  return anim.paths.map((subpaths) => {
    let d = "";
    for (let s = 0; s < subpaths.length; s++) {
      const kf0 = subpaths[s][idx0];
      const kf1 = subpaths[s][idx1];
      const len = kf0.length; // nSegs * 6
      const p0x = inv * kf0[0] + alpha * kf1[0];
      const p0y = inv * kf0[1] + alpha * kf1[1];
      d += `M${p0x.toFixed(2)} ${p0y.toFixed(2)}`;

      for (let i = 0; i < len; i += 6) {
        const nextI = (i + 6) % len;
        const c1x = inv * kf0[i + 2] + alpha * kf1[i + 2];
        const c1y = inv * kf0[i + 3] + alpha * kf1[i + 3];
        const c2x = inv * kf0[i + 4] + alpha * kf1[i + 4];
        const c2y = inv * kf0[i + 5] + alpha * kf1[i + 5];
        const p3x = inv * kf0[nextI] + alpha * kf1[nextI];
        const p3y = inv * kf0[nextI + 1] + alpha * kf1[nextI + 1];
        d += `C${c1x.toFixed(2)} ${c1y.toFixed(2)} ${c2x.toFixed(2)} ${c2y.toFixed(2)} ${p3x.toFixed(2)} ${p3y.toFixed(2)}`;
      }
      d += "Z";
    }
    return d;
  });
}

function buildTransitionQueue(from: PiState, to: PiState): PiAnimationId[] {
  if (from === to) return [];
  if (from === "default") {
    return [`default_to_${to}` as PiAnimationId];
  }
  if (to === "default") {
    return [`${from}_to_default` as PiAnimationId];
  }
  return [`${from}_to_default` as PiAnimationId, `default_to_${to}` as PiAnimationId];
}

export const PiMascot: React.FC<PiMascotProps> = ({
  state = "default",
  animation,
  theme = "dark",
  color,
  size = 160,
  speed = 1,
  className,
  style,
  onAnimationComplete,
}) => {
  const fillColor = useMemo(() => {
    if (color) return color;
    if (theme === "currentColor") return "currentColor";
    return theme === "light" ? BUNDLE.colors.light : BUNDLE.colors.dark;
  }, [color, theme]);

  const currentLogicalState = useRef<PiState>(state);
  const queueRef = useRef<PiAnimationId[]>([]);
  const rafRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onAnimationComplete);
  onCompleteRef.current = onAnimationComplete;

  const [renderedPaths, setRenderedPaths] = useState<string[]>(() =>
    animation ? sampleAnimationPaths(animation, 0) : BUNDLE.staticStates[state]
  );

  useEffect(() => {
    const cancelLoop = () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const playQueue = () => {
      if (queueRef.current.length === 0) return;
      const activeAnim = queueRef.current[0];
      const def = BUNDLE.animations[activeAnim];
      const duration = Math.max(16, def.durationMs / Math.max(0.05, speed));
      let startTime: number | null = null;

      const step = (now: number) => {
        if (startTime === null) startTime = now;
        const t = Math.min(1, (now - startTime) / duration);
        setRenderedPaths(sampleAnimationPaths(activeAnim, t));

        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          queueRef.current.shift();
          currentLogicalState.current = def.to as PiState;
          onCompleteRef.current?.(activeAnim);
          if (queueRef.current.length > 0) {
            playQueue();
          } else {
            rafRef.current = null;
          }
        }
      };

      rafRef.current = requestAnimationFrame(step);
    };

    cancelLoop();

    if (animation) {
      queueRef.current = [animation];
      playQueue();
      return cancelLoop;
    }

    const nextQueue = buildTransitionQueue(currentLogicalState.current, state);
    if (nextQueue.length === 0) {
      setRenderedPaths(BUNDLE.staticStates[state]);
      return cancelLoop;
    }

    queueRef.current = nextQueue;
    playQueue();

    return cancelLoop;
  }, [state, animation, speed]);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      className={className}
      style={style}
      role="img"
      aria-label={`Pi mascot (${animation ?? state})`}
    >
      <g fill={fillColor} fillRule="nonzero">
        {renderedPaths.map((d, idx) => (
          <path key={idx} d={d} />
        ))}
      </g>
    </svg>
  );
};

export default PiMascot;
