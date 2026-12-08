import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n';

interface AddCourseModalProps {
  open: boolean;
  hasUnfinishedLesson?: boolean;
  onClose: () => void;
  onSubmitCode: (code: string) => Promise<void>;
}

export const AddCourseModal: React.FC<AddCourseModalProps> = ({
  open,
  hasUnfinishedLesson = false,
  onClose,
  onSubmitCode,
}) => {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setCode('');
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (trimmed.length < 4) {
      setError(t.addCourseInvalidCode);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmitCode(trimmed);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.addCourseError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="absolute inset-0 z-50 bg-[#09090b]/80 backdrop-blur-sm flex items-center justify-center p-5"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[18px] font-bold tracking-tight text-[#fafafa]">
              {t.addCourseTitle}
            </h3>
            <p className="text-[12.5px] text-[#a1a1aa] mt-1 leading-relaxed">
              {t.addCourseSub}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={t.authCloseAria}
            className="w-8 h-8 -mt-1 -mr-1 rounded-lg hover:bg-[#1e1e22] flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer shrink-0"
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
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="courseCodeInput"
            className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
          >
            {t.addCourseCodeLabel}
          </label>
          <input
            ref={inputRef}
            id="courseCodeInput"
            type="text"
            maxLength={16}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t.addCoursePlaceholder}
            autoComplete="off"
            className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3.5 py-2.5 font-mono text-[13px] font-medium tracking-wider text-[#fafafa] placeholder-[#52525b] placeholder:normal-case placeholder:tracking-normal focus:outline-none focus:border-[#52525b] transition-colors"
          />
          {error && <p className="text-[11px] text-[#dc2626] pt-0.5">{error}</p>}
        </div>

        {hasUnfinishedLesson && (
          <div className="rounded-xl border border-[#dc2626]/30 bg-[#dc2626]/10 px-3.5 py-2.5">
            <p className="text-[11.5px] font-medium text-[#dc2626] leading-relaxed">
              {t.addCourseWarnResetLesson}
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] py-2.5 text-xs font-semibold text-[#fafafa] transition-colors cursor-pointer"
          >
            {t.setCancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-60 py-2.5 text-xs font-semibold text-[#18181b] transition-colors cursor-pointer"
          >
            {submitting ? t.addCourseJoining : t.addCourseJoin}
          </button>
        </div>
      </form>
    </div>
  );
};
