import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  requestPasswordReset,
  resendConfirmationEmail,
  signInWithEmail,
  signUpWithOnboarding,
  tryCompleteConfirmedLogin,
  updateUserPassword,
} from '../lib/api';
import type { OnboardingDraft } from '../types/database';

export type AuthModalMode = 'login' | 'signup' | 'forgot' | 'reset';

interface AuthModalProps {
  open: boolean;
  mode: AuthModalMode;
  onboardingDraft: OnboardingDraft;
  onModeChange: (mode: AuthModalMode) => void;
  onSwitchToOnboarding?: () => void;
  onClose: () => void;
  onSuccess: (userId: string, isSignup: boolean) => void;
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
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
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </svg>
  ) : (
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
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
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
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);

  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [checkingConfirm, setCheckingConfirm] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setFullName('');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setError(null);
      setInfoMsg(null);
      setSubmitting(false);
      setOauthLoading(false);
      setAwaitingConfirmation(false);
      setResetEmailSent(false);
      setCheckingConfirm(false);
      setResendCooldown(0);
      completedRef.current = false;
    }
  }, [open]);

  useEffect(() => {
    setError(null);
    setInfoMsg(null);
    setShowPassword(false);
    setShowConfirmPassword(false);
    if (mode !== 'forgot') {
      setResetEmailSent(false);
    }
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
  const isForgot = mode === 'forgot';
  const isReset = mode === 'reset';

  const handleResendReset = async () => {
    if (resendCooldown > 0 || !email.trim()) return;
    setError(null);
    setInfoMsg(null);
    try {
      await requestPasswordReset(email);
      setResendCooldown(30);
      setInfoMsg('Link zum Zurücksetzen wurde erneut gesendet.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-Mail konnte nicht gesendet werden.');
    }
  };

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

  const handleGoogleSignIn = () => {
    if (submitting || oauthLoading) return;
    setError(null);
    setInfoMsg(null);
    setOauthLoading(true);
    window.setTimeout(() => {
      setOauthLoading(false);
      setError(
        'Die Anmeldung über Google ist derzeit aufgrund einer ausstehenden Google-Verifizierung vorübergehend nicht verfügbar. Bitte nutze stattdessen die Anmeldung mit E-Mail und Passwort.'
      );
    }, 350);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (isForgot) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setError('Bitte gib eine gültige E-Mail-Adresse ein.');
        return;
      }
      setSubmitting(true);
      try {
        await requestPasswordReset(email);
        setResetEmailSent(true);
        setResendCooldown(30);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'E-Mail konnte nicht gesendet werden.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isReset) {
      if (password.length < 6) {
        setError('Das neue Passwort muss mindestens 6 Zeichen lang sein.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Die Passwörter stimmen nicht überein.');
        return;
      }
      setSubmitting(true);
      try {
        const uid = await updateUserPassword(password);
        try {
          if (window.location.hash.includes('type=recovery')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        } catch {
          // ignore
        }
        completedRef.current = true;
        onSuccess(uid, false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Passwort konnte nicht geändert werden.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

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
      ) : isForgot && resetEmailSent ? (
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
              Reset-Link gesendet
            </h3>
            <p className="text-[13px] text-[#a1a1aa] leading-relaxed">
              Wir haben dir einen Link zum Zurücksetzen deines Passworts an{' '}
              <span className="font-semibold text-[#fafafa] break-all">{email.trim()}</span>{' '}
              gesendet. Öffne dein Postfach (auch Spam) und klicke auf den Link.
            </p>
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
              disabled={resendCooldown > 0}
              onClick={() => void handleResendReset()}
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] disabled:opacity-50 text-[#e4e4e7] py-2.5 text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              {resendCooldown > 0
                ? `Erneut senden in ${resendCooldown}s`
                : 'Reset-Link erneut senden'}
            </button>
            <button
              type="button"
              onClick={() => {
                setResetEmailSent(false);
                onModeChange('login');
              }}
              className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-3 text-[13px] font-semibold transition-colors cursor-pointer"
            >
              Zurück zur Anmeldung
            </button>
          </div>
        </div>
      ) : isForgot ? (
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-[400px] rounded-[26px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[20px] font-bold tracking-tight text-[#fafafa]">
                Passwort vergessen?
              </h3>
              <p className="text-[12.5px] text-[#a1a1aa] mt-1">
                Gib deine E-Mail-Adresse ein — wir senden dir einen Link zum Zurücksetzen.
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

          <div className="space-y-1">
            <label
              htmlFor="authForgotEmailInput"
              className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
            >
              E-Mail
            </label>
            <input
              id="authForgotEmailInput"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@schule.de"
              autoComplete="email"
              autoFocus
              className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#52525b]"
            />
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
            {submitting ? 'Link wird gesendet...' : 'Reset-Link senden'}
          </button>

          <p className="text-center text-[11.5px] text-[#a1a1aa]">
            <button
              type="button"
              disabled={submitting}
              onClick={() => onModeChange('login')}
              className="text-[#fafafa] font-semibold hover:underline cursor-pointer"
            >
              Zurück zur Anmeldung
            </button>
          </p>
        </form>
      ) : isReset ? (
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-[400px] rounded-[26px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[20px] font-bold tracking-tight text-[#fafafa]">
                Neues Passwort setzen
              </h3>
              <p className="text-[12.5px] text-[#a1a1aa] mt-1">
                Wähle ein neues Passwort mit mindestens 6 Zeichen.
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
            <div className="space-y-1">
              <label
                htmlFor="authNewPassInput"
                className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
              >
                Neues Passwort
              </label>
              <div className="relative">
                <input
                  id="authNewPassInput"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  autoFocus
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] pl-3.5 pr-10 py-2.5 text-[13px] text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#52525b]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Passwort verstecken' : 'Passwort anzeigen'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer"
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="authConfirmPassInput"
                className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
              >
                Passwort bestätigen
              </label>
              <div className="relative">
                <input
                  id="authConfirmPassInput"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] pl-3.5 pr-10 py-2.5 text-[13px] text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#52525b]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? 'Passwort verstecken' : 'Passwort anzeigen'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer"
                >
                  <EyeIcon visible={showConfirmPassword} />
                </button>
              </div>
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
            {submitting ? 'Speichere...' : 'Passwort speichern'}
          </button>
        </form>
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
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="authPassInput"
                  className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
                >
                  Passwort
                </label>
                {!isSignup && (
                  <button
                    type="button"
                    disabled={submitting || oauthLoading}
                    onClick={() => onModeChange('forgot')}
                    className="text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                  >
                    Passwort vergessen?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="authPassInput"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  className="w-full rounded-xl border border-[#27272a] bg-[#0e0e10] pl-3.5 pr-10 py-2.5 text-[13px] text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#52525b]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Passwort verstecken' : 'Passwort anzeigen'}
                  title={showPassword ? 'Passwort verstecken' : 'Passwort anzeigen'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer"
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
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
