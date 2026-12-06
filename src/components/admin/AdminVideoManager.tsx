import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteTutorialAsAdmin,
  uploadTutorialVideo,
  upsertTutorialAsAdmin,
} from '../../lib/api';
import type { Course, Tutorial, TutorialChapter } from '../../types/database';
import { MathFormula } from '../MathText';

interface AdminVideoManagerProps {
  courses: Course[];
  tutorials: Tutorial[];
  onTutorialsChange: (next: Tutorial[]) => void;
  onPreviewTutorial: (tutorial: Tutorial) => void;
  onShowToast: (msg: string) => void;
  onCatalogSynced: () => Promise<void>;
}

const CATEGORIES = ['Terme', 'Gleichungen', 'Funktionen', 'Geometrie', 'Analysis', 'Stochastik'];
const THUMB_TYPES = [
  { id: 'graph', label: 'Koordinatensystem' },
  { id: 'terms', label: 'Terme' },
  { id: 'linear', label: 'Gleichung' },
  { id: 'binom', label: 'Binom / Fläche' },
  { id: 'slope', label: 'Steigungsdreieck' },
];
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;

const INPUT_CLASS =
  'w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b] transition-colors';

const LABEL_CLASS = 'block text-[12px] font-medium text-[#a1a1aa]';

function formatSecToMmSs(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function parseDurationToSeconds(mmss: string): number {
  const parts = mmss.trim().split(':').map((n) => Number(n));
  if (parts.length !== 2 || parts.some((n) => Number.isNaN(n) || n < 0)) return 240;
  return parts[0] * 60 + parts[1];
}

interface TutorialDraft {
  id?: string;
  course_id: string;
  unit_label: string;
  section_label: string;
  category: string;
  title: string;
  subtitle: string;
  description: string;
  duration: string;
  duration_seconds: number;
  formula: string;
  thumb_type: string;
  is_featured: boolean;
  sort_order: number;
  chapters: TutorialChapter[];
  video_url: string;
  video_storage_path: string;
}

function createEmptyDraft(nextSortOrder: number): TutorialDraft {
  return {
    course_id: '',
    unit_label: `Einheit ${String(nextSortOrder).padStart(2, '0')}`,
    section_label: 'Abschnitt 01',
    category: 'Funktionen',
    title: '',
    subtitle: '',
    description: '',
    duration: '04:00',
    duration_seconds: 240,
    formula: 'f(x) = m \\cdot x + t',
    thumb_type: 'graph',
    is_featured: false,
    sort_order: nextSortOrder,
    chapters: [
      { time: '00:00', label: 'Einführung' },
      { time: '01:30', label: 'Beispielaufgabe' },
    ],
    video_url: '',
    video_storage_path: '',
  };
}

export const AdminVideoManager: React.FC<AdminVideoManagerProps> = ({
  courses,
  tutorials,
  onTutorialsChange,
  onPreviewTutorial,
  onShowToast,
  onCatalogSynced,
}) => {
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<TutorialDraft>(() =>
    createEmptyDraft(tutorials.length + 1)
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const filteredTutorials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tutorials.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.unit_label.toLowerCase().includes(q)
    );
  }, [tutorials, search]);

  const handleSelectVideoFile = (file: File | undefined | null) => {
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setFormError('Bitte wähle eine gültige Videodatei (.mp4, .webm, .mov, .ogg).');
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setFormError('Die Videodatei darf maximal 200 MB groß sein.');
      return;
    }
    setFormError(null);
    setSelectedFile(file);
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    const objUrl = URL.createObjectURL(file);
    setLocalPreviewUrl(objUrl);

    if (!draft.title.trim()) {
      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (cleanTitle) setDraft((prev) => ({ ...prev, title: cleanTitle }));
    }
  };

  const handleLoadedVideoMetadata = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const vid = e.currentTarget;
    if (vid.duration && Number.isFinite(vid.duration) && vid.duration > 0) {
      const secs = Math.max(1, Math.round(vid.duration));
      setDraft((prev) => ({
        ...prev,
        duration_seconds: secs,
        duration: formatSecToMmSs(secs),
      }));
    }
  };

  const handleEditTutorial = (t: Tutorial) => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setSelectedFile(null);
    setFormError(null);
    setConfirmDeleteId(null);
    setDraft({
      id: t.id,
      course_id: t.course_id || '',
      unit_label: t.unit_label,
      section_label: t.section_label,
      category: t.category,
      title: t.title,
      subtitle: t.subtitle,
      description: t.description,
      duration: t.duration,
      duration_seconds: t.duration_seconds,
      formula: t.formula,
      thumb_type: t.thumb_type,
      is_featured: t.is_featured,
      sort_order: t.sort_order,
      chapters: Array.isArray(t.chapters) ? t.chapters.map((c) => ({ ...c })) : [],
      video_url: t.video_url || '',
      video_storage_path: t.video_storage_path || '',
    });
  };

  const handleResetNew = () => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl(null);
    }
    setSelectedFile(null);
    setFormError(null);
    setDraft(createEmptyDraft(tutorials.length + 1));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (draft.title.trim().length < 2) {
      setFormError('Bitte gib einen Titel für das Tutorial ein.');
      return;
    }
    if (!draft.formula.trim()) {
      setFormError('Bitte gib eine Formel für die Vorschau ein.');
      return;
    }
    if (draft.video_url.trim() && !/^https:\/\/.+/i.test(draft.video_url.trim())) {
      setFormError('Die Video-URL muss ein sicherer HTTPS-Link (https://...) sein.');
      return;
    }

    setSaving(true);
    try {
      let videoUrl = draft.video_url.trim();
      let storagePath = draft.video_storage_path.trim();

      if (selectedFile) {
        setUploading(true);
        const uploaded = await uploadTutorialVideo(selectedFile);
        setUploading(false);
        videoUrl = uploaded.publicUrl;
        storagePath = uploaded.storagePath;
      }

      const durSecs =
        draft.duration_seconds > 0
          ? draft.duration_seconds
          : parseDurationToSeconds(draft.duration);

      const saved = await upsertTutorialAsAdmin({
        id: draft.id,
        course_id: draft.course_id || null,
        unit_label: draft.unit_label.trim() || 'Einheit 01',
        section_label: draft.section_label.trim() || 'Abschnitt 01',
        category: draft.category,
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim() || 'Erklärvideo & Schritt-für-Schritt-Beispiele',
        description:
          draft.description.trim() ||
          `Kompaktes Video-Tutorial zum Thema ${draft.title.trim()}.`,
        duration: draft.duration.trim() || formatSecToMmSs(durSecs),
        duration_seconds: durSecs,
        formula: draft.formula.trim(),
        thumb_type: draft.thumb_type,
        is_featured: draft.is_featured,
        sort_order: Number(draft.sort_order) || 1,
        chapters: draft.chapters.filter((c) => c.label.trim().length > 0),
        video_url: videoUrl || null,
        video_storage_path: storagePath || null,
      });

      const nextList = tutorials.some((t) => t.id === saved.id)
        ? tutorials.map((t) => (t.id === saved.id ? saved : t))
        : [...tutorials, saved].sort((a, b) => a.sort_order - b.sort_order);
      onTutorialsChange(nextList);
      await onCatalogSynced();

      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
        setLocalPreviewUrl(null);
      }
      setSelectedFile(null);
      setDraft({
        ...draft,
        id: saved.id,
        video_url: saved.video_url || '',
        video_storage_path: saved.video_storage_path || '',
      });
      onShowToast(
        draft.id ? `Tutorial „${saved.title}“ aktualisiert!` : `Tutorial „${saved.title}“ erstellt!`
      );
    } catch (err) {
      setUploading(false);
      setFormError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: Tutorial) => {
    setDeletingId(t.id);
    try {
      await deleteTutorialAsAdmin(t);
      const next = tutorials.filter((item) => item.id !== t.id);
      onTutorialsChange(next);
      if (draft.id === t.id) handleResetNew();
      setConfirmDeleteId(null);
      await onCatalogSynced();
      onShowToast(`Tutorial „${t.title}“ gelöscht`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.');
    } finally {
      setDeletingId(null);
    }
  };

  const previewVideoSrc = localPreviewUrl || draft.video_url || '';

  return (
    <div className="md:h-full grid grid-cols-1 md:grid-cols-12 gap-5 md:min-h-0">
      {/* Left Sidebar: Full-height independently scrollable Tutorials list */}
      <div className="md:col-span-5 md:h-full flex flex-col gap-3 md:min-h-0">
        <div className="shrink-0 flex items-center justify-between gap-2 px-0.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
            Tutorials ({tutorials.length})
          </span>
          <button
            type="button"
            onClick={handleResetNew}
            className="keep-dark-btn rounded-lg bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer"
          >
            + Neues Video
          </button>
        </div>

        <div className="shrink-0 relative">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#71717a"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tutorial suchen..."
            className="w-full rounded-xl border border-[#27272a] bg-[#141416] pl-8 pr-3 py-2 text-[12.5px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b] transition-colors"
          />
        </div>

        <div className="flex-1 min-h-[260px] md:min-h-0 rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-y-auto admin-scroll">
          {filteredTutorials.length === 0 ? (
            <div className="p-6 text-center text-[12.5px] text-[#a1a1aa]">
              Keine passenden Tutorials gefunden.
            </div>
          ) : (
            filteredTutorials.map((t) => {
              const isSelected = draft.id === t.id;
              const isConfirming = confirmDeleteId === t.id;
              return (
                <div
                  key={t.id}
                  className={`px-3.5 py-3 transition-colors ${
                    isSelected ? 'bg-[#18181b]' : 'hover:bg-[#18181b]/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleEditTutorial(t)}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isSelected && (
                          <span className="status-dot-accent w-1.5 h-1.5 rounded-full bg-[#fafafa] shrink-0" />
                        )}
                        <span className="text-[11px] font-medium text-[#a1a1aa]">
                          {t.category} · <span className="font-mono tabular-nums">{t.duration}</span>
                        </span>
                        {t.video_url && (
                          <span className="keep-dark-badge rounded-full border border-[#3f3f46] bg-[#18181b] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase text-[#fafafa]">
                            Video
                          </span>
                        )}
                        {t.is_featured && (
                          <span className="rounded-full border border-[#27272a] bg-[#09090b] px-1.5 py-0.5 text-[10px] font-medium text-[#e4e4e7]">
                            Featured
                          </span>
                        )}
                      </div>
                      <p className="text-[13.5px] font-semibold text-[#fafafa] truncate mt-0.5">
                        {t.title}
                      </p>
                      <p className="text-[12px] text-[#a1a1aa] truncate mt-0.5">{t.subtitle}</p>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPreviewTutorial(t)}
                        title="Im Player ansehen"
                        aria-label="Im Player ansehen"
                        className="w-7 h-7 rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#27272a] flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <polygon points="6 3 20 12 6 21 6 3" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(isConfirming ? null : t.id)}
                        title="Löschen"
                        aria-label="Löschen"
                        className="w-7 h-7 rounded-lg border border-[#27272a] bg-[#09090b] hover:border-[#dc2626]/50 hover:bg-[#dc2626]/10 flex items-center justify-center text-[#a1a1aa] hover:text-[#dc2626] transition-colors cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M3 6h18" />
                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {isConfirming && (
                    <div className="mt-2.5 pt-2.5 border-t border-[#27272a] flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[#dc2626]">
                        Tutorial löschen?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#27272a] px-2.5 py-1 text-[11.5px] font-medium text-[#e4e4e7] transition-colors cursor-pointer"
                        >
                          Abbrechen
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === t.id}
                          onClick={() => handleDelete(t)}
                          className="rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] px-2.5 py-1 text-[11.5px] font-semibold text-white transition-colors cursor-pointer"
                        >
                          {deletingId === t.id ? '...' : 'Löschen'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Sticky Header + Scrollable Form + Sticky Save Footer */}
      <form
        onSubmit={handleSave}
        className="md:col-span-7 md:h-full flex flex-col md:min-h-0 rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-[#27272a] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
              {draft.id ? 'Tutorial bearbeiten' : 'Neues Video-Tutorial'}
            </p>
            <h2 className="text-[16px] font-bold tracking-tight text-[#fafafa] truncate mt-0.5">
              {draft.title.trim() || 'Video hochladen & veröffentlichen'}
            </h2>
          </div>
          {draft.id && (
            <button
              type="button"
              onClick={handleResetNew}
              className="rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-3 py-1.5 text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer shrink-0"
            >
              Neu anlegen
            </button>
          )}
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 min-h-0 overflow-y-auto admin-scroll px-5 py-4 space-y-4">
          {/* Drag & Drop Video Upload Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleSelectVideoFile(e.dataTransfer.files?.[0]);
            }}
            className={`math-grid rounded-2xl border border-dashed p-4 text-center transition-colors ${
              dragActive
                ? 'border-[#fafafa] bg-[#18181b]'
                : 'border-[#3f3f46] bg-[#09090b] hover:border-[#52525b]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/ogg"
              onChange={(e) => handleSelectVideoFile(e.target.files?.[0])}
              className="hidden"
            />
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-left">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl border border-[#27272a] bg-[#141416] flex items-center justify-center text-[#fafafa] shrink-0">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="17"
                    height="17"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" x2="12" y1="3" y2="15" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#fafafa] truncate">
                    {selectedFile
                      ? `${selectedFile.name} (${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB)`
                      : draft.video_url
                      ? 'Video hinterlegt — zum Ersetzen Datei wählen'
                      : 'Videodatei hierher ziehen oder auswählen'}
                  </p>
                  <p className="text-[11.5px] text-[#71717a] mt-0.5">
                    MP4, WebM, MOV oder OGG · max. 200 MB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-3.5 py-2 text-[12px] font-semibold text-[#fafafa] transition-colors cursor-pointer shrink-0"
              >
                Datei wählen
              </button>
            </div>
          </div>

          {/* Live Video Preview */}
          {previewVideoSrc && (
            <div className="rounded-xl border border-[#27272a] bg-black overflow-hidden">
              <video
                src={previewVideoSrc}
                controls
                preload="metadata"
                onLoadedMetadata={handleLoadedVideoMetadata}
                className="w-full max-h-[190px] object-contain"
              />
            </div>
          )}

          {/* Core Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className={LABEL_CLASS}>Titel *</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="z. B. Quadratische Ergänzung"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className={LABEL_CLASS}>Untertitel</label>
              <input
                type="text"
                value={draft.subtitle}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                placeholder="z. B. Schritt für Schritt erklärt"
                className={INPUT_CLASS}
              />
            </div>

            <div className="space-y-1.5">
              <label className={LABEL_CLASS}>Kategorie</label>
              <select
                value={draft.category}
                onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                className={INPUT_CLASS}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className={LABEL_CLASS}>Zugeordneter Kurs</label>
              <select
                value={draft.course_id}
                onChange={(e) => setDraft({ ...draft, course_id: e.target.value })}
                className={INPUT_CLASS}
              >
                <option value="">Kein spezieller Kurs</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Formula + Live KaTeX Preview */}
          <div className="space-y-2">
            <label className={LABEL_CLASS}>Hauptformel (LaTeX)</label>
            <input
              type="text"
              value={draft.formula}
              onChange={(e) => setDraft({ ...draft, formula: e.target.value })}
              placeholder="z. B. $f(x) = a(x - d)^2 + e$"
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 font-mono text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
            />
            <div className="math-grid rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2.5 text-center text-sm text-[#fafafa] overflow-x-auto no-scrollbar">
              <MathFormula math={draft.formula || 'f(x) = x'} />
            </div>
          </div>

          {/* Collapsible Extended Settings & URL */}
          <div className="rounded-xl border border-[#27272a] bg-[#09090b] overflow-hidden">
            <button
              type="button"
              onClick={() => setAdvancedOpen((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-[#141416] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-left min-w-0">
                <span className="text-[12.5px] font-semibold text-[#fafafa]">
                  Weitere Details &amp; URL
                </span>
                <span className="text-[12px] text-[#71717a] truncate">
                  {draft.unit_label} · {draft.duration} · {draft.is_featured ? 'Featured' : 'Standard'}
                </span>
              </div>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#a1a1aa"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`shrink-0 transition-transform duration-200 ${
                  advancedOpen ? 'rotate-180' : ''
                }`}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {advancedOpen && (
              <div className="p-3.5 pt-2.5 border-t border-[#27272a] space-y-3">
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Video-URL (HTTPS)</label>
                  <input
                    type="url"
                    value={draft.video_url}
                    onChange={(e) => setDraft({ ...draft, video_url: e.target.value })}
                    placeholder="https://.../storage/v1/object/public/tutorial-videos/..."
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 font-mono text-[12px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Einheit &amp; Abschnitt</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={draft.unit_label}
                        onChange={(e) => setDraft({ ...draft, unit_label: e.target.value })}
                        placeholder="Einheit 01"
                        className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                      />
                      <input
                        type="text"
                        value={draft.section_label}
                        onChange={(e) => setDraft({ ...draft, section_label: e.target.value })}
                        placeholder="Abschnitt 01"
                        className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Dauer (MM:SS) &amp; Reihenfolge</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={draft.duration}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            duration: e.target.value,
                            duration_seconds: parseDurationToSeconds(e.target.value),
                          })
                        }
                        placeholder="04:30"
                        className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 font-mono text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                      />
                      <input
                        type="number"
                        min={1}
                        value={draft.sort_order}
                        onChange={(e) =>
                          setDraft({ ...draft, sort_order: Number(e.target.value) || 1 })
                        }
                        className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 font-mono text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Thumbnail-Typ</label>
                    <select
                      value={draft.thumb_type}
                      onChange={(e) => setDraft({ ...draft, thumb_type: e.target.value })}
                      className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                    >
                      {THUMB_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#27272a] bg-[#141416] px-3.5 py-2 self-end">
                    <span className="text-[12.5px] font-medium text-[#fafafa]">
                      Als Featured anzeigen
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={draft.is_featured}
                      onClick={() => setDraft({ ...draft, is_featured: !draft.is_featured })}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        draft.is_featured ? 'bg-[#fafafa]' : 'bg-[#27272a]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full transition-transform ${
                          draft.is_featured
                            ? 'translate-x-6 bg-[#18181b]'
                            : 'translate-x-1 bg-[#71717a]'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Beschreibung</label>
                  <textarea
                    rows={2}
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    placeholder="Kurze Erklärung des Video-Inhalts..."
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Chapters Editor */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className={LABEL_CLASS}>Kapitel ({draft.chapters.length})</label>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    chapters: [...draft.chapters, { time: '00:00', label: 'Neues Kapitel' }],
                  })
                }
                className="rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] px-2.5 py-1 text-[11.5px] font-medium text-[#fafafa] transition-colors cursor-pointer"
              >
                + Kapitel
              </button>
            </div>
            <div className="space-y-2">
              {draft.chapters.map((ch, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={ch.time}
                    onChange={(e) => {
                      const next = [...draft.chapters];
                      next[idx] = { ...next[idx], time: e.target.value };
                      setDraft({ ...draft, chapters: next });
                    }}
                    placeholder="00:00"
                    className="w-20 rounded-xl border border-[#27272a] bg-[#09090b] px-2.5 py-2 font-mono text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                  />
                  <input
                    type="text"
                    value={ch.label}
                    onChange={(e) => {
                      const next = [...draft.chapters];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setDraft({ ...draft, chapters: next });
                    }}
                    placeholder="Kapitelname"
                    className="flex-1 rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        chapters: draft.chapters.filter((_, i) => i !== idx),
                      })
                    }
                    aria-label="Kapitel entfernen"
                    className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#09090b] hover:border-[#dc2626]/50 hover:bg-[#dc2626]/10 flex items-center justify-center text-[#a1a1aa] hover:text-[#dc2626] transition-colors cursor-pointer"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M18 6 6 18" />
                      <path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="shrink-0 px-5 py-3.5 border-t border-[#27272a] bg-[#141416] space-y-2.5">
          {formError && (
            <p className="text-[12px] text-[#dc2626] bg-[#dc2626]/10 border border-[#dc2626]/30 rounded-xl px-3 py-2">
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-60 text-[#18181b] py-2.5 text-[13.5px] font-semibold transition-colors cursor-pointer"
          >
            {uploading
              ? 'Video wird hochgeladen...'
              : saving
              ? 'Tutorial wird gespeichert...'
              : draft.id
              ? 'Änderungen speichern'
              : 'Video-Tutorial veröffentlichen'}
          </button>
        </div>
      </form>
    </div>
  );
};
