import React, { useEffect, useRef, useState } from 'react';
import { getSchoolConfig, SCHOOL_CONFIGS } from '../lib/curriculum';
import type { OnboardingDraft } from '../types/database';

interface OnboardingFlowProps {
  draft: OnboardingDraft;
  onChangeDraft: (next: OnboardingDraft) => void;
  onBackToWelcome: () => void;
  onComplete: () => void;
}

const OB_GOALS = [
  {
    id: 'exams',
    title: 'Schulaufgaben meistern',
    sub: 'Sicher in die nächste Prüfung',
    icon: (
      <>
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </>
    ),
  },
  {
    id: 'basics',
    title: 'Grundlagen auffrischen',
    sub: 'Terme & Gleichungen verstehen',
    icon: (
      <>
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </>
    ),
  },
  {
    id: 'grades',
    title: 'Bessere Noten erreichen',
    sub: 'Konstant im Unterricht glänzen',
    icon: (
      <>
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
        <polyline points="16 7 22 7 22 13" />
      </>
    ),
  },
  {
    id: 'videos',
    title: 'Mit Videos lernen',
    sub: 'Kompakte Schritt-für-Schritt-Tutorials',
    icon: (
      <>
        <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
        <path d="M22 10v6" />
        <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
      </>
    ),
  },
  {
    id: 'routine',
    title: 'Tägliche Routine aufbauen',
    sub: 'Jeden Tag ein bisschen weiter',
    icon: (
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    ),
  },
];

const OB_MINUTES = [
  { minutes: 5, label: '5 Min. / Tag', tag: 'Locker' },
  { minutes: 10, label: '10 Min. / Tag', tag: 'Entspannt' },
  { minutes: 15, label: '15 Min. / Tag', tag: 'Empfohlen' },
  { minutes: 20, label: '20 Min. / Tag', tag: 'Fokussiert' },
  { minutes: 30, label: '30 Min. / Tag', tag: 'Ambitioniert' },
  { minutes: 45, label: '45 Min. / Tag', tag: 'Intensiv' },
];

