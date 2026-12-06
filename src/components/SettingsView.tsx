import React, { useEffect, useRef, useState } from 'react';
import { computeInitials } from '../lib/api';
import { getSchoolConfig, SCHOOL_CONFIGS } from '../lib/curriculum';
import { LANGUAGE_OPTIONS, useI18n } from '../lib/i18n';
import type { Profile } from '../types/database';

interface SettingsViewProps {
  profile: Profile;
  initialGoalExpanded: boolean;
  onBack: () => void;
  onOpenAdmin?: () => void;
  onUpdateProfile: (patch: Partial<Profile>, toastMsg?: string) => Promise<void>;
  onUpdateCurriculum: (
    schoolType: string,
    branch: string,
    gradeLevel: string
  ) => Promise<void>;
  onUploadAvatar?: (file: File) => Promise<void>;
  onRemoveAvatar?: () => Promise<void>;
  onExportData: () => void;
  onLogout: () => Promise<void>;
}

const GOAL_ITEMS = [
  { id: '1', lessons: 1, value: '1 / Tag', label: '1 Lektion / Tag' },
  { id: '2', lessons: 2, value: '2 / Tag', label: '2 Lektionen / Tag' },
  { id: '3', lessons: 3, value: '3 / Tag', label: '3 Lektionen / Tag' },
  { id: '4', lessons: 4, value: '4 / Tag', label: '4 Lektionen / Tag' },
  { id: '5', lessons: 5, value: '5 / Tag', label: '5 Lektionen / Tag' },
  { id: '6', lessons: 6, value: '6 / Tag', label: '6 Lektionen / Tag' },
  { id: '8', lessons: 8, value: '8 / Tag', label: '8 Lektionen / Tag' },
  { id: '10', lessons: 10, value: '10 / Tag', label: '10 Lektionen / Tag' },
];

const WHEEL_ITEM_H = 36;

interface WheelOption {
  id: string;
  label: string;
}

interface InlineWheelPickerProps {
  options: WheelOption[];
  selectedId: string;
  disabled?: boolean;
  onSelect: (id: string) => void;
}

