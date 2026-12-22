import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { MathFormula } from './MathText';
import type { Tutorial, UserTutorialProgress } from '../types/database';

interface VideoPlayerModalProps {
  tutorial: Tutorial | null;
  progress: UserTutorialProgress | undefined;
  onClose: () => void;
  onSaveProgress: (tutorialId: string, progressPct: number) => void;
  onStartMatchingLesson: (tutorial: Tutorial) => void;
  onShowToast: (msg: string) => void;
}

const RESOLUTIONS = ['1080p', '720p', '480p', '360p', 'Auto'] as const;

function parseTimeToSeconds(timeStr: string): number {
  const parts = timeStr.split(':').map((p) => Number(p));
  if (parts.length !== 2 || parts.some((n) => Number.isNaN(n))) return 0;
  return parts[0] * 60 + parts[1];
}

function getChapterPctRange(
  chapters: Tutorial['chapters'],
  idx: number,
  durationSeconds: number
): { startPct: number; endPct: number } {
  if (chapters.length === 0 || durationSeconds <= 0) return { startPct: 0, endPct: 100 };
  const startSec = parseTimeToSeconds(chapters[idx].time);
  const nextSec =
    idx + 1 < chapters.length ? parseTimeToSeconds(chapters[idx + 1].time) : durationSeconds;
  return {
    startPct: Math.max(0, Math.min(100, (startSec / durationSeconds) * 100)),
    endPct: Math.max(0, Math.min(100, (nextSec / durationSeconds) * 100)),
  };
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  tutorial,
  progress,
  onClose,
  onSaveProgress,
  onStartMatchingLesson,
  onShowToast,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentPct, setCurrentPct] = useState(0);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [resolution, setResolution] = useState<string>('1080p');
  const [resMenuOpen, setResMenuOpen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [volume, setVolume] = useState(75);
  const [lastNonZeroVol, setLastNonZeroVol] = useState(75);

  const draggingVolRef = useRef(false);
  const draggingSeekRef = useRef(false);
  const swipeDownRef = useRef<{ x: number; y: number; time: number; locked: boolean } | null>(null);
  const [swipeDownY, setSwipeDownY] = useState(0);
  const [isSwipingDown, setIsSwipingDown] = useState(false);
  const { t } = useI18n();
  const seekTrackRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const hideOverlayTimerRef = useRef<number | null>(null);
  const volTrackRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasInteractedRef = useRef(false);
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const currentPctRef = useRef(0);
  currentPctRef.current = currentPct;

  const hasRealVideo = Boolean(tutorial?.video_url);

  useEffect(() => {
    if (!tutorial) return;
    const initPct = progressRef.current?.progress_percent ?? 0;
    setCurrentPct(initPct);
    hasInteractedRef.current = false;
    setIsPlaying(false);
    setResMenuOpen(false);
    setControlsVisible(true);
    if (videoRef.current && tutorial.video_url) {
      const targetTime =
        tutorial.duration_seconds > 0 ? (tutorial.duration_seconds * initPct) / 100 : 0;
      try {
        videoRef.current.currentTime = targetTime;
      } catch {
        // wait for loadedmetadata if not ready yet
      }
    }
  }, [tutorial?.id]);

  const scheduleAutoHide = () => {
    if (hideOverlayTimerRef.current) {
      window.clearTimeout(hideOverlayTimerRef.current);
      hideOverlayTimerRef.current = null;
    }
    if (isPlaying && !resMenuOpen && !draggingVolRef.current && !draggingSeekRef.current) {
      hideOverlayTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 1600);
    }
  };

  // YouTube-style auto-hide overlay while playing (1.6s, reappears on hover/tap)
  useEffect(() => {
    if (hideOverlayTimerRef.current) {
      window.clearTimeout(hideOverlayTimerRef.current);
      hideOverlayTimerRef.current = null;
    }
    if (isPlaying && controlsVisible && !resMenuOpen && !draggingVolRef.current) {
      hideOverlayTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 1600);
    }
    return () => {
      if (hideOverlayTimerRef.current) {
        window.clearTimeout(hideOverlayTimerRef.current);
      }
    };
  }, [isPlaying, controlsVisible, resMenuOpen]);

  // Sync native Fullscreen API state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = viewportRef.current;
    const vid = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else if (el && el.requestFullscreen) {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } else if (vid && vid.webkitEnterFullscreen) {
        vid.webkitEnterFullscreen();
      } else {
        setIsFullscreen((v) => !v);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  // Sync HTML5 <video> play/pause state
  useEffect(() => {
    const vid = videoRef.current;
    if (!hasRealVideo || !vid) return;
    if (isPlaying) {
      vid.play().catch(() => setIsPlaying(false));
    } else {
      vid.pause();
    }
  }, [isPlaying, hasRealVideo, tutorial?.id]);

  // Sync HTML5 <video> volume & mute
  useEffect(() => {
    const vid = videoRef.current;
    if (!hasRealVideo || !vid) return;
    vid.muted = volume === 0;
    vid.volume = Math.max(0, Math.min(1, volume / 100));
  }, [volume, hasRealVideo]);

  // Sync activeChapterIdx smoothly with currentPct & real chapter timestamps
  useEffect(() => {
    if (!tutorial || tutorial.chapters.length === 0) {
      setActiveChapterIdx(0);
      return;
    }
    const curSec = (tutorial.duration_seconds * currentPct) / 100;
    let foundIdx = 0;
    for (let i = 0; i < tutorial.chapters.length; i++) {
      if (curSec + 0.5 >= parseTimeToSeconds(tutorial.chapters[i].time)) {
        foundIdx = i;
      }
    }
    setActiveChapterIdx(foundIdx);
  }, [currentPct, tutorial]);

  // 60fps smooth progress bar loop (both real HTML5 <video> and simulated mode — YouTube-smooth!)
  useEffect(() => {
    if (!isPlaying || !tutorial) return;
    let rafId = 0;
    let lastTs = performance.now();
    const simDurationMs = Math.max(12_000, Math.min(45_000, (tutorial.duration_seconds || 180) * 180));

    const tick = (now: number) => {
      if (!draggingSeekRef.current) {
        if (hasRealVideo) {
          const vid = videoRef.current;
          if (vid && vid.duration && Number.isFinite(vid.duration) && vid.duration > 0) {
            const pct = Math.max(0, Math.min(100, (vid.currentTime / vid.duration) * 100));
            setCurrentPct(pct);
          }
        } else {
          const dt = Math.min(100, Math.max(0, now - lastTs));
          const deltaPct = (dt / simDurationMs) * 100;
          const next = Math.min(100, currentPctRef.current + deltaPct);
          setCurrentPct(next);
          if (next >= 100) {
            setIsPlaying(false);
            setControlsVisible(true);
            onSaveProgress(tutorial.id, 100);
            return;
          }
        }
      }
      lastTs = now;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hasRealVideo, isPlaying, tutorial, onSaveProgress]);

  if (!tutorial) return null;

  const activeChapter = tutorial.chapters[activeChapterIdx];
  const currentSec = Math.round((tutorial.duration_seconds * currentPct) / 100);
  const currentTimeStr = `${Math.floor(currentSec / 60)}:${String(currentSec % 60).padStart(
    2,
    '0'
  )}`;

  const seekToSeconds = (targetSec: number) => {
    const dur =
      hasRealVideo && videoRef.current?.duration && Number.isFinite(videoRef.current.duration)
        ? videoRef.current.duration
        : tutorial.duration_seconds || 1;
    const clampedSec = Math.max(0, Math.min(dur, targetSec));
    if (hasRealVideo && videoRef.current) {
      videoRef.current.currentTime = clampedSec;
    }
    const pct = (clampedSec / Math.max(1, dur)) * 100;
    setCurrentPct(pct);
    onSaveProgress(tutorial.id, Math.round(pct));
  };

  const handlePrevStep = (e: React.MouseEvent) => {
    e.stopPropagation();
    hasInteractedRef.current = true;
    setControlsVisible(true);
    scheduleAutoHide();
    if (tutorial.chapters.length > 1 && activeChapterIdx > 0) {
      const prevSec = parseTimeToSeconds(tutorial.chapters[activeChapterIdx - 1].time);
      seekToSeconds(prevSec);
    } else {
      seekToSeconds(currentSec - 10);
    }
  };

  const handleNextStep = (e: React.MouseEvent) => {
    e.stopPropagation();
    hasInteractedRef.current = true;
    setControlsVisible(true);
    scheduleAutoHide();
    if (tutorial.chapters.length > 1 && activeChapterIdx + 1 < tutorial.chapters.length) {
      const nextSec = parseTimeToSeconds(tutorial.chapters[activeChapterIdx + 1].time);
      seekToSeconds(nextSec);
    } else {
      seekToSeconds(currentSec + 10);
    }
  };

  const updateVolumeFromPointer = (clientX: number) => {
    const rect = volTrackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = (clientX - rect.left) / rect.width;
    const next = Math.max(0, Math.min(100, Math.round(ratio * 100)));
    setVolume(next);
    if (next > 0) setLastNonZeroVol(next);
  };

  const updateSeekFromPointer = (clientX: number, commit = false) => {
    const rect = seekTrackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    if (videoRef.current && hasRealVideo && videoRef.current.duration && Number.isFinite(videoRef.current.duration)) {
      videoRef.current.currentTime = (videoRef.current.duration * pct) / 100;
    }
    setCurrentPct(pct);
    if (commit) {
      onSaveProgress(tutorial.id, Math.round(pct));
    }
  };

  const handleClose = () => {
    setIsPlaying(false);
    if (hasInteractedRef.current && currentPct > 0) {
      onSaveProgress(tutorial.id, Math.round(currentPct));
    }
    onClose();
  };

  return (
    <div
      onClick={() => setResMenuOpen(false)}
      style={{
        transform: swipeDownY > 0 ? `translate3d(0, ${swipeDownY}px, 0)` : undefined,
        opacity: swipeDownY > 0 ? Math.max(0.45, 1 - swipeDownY / 320) : undefined,
        transition: isSwipingDown ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
      }}
      className="safe-area-modal animate-modal-enter absolute inset-0 z-[80] bg-[#09090b] flex flex-col"
    >
      {/* Top-Bar: < Zurück (+ Video-Titel dezent auf Desktop) */}
      <div className="shrink-0 border-b border-[#27272a] px-5 lg:px-8 pt-5 pb-3">
        <div className="max-w-[1240px] mx-auto w-full flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleClose}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
        >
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
            <path d="m15 18-6-6 6-6" />
          </svg>
          {t.vidBack}
        </button>
        <span className="hidden lg:inline-block text-[12px] font-medium text-[#71717a] truncate max-w-[60%]">
          {tutorial.category} · {tutorial.title}
        </span>
        </div>
      </div>

      {/* Main Content: 1-column on mobile/iPad, 2-column YouTube/Theater layout on PC */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7 lg:max-w-[1240px] lg:mx-auto lg:w-full lg:px-8 lg:py-6 overflow-hidden">
      <div className="shrink-0 lg:min-w-0 lg:flex lg:flex-col lg:overflow-y-auto lg:no-scrollbar">
      {/* Video Viewport (True 16:9 aspect-video + unclipped bottom-edge scrubber bubble) */}
      <div
        ref={viewportRef}
        onTouchStart={(e) => {
          if (e.touches.length !== 1 || draggingVolRef.current || draggingSeekRef.current) return;
          const target = e.target as HTMLElement | null;
          if (target?.closest('[role="slider"], button')) return;
          swipeDownRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
            time: Date.now(),
            locked: false,
          };
        }}
        onTouchMove={(e) => {
          const start = swipeDownRef.current;
          if (!start || e.touches.length !== 1) return;
          const dx = e.touches[0].clientX - start.x;
          const dy = e.touches[0].clientY - start.y;
          if (!start.locked) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            if (dy > 0 && dy > Math.abs(dx) * 1.35) {
              start.locked = true;
              setIsSwipingDown(true);
            } else {
              swipeDownRef.current = null;
              return;
            }
          }
          setSwipeDownY(Math.max(0, Math.min(200, dy * 0.85)));
        }}
        onTouchEnd={(e) => {
          const start = swipeDownRef.current;
          swipeDownRef.current = null;
          setIsSwipingDown(false);
          if (!start || !start.locked || e.changedTouches.length !== 1) {
            setSwipeDownY(0);
            return;
          }
          const dt = Math.max(1, Date.now() - start.time);
          const dy = e.changedTouches[0].clientY - start.y;
          const velocity = dy / dt;
          if (dy >= 64 || (dy >= 34 && velocity >= 0.35)) {
            setSwipeDownY(0);
            handleClose();
          } else {
            setSwipeDownY(0);
          }
        }}
        onTouchCancel={() => {
          swipeDownRef.current = null;
          setIsSwipingDown(false);
          setSwipeDownY(0);
        }}
        onMouseEnter={() => {
          setControlsVisible(true);
          scheduleAutoHide();
        }}
        onMouseMove={() => {
          if (!controlsVisible) setControlsVisible(true);
          scheduleAutoHide();
        }}
        onMouseLeave={() => {
          if (isPlaying && !resMenuOpen && !draggingVolRef.current && !draggingSeekRef.current) {
            setControlsVisible(false);
          }
        }}
        onClick={() => {
          if (resMenuOpen) {
            setResMenuOpen(false);
            return;
          }
          hasInteractedRef.current = true;
          setIsPlaying((prev) => {
            const next = !prev;
            setControlsVisible(true);
            return next;
          });
        }}
        className={`${
          isFullscreen && !document.fullscreenElement
            ? 'fixed inset-0 z-[100] h-[100dvh]'
            : 'relative z-30 shrink-0 w-full aspect-video max-h-[52dvh] lg:max-h-[64dvh] lg:rounded-2xl lg:border lg:border-[#27272a] lg:overflow-hidden'
        } ${
          hasRealVideo ? 'bg-black' : 'bg-[#111113] math-grid'
        } border-b border-[#27272a] flex flex-col items-center justify-center p-6 pb-12 text-center select-none cursor-pointer`}
      >
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {hasRealVideo && tutorial.video_url && (
            <video
              ref={videoRef}
              src={tutorial.video_url}
              poster={tutorial.thumbnail_url || undefined}
              playsInline
              preload="metadata"
              onLoadedMetadata={(e) => {
                const vid = e.currentTarget;
                if (vid.duration && Number.isFinite(vid.duration) && currentPct > 0) {
                  vid.currentTime = (vid.duration * currentPct) / 100;
                }
              }}
              onTimeUpdate={(e) => {
                if (draggingSeekRef.current) return;
                const vid = e.currentTarget;
                if (vid.duration && Number.isFinite(vid.duration) && vid.duration > 0) {
                  const pct = Math.max(0, Math.min(100, (vid.currentTime / vid.duration) * 100));
                  setCurrentPct(pct);
                }
              }}
              onEnded={() => {
                setIsPlaying(false);
                setControlsVisible(true);
                setCurrentPct(100);
                onSaveProgress(tutorial.id, 100);
              }}
              className="absolute inset-0 w-full h-full object-contain bg-black pointer-events-auto"
            />
          )}
          {hasRealVideo && (
            <div
              className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/45 transition-opacity duration-300 ${
                controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}
        </div>

        {/* Top-Left Close Chevron & Top-Right Settings Gear (exact YouTube Mobile layout) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-2.5 left-3 right-3 z-50 flex items-center justify-between transition-all duration-300 ${
            controlsVisible || !isPlaying || resMenuOpen
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 -translate-y-1 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={handleClose}
            title="Video schließen"
            aria-label="Video schließen"
            className="w-9 h-9 rounded-full hover:bg-black/45 text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {/* Top-Right Settings Gear with Quality Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setResMenuOpen((prev) => !prev)}
              title="Einstellungen & Qualität"
              aria-label="Einstellungen und Qualität"
              className="w-9 h-9 rounded-full hover:bg-black/45 text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`transition-transform duration-300 ${
                  resMenuOpen ? 'rotate-45' : 'rotate-0'
                }`}
              >
                <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </button>

            {resMenuOpen && (
              <div className="animate-accordion-open absolute right-0 mt-1 w-36 rounded-xl border border-[#27272a] bg-[#09090b]/95 backdrop-blur-md p-1 shadow-2xl text-left z-50">
                <div className="px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
                  {t.vidQuality}
                </div>
                {RESOLUTIONS.map((res) => {
                  const isSel = res === resolution;
                  const isHd = res === '1080p' || res === '720p';
                  return (
                    <button
                      key={res}
                      type="button"
                      onClick={() => {
                        setResolution(res);
                        setResMenuOpen(false);
                        onShowToast(`Qualität: ${res}`);
                      }}
                      className={`w-full px-2.5 py-1 rounded-lg text-[11.5px] font-medium flex items-center justify-between cursor-pointer mt-0.5 first:mt-0 ${
                        isSel
                          ? 'text-[#fafafa] bg-[#27272a]/70'
                          : 'text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b]'
                      }`}
                    >
                      <span>
                        {res}{' '}
                        {isHd && <span className="text-[9.5px] text-[#a1a1aa]">HD</span>}
                      </span>
                      {isSel && (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-[#fafafa]"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {!hasRealVideo && (
          <>
            <div className="px-10 max-w-full overflow-x-auto no-scrollbar text-[17px] sm:text-xl font-semibold text-[#fafafa] tracking-tight">
              <MathFormula math={tutorial.formula} />
            </div>
            <p className="text-xs text-[#a1a1aa] mt-1.5 max-w-[240px]">
              {activeChapter?.label || tutorial.subtitle}
            </p>
          </>
        )}

        {/* Center 3-Button Row: Prev (|<) · Play/Pause · Next (>|) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`relative z-20 flex items-center justify-center gap-6 ${
            hasRealVideo ? 'mt-4' : 'mt-3.5'
          } transition-all duration-300 ${
            controlsVisible || !isPlaying
              ? 'opacity-100 scale-100'
              : 'opacity-0 scale-95 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={handlePrevStep}
            title="Vorheriges Kapitel / -10s"
            aria-label="Zurückspringen"
            className="w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-sm text-[#fafafa] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <rect x="4" y="5" width="2.5" height="14" rx="1" />
              <polygon points="20 5 9 12 20 19 20 5" />
            </svg>
          </button>

          <button
            type="button"
            aria-label={isPlaying ? 'Pause' : 'Abspielen'}
            onClick={() => {
              hasInteractedRef.current = true;
              setIsPlaying((prev) => {
                const next = !prev;
                if (!next) setControlsVisible(true);
                return next;
              });
            }}
            className="w-14 h-14 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-sm text-[#fafafa] flex items-center justify-center shadow-lg transition-all hover:scale-105 active:scale-95 cursor-pointer"
          >
            {isPlaying ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="ml-0.5"
              >
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
            )}
          </button>

          <button
            type="button"
            onClick={handleNextStep}
            title="Nächstes Kapitel / +10s"
            aria-label="Vorspringen"
            className="w-10 h-10 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-sm text-[#fafafa] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <polygon points="4 5 15 12 4 19 4 5" />
              <rect x="17.5" y="5" width="2.5" height="14" rx="1" />
            </svg>
          </button>
        </div>

        {/* Bottom Overlay: Timestamp Pill (left) + Volume Slider & Diagonal Fullscreen Circle (right) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 transition-all duration-300 ${
            controlsVisible || !isPlaying
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-1 pointer-events-none'
          }`}
        >
          {/* Timestamp Pill in unified Inter font */}
          <div className="rounded-full bg-black/55 backdrop-blur-sm px-2.5 py-1 font-sans text-[11.5px] font-medium tabular-nums text-[#e4e4e7]">
            <span className="text-[#fafafa]">{currentTimeStr}</span>
            <span className="text-[#a1a1aa] mx-1">/</span>
            <span className="text-[#d4d4d8]">{tutorial.duration}</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Horizontal Volume Slider Pill (left of Fullscreen button) */}
            <div className="flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-sm px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => setVolume(volume === 0 ? lastNonZeroVol : 0)}
                className="text-[#fafafa] hover:text-[#e4e4e7] transition-colors cursor-pointer flex items-center justify-center"
                title="Stummschalten"
                aria-label="Stummschalten"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  {volume === 0 ? (
                    <>
                      <line x1="22" x2="16" y1="9" y2="15" />
                      <line x1="16" x2="22" y1="9" y2="15" />
                    </>
                  ) : volume < 50 ? (
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  ) : (
                    <>
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </>
                  )}
                </svg>
              </button>
              <div
                ref={volTrackRef}
                role="slider"
                aria-label="Lautstärke"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={volume}
                tabIndex={0}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  draggingVolRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateVolumeFromPointer(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (!draggingVolRef.current) return;
                  updateVolumeFromPointer(e.clientX);
                }}
                onPointerUp={() => {
                  draggingVolRef.current = false;
                }}
                onPointerCancel={() => {
                  draggingVolRef.current = false;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
                    e.preventDefault();
                    setVolume((v) => {
                      const next = Math.min(100, v + 5);
                      if (next > 0) setLastNonZeroVol(next);
                      return next;
                    });
                  } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    setVolume((v) => Math.max(0, v - 5));
                  }
                }}
                className="relative w-14 py-2 -my-1.5 flex items-center cursor-pointer touch-none"
              >
                <div className="relative h-[3.5px] w-full rounded-full bg-white/30">
                  <div
                    className="progress-bar-fill absolute inset-y-0 left-0 bg-[#fafafa] rounded-full"
                    style={{ width: `${volume}%` }}
                  />
                  <div
                    className="progress-bar-fill pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#fafafa] shadow-md"
                    style={{ left: `${volume}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Bottom-Right Circular Fullscreen Button (exact diagonal arrows) */}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Vollbild beenden' : 'Vollbild'}
              aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild'}
              className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-sm text-[#fafafa] flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
            >
              {isFullscreen ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="4 14 10 14 10 20" />
                  <polyline points="20 10 14 10 14 4" />
                  <line x1="14" x2="21" y1="10" y2="3" />
                  <line x1="3" x2="10" y1="21" y2="14" />
                </svg>
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="15 3 21 3 21 9" />
                  <polyline points="9 21 3 21 3 15" />
                  <line x1="21" x2="14" y1="3" y2="10" />
                  <line x1="3" x2="10" y1="21" y2="14" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Flush Bottom-Edge 60fps YouTube Scrubber Progress Bar */}
        <div
          ref={seekTrackRef}
          role="slider"
          aria-label="Videoposition"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(currentPct)}
          tabIndex={0}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => {
            e.stopPropagation();
            hasInteractedRef.current = true;
            draggingSeekRef.current = true;
            setControlsVisible(true);
            e.currentTarget.setPointerCapture(e.pointerId);
            updateSeekFromPointer(e.clientX, false);
          }}
          onPointerMove={(e) => {
            if (!draggingSeekRef.current) return;
            updateSeekFromPointer(e.clientX, false);
          }}
          onPointerUp={(e) => {
            if (!draggingSeekRef.current) return;
            draggingSeekRef.current = false;
            updateSeekFromPointer(e.clientX, true);
          }}
          onPointerCancel={() => {
            draggingSeekRef.current = false;
          }}
          className="group/seek absolute -bottom-[1.5px] left-0 right-0 z-20 pt-3 pb-1 cursor-pointer touch-none"
        >
          <div className="relative h-[3px] group-hover/seek:h-[5px] w-full bg-white/25 transition-[height] duration-150">
            <div
              className="progress-bar-fill absolute inset-y-0 left-0 bg-[#fafafa] will-change-[width]"
              style={{ width: `${currentPct}%` }}
            />
            <div
              className={`progress-bar-fill pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#fafafa] shadow-md transition-opacity duration-200 ${
                controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0 group-hover/seek:opacity-100'
              }`}
              style={{ left: `clamp(6px, ${currentPct}%, calc(100% - 6px))` }}
            />
          </div>
        </div>
      </div>

      {/* Desktop Title & Description directly under the Video Player */}
      <div className="hidden lg:block pt-5 pb-2 space-y-2">
        <h3 className="text-[22px] font-bold tracking-tight text-[#fafafa] leading-snug">
          {tutorial.title}
        </h3>
        <p className="text-[13.5px] text-[#a1a1aa] leading-relaxed max-w-3xl">
          {tutorial.description}
        </p>
      </div>
      </div>

      {/* Body & Chapters (Right Column on Desktop, Scrollable Body on Mobile) */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-5 lg:p-0 space-y-5">
        <div className="lg:hidden">
          <h3 className="text-[20px] font-bold tracking-tight text-[#fafafa]">{tutorial.title}</h3>
          <p className="text-[13px] text-[#a1a1aa] mt-1.5 leading-relaxed">{tutorial.description}</p>
        </div>

        <div className="space-y-2.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
            {t.vidChapters}
          </p>
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-2 space-y-1">
            {tutorial.chapters.map((ch, idx) => {
              const isDone = idx < activeChapterIdx;
              const isActive = idx === activeChapterIdx;
              const isLast = idx === tutorial.chapters.length - 1;

              return (
                <button
                  key={`${ch.time}-${idx}`}
                  type="button"
                  onClick={() => {
                    hasInteractedRef.current = true;
                    setActiveChapterIdx(idx);
                    const chSec = parseTimeToSeconds(ch.time);
                    const dur =
                      hasRealVideo && videoRef.current?.duration && Number.isFinite(videoRef.current.duration)
                        ? videoRef.current.duration
                        : tutorial.duration_seconds;
                    if (hasRealVideo && videoRef.current) {
                      videoRef.current.currentTime = chSec;
                    }
                    const pct =
                      dur > 0
                        ? Math.max(0, Math.min(100, Math.round((chSec / dur) * 100)))
                        : Math.round((idx / Math.max(1, tutorial.chapters.length)) * 100);
                    setCurrentPct(pct);
                    onSaveProgress(tutorial.id, pct);
                  }}
                  className={
                    isActive
                      ? 'w-full text-left relative rounded-xl border border-[#3f3f46] bg-[#1e1e22] px-3 py-3 flex items-start gap-3 transition-all cursor-pointer'
                      : 'w-full text-left relative rounded-xl border border-transparent hover:bg-[#18181b] px-3 py-2.5 flex items-start gap-3 transition-all cursor-pointer'
                  }
                >
                  <div className="flex flex-col items-center self-stretch pt-0.5">
                    {isDone ? (
                      <div className="w-6 h-6 rounded-full border border-[#3f3f46] bg-[#27272a] flex items-center justify-center text-[#fafafa] shrink-0">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </div>
                    ) : isActive ? (
                      <div className="keep-dark-btn w-6 h-6 rounded-full bg-[#fafafa] text-[#18181b] flex items-center justify-center shadow-sm shrink-0">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="10"
                          height="10"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          className="ml-0.5"
                        >
                          <polygon points="6 4 20 12 6 20 6 4" />
                        </svg>
                      </div>
                    ) : (
                      <div className="w-6 h-6 rounded-full border border-[#27272a] bg-[#0e0e10] flex items-center justify-center font-mono text-[10px] font-medium text-[#71717a] shrink-0">
                        0{idx + 1}
                      </div>
                    )}
                    {!isLast && (
                      <div
                        className={`w-[1.5px] flex-1 min-h-[14px] mt-1 rounded-full ${
                          isDone ? 'bg-[#52525b]' : 'bg-[#27272a]'
                        }`}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 pt-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[13px] truncate ${
                          isActive
                            ? 'font-semibold text-[#fafafa]'
                            : isDone
                            ? 'font-medium text-[#a1a1aa]'
                            : 'font-medium text-[#e4e4e7]'
                        }`}
                      >
                        {ch.label}
                      </span>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                          isActive
                            ? 'bg-[#27272a] text-[#fafafa] border border-[#3f3f46]'
                            : 'bg-[#0e0e10] text-[#71717a] border border-[#27272a]'
                        }`}
                      >
                        {ch.time}
                      </span>
                    </div>

                    {isActive && (() => {
                      const effectiveDur =
                        hasRealVideo &&
                        videoRef.current?.duration &&
                        Number.isFinite(videoRef.current.duration) &&
                        videoRef.current.duration > 0
                          ? videoRef.current.duration
                          : tutorial.duration_seconds;
                      const { startPct, endPct } = getChapterPctRange(
                        tutorial.chapters,
                        idx,
                        effectiveDur
                      );
                      const span = Math.max(0.01, endPct - startPct);
                      const chapterFill = Math.max(
                        0,
                        Math.min(100, ((currentPct - startPct) / span) * 100)
                      );
                      return (
                        <div className="mt-2.5 h-1 rounded-full bg-[#27272a] overflow-hidden">
                          <div
                            className="progress-bar-fill h-full rounded-full bg-[#fafafa] will-change-[width]"
                            style={{ width: `${chapterFill}%` }}
                          />
                        </div>
                      );
                    })()}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            hasInteractedRef.current = true;
            setIsPlaying(false);
            onSaveProgress(tutorial.id, Math.max(currentPct, 65));
            onStartMatchingLesson(tutorial);
          }}
          className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-3 text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <span>{t.vidStartLesson}</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="15"
            height="15"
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
};