const WHEEL_H = 40;

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  draft,
  onChangeDraft,
  onBackToWelcome,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const wheelRef = useRef<HTMLDivElement>(null);
  const isProgrammaticScrollRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);
  const programTimerRef = useRef<number | null>(null);

  const schoolConfig = getSchoolConfig(draft.schoolType);
  const grades = schoolConfig.grades;
  const gradeIdx = Math.max(0, grades.indexOf(draft.gradeLevel));

  const minuteIdx = Math.max(
    0,
    OB_MINUTES.findIndex((m) => m.minutes === draft.dailyMinutes)
  );
  const activeMinute = OB_MINUTES[minuteIdx] || OB_MINUTES[2];

  useEffect(() => {
    if (step === 3 && wheelRef.current) {
      isProgrammaticScrollRef.current = true;
      wheelRef.current.scrollTop = gradeIdx * WHEEL_H;
      if (programTimerRef.current) window.clearTimeout(programTimerRef.current);
      programTimerRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 120);
    }
    // Only snap wheel on entering step 3 or changing schoolType (not on every scroll tick)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, draft.schoolType]);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
      if (programTimerRef.current) window.clearTimeout(programTimerRef.current);
    };
  }, []);

  const toggleGoal = (goalId: string) => {
    const exists = draft.goals.includes(goalId);
    const nextGoals = exists
      ? draft.goals.filter((g) => g !== goalId)
      : [...draft.goals, goalId];
    onChangeDraft({ ...draft, goals: nextGoals.length > 0 ? nextGoals : [goalId] });
  };

  const handleSelectSchool = (schoolId: string) => {
    const cfg = getSchoolConfig(schoolId);
    const nextBranch = cfg.branches[0].id;
    const nextGrade = cfg.grades.includes(draft.gradeLevel)
      ? draft.gradeLevel
      : cfg.defaultGrade;
    onChangeDraft({
      ...draft,
      schoolType: cfg.id,
      branch: nextBranch,
      gradeLevel: nextGrade,
    });
  };

  const handleBack = () => {
    if (step === 1) onBackToWelcome();
    else setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
  };

  const handleWheelScroll = () => {
    if (isProgrammaticScrollRef.current || !wheelRef.current) return;
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      if (!wheelRef.current || isProgrammaticScrollRef.current) return;
      const idx = Math.max(
        0,
        Math.min(grades.length - 1, Math.round(wheelRef.current.scrollTop / WHEEL_H))
      );
      if (grades[idx] && grades[idx] !== draft.gradeLevel) {
        onChangeDraft({ ...draft, gradeLevel: grades[idx] });
      }
    }, 90);
  };

  return (
    <div className="flex-1 flex flex-col justify-between px-5 pt-4 pb-8 overflow-hidden bg-[#09090b]">
      {/* Top Navigation + Segmented Progress Bar */}
      <div className="space-y-3 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Zurück"
            className="w-9 h-9 -ml-1.5 rounded-full hover:bg-[#18181b] flex items-center justify-center text-[#fafafa] transition-colors cursor-pointer"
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
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          {(step === 3 || step === 4) && (
            <span className="rounded-lg border border-[#27272a] bg-[#18181b] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#e4e4e7]">
              {step === 3 ? 'Dein Lehrplan' : 'Dein Ziel'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-1 rounded-full bg-[#27272a] overflow-hidden">
              <div
                className="h-full bg-[#fafafa] rounded-full transition-all duration-300"
                style={{ width: n <= step ? '100%' : '0%' }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* STEP 1: Multi-Select Goals */}
      {step === 1 && (
        <div className="flex-1 flex flex-col justify-between pt-5 overflow-hidden">
          <div className="space-y-4 overflow-y-auto no-scrollbar pb-3">
            <div>
              <h2 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-[1.2]">
                Bevor wir starten –
                <br />
                Was ist dein Ziel?
              </h2>
              <p className="text-[13px] text-[#a1a1aa] mt-1.5">Mehrfachauswahl möglich</p>
            </div>

            <div className="space-y-2.5">
              {OB_GOALS.map((g) => {
                const isSel = draft.goals.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGoal(g.id)}
                    className={
                      isSel
                        ? 'w-full rounded-[24px] border border-[#fafafa] bg-[#1c1c21] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer'
                        : 'w-full rounded-[24px] border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-all cursor-pointer'
                    }
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#1e1e22] border border-[#27272a] flex items-center justify-center shrink-0 text-[#fafafa]">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          {g.icon}
                        </svg>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#fafafa] leading-snug truncate">
                          {g.title}
                        </p>
                        <p className="text-[11.5px] text-[#a1a1aa] truncate mt-0.5">{g.sub}</p>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center ${
                        isSel ? 'bg-[#fafafa] text-[#09090b]' : 'border border-[#52525b]'
                      }`}
                    >
                      {isSel && (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="keep-dark-btn shrink-0 w-full rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#09090b] py-3.5 text-[14px] font-semibold transition-colors cursor-pointer"
          >
            Weiter
          </button>
        </div>
      )}

      {/* STEP 2: 2x Faster Comparison Graph */}
      {step === 2 && (
        <div className="flex-1 flex flex-col justify-between pt-6">
          <div className="my-auto space-y-6">
            <div className="relative w-full h-[180px] flex items-center justify-center">
              <svg viewBox="0 0 350 180" className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="obGraphGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fafafa" stopOpacity="0.14" />
                    <stop offset="100%" stopColor="#fafafa" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line x1="0" y1="145" x2="350" y2="145" stroke="#27272a" strokeWidth="1" />
                <path
                  d="M 10 145 C 110 145, 145 54, 240 48 L 350 40 L 350 145 Z"
                  fill="url(#obGraphGlow)"
                />
                <path
                  d="M 10 145 C 130 145, 180 112, 245 108 L 350 106"
                  fill="none"
                  stroke="#52525b"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M 10 145 C 110 145, 145 54, 240 48 L 350 40"
                  fill="none"
                  stroke="#fafafa"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="26" cy="145" r="10" fill="#fafafa" opacity="0.16" />
                <circle cx="26" cy="145" r="4.5" fill="#fafafa" />
              </svg>

              <div className="keep-dark-btn absolute right-2 top-[31px] rounded-full bg-[#fafafa] text-[#09090b] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.08em] shadow-lg">
                Mit Graph.rs
              </div>
              <div className="absolute right-2 top-[94px] rounded-full border border-[#3f3f46] bg-[#18181b] text-[#a1a1aa] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em]">
                Ohne Graph.rs
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-[26px] font-bold tracking-tight text-[#fafafa] leading-[1.18]">
                Du erreichst dein Ziel{' '}
                <span className="underline decoration-[#fafafa]/40 underline-offset-4">
                  2× schneller
                </span>
              </h2>
              <p className="text-[13.5px] text-[#a1a1aa] leading-relaxed">
                Ein auf dich abgestimmter Lernpfad nach dem offiziellen Lehrplan bringt dich doppelt
                so sicher ans Ziel wie klassisches Auswendiglernen.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[12px] text-[#a1a1aa]">
              <span className="w-4 h-4 rounded-full bg-[#fafafa] text-[#09090b] flex items-center justify-center shrink-0">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="10"
                  height="10"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <span>Strukturiert nach dem offiziellen LehrplanPLUS</span>
            </div>

            <button
              type="button"
              onClick={() => setStep(3)}
              className="keep-dark-btn w-full rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#09090b] py-3.5 text-[14px] font-semibold transition-colors cursor-pointer"
            >
              Verstanden!
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Schulform, Zweig & Klassenstufe */}
      {step === 3 && (
        <div className="flex-1 flex flex-col justify-between pt-4 overflow-hidden">
          <div className="space-y-4 overflow-y-auto no-scrollbar pb-3">
            <div>
              <h2 className="text-[22px] font-bold tracking-tight text-[#fafafa] leading-[1.2]">
                Schulform, Zweig &amp; Klasse
              </h2>
              <p className="text-[12.5px] text-[#a1a1aa] mt-1 leading-relaxed">
                Deine Übungen und Lektionen werden exakt nach deinem offiziellen Lehrplan aus dem
                Backend geladen.
              </p>
            </div>

            {/* Schulform */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                Schulform
              </p>
              <div className="grid grid-cols-2 gap-2">
                {SCHOOL_CONFIGS.map((s) => {
                  const isSel = draft.schoolType === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleSelectSchool(s.id)}
                      className={
                        isSel
                          ? 'keep-dark-btn rounded-xl border border-[#fafafa] bg-[#fafafa] text-[#09090b] px-3 py-2.5 text-[12.5px] font-semibold transition-all cursor-pointer'
                          : 'rounded-xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] text-[#e4e4e7] px-3 py-2.5 text-[12.5px] font-medium transition-all cursor-pointer'
                      }
                    >
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Zweig */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                Zweig / Richtung
              </p>
              <div className="space-y-2">
                {schoolConfig.branches.map((b) => {
                  const isSel = draft.branch === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onChangeDraft({ ...draft, branch: b.id })}
                      className={
                        isSel
                          ? 'w-full rounded-2xl border border-[#fafafa] bg-[#1c1c21] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-all cursor-pointer'
                          : 'w-full rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-all cursor-pointer'
                      }
                    >
                      <span className="text-[12.5px] font-medium text-[#fafafa] truncate">
                        {b.label}
                      </span>
                      <span
                        className={`w-4 h-4 rounded-full shrink-0 flex items-center justify-center ${
                          isSel ? 'bg-[#fafafa] text-[#09090b]' : 'border border-[#52525b]'
                        }`}
                      >
                        {isSel && (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="10"
                            height="10"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Klassenstufe Apple-Style Wheel Picker */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                Klassenstufe
              </p>
              <div className="relative h-[156px] w-full overflow-hidden rounded-2xl border border-[#27272a] bg-[#141416]">
                <div className="wheel-highlight pointer-events-none absolute left-2.5 right-2.5 top-1/2 -translate-y-1/2 h-[40px] rounded-xl bg-[#27272a]/70 border border-[#3f3f46] z-0" />
                <div className="wheel-fade-top pointer-events-none absolute top-0 left-0 right-0 h-14 bg-gradient-to-b from-[#141416] via-[#141416]/85 to-transparent z-20" />
                <div className="wheel-fade-bottom pointer-events-none absolute bottom-0 left-0 right-0 h-14 bg-gradient-to-t from-[#141416] via-[#141416]/85 to-transparent z-20" />
                <div
                  ref={wheelRef}
                  onScroll={handleWheelScroll}
                  className="relative z-10 h-full overflow-y-auto no-scrollbar snap-y snap-mandatory py-[58px]"
                >
                  {grades.map((label, i) => {
                    const dist = Math.abs(i - gradeIdx);
                    const cls =
                      dist === 0
                        ? 'text-[16px] font-bold text-[#fafafa]'
                        : dist === 1
                        ? 'text-[13.5px] font-medium text-[#71717a]'
                        : 'text-[12px] font-normal text-[#3f3f46]';
                    return (
                      <div
                        key={label}
                        onClick={() => {
                          isProgrammaticScrollRef.current = true;
                          if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
                          if (programTimerRef.current) window.clearTimeout(programTimerRef.current);
                          onChangeDraft({ ...draft, gradeLevel: label });
                          wheelRef.current?.scrollTo({ top: i * WHEEL_H, behavior: 'smooth' });
                          programTimerRef.current = window.setTimeout(() => {
                            isProgrammaticScrollRef.current = false;
                          }, 350);
                        }}
                        className={`h-[40px] snap-center flex items-center justify-center transition-all cursor-pointer ${cls}`}
                      >
                        {label}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStep(4)}
            className="keep-dark-btn shrink-0 w-full rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#09090b] py-3.5 text-[14px] font-semibold transition-colors cursor-pointer"
          >
            Weiter
          </button>
        </div>
      )}

      {/* STEP 4: Daily Learning Time Slider + Reminder Toggle */}
      {step === 4 && (
        <div className="flex-1 flex flex-col justify-between pt-5">
          <div>
            <h2 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-[1.2]">
              Wie viel möchtest du lernen?
            </h2>
            <p className="text-[13px] text-[#a1a1aa] mt-2 leading-relaxed">
              Dein tägliches Ziel bestimmt den Rhythmus deiner Lektionen und hilft dir, deine
              Lernserie konstant zu halten.
            </p>
          </div>

          <div className="space-y-8 my-auto">
            <div className="rounded-2xl border border-[#27272a] bg-[#141416] px-4 py-3.5 flex items-center justify-between gap-4">
              <p className="text-[13px] font-medium text-[#e4e4e7] leading-snug">
                Möchtest du täglich an dein Lernziel erinnert werden?
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={draft.dailyReminder}
                onClick={() =>
                  onChangeDraft({ ...draft, dailyReminder: !draft.dailyReminder })
                }
                className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer shrink-0 ${
                  draft.dailyReminder ? 'bg-[#fafafa]' : 'bg-[#27272a]'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-5 h-5 rounded-full transition-all ${
                    draft.dailyReminder ? 'right-0.5 bg-[#09090b]' : 'left-0.5 bg-[#a1a1aa]'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <p className="text-[26px] font-bold tracking-tight text-[#fafafa]">
                  {activeMinute.label}
                </p>
                <span className="font-mono text-[11px] text-[#a1a1aa]">{activeMinute.tag}</span>
              </div>

              <div className="relative h-6 flex items-center">
                <div className="pointer-events-none absolute left-0 right-0 h-1.5 rounded-full bg-[#27272a] overflow-hidden">
                  <div
                    className="h-full bg-[#fafafa] rounded-full transition-all"
                    style={{ width: `${(minuteIdx / (OB_MINUTES.length - 1)) * 100}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={OB_MINUTES.length - 1}
                  step={1}
                  value={minuteIdx}
                  onChange={(e) =>
                    onChangeDraft({
                      ...draft,
                      dailyMinutes: OB_MINUTES[Number(e.target.value)].minutes,
                    })
                  }
                  aria-label="Tägliche Lernzeit"
                  className="ob-range-slider relative z-10 w-full h-6 m-0"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="keep-dark-btn w-full rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#09090b] py-3.5 text-[14px] font-semibold transition-colors cursor-pointer"
          >
            Konto erstellen
          </button>
        </div>
      )}
    </div>
  );
};
