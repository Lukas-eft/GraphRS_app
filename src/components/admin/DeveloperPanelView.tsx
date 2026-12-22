import React, { useState } from 'react';
import { useI18n } from '../../lib/i18n';
import type { Course, Profile } from '../../types/database';

interface DeveloperPanelViewProps {
  profile: Profile;
  activeCourse: Course | null;
  completedLessonsCount: number;
  totalLessonsCount: number;
  deviceSimulatorEnabled?: boolean;
  onToggleDeviceSimulator?: () => void;
  onBack: () => void;
  onReplayTour: () => void;
  onResetOnboarding: () => Promise<void>;
  onResetDisclaimer: () => void;
  onResetLessons: (resetStats: boolean) => Promise<void>;
  onUnlockActiveCourse: () => Promise<void>;
  onSetOwnStats: (params: { totalXp?: number | null; streakDays?: number | null }) => Promise<void>;
  onClearLocalFlags: () => void;
  onShowToast: (msg: string) => void;
}

export const DeveloperPanelView: React.FC<DeveloperPanelViewProps> = ({
  profile,
  activeCourse,
  completedLessonsCount,
  totalLessonsCount,
  deviceSimulatorEnabled = false,
  onToggleDeviceSimulator,
  onBack,
  onReplayTour,
  onResetOnboarding,
  onResetDisclaimer,
  onResetLessons,
  onUnlockActiveCourse,
  onSetOwnStats,
  onClearLocalFlags,
  onShowToast,
}) => {
  const { lang } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState<'lessons' | 'stats' | 'unlock' | null>(null);
  const [xpInput, setXpInput] = useState(String(profile.total_xp ?? 0));
  const [streakInput, setStreakInput] = useState(String(profile.streak_days ?? 0));

  const activeRoles: string[] = [];
  if (profile.is_admin) activeRoles.push('Admin');
  if (profile.is_developer) activeRoles.push('Developer');
  if (profile.is_teacher) activeRoles.push('Teacher');
  if (activeRoles.length === 0) activeRoles.push('Student');

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  const handleCopyDebug = async () => {
    const payload = {
      appVersion: '1.2.1',
      userId: profile.id,
      username: profile.username,
      roles: activeRoles,
      activeCourseId: activeCourse?.id ?? profile.active_course_id,
      completedLessonsCount,
      totalLessonsCount,
      totalXp: profile.total_xp,
      streakDays: profile.streak_days,
      theme: profile.theme,
      lang,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      onShowToast(lang === 'en' ? 'Debug info copied.' : 'Debug-Infos kopiert.');
    } catch {
      onShowToast(lang === 'en' ? 'Clipboard unavailable.' : 'Zwischenablage nicht verfügbar.');
    }
  };

  return (
    <div className="animate-view-enter flex-1 flex flex-col min-h-0 overflow-hidden bg-[#09090b]">
      {/* Header */}
      <div className="shrink-0 px-5 pt-4 pb-3.5 border-b border-[#27272a] bg-[#09090b] space-y-2.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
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
          <span>{lang === 'en' ? 'Back to Settings' : 'Zurück zu Einstellungen'}</span>
        </button>

        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-tight">
            Developer Panel
          </h1>
          <p className="text-[12px] text-[#a1a1aa] mt-0.5">
            {lang === 'en'
              ? 'Self-testing tools, state resets & sandbox controls'
              : 'Test-Tools, Selbst-Resets & Sandbox-Steuerung'}
          </p>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 pb-12 space-y-5 max-w-[640px] mx-auto w-full">
        {/* 0. Desktop Device Frame Simulator Toggle */}
        {onToggleDeviceSimulator && (
          <div className="space-y-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa] px-1">
              {lang === 'en' ? 'Layout & Device Preview' : 'Layout & Geräte-Vorschau'}
            </p>
            <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[13.5px] font-semibold text-[#fafafa]">
                  {lang === 'en'
                    ? 'Handy / iPad Simulator Frame'
                    : 'Handy- / iPad-Vorschaumodus'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5 leading-snug">
                  {lang === 'en'
                    ? 'Show the virtual phone & iPad frame on desktop to test mobile UI layouts.'
                    : 'Zeigt am PC wieder den virtuellen Handy- & iPad-Rahmen zum Testen der mobilen UI.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={deviceSimulatorEnabled}
                onClick={onToggleDeviceSimulator}
                className={`relative shrink-0 w-12 h-7 rounded-full border transition-colors cursor-pointer ${
                  deviceSimulatorEnabled
                    ? 'bg-[#fafafa] border-[#fafafa]'
                    : 'bg-[#27272a] border-[#3f3f46]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full transition-transform duration-200 ${
                    deviceSimulatorEnabled
                      ? 'translate-x-[22px] bg-[#09090b]'
                      : 'translate-x-[3px] bg-[#a1a1aa]'
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {/* 1. UI Flows & Onboarding */}
        <div className="space-y-2">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa] px-1">
            {lang === 'en' ? 'Onboarding & UI Flows' : 'Onboarding & UI-Flows'}
          </p>
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={onReplayTour}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#18181b] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <div className="text-left min-w-0">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en' ? 'Replay home tour' : 'Home-Tour neu starten'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Launches the 7-step coach-mark walkthrough on Home'
                    : 'Startet die 7-Schritte-Tour direkt auf Home'}
                </p>
              </div>
              <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa]">
                {lang === 'en' ? 'Start' : 'Starten'}
              </span>
            </button>

            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void runAction('onboarding', onResetOnboarding)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#18181b] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <div className="text-left min-w-0">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en' ? 'Reset onboarding' : 'Onboarding zurücksetzen'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Sets onboarding_completed = false and opens setup'
                    : 'Setzt onboarding_completed = false und öffnet Setup'}
                </p>
              </div>
              <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] min-w-[52px] flex items-center justify-center">
                {busy === 'onboarding' ? (
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
                ) : (
                  'Reset'
                )}
              </span>
            </button>

            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={onResetDisclaimer}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#18181b] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <div className="text-left min-w-0">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en' ? 'Show welcome disclaimer again' : 'Start-Disclaimer erneut zeigen'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Clears accepted disclaimer flag immediately'
                    : 'Öffnet den Hinweis-Dialog sofort erneut'}
                </p>
              </div>
              <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa]">
                {lang === 'en' ? 'Trigger' : 'Zeigen'}
              </span>
            </button>

            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={onClearLocalFlags}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#18181b] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <div className="text-left min-w-0">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en' ? 'Clear local app cache & flags' : 'Lokalen Cache & Flags leeren'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Clears graphrs_* localStorage keys (keeps session)'
                    : 'Löscht alle graphrs_*-Keys in localStorage (Login bleibt)'}
                </p>
              </div>
              <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa]">
                {lang === 'en' ? 'Clear' : 'Leeren'}
              </span>
            </button>
          </div>
        </div>

        {/* 2. Course & Lesson Progress (Self) */}
        <div className="space-y-2">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa] px-1">
            {lang === 'en' ? 'Progress & Course Testing (Self)' : 'Fortschritt & Kurse testen (Selbst)'}
          </p>
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-hidden">
            {/* Unlock active course */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="text-left min-w-0">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en' ? 'Complete active course' : 'Aktiven Kurs komplett freischalten'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5 truncate">
                  {activeCourse?.title || profile.active_course_id} ({completedLessonsCount}/{totalLessonsCount})
                </p>
              </div>
              {confirmKey === 'unlock' ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmKey(null)}
                    className="rounded-lg border border-[#27272a] bg-[#0e0e10] px-2 py-1 text-[11px] text-[#a1a1aa] cursor-pointer"
                  >
                    ×
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void runAction('unlock', async () => {
                        await onUnlockActiveCourse();
                        setConfirmKey(null);
                      })
                    }
                    className="keep-dark-btn rounded-lg bg-[#fafafa] text-[#18181b] px-2.5 py-1 text-[11px] font-semibold min-w-[68px] flex items-center justify-center cursor-pointer"
                  >
                    {busy === 'unlock' ? (
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-[#18181b]/30 border-t-[#18181b] animate-spin" />
                    ) : lang === 'en' ? (
                      'Confirm'
                    ) : (
                      'Bestätigen'
                    )}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(busy) || !activeCourse}
                  onClick={() => setConfirmKey('unlock')}
                  className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] disabled:opacity-40 cursor-pointer"
                >
                  {lang === 'en' ? 'Unlock all' : 'Alle lösen'}
                </button>
              )}
            </div>

            {/* Reset own lessons */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="text-left min-w-0">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en' ? 'Reset all own lessons' : 'Alle eigenen Lektionen zurücksetzen'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Clears lessons, videos & mistakes (keeps XP & streak)'
                    : 'Setzt Lektionen, Videos & Fehler zurück (XP bleibt)'}
                </p>
              </div>
              {confirmKey === 'lessons' ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmKey(null)}
                    className="rounded-lg border border-[#27272a] bg-[#0e0e10] px-2 py-1 text-[11px] text-[#a1a1aa] cursor-pointer"
                  >
                    ×
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void runAction('lessons', async () => {
                        await onResetLessons(false);
                        setConfirmKey(null);
                      })
                    }
                    className="rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] min-w-[68px] flex items-center justify-center cursor-pointer"
                  >
                    {busy === 'lessons' ? (
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
                    ) : lang === 'en' ? (
                      'Confirm'
                    ) : (
                      'Bestätigen'
                    )}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => setConfirmKey('lessons')}
                  className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:border-[#dc2626]/60 hover:text-[#dc2626] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Reset lessons + XP + streak */}
            <div className="px-4 py-3.5 flex items-center justify-between gap-3">
              <div className="text-left min-w-0">
                <p className="text-[13.5px] font-medium text-[#fafafa]">
                  {lang === 'en' ? 'Full self-reset (XP & streak → 0)' : 'Voller Selbst-Reset (XP & Streak → 0)'}
                </p>
                <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                  {lang === 'en'
                    ? 'Resets all own lessons, mistakes, XP and streak'
                    : 'Setzt Lektionen, Fehler, XP und Streak auf 0'}
                </p>
              </div>
              {confirmKey === 'stats' ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmKey(null)}
                    className="rounded-lg border border-[#27272a] bg-[#0e0e10] px-2 py-1 text-[11px] text-[#a1a1aa] cursor-pointer"
                  >
                    ×
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void runAction('stats', async () => {
                        await onResetLessons(true);
                        setXpInput('0');
                        setStreakInput('0');
                        setConfirmKey(null);
                      })
                    }
                    className="rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] min-w-[68px] flex items-center justify-center cursor-pointer"
                  >
                    {busy === 'stats' ? (
                      <span className="w-3.5 h-3.5 rounded-full border-2 border-[#fafafa]/30 border-t-[#fafafa] animate-spin" />
                    ) : lang === 'en' ? (
                      'Confirm'
                    ) : (
                      'Bestätigen'
                    )}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => setConfirmKey('stats')}
                  className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:border-[#dc2626]/60 hover:text-[#dc2626] px-2.5 py-1 text-[11px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. Stats Sandbox (Self) */}
        <div className="space-y-2">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa] px-1">
            {lang === 'en' ? 'XP & Streak Sandbox (Self)' : 'XP- & Streak-Sandbox (Selbst)'}
          </p>
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#a1a1aa]">XP</label>
                <input
                  type="number"
                  min={0}
                  value={xpInput}
                  onChange={(e) => setXpInput(e.target.value)}
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2 font-mono text-[13px] text-[#fafafa] focus:outline-none focus:border-[#3f3f46]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#a1a1aa]">Streak</label>
                <input
                  type="number"
                  min={0}
                  value={streakInput}
                  onChange={(e) => setStreakInput(e.target.value)}
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2 font-mono text-[13px] text-[#fafafa] focus:outline-none focus:border-[#3f3f46]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { label: '+500 XP', xp: (profile.total_xp || 0) + 500, streak: profile.streak_days },
                { label: '7d Streak', xp: profile.total_xp, streak: 7 },
                { label: '30d Streak', xp: profile.total_xp, streak: 30 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setXpInput(String(preset.xp));
                    setStreakInput(String(preset.streak));
                    void runAction('preset', () =>
                      onSetOwnStats({ totalXp: preset.xp, streakDays: preset.streak })
                    );
                  }}
                  className="rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => {
                const parsedXp = Math.max(0, parseInt(xpInput, 10) || 0);
                const parsedStreak = Math.max(0, parseInt(streakInput, 10) || 0);
                void runAction('apply-stats', () =>
                  onSetOwnStats({ totalXp: parsedXp, streakDays: parsedStreak })
                );
              }}
              className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 text-[12.5px] font-semibold flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy === 'apply-stats' ? (
                <span className="w-4 h-4 rounded-full border-2 border-[#18181b]/30 border-t-[#18181b] animate-spin" />
              ) : lang === 'en' ? (
                'Apply XP & Streak'
              ) : (
                'XP & Streak anwenden'
              )}
            </button>
          </div>
        </div>

        {/* 4. Diagnostics */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              {lang === 'en' ? 'Runtime Diagnostics' : 'Runtime-Diagnose'}
            </p>
            <button
              type="button"
              onClick={() => void handleCopyDebug()}
              className="text-[11px] font-semibold text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
            >
              {lang === 'en' ? 'Copy JSON' : 'JSON kopieren'}
            </button>
          </div>
          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 font-mono text-[11px] text-[#a1a1aa] space-y-1.5">
            <div className="flex justify-between gap-2">
              <span className="text-[#71717a]">roles</span>
              <span className="text-[#fafafa]">{activeRoles.join(', ')}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#71717a]">user_id</span>
              <span className="text-[#fafafa] truncate max-w-[200px]">{profile.id}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#71717a]">active_course</span>
              <span className="text-[#fafafa] truncate max-w-[200px]">
                {activeCourse?.id || profile.active_course_id}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#71717a]">progress</span>
              <span className="text-[#fafafa]">
                {completedLessonsCount}/{totalLessonsCount} · {profile.total_xp} XP · {profile.streak_days}d
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[#71717a]">version</span>
              <span className="text-[#fafafa]">1.2.1 ({profile.theme} · {lang})</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