const InlineWheelPicker: React.FC<InlineWheelPickerProps> = ({
  options,
  selectedId,
  disabled,
  onSelect,
}) => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const isProgrammaticRef = useRef(false);
  const programTimerRef = useRef<number | null>(null);
  const selectedIdx = Math.max(
    0,
    options.findIndex((o) => o.id === selectedId)
  );

  useEffect(() => {
    if (wheelRef.current && !isProgrammaticRef.current) {
      isProgrammaticRef.current = true;
      wheelRef.current.scrollTop = selectedIdx * WHEEL_ITEM_H;
      if (programTimerRef.current) window.clearTimeout(programTimerRef.current);
      programTimerRef.current = window.setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 120);
    }
  }, [selectedIdx, options.length]);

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
      if (item && item.id !== selectedId) {
        onSelect(item.id);
      }
    }, 160);
  };

  return (
    <div className="relative h-[126px] border-t border-[#27272a] overflow-hidden">
      <div className="wheel-highlight pointer-events-none absolute left-3 right-3 top-1/2 -translate-y-1/2 h-[36px] rounded-xl bg-[#27272a]/70 border border-[#3f3f46]/70 z-0" />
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
              ? 'text-[14.5px] font-semibold text-[#fafafa]'
              : dist === 1
              ? 'text-[13px] font-medium text-[#71717a]'
              : 'text-[12px] font-normal text-[#52525b]';
          return (
            <div
              key={item.id}
              onClick={() => {
                if (disabled) return;
                isProgrammaticRef.current = true;
                if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
                if (programTimerRef.current) window.clearTimeout(programTimerRef.current);
                wheelRef.current?.scrollTo({ top: i * WHEEL_ITEM_H, behavior: 'smooth' });
                if (item.id !== selectedId) onSelect(item.id);
                programTimerRef.current = window.setTimeout(() => {
                  isProgrammaticRef.current = false;
                }, 350);
              }}
              className={`h-[36px] snap-center flex items-center justify-center px-4 truncate transition-all cursor-pointer ${cls}`}
            >
              {item.label}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  initialGoalExpanded,
  onBack,
  onOpenAdmin,
  onUpdateProfile,
  onUpdateCurriculum,
  onUploadAvatar,
  onRemoveAvatar,
  onExportData,
  onLogout,
}) => {
  const [openCurriculumPicker, setOpenCurriculumPicker] = useState<
    null | 'school' | 'branch' | 'grade'
  >(null);
  const [goalWheelOpen, setGoalWheelOpen] = useState<boolean>(initialGoalExpanded);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(profile.full_name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingCurriculum, setSavingCurriculum] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const { lang, setLang, t } = useI18n();
  const activeLangIdx = Math.max(
    0,
    LANGUAGE_OPTIONS.findIndex((o) => o.id === lang)
  );

  const isDark = profile.theme === 'dark';
  const schoolCfg = getSchoolConfig(profile.school_type);
  const activeBranchObj =
    schoolCfg.branches.find((b) => b.id === profile.branch) || schoolCfg.branches[0];
  const activeGoalObj =
    GOAL_ITEMS.find((g) => g.lessons >= profile.daily_lessons_goal) || GOAL_ITEMS[1];

  const handleCurriculumChange = async (
    nextSchool: string,
    nextBranch: string,
    nextGrade: string
  ) => {
    setSavingCurriculum(true);
    try {
      await onUpdateCurriculum(nextSchool, nextBranch, nextGrade);
    } finally {
      setSavingCurriculum(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (cleaned.length < 2) {
      setNameError('Bitte gib mindestens 2 Zeichen ein.');
      return;
    }
    setNameError(null);
    await onUpdateProfile(
      {
        full_name: cleaned,
        avatar_initials: computeInitials(cleaned),
      },
      'Name aktualisiert'
    );
    setEditingName(false);
  };

  const toggleCurriculumRow = (row: 'school' | 'branch' | 'grade') => {
    setOpenCurriculumPicker((prev) => (prev === row ? null : row));
  };

  return (
    <div className="animate-view-enter flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-32">
      <div className="max-w-[640px] mx-auto w-full space-y-5">
      {/* Back Button + Title */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
          <span>{t.setBack}</span>
        </button>

        <h1 className="text-[28px] font-bold tracking-tight text-[#fafafa] leading-tight">
          {t.setTitle}
        </h1>
      </div>

      {/* Section 0: Lehrplan & Schule (exact Tagesziel accordion + Apple Wheel-Spinner design) */}
      <div className="space-y-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {t.setCurriculumSection}
        </span>

        <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
          {/* Schulform */}
          <div>
            <button
              type="button"
              onClick={() => toggleCurriculumRow('school')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">Schulform</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">Offizieller LehrplanPLUS</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[12px] font-semibold text-[#fafafa]">
                  {schoolCfg.label}
                </span>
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
                  className={`transition-transform ${
                    openCurriculumPicker === 'school' ? 'rotate-180' : ''
                  }`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </button>

            {openCurriculumPicker === 'school' && (
              <InlineWheelPicker
                options={SCHOOL_CONFIGS.map((s) => ({ id: s.id, label: s.label }))}
                selectedId={schoolCfg.id}
                disabled={savingCurriculum}
                onSelect={(nextSchoolId) => {
                  const cfg = getSchoolConfig(nextSchoolId);
                  const nextBranch = cfg.branches[0].id;
                  const nextGrade = cfg.grades.includes(profile.grade_level)
                    ? profile.grade_level
                    : cfg.defaultGrade;
                  handleCurriculumChange(cfg.id, nextBranch, nextGrade);
                }}
              />
            )}
          </div>

          {/* Zweig */}
          <div>
            <button
              type="button"
              onClick={() => toggleCurriculumRow('branch')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">Zweig</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">Fachrichtung &amp; Niveau</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[12px] font-semibold text-[#fafafa]">
                  {activeBranchObj.shortLabel}
                </span>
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
                  className={`transition-transform ${
                    openCurriculumPicker === 'branch' ? 'rotate-180' : ''
                  }`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </button>

            {openCurriculumPicker === 'branch' && (
              <InlineWheelPicker
                options={schoolCfg.branches.map((b) => ({ id: b.id, label: b.shortLabel }))}
                selectedId={activeBranchObj.id}
                disabled={savingCurriculum}
                onSelect={(nextBranchId) =>
                  handleCurriculumChange(profile.school_type, nextBranchId, profile.grade_level)
                }
              />
            )}
          </div>

          {/* Klassenstufe */}
          <div>
            <button
              type="button"
              onClick={() => toggleCurriculumRow('grade')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">Klassenstufe</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">Aktuelle Jahrgangsstufe</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[12px] font-semibold text-[#fafafa]">
                  {profile.grade_level}
                </span>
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
                  className={`transition-transform ${
                    openCurriculumPicker === 'grade' ? 'rotate-180' : ''
                  }`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </button>

            {openCurriculumPicker === 'grade' && (
              <InlineWheelPicker
                options={schoolCfg.grades.map((g) => ({ id: g, label: g }))}
                selectedId={profile.grade_level}
                disabled={savingCurriculum}
                onSelect={(nextGrade) =>
                  handleCurriculumChange(profile.school_type, profile.branch, nextGrade)
                }
              />
            )}
          </div>
        </div>
      </div>

      {/* Section 1: Allgemein */}
      <div className="space-y-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          Allgemein
        </span>
        <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
          <div>
            <button
              type="button"
              onClick={() => setGoalWheelOpen((prev) => !prev)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">Tagesziel</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">Lektionen pro Tag</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[12px] font-semibold text-[#fafafa]">
                  {profile.daily_lessons_goal} / Tag
                </span>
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
                  className={`transition-transform ${goalWheelOpen ? 'rotate-180' : ''}`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </div>
            </button>

            {goalWheelOpen && (
              <InlineWheelPicker
                options={GOAL_ITEMS.map((g) => ({ id: g.id, label: g.label }))}
                selectedId={activeGoalObj.id}
                onSelect={(id) => {
                  const found = GOAL_ITEMS.find((g) => g.id === id);
                  if (found) {
                    onUpdateProfile(
                      { daily_lessons_goal: found.lessons },
                      `Tagesziel: ${found.label}`
                    );
                  }
                }}
              />
            )}
          </div>

          {/* Soundeffekte */}
          <div className="px-4 py-3.5 flex items-center justify-between">
            <div>
              <p className="text-[13.5px] font-medium text-[#fafafa]">Soundeffekte</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">Töne bei Aufgaben &amp; Antworten</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.sound_effects}
              onClick={() =>
                onUpdateProfile(
                  { sound_effects: !profile.sound_effects },
                  !profile.sound_effects ? 'Soundeffekte aktiviert' : 'Soundeffekte deaktiviert'
                )
              }
              className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                profile.sound_effects ? 'bg-[#fafafa]' : 'bg-[#27272a]'
              }`}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                  profile.sound_effects ? 'right-0.5 bg-[#09090b]' : 'left-0.5 bg-[#a1a1aa]'
                }`}
              />
            </button>
          </div>

          {/* Haptik */}
          <div className="px-4 py-3.5 flex items-center justify-between">
            <div>
              <p className="text-[13.5px] font-medium text-[#fafafa]">Haptisches Feedback</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">Dezente Vibrationen</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.haptic_feedback}
              onClick={() =>
                onUpdateProfile(
                  { haptic_feedback: !profile.haptic_feedback },
                  !profile.haptic_feedback
                    ? 'Haptisches Feedback aktiviert'
                    : 'Haptisches Feedback deaktiviert'
                )
              }
              className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                profile.haptic_feedback ? 'bg-[#fafafa]' : 'bg-[#27272a]'
              }`}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                  profile.haptic_feedback ? 'right-0.5 bg-[#09090b]' : 'left-0.5 bg-[#a1a1aa]'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Section 2: Darstellung */}
      <div className="space-y-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {t.setAppearanceSection}
        </span>
        <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
          <div className="px-4 py-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setTheme}</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setThemeSub}</p>
            </div>

            <div
              role="radiogroup"
              aria-label="Theme auswählen"
              className="theme-segmented-track relative inline-grid grid-cols-2 p-1 rounded-full border border-[#27272a] bg-[#0e0e10] w-[150px] shrink-0"
            >
              <span
                className={`theme-segmented-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#fafafa] shadow-sm transition-transform duration-200 ease-out ${
                  isDark ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                role="radio"
                aria-checked={!isDark}
                onClick={() => {
                  if (isDark) onUpdateProfile({ theme: 'light' }, 'Helles Design aktiviert');
                }}
                style={{ color: !isDark ? '#09090b' : '#a1a1aa' }}
                className="relative z-10 flex items-center justify-center gap-1.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12.5"
                  height="12.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2" />
                  <path d="M12 20v2" />
                  <path d="m4.93 4.93 1.41 1.41" />
                  <path d="m17.66 17.66 1.41 1.41" />
                  <path d="M2 12h2" />
                  <path d="M20 12h2" />
                  <path d="m6.34 17.66-1.41 1.41" />
                  <path d="m19.07 4.93-1.41 1.41" />
                </svg>
                <span>{t.setLight}</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={isDark}
                onClick={() => {
                  if (!isDark) onUpdateProfile({ theme: 'dark' }, 'Dunkles Design aktiviert');
                }}
                style={{ color: isDark ? '#18181b' : '#71717a' }}
                className="relative z-10 flex items-center justify-center gap-1.5 py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="12.5"
                  height="12.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                </svg>
                <span>{t.setDark}</span>
              </button>
            </div>
          </div>

          <div className="px-4 py-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setLanguage}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setLanguageSub}</p>
              </div>
              <span className="text-[11.5px] font-semibold text-[#a1a1aa]">
                {LANGUAGE_OPTIONS[activeLangIdx]?.label}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label={t.setLanguage}
              className="theme-segmented-track relative grid grid-cols-3 p-1 rounded-full border border-[#27272a] bg-[#0e0e10] w-full"
            >
              <span
                aria-hidden="true"
                className="theme-segmented-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full bg-[#fafafa] shadow-sm transition-transform duration-200 ease-out"
                style={{ transform: `translateX(${activeLangIdx * 100}%)` }}
              />
              {LANGUAGE_OPTIONS.map((opt) => {
                const isSelected = opt.id === lang;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setLang(opt.id)}
                    style={{
                      color: isSelected
                        ? isDark
                          ? '#18181b'
                          : '#09090b'
                        : isDark
                        ? '#a1a1aa'
                        : '#71717a',
                    }}
                    className="relative z-10 flex items-center justify-center py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer"
                  >
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Konto */}
      <div className="space-y-2.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
          {t.setAccountSection}
        </span>
        <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
          {editingName ? (
            <form onSubmit={handleSaveName} className="px-4 py-3.5 space-y-2.5">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(e.target.value);
                  if (nameError) setNameError(null);
                }}
                className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2 text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
              />
              {nameError && <p className="text-[11px] text-[#dc2626]">{nameError}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(profile.full_name);
                    setNameError(null);
                    setEditingName(false);
                  }}
                  className="flex-1 rounded-xl border border-[#27272a] bg-[#18181b] py-1.5 text-xs font-medium text-[#fafafa] cursor-pointer"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="keep-dark-btn flex-1 rounded-xl bg-[#fafafa] py-1.5 text-xs font-semibold text-[#18181b] cursor-pointer"
                >
                  Speichern
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameInput(profile.full_name);
                setNameError(null);
                setEditingName(true);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">Name</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{profile.full_name}</p>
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
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          )}

          {/* Custom Profile Picture Row */}
          {onUploadAvatar && (
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingAvatar(true);
                  try {
                    await onUploadAvatar(file);
                  } finally {
                    setUploadingAvatar(false);
                    if (avatarInputRef.current) avatarInputRef.current.value = '';
                  }
                }}
                className="hidden"
              />
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full border border-[#3f3f46] bg-[#1e1e22] flex items-center justify-center overflow-hidden shrink-0">
                  {profile.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={profile.full_name || 'Profilbild'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-bold text-[#fafafa]">
                      {profile.avatar_initials}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium text-[#fafafa]">Profilbild</p>
                  <p className="text-[11.5px] text-[#a1a1aa] truncate">
                    {uploadingAvatar
                      ? 'Wird hochgeladen...'
                      : profile.avatar_url
                      ? 'Eigenes Bild aktiv'
                      : 'Initialen werden angezeigt'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {profile.avatar_url && onRemoveAvatar && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={async () => {
                      setUploadingAvatar(true);
                      try {
                        await onRemoveAvatar();
                      } finally {
                        setUploadingAvatar(false);
                      }
                    }}
                    className="rounded-lg border border-[#27272a] bg-[#09090b] hover:border-[#dc2626]/50 hover:text-[#dc2626] px-2.5 py-1.5 text-[11.5px] font-medium text-[#a1a1aa] transition-colors cursor-pointer"
                  >
                    Entfernen
                  </button>
                )}
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="rounded-lg border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                >
                  {uploadingAvatar ? '...' : 'Ändern'}
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onExportData}
            className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
          >
            <div className="text-left">
              <p className="text-[13.5px] font-medium text-[#fafafa]">Datenschutz &amp; Export</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">Lernfortschritt als JSON laden</p>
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
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>

          {profile.is_admin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-semibold text-[#fafafa]">Admin Panel öffnen</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  Videos &amp; Lektionen verwalten
                </p>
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
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Destructive Action */}
      <button
        type="button"
        onClick={onLogout}
        className="w-full rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#dc2626]/60 hover:bg-[#dc2626]/10 py-3.5 text-[13px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
      >
        Abmelden
      </button>

      <p className="text-center font-mono text-[10.5px] text-[#71717a] pb-2">
        Graph.rs(a) · Version 1.0.0
      </p>
      </div>
    </div>
  );
};
