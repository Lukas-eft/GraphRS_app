import React, { useCallback, useEffect, useRef, useState } from 'react';

interface LessonScratchpadProps {
  theme: 'dark' | 'light';
  resetKey: string | number;
}

interface StrokePoint {
  x: number;
  y: number;
}

export const LessonScratchpad: React.FC<LessonScratchpadProps> = ({ theme, resetKey }) => {
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [noteText, setNoteText] = useState('');
  const [strokeCount, setStrokeCount] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokesRef = useRef<StrokePoint[][]>([]);
  const activeStrokeRef = useRef<StrokePoint[] | null>(null);

  const inkColor = theme === 'light' ? '#18181b' : '#fafafa';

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
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawStroke = (pts: StrokePoint[]) => {
      if (pts.length === 0) return;
      ctx.beginPath();
      if (pts.length === 1) {
        ctx.fillStyle = inkColor;
        ctx.arc(pts[0].x, pts[0].y, 1.3, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        const midX = (pts[i - 1].x + pts[i].x) / 2;
        const midY = (pts[i - 1].y + pts[i].y) / 2;
        ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    };

    for (const s of strokesRef.current) {
      drawStroke(s);
    }
    if (activeStrokeRef.current) {
      drawStroke(activeStrokeRef.current);
    }
  }, [inkColor]);

  // Reset scratchpad cleanly when moving to a new question
  useEffect(() => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    setNoteText('');
    redrawCanvas();
  }, [resetKey, redrawCanvas]);

  // Keep canvas crisp on resize / orientation change / theme switch
  useEffect(() => {
    if (mode !== 'draw') return;
    redrawCanvas();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => redrawCanvas());
    ro.observe(container);
    return () => ro.disconnect();
  }, [mode, redrawCanvas]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activeStrokeRef.current = [getLocalPoint(e)];
    redrawCanvas();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    activeStrokeRef.current.push(getLocalPoint(e));
    redrawCanvas();
  };

  const handlePointerUp = () => {
    if (!activeStrokeRef.current) return;
    strokesRef.current.push(activeStrokeRef.current);
    activeStrokeRef.current = null;
    setStrokeCount(strokesRef.current.length);
    redrawCanvas();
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
      setStrokeCount(0);
      redrawCanvas();
    } else {
      setNoteText('');
    }
  };

  const hasContent = mode === 'draw' ? strokeCount > 0 : noteText.trim().length > 0;

  return (
    <div className="flex-1 min-h-[126px] flex flex-col rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden">
      {/* Subtle Top Bar */}
      <div className="shrink-0 px-3 py-2 border-b border-[#27272a] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-[#71717a]">Nebenrechnung</span>
          <div className="inline-grid grid-cols-2 rounded-lg border border-[#27272a] bg-[#09090b] p-0.5">
            <button
              type="button"
              onClick={() => setMode('draw')}
              className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                mode === 'draw'
                  ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                  : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              Stift
            </button>
            <button
              type="button"
              onClick={() => setMode('type')}
              className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                mode === 'type'
                  ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                  : 'text-[#a1a1aa] hover:text-[#fafafa]'
              }`}
            >
              Text
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {mode === 'draw' && strokeCount > 0 && (
            <button
              type="button"
              onClick={handleUndo}
              title="Rückgängig"
              aria-label="Letzten Strich rückgängig machen"
              className="rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] px-2 py-1 text-[10.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
            >
              Zurück
            </button>
          )}
          {hasContent && (
            <button
              type="button"
              onClick={handleClear}
              title="Leeren"
              aria-label="Notizfeld leeren"
              className="rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] px-2 py-1 text-[10.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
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
          className="relative flex-1 min-h-[86px] math-grid bg-[#0e0e10] cursor-crosshair"
        >
          {strokeCount === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="text-[11.5px] text-[#52525b]">
                Hier rechnen oder skizzieren...
              </span>
            </div>
          )}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="absolute inset-0 w-full h-full touch-none"
          />
        </div>
      ) : (
        <textarea
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Nebenrechnung oder Zwischenschritte tippen..."
          className="flex-1 w-full min-h-[86px] resize-none bg-[#0e0e10] px-3.5 py-2.5 font-mono text-[12.5px] text-[#fafafa] placeholder-[#52525b] focus:outline-none select-text"
        />
      )}
    </div>
  );
};
