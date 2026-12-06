import React, { useEffect, useState } from 'react';
import { signInWithEmail, signUpWithOnboarding } from '../lib/api';
import type { OnboardingDraft } from '../types/database';

interface AuthModalProps {
  open: boolean;
  mode: 'login' | 'signup';
  onboardingDraft: OnboardingDraft;
  onModeChange: (mode: 'login' | 'signup') => void;
  onSwitchToOnboarding?: () => void;
  onClose: () => void;
  onSuccess: (userId: string, isSignup: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  mode,
  onboardingDraft,
  onModeChange,
  onSwitchToOnboarding,
  onClose,
  onSuccess,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setFullName('');
      setEmail('');
      setPassword('');
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    setError(null);
  }, [mode]);

  if (!open) return null;

  const isSignup = mode === 'signup';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSignup && fullName.trim().length < 2) {
      setError('Bitte gib deinen Namen ein.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein.');
      return;
    }
    if (password.length < 6) {
      setError('Das Passwort muss mindestens 6 Zeichen lang sein.');
      return;
    }

    setSubmitting(true);
    try {
      if (isSignup) {
        const res = await signUpWithOnboarding({
          email,
          password,
          fullName,
          onboarding: onboardingDraft,
        });
        onSuccess(res.userId, true);
      } else {
        const res = await signInWithEmail(email, password);
        onSuccess(res.userId, false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ein Fehler ist aufgetreten.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="absolute inset-0 z-50 bg-[#09090b]/85 backdrop-blur-sm flex items-end justify-center p-4 pb-8"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full rounded-[26px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[20px] font-bold tracking-tight text-[#fafafa]">
              {isSignup ? 'Konto erstellen' : 'Willkommen zurück'}
            </h3>
            <p className="text-[12.5px] text-[#a1a1aa] mt-1">
              {isSignup
                ? 'Starte kostenlos mit deinem persönlichen Mathe-Lernpfad.'
                : 'Melde dich mit deinem Graph.rs-Konto an.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Schließen"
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

        <div className="space-y-3">
          {isSignup && (
            <div className="space-y-1">
              <label
                htmlFor="authNameInput"
                className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
              >
                Name
              </label>
              <input
                id="authNameInput"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dein Name"
                autoComplete="name"
                className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#52525b]"
              />
            </div>
          )}

          <div className="space-y-1">
            <label
              htmlFor="authEmailInput"
              className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
            >
              E-Mail
            </label>
            <input
              id="authEmailInput"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@schule.de"
              autoComplete="email"
              className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#52525b]"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="authPassInput"
              className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
            >
              Passwort
            </label>
            <input
              id="authPassInput"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#52525b]"
            />
          </div>
        </div>

        {error && (
          <p className="text-[11.5px] text-[#dc2626] bg-[#dc2626]/10 border border-[#dc2626]/30 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-60 text-[#18181b] py-3 text-[13px] font-semibold transition-colors cursor-pointer"
        >
          {submitting
            ? isSignup
              ? 'Konto wird erstellt...'
              : 'Anmelden...'
            : isSignup
            ? 'Kostenlos registrieren'
            : 'Anmelden'}
        </button>

        <p className="text-center text-[11.5px] text-[#a1a1aa]">
          <span>{isSignup ? 'Schon ein Konto?' : 'Noch kein Konto?'}</span>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              setError(null);
              if (!isSignup && onSwitchToOnboarding) {
                onSwitchToOnboarding();
              } else {
                onModeChange(isSignup ? 'login' : 'signup');
              }
            }}
            className="text-[#fafafa] font-semibold hover:underline ml-1 cursor-pointer"
          >
            {isSignup ? 'Anmelden' : 'Registrieren'}
          </button>
        </p>
      </form>
    </div>
  );
};
