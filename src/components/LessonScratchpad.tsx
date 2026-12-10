import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';

interface LessonScratchpadProps {
  theme: 'dark' | 'light';
  resetKey: string | number;
}

type ToolKind = 'pen' | 'fineliner' | 'highlighter' | 'eraser' | 'pencil';

interface StrokePoint {
  x: number;
  y: number;
}

interface StrokeRecord {
  tool: ToolKind;
  color: string;
  size: number;
  points: StrokePoint[];
}

const COLOR_SWATCHES = [
  { id: 'auto', label: 'Standard', dark: '#fafafa', light: '#18181b' },
  { id: 'blue', label: 'Blau', dark: '#3b82f6', light: '#2563eb' },
  { id: 'red', label: 'Rot', dark: '#ef4444', light: '#dc2626' },
  { id: 'green', label: 'Grün', dark: '#22c55e', light: '#16a34a' },
  { id: 'yellow', label: 'Gelb', dark: '#facc15', light: '#eab308' },
  { id: 'orange', label: 'Orange', dark: '#fb923c', light: '#ea580c' },
  { id: 'purple', label: 'Lila', dark: '#c084fc', light: '#9333ea' },
  { id: 'cyan', label: 'Türkis', dark: '#22d3ee', light: '#0891b2' },
];

const SIZE_SCALES = [
  { id: 's', label: 'Fein', mult: 0.75, dot: 5 },
  { id: 'm', label: 'Mittel', mult: 1.0, dot: 8 },
  { id: 'l', label: 'Dick', mult: 1.5, dot: 11 },
];

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.0;
const PENCIL_ONLY_STORAGE_KEY = 'graphrs_scratchpad_pencil_only';
const PALM_CONTACT_THRESHOLD_PX = 28;
const PEN_GRACE_WINDOW_MS = 1200;
const ACCIDENTAL_TOUCH_UNDO_MS = 450;

type SupportedPointerType = 'pen' | 'touch' | 'mouse';

function normalizePointerType(rawType: string): SupportedPointerType {
  if (rawType === 'pen' || rawType === 'mouse') return rawType;
  return 'touch';
}

function isLargePalmContact(e: React.PointerEvent<HTMLCanvasElement>): boolean {
  if (normalizePointerType(e.pointerType) !== 'touch') return false;
  return e.width > PALM_CONTACT_THRESHOLD_PX || e.height > PALM_CONTACT_THRESHOLD_PX;
}

function safeSetPointerCapture(el: HTMLCanvasElement, pointerId: number): void {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // Ignore capture errors on synthetic or cancelled pointers
  }
}

function safeReleasePointerCapture(el: HTMLCanvasElement, pointerId: number): void {
  try {
    if (el.hasPointerCapture?.(pointerId)) {
      el.releasePointerCapture(pointerId);
    }
  } catch {
    // Ignore capture release errors
  }
}

function getToolStyle(tool: ToolKind, sizeMult: number) {
  switch (tool) {
    case 'fineliner':
      return { width: 1.35 * sizeMult, alpha: 1, composite: 'source-over' as GlobalCompositeOperation };
    case 'highlighter':
      return { width: 14 * sizeMult, alpha: 0.32, composite: 'source-over' as GlobalCompositeOperation };
    case 'eraser':
      return { width: 18 * sizeMult, alpha: 1, composite: 'destination-out' as GlobalCompositeOperation };
    case 'pencil':
      return { width: 2.0 * sizeMult, alpha: 0.68, composite: 'source-over' as GlobalCompositeOperation };
    case 'pen':
    default:
      return { width: 2.4 * sizeMult, alpha: 1, composite: 'source-over' as GlobalCompositeOperation };
  }
}

/* 1:1 Apple Notes Style Realistic Tool SVGs */
function ApplePenSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 28 54" className="w-[24px] h-[46px] drop-shadow-sm">
      <path d="M14 2 L19 15 L9 15 Z" fill="#e4e4e7" />
      <path d="M14 2 L16.2 7.8 L11.8 7.8 Z" fill={color} />
      <rect x="8" y="15" width="12" height="39" rx="2" fill="#f4f4f5" />
      <rect x="8" y="21" width="12" height="3.2" fill={color} />
      <rect x="17.5" y="15" width="2.5" height="39" fill="rgba(0,0,0,0.08)" />
    </svg>
  );
}

function AppleFinelinerSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 28 54" className="w-[24px] h-[46px] drop-shadow-sm">
      <rect x="13" y="4" width="2" height="6" rx="1" fill={color} />
      <rect x="11" y="10" width="6" height="5" rx="1" fill="#d4d4d8" />
      <rect x="9" y="15" width="10" height="8" rx="1.5" fill="#e4e4e7" />
      <rect x="7.5" y="23" width="13" height="31" rx="2" fill="#f4f4f5" />
      <rect x="7.5" y="30" width="13" height="2.6" fill={color} />
      <rect x="18" y="23" width="2.5" height="31" fill="rgba(0,0,0,0.08)" />
    </svg>
  );
}

function AppleHighlighterSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 28 54" className="w-[24px] h-[46px] drop-shadow-sm">
      <path d="M10.5 7 L17.5 4.5 L17.5 13 L10.5 13 Z" fill={color} />
      <path d="M9 13 L19 13 L20.5 23 L7.5 23 Z" fill="#e4e4e7" />
      <rect x="7.5" y="23" width="13" height="31" rx="2" fill="#f4f4f5" />
      <rect x="7.5" y="27" width="13" height="5.5" fill={color} />
      <text
        x="14"
        y="46"
        textAnchor="middle"
        fill="#71717a"
        fontFamily="Inter, sans-serif"
        fontSize="6.5"
        fontWeight="700"
      >
        80
      </text>
      <rect x="18" y="23" width="2.5" height="31" fill="rgba(0,0,0,0.08)" />
    </svg>
  );
}

function AppleEraserSvg() {
  return (
    <svg viewBox="0 0 28 54" className="w-[24px] h-[46px] drop-shadow-sm">
      <rect x="7.5" y="6" width="13" height="12" rx="4" fill="#f48b94" />
      <rect x="7.5" y="14" width="13" height="4" fill="#e87983" />
      <rect x="7.5" y="18" width="13" height="36" rx="2" fill="#f4f4f5" />
      <rect x="7.5" y="18" width="13" height="2" fill="#d4d4d8" />
      <rect x="18" y="18" width="2.5" height="36" fill="rgba(0,0,0,0.08)" />
    </svg>
  );
}

function ApplePencilSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 28 54" className="w-[24px] h-[46px] drop-shadow-sm">
      <path d="M14 4 L20 20 L8 20 Z" fill="#e4e4e7" />
      <path d="M14 4 L16 9.5 L12 9.5 Z" fill={color} />
      <path d="M10.5 13 L17.5 13 M9.5 16.5 L18.5 16.5" stroke="#a1a1aa" strokeWidth="1.2" />
      <rect x="8" y="20" width="12" height="34" rx="2" fill="#f4f4f5" />
      <rect x="17.5" y="20" width="2.5" height="34" fill="rgba(0,0,0,0.08)" />
    </svg>
  );
}

