import React, { useEffect, useRef, useState } from 'react';
import { computeInitials } from '../lib/api';
import {
  getLocalizedBranchShortLabel,
  getLocalizedGradeLabel,
  getLocalizedSchoolLabel,
  getSchoolConfig,
  SCHOOL_CONFIGS,
} from '../lib/curriculum';
import { LANGUAGE_OPTIONS, pickLang, useI18n } from '../lib/i18n';
import type { Profile, TeacherRequest } from '../types/database';
import type { LegalTab } from './LegalModal';

interface SettingsViewProps {
  profile: Profile;
  initialGoalExpanded: boolean;
  myTeacherRequest?: TeacherRequest | null;
  pendingTeacherRequestsCount?: number;
  onBack: () => void;
  onOpenAdmin?: () => void;
  onOpenTeacherStudio?: () => void;
  onOpenTeacherApplication?: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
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
  onDeleteAccount?: () => Promise<void>;
  onDevReplayTour?: () => void;
  onDevResetOnboarding?: () => Promise<void>;
  onDevResetLessons?: (resetStats: boolean) => Promise<void>;
  onDevClearLocalFlags?: () => void;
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
  myTeacherRequest = null,
  pendingTeacherRequestsCount = 0,
  onBack,
  onOpenAdmin,
  onOpenTeacherStudio,
  onOpenTeacherApplication,
  onOpenLegal,
  onUpdateProfile,
  onUpdateCurriculum,
  onUploadAvatar,
  onRemoveAvatar,
  onExportData,
  onLogout,
  onDeleteAccount,
  onDevReplayTour,
  onDevResetOnboarding,
  onDevResetLessons,
  onDevClearLocalFlags,
}) => {
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [devBusy, setDevBusy] = useState<string | null>(null);
  const [devConfirmKey, setDevConfirmKey] = useState<'lessons' | 'stats' | null>(null);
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
      setNameError(t.toastNameMinError);
      return;
    }
    setNameError(null);
    await onUpdateProfile(
      {
        full_name: cleaned,
        avatar_initials: computeInitials(cleaned),
      },
      t.toastNameUpdated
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
                <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setSchoolType}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setSchoolTypeSub}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[12px] font-semibold text-[#fafafa]">
                  {getLocalizedSchoolLabel(schoolCfg.id, lang)}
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
                options={SCHOOL_CONFIGS.map((s) => ({
                  id: s.id,
                  label: getLocalizedSchoolLabel(s.id, lang),
                }))}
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
                <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setBranch}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setBranchSub}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[12px] font-semibold text-[#fafafa]">
                  {getLocalizedBranchShortLabel(activeBranchObj.id, lang)}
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
                options={schoolCfg.branches.map((b) => ({
                  id: b.id,
                  label: getLocalizedBranchShortLabel(b.id, lang),
                }))}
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
                <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setGrade}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setGradeSub}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[12px] font-semibold text-[#fafafa]">
                  {getLocalizedGradeLabel(profile.grade_level, lang)}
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
                options={schoolCfg.grades.map((g) => ({
                  id: g,
                  label: getLocalizedGradeLabel(g, lang),
                }))}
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
          {t.setGeneralSection}
        </span>
        <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
          <div>
            <button
              type="button"
              onClick={() => setGoalWheelOpen((prev) => !prev)}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setDailyGoal}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setDailyGoalSub}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[12px] font-semibold text-[#fafafa]">
                  {profile.daily_lessons_goal} {t.profPerDay}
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
                options={GOAL_ITEMS.map((g) => ({
                  id: g.id,
                  label: `${g.lessons} ${pickLang(g.lessons === 1 ? 'Lektion / Tag' : 'Lektionen / Tag', g.lessons === 1 ? 'lesson / day' : 'lessons / day', g.lessons === 1 ? 'урок / день' : 'ур. / день', lang)}`,
                }))}
                selectedId={activeGoalObj.id}
                onSelect={(id) => {
                  const found = GOAL_ITEMS.find((g) => g.id === id);
                  if (found) {
                    const msg = pickLang(
                      `Tagesziel: ${found.lessons} ${found.lessons === 1 ? 'Lektion / Tag' : 'Lektionen / Tag'}`,
                      `Daily goal: ${found.lessons} ${found.lessons === 1 ? 'lesson / day' : 'lessons / day'}`,
                      `Цель на день: ${found.lessons} ${found.lessons === 1 ? 'урок / день' : 'ур. / день'}`,
                      lang
                    );
                    onUpdateProfile({ daily_lessons_goal: found.lessons }, msg);
                  }
                }}
              />
            )}
          </div>

          {/* Soundeffekte */}
          <div className="px-4 py-3.5 flex items-center justify-between">
            <div>
              <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setSound}</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setSoundSub}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.sound_effects}
              onClick={() =>
                onUpdateProfile(
                  { sound_effects: !profile.sound_effects },
                  !profile.sound_effects
                    ? pickLang('Soundeffekte aktiviert', 'Sound effects enabled', 'Звуки включены', lang)
                    : pickLang('Soundeffekte deaktiviert', 'Sound effects disabled', 'Звуки выключены', lang)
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
              <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setHaptic}</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setHapticSub}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={profile.haptic_feedback}
              onClick={() =>
                onUpdateProfile(
                  { haptic_feedback: !profile.haptic_feedback },
                  !profile.haptic_feedback
                    ? pickLang('Haptisches Feedback aktiviert', 'Haptic feedback enabled', 'Тактильный отклик включён', lang)
                    : pickLang('Haptisches Feedback deaktiviert', 'Haptic feedback disabled', 'Тактильный отклик выключен', lang)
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

          {/* Schwächen üben (optional) */}
          {(() => {
            const weaknessEnabled = profile.show_weakness_practice !== false;
            return (
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13.5px] font-medium text-[#fafafa]">
                    {pickLang('Schwächen üben', 'Practice weak spots', 'Тренировка ошибок', lang)}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                    {pickLang(
                      'Fehler-Wiederholung auf dem Lernpfad anzeigen',
                      'Show weakness review card on the learning path',
                      'Показывать повторение ошибок на пути обучения',
                      lang
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={weaknessEnabled}
                  onClick={() =>
                    onUpdateProfile(
                      { show_weakness_practice: !weaknessEnabled },
                      !weaknessEnabled
                        ? pickLang('Schwächen üben aktiviert', 'Weakness practice enabled', 'Тренировка ошибок включена', lang)
                        : pickLang('Schwächen üben ausgeblendet', 'Weakness practice hidden', 'Тренировка ошибок скрыта', lang)
                    )
                  }
                  className={`relative w-10 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                    weaknessEnabled ? 'bg-[#fafafa]' : 'bg-[#27272a]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                      weaknessEnabled ? 'right-0.5 bg-[#09090b]' : 'left-0.5 bg-[#a1a1aa]'
                    }`}
                  />
                </button>
              </div>
            );
          })()}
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
                  if (isDark)
                    onUpdateProfile(
                      { theme: 'light' },
                      pickLang('Helles Design aktiviert', 'Light theme enabled', 'Светлая тема включена', lang)
                    );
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
                  if (!isDark)
                    onUpdateProfile(
                      { theme: 'dark' },
                      pickLang('Dunkles Design aktiviert', 'Dark theme enabled', 'Тёмная тема включена', lang)
                    );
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
                  {t.setCancel}
                </button>
                <button
                  type="submit"
                  className="keep-dark-btn flex-1 rounded-xl bg-[#fafafa] py-1.5 text-xs font-semibold text-[#18181b] cursor-pointer"
                >
                  {t.setSave}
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
                <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setName}</p>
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
                  <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setAvatar}</p>
                  <p className="text-[11.5px] text-[#a1a1aa] truncate">
                    {uploadingAvatar
                      ? t.setAvatarUploading
                      : profile.avatar_url
                      ? t.setAvatarActive
                      : t.setAvatarInitials}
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
                    {t.setRemove}
                  </button>
                )}
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="rounded-lg border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                >
                  {uploadingAvatar ? '...' : t.setChange}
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
              <p className="text-[13.5px] font-medium text-[#fafafa]">{t.setExport}</p>
              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.setExportSub}</p>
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

          {profile.is_teacher && onOpenTeacherStudio ? (
            <button
              type="button"
              onClick={onOpenTeacherStudio}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-semibold text-[#fafafa]">{t.profTeacherStudio}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.profTeacherStudioSub}</p>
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
          ) : !profile.is_teacher && onOpenTeacherApplication ? (
            profile.teacher_request_blocked ? (
              <div className="w-full px-4 py-3.5 flex items-center justify-between opacity-60">
                <div className="text-left">
                  <p className="text-[13.5px] font-medium text-[#a1a1aa]">{t.profTeacherBlocked}</p>
                  <p className="text-[11.5px] text-[#71717a] mt-0.5">{t.profTeacherBlockedSub}</p>
                </div>
              </div>
            ) : myTeacherRequest?.status === 'pending' ? (
              <div className="w-full px-4 py-3.5 flex items-center justify-between gap-2">
                <div className="text-left">
                  <p className="text-[13.5px] font-medium text-[#fafafa]">{t.profApplyTeacher}</p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">{t.profTeacherPendingSub}</p>
                </div>
                <span className="shrink-0 rounded-full border border-[#3f3f46] bg-[#18181b] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#fafafa]">
                  {t.profTeacherPending}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenTeacherApplication}
                className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
              >
                <div className="text-left">
                  <p className="text-[13.5px] font-medium text-[#fafafa]">{t.profApplyTeacher}</p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                    {myTeacherRequest?.status === 'rejected'
                      ? t.profTeacherRejectedSub
                      : t.profApplyTeacherSub}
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
            )
          ) : null}

          {profile.is_admin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-semibold text-[#fafafa]">{t.setAdminOpen}</p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {t.setAdminOpenSub}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {pendingTeacherRequestsCount > 0 && (
                  <span className="keep-dark-badge rounded-full bg-[#fafafa] text-[#18181b] px-2 py-0.5 text-[10.5px] font-bold tabular-nums">
                    {pendingTeacherRequestsCount}
                  </span>
                )}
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
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Admin-Only Developer Tools */}
      {profile.is_admin && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              {lang === 'en' ? 'Developer' : lang === 'ru' ? 'Разработчик' : 'Entwickler'}
            </p>
            <span className="rounded-md border border-[#27272a] bg-[#141416] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-[#71717a]">
              Admin only
            </span>
          </div>
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
            {onDevReplayTour && (
              <button
                type="button"
                disabled={Boolean(devBusy)}
                onClick={onDevReplayTour}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#18181b] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-[13.5px] font-medium text-[#fafafa]">
                    {lang === 'en'
                      ? 'Replay home tour'
                      : lang === 'ru'
                      ? 'Перезапустить тур'
                      : 'Home-Tour neu starten'}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                    {lang === 'en'
                      ? 'Show the coach-mark walkthrough on Home again'
                      : lang === 'ru'
                      ? 'Снова показать подсказки на главном экране'
                      : 'Startet die Coach-Mark-Einführung auf Home erneut'}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa]">
                  {lang === 'en' ? 'Start' : lang === 'ru' ? 'Старт' : 'Starten'}
                </span>
              </button>
            )}

            {onDevResetOnboarding && (
              <button
                type="button"
                disabled={Boolean(devBusy)}
                onClick={async () => {
                  setDevBusy('onboarding');
                  try {
                    await onDevResetOnboarding();
                  } finally {
                    setDevBusy(null);
                  }
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#18181b] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-[13.5px] font-medium text-[#fafafa]">
                    {lang === 'en'
                      ? 'Reset onboarding'
                      : lang === 'ru'
                      ? 'Сбросить онбординг'
                      : 'Onboarding zurücksetzen'}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                    {lang === 'en'
                      ? 'Re-open initial setup & tour for your own account'
                      : lang === 'ru'
                      ? 'Снова открыть начальную настройку для себя'
                      : 'Öffnet das Ersteinrichtungs-Onboarding erneut für dich'}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa]">
                  {devBusy === 'onboarding'
                    ? '...'
                    : lang === 'en'
                    ? 'Reset'
                    : lang === 'ru'
                    ? 'Сброс'
                    : 'Reset'}
                </span>
              </button>
            )}

            {onDevResetLessons && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="text-left min-w-0">
                  <p className="text-[13.5px] font-medium text-[#fafafa]">
                    {lang === 'en'
                      ? 'Reset all own lessons'
                      : lang === 'ru'
                      ? 'Сбросить свои уроки'
                      : 'Alle eigenen Lektionen zurücksetzen'}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                    {lang === 'en'
                      ? 'Clears completed lessons, videos & mistakes (keeps XP)'
                      : lang === 'ru'
                      ? 'Сбросит уроки, видео и ошибки (XP останется)'
                      : 'Setzt erledigte Lektionen, Videos & Fehler zurück (XP bleibt)'}
                  </p>
                </div>
                {devConfirmKey === 'lessons' ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(devBusy)}
                      onClick={() => setDevConfirmKey(null)}
                      className="rounded-lg border border-[#27272a] bg-[#0e0e10] px-2 py-1 text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
                    >
                      ×
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(devBusy)}
                      onClick={async () => {
                        setDevBusy('lessons');
                        try {
                          await onDevResetLessons(false);
                          setDevConfirmKey(null);
                        } finally {
                          setDevBusy(null);
                        }
                      }}
                      className="rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] cursor-pointer"
                    >
                      {devBusy === 'lessons'
                        ? '...'
                        : lang === 'en'
                        ? 'Confirm'
                        : lang === 'ru'
                        ? 'Точно'
                        : 'Bestätigen'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(devBusy)}
                    onClick={() => setDevConfirmKey('lessons')}
                    className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:border-[#dc2626]/60 hover:text-[#dc2626] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                  >
                    {lang === 'en' ? 'Reset' : lang === 'ru' ? 'Сброс' : 'Reset'}
                  </button>
                )}
              </div>
            )}

            {onDevResetLessons && (
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="text-left min-w-0">
                  <p className="text-[13.5px] font-medium text-[#fafafa]">
                    {lang === 'en'
                      ? 'Reset lessons, XP & streak'
                      : lang === 'ru'
                      ? 'Сбросить уроки, XP и серию'
                      : 'Lektionen, XP & Streak zurücksetzen'}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                    {lang === 'en'
                      ? 'Full self-reset: sets your XP, streak & progress to 0'
                      : lang === 'ru'
                      ? 'Полный сброс прогресса, XP и серии на 0'
                      : 'Kompletter Selbst-Reset: setzt XP, Streak & Fortschritt auf 0'}
                  </p>
                </div>
                {devConfirmKey === 'stats' ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={Boolean(devBusy)}
                      onClick={() => setDevConfirmKey(null)}
                      className="rounded-lg border border-[#27272a] bg-[#0e0e10] px-2 py-1 text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
                    >
                      ×
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(devBusy)}
                      onClick={async () => {
                        setDevBusy('stats');
                        try {
                          await onDevResetLessons(true);
                          setDevConfirmKey(null);
                        } finally {
                          setDevBusy(null);
                        }
                      }}
                      className="rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] cursor-pointer"
                    >
                      {devBusy === 'stats'
                        ? '...'
                        : lang === 'en'
                        ? 'Confirm'
                        : lang === 'ru'
                        ? 'Точно'
                        : 'Bestätigen'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={Boolean(devBusy)}
                    onClick={() => setDevConfirmKey('stats')}
                    className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:border-[#dc2626]/60 hover:text-[#dc2626] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                  >
                    {lang === 'en' ? 'Reset' : lang === 'ru' ? 'Сброс' : 'Reset'}
                  </button>
                )}
              </div>
            )}

            {onDevClearLocalFlags && (
              <button
                type="button"
                disabled={Boolean(devBusy)}
                onClick={onDevClearLocalFlags}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#18181b] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-[13.5px] font-medium text-[#fafafa]">
                    {lang === 'en'
                      ? 'Clear local app flags'
                      : lang === 'ru'
                      ? 'Очистить локальные флаги'
                      : 'Lokale App-Flags leeren'}
                  </p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                    {lang === 'en'
                      ? 'Clears tour, scratchpad & local cache (keeps login)'
                      : lang === 'ru'
                      ? 'Очистит флаги тура и кэш (вход сохранится)'
                      : 'Löscht Tour-, Schmierzettel- & lokale Flags (Login bleibt)'}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa]">
                  {lang === 'en' ? 'Clear' : lang === 'ru' ? 'Очистить' : 'Leeren'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Legal & Privacy */}
      {onOpenLegal && (
        <div className="space-y-2">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa] px-1">
            {lang === 'en'
              ? 'Legal & Privacy'
              : lang === 'ru'
              ? 'Правовая информация'
              : 'Rechtliches & Datenschutz'}
          </p>
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en'
                    ? 'Terms & Conditions'
                    : lang === 'ru'
                    ? 'Условия использования'
                    : 'Nutzungsbedingungen (AGB)'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Rules of use, AI disclaimer & copyright'
                    : lang === 'ru'
                    ? 'Правила, отказ от ответственности ИИ и права'
                    : 'Nutzungsregeln, KI-Hinweis & Urheberrecht'}
                </p>
              </div>
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en'
                    ? 'Privacy Policy (GDPR)'
                    : lang === 'ru'
                    ? 'Политика конфиденциальности (GDPR)'
                    : 'Datenschutzerklärung (DSGVO)'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Stored data, processors & your rights'
                    : lang === 'ru'
                    ? 'Хранимые данные и твои права'
                    : 'Gespeicherte Daten, Dienste & deine Rechte'}
                </p>
              </div>
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onOpenLegal('imprint')}
              className="w-full px-4 py-3.5 flex items-center justify-between hover:bg-[#18181b] transition-colors cursor-pointer"
            >
              <div className="text-left">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en'
                    ? 'Imprint & Copyright'
                    : lang === 'ru'
                    ? 'Выходные данные и авторские права'
                    : 'Impressum & Copyright'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Open-source license & non-affiliation notice'
                    : lang === 'ru'
                    ? 'Лицензия MIT и уведомление о независимости'
                    : 'MIT-Lizenz & Unabhängigkeitshinweis'}
                </p>
              </div>
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Destructive Actions */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onLogout}
          className="w-full rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#dc2626]/60 hover:bg-[#dc2626]/10 py-3.5 text-[13px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
        >
          {t.setLogout}
        </button>

        {onDeleteAccount && (
          <button
            type="button"
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteError(null);
              setDeleteModalOpen(true);
            }}
            className="w-full rounded-2xl border border-[#dc2626]/25 bg-[#dc2626]/5 hover:border-[#dc2626]/60 hover:bg-[#dc2626]/15 py-3 text-[12.5px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
          >
            {lang === 'en'
              ? 'Delete account permanently'
              : lang === 'ru'
              ? 'Удалить аккаунт навсегда'
              : 'Konto dauerhaft löschen'}
          </button>
        )}
      </div>

      {deleteModalOpen && onDeleteAccount && (() => {
        const expectedWord = lang === 'de' ? 'LÖSCHEN' : 'DELETE';
        const canConfirm = deleteConfirmText.trim().toUpperCase() === expectedWord;
        return (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && !deletingAccount) {
                setDeleteModalOpen(false);
              }
            }}
            className="fixed inset-0 z-[80] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
          >
            <div className="animate-modal-enter w-full max-w-[340px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4">
              <div className="space-y-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#dc2626]">
                  {lang === 'en' ? 'Irreversible Action' : lang === 'ru' ? 'Необратимо' : 'Unwiderruflich'}
                </p>
                <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                  {lang === 'en'
                    ? 'Delete account permanently?'
                    : lang === 'ru'
                    ? 'Удалить аккаунт навсегда?'
                    : 'Konto dauerhaft löschen?'}
                </h4>
                <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">
                  {lang === 'en'
                    ? 'Your account, email, progress, XP, streaks, Pi chats, notebooks, and uploaded images will be permanently erased from our database.'
                    : lang === 'ru'
                    ? 'Твой аккаунт, email, прогресс, XP, чаты с Пи, заметки и загруженные фото будут полностью удалены из базы данных.'
                    : 'Dein Konto, deine E-Mail-Adresse, dein Lernfortschritt, XP, Streaks, Pi-Chats, Notizbücher und hochgeladenen Bilder werden vollständig und unwiderruflich aus der Datenbank gelöscht.'}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-[#a1a1aa]">
                  {lang === 'en'
                    ? `Type "${expectedWord}" to confirm:`
                    : lang === 'ru'
                    ? `Введи «${expectedWord}» для подтверждения:`
                    : `Tippe „${expectedWord}“ zur Bestätigung ein:`}
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder={expectedWord}
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2.5 text-[13px] font-mono text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-[#dc2626]/60"
                />
              </div>

              {deleteError && (
                <p className="text-[11.5px] text-[#dc2626] bg-[#dc2626]/10 border border-[#dc2626]/30 rounded-xl px-3 py-2">
                  {deleteError}
                </p>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={!canConfirm || deletingAccount}
                  onClick={async () => {
                    setDeletingAccount(true);
                    setDeleteError(null);
                    try {
                      await onDeleteAccount();
                      setDeleteModalOpen(false);
                    } catch (err) {
                      setDeleteError(
                        err instanceof Error
                          ? err.message
                          : 'Konto konnte nicht gelöscht werden.'
                      );
                    } finally {
                      setDeletingAccount(false);
                    }
                  }}
                  className="w-full rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] disabled:opacity-40 disabled:cursor-not-allowed text-[#fafafa] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  {deletingAccount
                    ? lang === 'en'
                      ? 'Deleting...'
                      : lang === 'ru'
                      ? 'Удаление...'
                      : 'Wird gelöscht...'
                    : lang === 'en'
                    ? 'Permanently delete account'
                    : lang === 'ru'
                    ? 'Удалить навсегда'
                    : 'Endgültig löschen'}
                </button>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setDeleteModalOpen(false)}
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[#fafafa] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  {t.setCancel}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <p className="text-center font-mono text-[10.5px] text-[#71717a] pb-2">
        Graph.rs(a) · Version 1.2.1
      </p>
      </div>
    </div>
  );
};
