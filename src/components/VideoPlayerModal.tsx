import React, { useEffect, useRef, useState } from 'react';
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
  const currentTimeStr = `${String(Math.floor(currentSec / 60)).padStart(2, '0')}:${String(
    currentSec % 60
  ).padStart(2, '0')}`;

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
      className="animate-modal-enter absolute inset-0 z-50 bg-[#09090b] flex flex-col"
    >
      {/* Top-Bar: Nur < Zurück */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-[#27272a]">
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
          Zurück
        </button>
      </div>

      {/* Video Viewport (Click/Tap anywhere to play/pause + hover reveals overlay) */}
      <div
        ref={viewportRef}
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
            : 'relative w-full h-[228px] md:h-[340px]'
        } ${
          hasRealVideo ? 'bg-black' : 'bg-[#111113] math-grid'
        } border-b border-[#27272a] flex flex-col items-center justify-center p-6 pb-14 text-center overflow-hidden select-none cursor-pointer`}
      >
        {hasRealVideo && tutorial.video_url && (
          <video
            ref={videoRef}
            src={tutorial.video_url}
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
            className="absolute inset-0 w-full h-full object-contain bg-black"
          />
        )}
        {hasRealVideo && (
          <div
            className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/30 transition-opacity duration-300 ${
              controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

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

        <button
          type="button"
          aria-label={isPlaying ? 'Pause' : 'Abspielen'}
          onClick={(e) => {
            e.stopPropagation();
            hasInteractedRef.current = true;
            setIsPlaying((prev) => {
              const next = !prev;
              if (!next) setControlsVisible(true);
              return next;
            });
          }}
          className={`keep-dark-btn relative z-20 ${
            hasRealVideo ? 'mt-4 bg-[#fafafa]/90' : 'mt-3.5 bg-[#fafafa]'
          } w-12 h-12 rounded-full text-[#18181b] flex items-center justify-center shadow-lg cursor-pointer hover:scale-105 active:scale-95 transition-all duration-300 ${
            controlsVisible || !isPlaying
              ? 'opacity-100 scale-100'
              : 'opacity-0 scale-90 pointer-events-none'
          }`}
        >
          {isPlaying ? (
            <svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="4" width="4" height="16" />
              <rect x="14" y="4" width="4" height="16" />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="ml-0.5"
            >
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
          )}
        </button>

        {/* Bottom YouTube-Style Control Bar: Progress Bar + Timestamp / Settings / Volume / Fullscreen */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute bottom-2 left-3.5 right-3 z-30 space-y-1 transition-all duration-300 ${
            controlsVisible || !isPlaying
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-1 pointer-events-none'
          }`}
        >
          {/* Full-width 60fps Scrubber Progress Bar */}
          <div
            ref={seekTrackRef}
            role="slider"
            aria-label="Videoposition"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(currentPct)}
            tabIndex={0}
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
            className="group/seek relative w-full py-2 -my-1.5 cursor-pointer touch-none"
          >
            <div className="relative h-1 group-hover/seek:h-1.5 w-full rounded-full bg-[#27272a] transition-[height] duration-150">
              <div
                className="progress-bar-fill absolute inset-y-0 left-0 bg-[#fafafa] rounded-full will-change-[width]"
                style={{ width: `${currentPct}%` }}
              />
              <div
                className="progress-bar-fill pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#fafafa] shadow-md scale-75 group-hover/seek:scale-100 transition-transform duration-150"
                style={{ left: `${currentPct}%` }}
              />
            </div>
          </div>

          {/* Controls Row: Timestamp (left) + Settings, Volume Slider, Fullscreen (right) */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="font-mono text-[10.5px] text-[#a1a1aa] tabular-nums">
              <span className="text-[#e4e4e7]">{currentTimeStr}</span> /{' '}
              <span>{tutorial.duration}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* YouTube-Style Settings Gear with Upward Quality Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setResMenuOpen((prev) => !prev)}
                  title="Einstellungen & Qualität"
                  aria-label="Einstellungen und Qualität"
                  className="w-7 h-7 rounded-lg text-[#e4e4e7] hover:text-[#fafafa] hover:bg-[#18181b]/80 flex items-center justify-center transition-colors cursor-pointer"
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
                    className={`transition-transform duration-300 ${
                      resMenuOpen ? 'rotate-45' : 'rotate-0'
                    }`}
                  >
                    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>

                {resMenuOpen && (
                  <div className="animate-accordion-open absolute right-0 bottom-9 w-36 rounded-xl border border-[#27272a] bg-[#09090b]/95 backdrop-blur-md p-1 shadow-2xl text-left z-40">
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
                      Qualität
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
                          className={`w-full px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium flex items-center justify-between cursor-pointer mt-0.5 first:mt-0 ${
                            isSel
                              ? 'text-[#fafafa] bg-[#27272a]/70'
                              : 'text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#18181b]'
                          }`}
                        >
                          <span className={res === 'Auto' ? '' : 'font-mono'}>
                            {res}{' '}
                            {isHd && <span className="text-[9px] text-[#a1a1aa]">HD</span>}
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

              {/* Horizontal Volume Slider (directly left of Fullscreen button) */}
              <div className="flex items-center gap-1.5 rounded-lg px-1 py-0.5">
                <button
                  type="button"
                  onClick={() => setVolume(volume === 0 ? lastNonZeroVol : 0)}
                  className="text-[#e4e4e7] hover:text-[#fafafa] transition-colors cursor-pointer flex items-center justify-center"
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
                  className="relative w-14 py-2 -my-1 flex items-center cursor-pointer touch-none"
                >
                  <div className="relative h-[3.5px] w-full rounded-full bg-[#3f3f46]">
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

              {/* Fullscreen Button (bottom-right corner) */}
              <button
                type="button"
                onClick={handleToggleFullscreen}
                title={isFullscreen ? 'Vollbild beenden' : 'Vollbild'}
                aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild'}
                className="w-7 h-7 rounded-lg text-[#e4e4e7] hover:text-[#fafafa] hover:bg-[#18181b]/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {isFullscreen ? (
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
                    <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                    <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                    <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                    <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                  </svg>
                ) : (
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
                    <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                    <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                    <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                    <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Body & Chapters */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-5">
        <div>
          <h3 className="text-[20px] font-bold tracking-tight text-[#fafafa]">{tutorial.title}</h3>
          <p className="text-[13px] text-[#a1a1aa] mt-1.5 leading-relaxed">{tutorial.description}</p>
        </div>

        <div className="space-y-2.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
            Kapitel im Video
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
                      const { startPct, endPct } = getChapterPctRange(
                        tutorial.chapters,
                        idx,
                        tutorial.duration_seconds
                      );
                      const span = Math.max(1, endPct - startPct);
                      const chapterFill = Math.max(
                        6,
                        Math.min(100, Math.round(((currentPct - startPct) / span) * 100))
                      );
                      return (
                        <div className="mt-2.5 h-1 rounded-full bg-[#27272a] overflow-hidden">
                          <div
                            className="progress-bar-fill h-full rounded-full bg-[#fafafa] transition-all duration-200"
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
          <span>Passende Lektion starten</span>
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
  );
};