export const LessonScratchpad: React.FC<LessonScratchpadProps> = ({ theme, resetKey }) => {
  const { lang } = useI18n();
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [tool, setTool] = useState<ToolKind>('pen');
  const [swatchId, setSwatchId] = useState<string>('auto');
  const [customColor, setCustomColor] = useState<string | null>(null);
  const [sizeId, setSizeId] = useState<string>('m');
  const [colorPopoverOpen, setColorPopoverOpen] = useState(false);

  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dockMinimized, setDockMinimized] = useState(false);
  const [dockDragX, setDockDragX] = useState(0);
  const [dockSide, setDockSide] = useState<'left' | 'right'>('right');
  const [noteText, setNoteText] = useState('');
  const [strokeCount, setStrokeCount] = useState(0);
  const [eraserCursor, setEraserCursor] = useState<{ x: number; y: number } | null>(null);
  const [pencilOnly, setPencilOnly] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PENCIL_ONLY_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const pencilOnlyRef = useRef<boolean>(pencilOnly);
  const setPencilOnlyMode = useCallback((next: boolean) => {
    pencilOnlyRef.current = next;
    setPencilOnly(next);
    try {
      localStorage.setItem(PENCIL_ONLY_STORAGE_KEY, next ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, []);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<StrokeRecord[]>([]);
  const activeStrokeRef = useRef<StrokeRecord | null>(null);
  const activeStrokePointerIdRef = useRef<number | null>(null);
  const activeStrokePointerTypeRef = useRef<SupportedPointerType | null>(null);
  const lastPenActivityRef = useRef<number>(0);
  const lastCommittedTouchStrokeRef = useRef<{ time: number; stroke: StrokeRecord } | null>(null);
  const dockSwipeRef = useRef<{ startX: number; moved: boolean } | null>(null);

  // Strict touch-only pinch-to-zoom & pan tracking (never mixes pen/palm pointers)
  const touchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    panX: number;
    panY: number;
    midX: number;
    midY: number;
  } | null>(null);

  const activeColor = (() => {
    if (customColor) return customColor;
    const found = COLOR_SWATCHES.find((s) => s.id === swatchId) || COLOR_SWATCHES[0];
    return theme === 'light' ? found.light : found.dark;
  })();

  const highlighterColor = swatchId === 'auto' && !customColor ? '#facc15' : activeColor;
  const sizeMult = SIZE_SCALES.find((s) => s.id === sizeId)?.mult ?? 1.0;

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));

    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Apply zoom & pan transform in canvas space
    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    const drawRecord = (rec: StrokeRecord) => {
      if (rec.points.length === 0) return;
      const st = getToolStyle(rec.tool, rec.size);
      ctx.save();
      ctx.globalCompositeOperation = st.composite;
      ctx.globalAlpha = st.alpha;
      ctx.strokeStyle = rec.color;
      ctx.fillStyle = rec.color;
      ctx.lineWidth = st.width;
      ctx.lineCap = rec.tool === 'highlighter' ? 'butt' : 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      if (rec.points.length === 1) {
        ctx.arc(rec.points[0].x, rec.points[0].y, st.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(rec.points[0].x, rec.points[0].y);
        for (let i = 1; i < rec.points.length; i++) {
          const midX = (rec.points[i - 1].x + rec.points[i].x) / 2;
          const midY = (rec.points[i - 1].y + rec.points[i].y) / 2;
          ctx.quadraticCurveTo(rec.points[i - 1].x, rec.points[i - 1].y, midX, midY);
        }
        const last = rec.points[rec.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
      ctx.restore();
    };

    for (const s of strokesRef.current) {
      drawRecord(s);
    }
    if (activeStrokeRef.current) {
      drawRecord(activeStrokeRef.current);
    }
    ctx.restore();
  }, [zoom, pan]);

  // Reset scratchpad cleanly when moving to a new question
  useEffect(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    activeStrokePointerIdRef.current = null;
    activeStrokePointerTypeRef.current = null;
    lastCommittedTouchStrokeRef.current = null;
    touchPointersRef.current.clear();
    pinchStartRef.current = null;
    setStrokeCount(0);
    setNoteText('');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setColorPopoverOpen(false);
    setEraserCursor(null);
  }, [resetKey]);

  // Prevent iPadOS Safari native palm gestures / scroll / loupe on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode !== 'draw') return;
    const preventTouchDefault = (ev: TouchEvent) => {
      if (ev.cancelable) ev.preventDefault();
    };
    canvas.addEventListener('touchstart', preventTouchDefault, { passive: false });
    canvas.addEventListener('touchmove', preventTouchDefault, { passive: false });
    return () => {
      canvas.removeEventListener('touchstart', preventTouchDefault);
      canvas.removeEventListener('touchmove', preventTouchDefault);
    };
  }, [mode]);

  // Redraw whenever zoom, pan, or container size changes
  useEffect(() => {
    if (mode !== 'draw') return;
    redrawCanvas();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => redrawCanvas());
    ro.observe(container);
    return () => ro.disconnect();
  }, [mode, redrawCanvas]);

  const applyZoomCentered = (nextZoomRaw: number) => {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(nextZoomRaw * 100) / 100));
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || nextZoom === zoom) {
      setZoom(nextZoom);
      return;
    }
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const worldX = (cx - pan.x) / zoom;
    const worldY = (cy - pan.y) / zoom;
    setZoom(nextZoom);
    if (nextZoom === 1) {
      setPan({ x: 0, y: 0 });
    } else {
      setPan({
        x: cx - worldX * nextZoom,
        y: cy - worldY * nextZoom,
      });
    }
  };

  const toWorldPoint = (screenX: number, screenY: number): StrokePoint => ({
    x: (screenX - pan.x) / zoom,
    y: (screenY - pan.y) / zoom,
  });

  const beginStroke = (
    pointerId: number,
    pointerType: SupportedPointerType,
    sx: number,
    sy: number,
    rect: DOMRect
  ) => {
    if (tool === 'eraser' && sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height) {
      setEraserCursor({ x: sx, y: sy });
    }
    const drawColor = tool === 'highlighter' ? highlighterColor : activeColor;
    activeStrokePointerIdRef.current = pointerId;
    activeStrokePointerTypeRef.current = pointerType;
    activeStrokeRef.current = {
      tool,
      color: drawColor,
      size: sizeMult / zoom,
      points: [toWorldPoint(sx, sy)],
    };
    redrawCanvas();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (colorPopoverOpen) setColorPopoverOpen(false);
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const pType = normalizePointerType(e.pointerType);

    // 1. Apple Pencil / Stylus always has absolute priority and preempts any palm/touch state
    if (pType === 'pen') {
      const now = performance.now();
      lastPenActivityRef.current = now;
      if (!pencilOnlyRef.current) {
        setPencilOnlyMode(true);
      }

      // Cancel any ongoing 2-finger pinch immediately when pen touches down
      pinchStartRef.current = null;
      touchPointersRef.current.clear();

      // Discard accidental active touch/palm stroke
      if (activeStrokeRef.current && activeStrokePointerTypeRef.current === 'touch') {
        if (activeStrokePointerIdRef.current !== null) {
          safeReleasePointerCapture(canvas, activeStrokePointerIdRef.current);
        }
        activeStrokeRef.current = null;
        activeStrokePointerIdRef.current = null;
        activeStrokePointerTypeRef.current = null;
      }

      // Roll back an accidental single-touch mark committed moments before the pen landed
      const lastTouch = lastCommittedTouchStrokeRef.current;
      if (
        lastTouch &&
        now - lastTouch.time < ACCIDENTAL_TOUCH_UNDO_MS &&
        strokesRef.current.length > 0 &&
        strokesRef.current[strokesRef.current.length - 1] === lastTouch.stroke
      ) {
        strokesRef.current.pop();
        lastCommittedTouchStrokeRef.current = null;
        setStrokeCount(strokesRef.current.length);
      }

      safeSetPointerCapture(canvas, e.pointerId);
      beginStroke(e.pointerId, 'pen', sx, sy, rect);
      return;
    }

    // 2. Touch input (fingers + potential resting palm on iPad/tablet)
    if (pType === 'touch') {
      // Reject palm-sized contact areas immediately without blocking pen input
      if (isLargePalmContact(e)) return;

      // Never allow touch to interrupt or override an active stylus stroke
      if (activeStrokePointerTypeRef.current === 'pen') return;

      const recentlyUsedPen = performance.now() - lastPenActivityRef.current < PEN_GRACE_WINDOW_MS;

      if (pencilOnlyRef.current) {
        // In Apple Pencil mode, touch never draws — only clean two-finger pinch-zoom when pen is idle
        if (recentlyUsedPen || touchPointersRef.current.size >= 2) return;
        touchPointersRef.current.set(e.pointerId, { x: sx, y: sy });
        if (touchPointersRef.current.size === 2) {
          setEraserCursor(null);
          const pts = Array.from(touchPointersRef.current.values());
          const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          pinchStartRef.current = {
            dist: Math.max(10, dist),
            zoom,
            panX: pan.x,
            panY: pan.y,
            midX: (pts[0].x + pts[1].x) / 2,
            midY: (pts[0].y + pts[1].y) / 2,
          };
        }
        return;
      }

      // Ignore stray single-finger/palm taps right after using a stylus even if toggled off
      if (recentlyUsedPen) return;

      if (touchPointersRef.current.size < 2) {
        touchPointersRef.current.set(e.pointerId, { x: sx, y: sy });
      }

      // Two-finger pinch-to-zoom & pan (strictly between two valid non-palm touch pointers)
      if (touchPointersRef.current.size === 2) {
        if (activeStrokePointerTypeRef.current === 'touch') {
          activeStrokeRef.current = null;
          activeStrokePointerIdRef.current = null;
          activeStrokePointerTypeRef.current = null;
        }
        setEraserCursor(null);
        const pts = Array.from(touchPointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchStartRef.current = {
          dist: Math.max(10, dist),
          zoom,
          panX: pan.x,
          panY: pan.y,
          midX: (pts[0].x + pts[1].x) / 2,
          midY: (pts[0].y + pts[1].y) / 2,
        };
        redrawCanvas();
        return;
      }

      if (!activeStrokeRef.current) {
        safeSetPointerCapture(canvas, e.pointerId);
        beginStroke(e.pointerId, 'touch', sx, sy, rect);
      }
      return;
    }

    // 3. Mouse input
    if (e.button !== 0 || activeStrokeRef.current) return;
    safeSetPointerCapture(canvas, e.pointerId);
    beginStroke(e.pointerId, 'mouse', sx, sy, rect);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const insideCanvas = sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height;
    const pType = normalizePointerType(e.pointerType);

    if (pType === 'pen') {
      lastPenActivityRef.current = performance.now();
    }

    // 1. Active stroke updates ONLY from the exact owning pointerId
    if (activeStrokeRef.current && e.pointerId === activeStrokePointerIdRef.current) {
      if (tool === 'eraser' && !colorPopoverOpen && insideCanvas) {
        setEraserCursor({ x: sx, y: sy });
      } else if (eraserCursor) {
        setEraserCursor(null);
      }

      const coalesced =
        typeof e.nativeEvent.getCoalescedEvents === 'function'
          ? e.nativeEvent.getCoalescedEvents()
          : [];
      const events = coalesced.length > 0 ? coalesced : [e.nativeEvent];
      let added = false;
      for (const ev of events) {
        const cx = ev.clientX - rect.left;
        const cy = ev.clientY - rect.top;
        if (cx < 0 || cy < 0 || cx > rect.width || cy > rect.height) continue;
        const pt = toWorldPoint(cx, cy);
        const pts = activeStrokeRef.current.points;
        const last = pts[pts.length - 1];
        if (!last || Math.abs(last.x - pt.x) > 0.05 || Math.abs(last.y - pt.y) > 0.05) {
          pts.push(pt);
          added = true;
        }
      }
      if (added) {
        redrawCanvas();
      }
      return;
    }

    // 2. While Apple Pencil is actively drawing, ignore all palm/touch move events
    if (activeStrokePointerTypeRef.current === 'pen' && pType === 'touch') {
      return;
    }

    // 3. Two-finger pinch-zoom & pan tracking (touch-only)
    if (pType === 'touch' && touchPointersRef.current.has(e.pointerId)) {
      touchPointersRef.current.set(e.pointerId, { x: sx, y: sy });
      if (touchPointersRef.current.size === 2 && pinchStartRef.current) {
        const pts = Array.from(touchPointersRef.current.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        const start = pinchStartRef.current;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, start.zoom * (dist / start.dist)));
        const worldMidX = (start.midX - start.panX) / start.zoom;
        const worldMidY = (start.midY - start.panY) / start.zoom;
        setZoom(nextZoom);
        setPan({
          x: midX - worldMidX * nextZoom,
          y: midY - worldMidY * nextZoom,
        });
      }
      return;
    }

    // 4. Hover eraser cursor for stylus/mouse only
    if (pType !== 'touch' && tool === 'eraser' && !colorPopoverOpen && insideCanvas) {
      setEraserCursor({ x: sx, y: sy });
    } else if (eraserCursor) {
      setEraserCursor(null);
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const pType = normalizePointerType(e.pointerType);
    if (pType === 'touch') {
      touchPointersRef.current.delete(e.pointerId);
      if (touchPointersRef.current.size < 2) {
        pinchStartRef.current = null;
      }
    }

    safeReleasePointerCapture(e.currentTarget, e.pointerId);

    // Never allow a lifted palm or unrelated touch to cut off an active Apple Pencil stroke
    if (e.pointerId !== activeStrokePointerIdRef.current) return;

    const finishedStroke = activeStrokeRef.current;
    const discardCancelledTouch = cancelled && pType === 'touch';

    activeStrokeRef.current = null;
    activeStrokePointerIdRef.current = null;
    activeStrokePointerTypeRef.current = null;

    if (!discardCancelledTouch && finishedStroke) {
      strokesRef.current.push(finishedStroke);
      if (pType === 'touch') {
        lastCommittedTouchStrokeRef.current = {
          time: performance.now(),
          stroke: finishedStroke,
        };
      }
      setStrokeCount(strokesRef.current.length);
    }
    redrawCanvas();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    finishPointer(e, false);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    finishPointer(e, true);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pType = normalizePointerType(e.pointerType);
    if (pType !== 'touch') {
      setEraserCursor(null);
    }
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        return;
      }
    } catch {
      // ignore
    }
    if (e.pointerId === activeStrokePointerIdRef.current || touchPointersRef.current.has(e.pointerId)) {
      finishPointer(e, false);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    applyZoomCentered(zoom * factor);
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
  };

  const handleClear = () => {
    if (mode === 'draw') {
      strokesRef.current = [];
      activeStrokeRef.current = null;
      activeStrokePointerIdRef.current = null;
      activeStrokePointerTypeRef.current = null;
      lastCommittedTouchStrokeRef.current = null;
      setStrokeCount(0);
      redrawCanvas();
    } else {
      setNoteText('');
    }
  };

  const hasContent = mode === 'draw' ? strokeCount > 0 : noteText.trim().length > 0;
  const gridPx = Math.max(8, 16 * zoom);

  return (
    <div className="relative isolate z-0 flex-1 min-h-0 flex flex-col rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden">
      {/* Compact Top Header with Stift/Text, Zoom & Undo/Clear */}
      <div className="shrink-0 px-2.5 py-1.5 border-b border-[#27272a] flex items-center justify-between gap-1.5 bg-[#141416] relative z-30">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="inline-grid grid-cols-2 rounded-lg border border-[#27272a] bg-[#09090b] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setMode('draw')}
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                mode === 'draw'
                  ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                  : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              Stift
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('type');
                setColorPopoverOpen(false);
                setEraserCursor(null);
              }}
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                mode === 'type'
                  ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                  : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              Text
            </button>
          </div>

          {/* Fixed-width Zoom Controls (- | 100% | +) in unified Inter font */}
          {mode === 'draw' && (
            <div className="inline-flex items-center rounded-lg border border-[#27272a] bg-[#09090b] overflow-hidden shrink-0">
              <button
                type="button"
                disabled={zoom <= MIN_ZOOM}
                onClick={() => applyZoomCentered(zoom - 0.25)}
                title="Rauszoomen"
                aria-label="Rauszoomen"
                className="w-6 h-6 flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b] disabled:opacity-35 transition-colors cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="11"
                  height="11"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                >
                  <line x1="5" x2="19" y1="12" y2="12" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                title="Zoom zurücksetzen (100%)"
                className="w-[42px] h-6 text-center font-sans text-[11px] font-medium tabular-nums text-[#e4e4e7] hover:bg-[#18181b] transition-colors cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                disabled={zoom >= MAX_ZOOM}
                onClick={() => applyZoomCentered(zoom + 0.25)}
                title="Reinzoomen"
                aria-label="Reinzoomen"
                className="w-6 h-6 flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b] disabled:opacity-35 transition-colors cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="11"
                  height="11"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                >
                  <line x1="12" x2="12" y1="5" y2="19" />
                  <line x1="5" x2="19" y1="12" y2="12" />
                </svg>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {mode === 'draw' && (
            <button
              type="button"
              onClick={() => setPencilOnlyMode(!pencilOnly)}
              aria-pressed={pencilOnly}
              title={
                pencilOnly
                  ? lang === 'en'
                    ? 'Apple Pencil mode on (palm rejection active — click to allow finger drawing)'
                    : lang === 'ru'
                    ? 'Режим стилуса вкл. (защита от ладони активна)'
                    : 'Nur Apple Pencil aktiv (Handballenerkennung an — tippen für Finger)'
                  : lang === 'en'
                  ? 'Finger & Pencil drawing (click for Pencil-only palm rejection)'
                  : lang === 'ru'
                  ? 'Рисование пальцем и стилусом (нажмите для режима только стилус)'
                  : 'Finger & Stift aktiv (tippen für Nur-Apple-Pencil-Modus)'
              }
              aria-label={
                lang === 'en'
                  ? 'Toggle Apple Pencil only mode'
                  : lang === 'ru'
                  ? 'Переключить режим только стилус'
                  : 'Nur-Apple-Pencil-Modus umschalten'
              }
              className={`h-6 px-1.5 rounded-lg border inline-flex items-center gap-1 text-[10.5px] font-medium transition-colors cursor-pointer ${
                pencilOnly
                  ? 'keep-dark-btn border-[#fafafa] bg-[#fafafa] text-[#18181b]'
                  : 'border-[#27272a] bg-[#09090b] text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b]'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0"
              >
                <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                <path d="m15 5 4 4" />
              </svg>
              <span className="hidden sm:inline">Pencil</span>
            </button>
          )}
          {mode === 'draw' && strokeCount > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              title="Rückgängig"
              aria-label="Rückgängig"
              className="w-6 h-6 rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 7v6h6" />
                <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
              </svg>
            </button>
          )}
          {hasContent && (
            <button
              type="button"
              onClick={handleClear}
              title="Leeren"
              aria-label="Notizfeld leeren"
              className="rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] px-2 h-6 text-[10.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
            >
              Leeren
            </button>
          )}
        </div>
      </div>

      {/* Interactive Surface */}
      {mode === 'draw' ? (
        <div
          ref={containerRef}
          onWheel={handleWheel}
          className="relative flex-1 min-h-0 math-grid bg-[#0e0e10] overflow-hidden"
          style={{
            backgroundSize: `${gridPx}px ${gridPx}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
          }}
        >
          {strokeCount === 0 && (
            <div
              className={`pointer-events-none absolute inset-x-0 top-2 flex items-center justify-center transition-all duration-300 ${
                dockMinimized ? 'bottom-2' : 'bottom-16'
              }`}
            >
              <span className="text-[12px] text-[#52525b]">
                Hier rechnen oder skizzieren...
              </span>
            </div>
          )}

          {/* Cursor-none ONLY on the canvas itself (and disabled while color popover is open) */}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onPointerLeave={handlePointerLeave}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              touchAction: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
            className={`absolute inset-0 w-full h-full touch-none select-none ${
              tool === 'eraser' && !colorPopoverOpen ? 'cursor-none' : 'cursor-crosshair'
            }`}
          />

          {/* Apple-Style Circular Eraser Cursor (strictly bounded inside canvas) */}
          {tool === 'eraser' && !colorPopoverOpen && eraserCursor && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-10 rounded-full -translate-x-1/2 -translate-y-1/2"
              style={{
                left: eraserCursor.x,
                top: eraserCursor.y,
                width: Math.max(16, Math.round(18 * sizeMult)),
                height: Math.max(16, Math.round(18 * sizeMult)),
                border:
                  theme === 'light'
                    ? '1.5px solid rgba(24, 24, 27, 0.65)'
                    : '1.5px solid rgba(250, 250, 250, 0.78)',
                backgroundColor:
                  theme === 'light'
                    ? 'rgba(24, 24, 27, 0.08)'
                    : 'rgba(250, 250, 250, 0.12)',
                boxShadow:
                  theme === 'light'
                    ? '0 0 0 1px rgba(255,255,255,0.6)'
                    : '0 0 0 1px rgba(9,9,11,0.55)',
              }}
            />
          )}

          {/* Centered Color & Size Popover (never clips outside card, always shows normal cursor) */}
          {colorPopoverOpen && (
            <div
              onPointerEnter={() => setEraserCursor(null)}
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-none absolute inset-x-2 bottom-[60px] z-30 flex justify-center"
            >
              <div className="animate-accordion-open pointer-events-auto cursor-default w-full max-w-[272px] rounded-2xl border border-[#27272a] bg-[#141416]/95 backdrop-blur-xl p-3 shadow-2xl space-y-2.5">
                <div className="grid grid-cols-5 gap-2 place-items-center">
                  {COLOR_SWATCHES.map((sw) => {
                    const col = theme === 'light' ? sw.light : sw.dark;
                    const isSel = !customColor && swatchId === sw.id;
                    return (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => {
                          setCustomColor(null);
                          setSwatchId(sw.id);
                          if (tool === 'eraser') setTool('pen');
                          setColorPopoverOpen(false);
                        }}
                        title={sw.label}
                        aria-label={sw.label}
                        className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                          isSel
                            ? 'scale-110 ring-2 ring-[#fafafa] ring-offset-2 ring-offset-[#141416]'
                            : 'hover:scale-105 border border-[#3f3f46]'
                        }`}
                        style={{ backgroundColor: col }}
                      />
                    );
                  })}
                  {/* Native Custom Color Wheel */}
                  <label
                    title="Eigene Farbe"
                    className="relative w-6 h-6 rounded-full cursor-pointer hover:scale-105 transition-transform border border-[#3f3f46] overflow-hidden"
                    style={{
                      background:
                        'conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)',
                    }}
                  >
                    <input
                      type="color"
                      value={activeColor}
                      onChange={(e) => {
                        setCustomColor(e.target.value);
                        if (tool === 'eraser') setTool('pen');
                      }}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                  </label>
                </div>

                <div className="pt-2 border-t border-[#27272a] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#a1a1aa]">Strichstärke</span>
                  <div className="flex items-center gap-1.5">
                    {SIZE_SCALES.map((s) => {
                      const isSel = sizeId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSizeId(s.id)}
                          title={s.label}
                          className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                            isSel
                              ? 'border-[#fafafa] bg-[#27272a]'
                              : 'border-[#27272a] bg-[#09090b] hover:bg-[#18181b]'
                          }`}
                        >
                          <span
                            className="rounded-full bg-[#fafafa]"
                            style={{ width: s.dot, height: s.dot }}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 1:1 Apple Notes Minimized Corner Tool Pill (exact same active tool SVG!) */}
          <button
            type="button"
            onPointerEnter={() => setEraserCursor(null)}
            onClick={() => {
              setDockMinimized(false);
              setDockDragX(0);
            }}
            title="Werkzeugleiste öffnen"
            aria-label="Werkzeugleiste öffnen"
            tabIndex={dockMinimized ? 0 : -1}
            className={`absolute bottom-2.5 ${
              dockSide === 'left' ? 'left-2.5' : 'right-2.5'
            } z-20 w-11 h-11 rounded-full border border-[#27272a] bg-[#18181b]/95 hover:bg-[#27272a] backdrop-blur-xl shadow-2xl flex items-end justify-center overflow-hidden pt-1.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
              dockMinimized
                ? 'opacity-100 scale-100 translate-x-0 pointer-events-auto'
                : `opacity-0 scale-75 ${
                    dockSide === 'left' ? '-translate-x-4' : 'translate-x-4'
                  } pointer-events-none`
            }`}
          >
            <div className="translate-y-1.5 scale-[0.88] pointer-events-none">
              {tool === 'fineliner' ? (
                <AppleFinelinerSvg color={activeColor} />
              ) : tool === 'highlighter' ? (
                <AppleHighlighterSvg color={highlighterColor} />
              ) : tool === 'eraser' ? (
                <AppleEraserSvg />
              ) : tool === 'pencil' ? (
                <ApplePencilSvg color={activeColor} />
              ) : (
                <ApplePenSvg color={activeColor} />
              )}
            </div>
          </button>

          {/* 1:1 Apple Notes Floating PencilKit Dock (Swipe left/right to slide cleanly away!) */}
          <div
            onPointerEnter={() => setEraserCursor(null)}
            className="pointer-events-none absolute bottom-2 left-2 right-2 z-20 flex justify-center"
          >
            <div
              onPointerDown={(e) => {
                if (dockMinimized) return;
                dockSwipeRef.current = { startX: e.clientX, moved: false };
              }}
              onPointerMove={(e) => {
                if (!dockSwipeRef.current || dockMinimized) return;
                const dx = e.clientX - dockSwipeRef.current.startX;
                if (Math.abs(dx) > 6) {
                  dockSwipeRef.current.moved = true;
                  setDockDragX(dx);
                }
              }}
              onPointerUp={() => {
                if (!dockSwipeRef.current) return;
                if (Math.abs(dockDragX) > 40) {
                  setDockSide(dockDragX < 0 ? 'left' : 'right');
                  setColorPopoverOpen(false);
                  setDockMinimized(true);
                }
                setDockDragX(0);
                dockSwipeRef.current = null;
              }}
              onPointerCancel={() => {
                setDockDragX(0);
                dockSwipeRef.current = null;
              }}
              style={{
                transform: dockMinimized
                  ? `translateX(${dockSide === 'left' ? '-115%' : '115%'}) scale(0.92)`
                  : `translateX(${dockDragX}px)`,
                opacity: dockMinimized
                  ? 0
                  : Math.max(0.35, 1 - Math.abs(dockDragX) / 140),
              }}
              className={`${
                dockMinimized ? 'pointer-events-none' : 'pointer-events-auto'
              } cursor-default relative flex items-end gap-2 sm:gap-3 rounded-[22px] border border-[#27272a] bg-[#18181b]/92 backdrop-blur-xl px-4 pt-2.5 pb-0 h-[52px] shadow-2xl overflow-hidden touch-pan-y ${
                dockDragX === 0
                  ? 'transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
                  : ''
              }`}
            >
              {/* Top Apple Notes grabber (tap or swipe dock left/right to hide) */}
              <button
                type="button"
                onClick={() => {
                  setColorPopoverOpen(false);
                  setDockMinimized(true);
                }}
                title="Werkzeugleiste ausblenden (oder zur Seite wischen)"
                aria-label="Werkzeugleiste ausblenden"
                className="absolute top-0 left-1/2 -translate-x-1/2 px-4 py-1.5 cursor-pointer group"
              >
                <span className="block w-6 h-[2.5px] rounded-full bg-[#3f3f46] group-hover:bg-[#71717a] transition-colors" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setTool('pen');
                  setEraserCursor(null);
                }}
                title="Stift"
                aria-label="Stift"
                className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                  tool === 'pen' ? 'translate-y-0.5' : 'translate-y-3 opacity-80 hover:opacity-100'
                }`}
              >
                <ApplePenSvg color={activeColor} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setTool('fineliner');
                  setEraserCursor(null);
                }}
                title="Fineliner"
                aria-label="Fineliner"
                className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                  tool === 'fineliner'
                    ? 'translate-y-0.5'
                    : 'translate-y-3 opacity-80 hover:opacity-100'
                }`}
              >
                <AppleFinelinerSvg color={activeColor} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setTool('highlighter');
                  setEraserCursor(null);
                }}
                title="Textmarker"
                aria-label="Textmarker"
                className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                  tool === 'highlighter'
                    ? 'translate-y-0.5'
                    : 'translate-y-3 opacity-80 hover:opacity-100'
                }`}
              >
                <AppleHighlighterSvg color={highlighterColor} />
              </button>

              <button
                type="button"
                onClick={() => setTool('eraser')}
                title="Radiergummi"
                aria-label="Radiergummi"
                className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                  tool === 'eraser'
                    ? 'translate-y-0.5'
                    : 'translate-y-3 opacity-80 hover:opacity-100'
                }`}
              >
                <AppleEraserSvg />
              </button>

              <button
                type="button"
                onClick={() => {
                  setTool('pencil');
                  setEraserCursor(null);
                }}
                title="Bleistift"
                aria-label="Bleistift"
                className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                  tool === 'pencil'
                    ? 'translate-y-0.5'
                    : 'translate-y-3 opacity-80 hover:opacity-100'
                }`}
              >
                <ApplePencilSvg color={activeColor} />
              </button>

              <div className="self-center h-6 w-px bg-[#27272a] mx-0.5" />

                <button
                  type="button"
                  onClick={() => {
                    setColorPopoverOpen((v) => !v);
                    setEraserCursor(null);
                  }}
                  title="Farbe & Strichstärke"
                  aria-label="Farbe und Strichstärke wählen"
                  className="self-center w-7 h-7 rounded-full p-[2.5px] transition-transform hover:scale-105 active:scale-95 cursor-pointer shrink-0"
                  style={{
                    background:
                      'conic-gradient(#ef4444, #f59e0b, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)',
                  }}
                >
                  <span
                    className="block w-full h-full rounded-full border-2 border-[#18181b]"
                    style={{ backgroundColor: activeColor }}
                  />
                </button>
              </div>
            </div>
        </div>
      ) : (
        <textarea
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Nebenrechnung oder Zwischenschritte tippen..."
          className="flex-1 w-full min-h-0 resize-none bg-[#0e0e10] px-3.5 py-2.5 font-mono text-[12.5px] text-[#fafafa] placeholder-[#52525b] focus:outline-none select-text"
        />
      )}
    </div>
  );
};
