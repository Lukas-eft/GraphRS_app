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

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  tutorial,
  progress,
  onClose,
  onSaveProgress,
  onStartMatchingLesson,
  onShowToast,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentPct, setCurrentPct] = useState(35);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [resolution, setResolution] = useState<string>('1080p');
  const [resMenuOpen, setResMenuOpen] = useState(false);
  const [volume, setVolume] = useState(75);
  const [lastNonZeroVol, setLastNonZeroVol] = useState(75);

  const draggingVolRef = useRef(false);
  const volTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tutorial) return;
    const initPct = progress?.progress_percent || 30;
    setCurrentPct(initPct);
    const chIdx =
      tutorial.chapters.length > 0
        ? Math.min(
            tutorial.chapters.length - 1,
            Math.floor((initPct / 100) * tutorial.chapters.length)
          )
        : 0;
    setActiveChapterIdx(chIdx);
    setIsPlaying(false);
    setResMenuOpen(false);
  }, [tutorial, progress?.progress_percent]);

  useEffect(() => {
    if (!isPlaying || !tutorial) return;
    const timer = window.setInterval(() => {
      setCurrentPct((prev) => {
        const next = prev >= 100 ? 0 : Math.min(100, prev + 2);
        return next;
      });
    }, 450);
    return () => window.clearInterval(timer);
  }, [isPlaying, tutorial]);

  if (!tutorial) return null;

  const activeChapter = tutorial.chapters[activeChapterIdx];
  const currentSec = Math.round((tutorial.duration_seconds * currentPct) / 100);
  const currentTimeStr = `${String(Math.floor(currentSec / 60)).padStart(2, '0')}:${String(
    currentSec % 60
  ).padStart(2, '0')}`;

  const updateVolumeFromPointer = (clientY: number) => {
    const rect = volTrackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = 1 - (clientY - rect.top) / rect.height;
    const next = Math.max(0, Math.min(100, Math.round(ratio * 100)));
    setVolume(next);
    if (next > 0) setLastNonZeroVol(next);
  };

  const handleClose = () => {
    setIsPlaying(false);
    onSaveProgress(tutorial.id, currentPct);
    onClose();
  };

  return (
    <div
      onClick={() => setResMenuOpen(false)}
      className="absolute inset-0 z-50 bg-[#09090b] flex flex-col"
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

      {/* Video Viewport */}
      <div className="relative w-full h-[228px] bg-[#111113] math-grid border-b border-[#27272a] flex flex-col items-center justify-center p-6 pb-14 text-center">
        {/* Top-Right Monitor Resolution Picker */}
        <div className="absolute top-3 right-3 z-30" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setResMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272a] bg-[#09090b]/85 hover:bg-[#18181b] backdrop-blur-sm px-2.5 py-1.5 text-[#fafafa] transition-colors cursor-pointer"
            title="Auflösung ändern"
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
              <rect width="20" height="14" x="2" y="3" rx="2" />
              <line x1="8" x2="16" y1="21" y2="21" />
              <line x1="12" x2="12" y1="17" y2="21" />
            </svg>
            <span className="font-mono text-[10.5px] font-medium text-[#e4e4e7]">{resolution}</span>
          </button>

          {resMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-36 rounded-xl border border-[#27272a] bg-[#09090b]/95 backdrop-blur-md p-1 shadow-2xl text-left">
              <div className="px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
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
                      {isHd && (
                        <span className="text-[9px] text-[#a1a1aa]">HD</span>
                      )}
                    </span>
                    {isSel && (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#fafafa"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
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

        <div className="text-xl font-semibold text-[#fafafa] tracking-tight">
          <MathFormula math={tutorial.formula} />
        </div>
        <p className="text-xs text-[#a1a1aa] mt-1.5 max-w-[260px]">
          {activeChapter?.label || tutorial.subtitle}
        </p>

        <button
          type="button"
          onClick={() => setIsPlaying((prev) => !prev)}
          className="keep-dark-btn mt-3.5 w-11 h-11 rounded-full bg-[#fafafa] text-[#18181b] flex items-center justify-center shadow-lg cursor-pointer hover:scale-105 transition-transform"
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

        {/* Bottom-Right Vertical ("Hochkant") YouTube Volume Capsule */}
        <div className="absolute right-3 bottom-9 z-20 flex flex-col items-center gap-2 rounded-full border border-[#27272a] bg-[#09090b]/85 backdrop-blur-sm px-2 py-2.5 shadow-lg">
          <div
            ref={volTrackRef}
            role="slider"
            aria-label="Lautstärke"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={volume}
            tabIndex={0}
            onPointerDown={(e) => {
              draggingVolRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateVolumeFromPointer(e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingVolRef.current) return;
              updateVolumeFromPointer(e.clientY);
            }}
            onPointerUp={() => {
              draggingVolRef.current = false;
            }}
            onPointerCancel={() => {
              draggingVolRef.current = false;
            }}
            className="yt-vol-vertical-wrap relative w-4 h-[74px] flex justify-center cursor-pointer"
          >
            <div className="w-[3.5px] h-full rounded-full bg-[#3f3f46] relative overflow-hidden">
              <div
                className="absolute bottom-0 left-0 right-0 bg-[#fafafa] rounded-full"
                style={{ height: `${volume}%` }}
              />
            </div>
            <div
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 w-[11px] h-[11px] rounded-full bg-[#fafafa] shadow-md"
              style={{ bottom: `calc(${volume}% - 5.5px)` }}
            />
          </div>

          <button
            type="button"
            onClick={() => setVolume(volume === 0 ? lastNonZeroVol : 0)}
            className="text-[#e4e4e7] hover:text-[#fafafa] transition-colors cursor-pointer flex items-center justify-center"
            title="Stummschalten"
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
        </div>

        {/* Bottom Timestamp & Progress Bar */}
        <div className="absolute bottom-2.5 left-4 right-4 space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="font-mono text-[10.5px] text-[#a1a1aa]">
              <span className="text-[#e4e4e7]">{currentTimeStr}</span> /{' '}
              <span>{tutorial.duration}</span>
            </div>
          </div>
          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
              setCurrentPct(pct);
            }}
            className="h-1.5 w-full rounded-full bg-[#27272a] overflow-hidden cursor-pointer"
          >
            <div
              className="h-full bg-[#fafafa] rounded-full transition-all duration-200"
              style={{ width: `${currentPct}%` }}
            />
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
                    setActiveChapterIdx(idx);
                    const pct = Math.min(
                      96,
                      Math.max(12, Math.round(((idx + 0.5) / tutorial.chapters.length) * 100))
                    );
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

                    {isActive && (
                      <div className="mt-2.5 h-1 rounded-full bg-[#27272a] overflow-hidden">
                        <div className="h-full w-[58%] rounded-full bg-[#fafafa]" />
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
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
