import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  resendConfirmationEmail,
  signInWithEmail,
  signInWithGoogleOAuth,
  signUpWithOnboarding,
  tryCompleteConfirmedLogin,
} from '../lib/api';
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
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);

  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [checkingConfirm, setCheckingConfirm] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setFullName('');
      setEmail('');
      setPassword('');
      setError(null);
      setInfoMsg(null);
      setSubmitting(false);
      setOauthLoading(false);
      setAwaitingConfirmation(false);
      setCheckingConfirm(false);
      setResendCooldown(0);
      completedRef.current = false;
    }
  }, [open]);

  useEffect(() => {
    setError(null);
    setInfoMsg(null);
  }, [mode]);

  // Cooldown timer for "E-Mail erneut senden"
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [resendCooldown]);

  const checkConfirmedNow = useCallback(
    async (manual = false) => {
      if (completedRef.current || !email.trim() || !password) return;
      if (manual) {
        setCheckingConfirm(true);
        setError(null);
      }
      try {
        const res = await tryCompleteConfirmedLogin(email, password);
        if (res && !completedRef.current) {
          completedRef.current = true;
          onSuccess(res.userId, mode === 'signup');
        } else if (manual) {
          setInfoMsg('Noch nicht bestätigt — bitte klicke zuerst auf den Link in deiner E-Mail.');
        }
      } finally {
        if (manual) setCheckingConfirm(false);
      }
    },
    [email, password, mode, onSuccess]
  );

  // Automatic polling + focus/visibility check while waiting for email confirmation
  useEffect(() => {
    if (!open || !awaitingConfirmation) return;

    const intervalId = window.setInterval(() => {
      void checkConfirmedNow(false);
    }, 3500);

    const onFocus = () => {
      void checkConfirmedNow(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkConfirmedNow(false);
      }
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [open, awaitingConfirmation, checkConfirmedNow]);

  if (!open) return null;

  const isSignup = mode === 'signup';

  const handleResend = async () => {
    if (resendCooldown > 0 || !email.trim()) return;
    setError(null);
    setInfoMsg(null);
    try {
      await resendConfirmationEmail(email);
      setResendCooldown(30);
      setInfoMsg('Bestätigungslink wurde erneut gesendet.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-Mail konnte nicht gesendet werden.');
    }
  };

  const handleGoogleSignIn = async () => {
    if (submitting || oauthLoading) return;
    setError(null);
    setInfoMsg(null);
    setOauthLoading(true);
    try {
      await signInWithGoogleOAuth({
        onboarding: isSignup ? onboardingDraft : null,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Google-Anmeldung konnte nicht gestartet werden.'
      );
      setOauthLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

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
        if (res.needsEmailConfirmation) {
          setAwaitingConfirmation(true);
          setResendCooldown(30);
        } else {
          completedRef.current = true;
          onSuccess(res.userId, true);
        }
      } else {
        const res = await signInWithEmail(email, password);
        completedRef.current = true;
        onSuccess(res.userId, false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ein Fehler ist aufgetreten.';
      if (msg.toLowerCase().includes('bestätige zuerst deine e-mail')) {
        setAwaitingConfirmation(true);
        setInfoMsg('Deine E-Mail ist noch nicht bestätigt. Klicke einfach auf den Link in deinem Postfach.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting && !oauthLoading) onClose();
      }}
      className="animate-modal-enter absolute inset-0 z-50 bg-[#09090b]/85 backdrop-blur-sm flex items-end justify-center p-4 pb-8"
    >
      {awaitingConfirmation ? (
        <div className="w-full max-w-[400px] rounded-[26px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="w-11 h-11 rounded-2xl border border-[#27272a] bg-[#09090b] flex items-center justify-center text-[#fafafa]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </div>
            <button
              type="button"
              onClick={onClose}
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

          <div className="space-y-1.5">
            <h3 className="text-[20px] font-bold tracking-tight text-[#fafafa]">
              E-Mail bestätigen
            </h3>
            <p className="text-[13px] text-[#a1a1aa] leading-relaxed">
              Wir haben einen Bestätigungslink an{' '}
              <span className="font-semibold text-[#fafafa] break-all">{email.trim()}</span>{' '}
              gesendet. Öffne dein Postfach (auch Spam) und klicke auf den Link.
            </p>
          </div>

          {/* Live waiting status indicator */}
          <div className="rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#fafafa] opacity-60" />
              <span className="status-dot-accent relative inline-flex rounded-full h-2.5 w-2.5 bg-[#fafafa]" />
            </span>
            <span className="text-[12px] text-[#e4e4e7]">
              Warte auf Bestätigung — du wirst automatisch eingeloggt...
            </span>
          </div>

          {infoMsg && (
            <p className="text-[11.5px] text-[#e4e4e7] bg-[#18181b] border border-[#27272a] rounded-xl px-3 py-2">
              {infoMsg}
            </p>
          )}

          {error && (
            <p className="text-[11.5px] text-[#dc2626] bg-[#dc2626]/10 border border-[#dc2626]/30 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="space-y-2">
            <button
              type="button"
              disabled={checkingConfirm}
              onClick={() => void checkConfirmedNow(true)}
              className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-60 text-[#18181b] py-3 text-[13px] font-semibold transition-colors cursor-pointer"
            >
              {checkingConfirm ? 'Prüfe Bestätigung...' : 'Ich habe bestätigt'}
            </button>

            <button
              type="button"
              disabled={resendCooldown > 0}
              onClick={handleResend}
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] disabled:opacity-50 text-[#e4e4e7] py-2.5 text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              {resendCooldown > 0
                ? `Erneut senden in ${resendCooldown}s`
                : 'Bestätigungslink erneut senden'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setAwaitingConfirmation(false);
              setError(null);
              setInfoMsg(null);
            }}
            className="w-full text-center text-[11.5px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
          >
            Andere E-Mail-Adresse verwenden
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-[400px] rounded-[26px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4"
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
              disabled={submitting || oauthLoading}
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
            <button
              type="button"
              disabled={submitting || oauthLoading}
              onClick={() => void handleGoogleSignIn()}
              className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] disabled:opacity-60 px-4 py-2.5 text-[13px] font-semibold text-[#fafafa] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.23 1.16-3.26 0-6.02-2.2-7-5.16H1.01v3.14C3.05 21.18 7.21 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5 13.99c-.25-.73-.39-1.52-.39-2.33s.14-1.6.39-2.33V6.19H1.01A11.99 11.99 0 0 0 0 11.66c0 1.93.46 3.76 1.01 5.47L5 13.99Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.82 1.01 6.89L5 10.03c.98-2.96 3.74-5.28 7-5.28Z"
                />
              </svg>
              <span>
                {oauthLoading
                  ? 'Weiterleitung zu Google...'
                  : isSignup
                  ? 'Mit Google fortfahren'
                  : 'Mit Google anmelden'}
              </span>
            </button>

            <div className="flex items-center gap-3 py-0.5">
              <div className="h-px flex-1 bg-[#27272a]" />
              <span className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-[#71717a]">
                oder
              </span>
              <div className="h-px flex-1 bg-[#27272a]" />
            </div>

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
            disabled={submitting || oauthLoading}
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
              disabled={submitting || oauthLoading}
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
      )}
    </div>
  );
};
