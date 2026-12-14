import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  requestPasswordReset,
  resendConfirmationEmail,
  signInWithEmail,
  signUpWithOnboarding,
  tryCompleteConfirmedLogin,
  updateUserPassword,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { OnboardingDraft } from '../types/database';
import type { LegalTab } from './LegalModal';

export type AuthModalMode = 'login' | 'signup' | 'forgot' | 'reset';

interface AuthModalProps {
  open: boolean;
  mode: AuthModalMode;
  onboardingDraft: OnboardingDraft;
  onModeChange: (mode: AuthModalMode) => void;
  onSwitchToOnboarding?: () => void;
  onOpenLegal?: (tab: LegalTab) => void;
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
  onOpenLegal,
  onClose,
  onSuccess,
}) => {
  const { lang, t } = useI18n();
  const [acceptedTerms, setAcceptedTerms] = useState(false);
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
          setInfoMsg(t.authConfirmNotYet);
        }
      } finally {
        if (manual) setCheckingConfirm(false);
      }
    },
    [email, password, mode, onSuccess, t.authConfirmNotYet]
  );

  // Gentle focus/visibility + capped backoff check while waiting for email confirmation (avoids 429 rate limits)
  useEffect(() => {
    if (!open || !awaitingConfirmation) return;

    let autoChecks = 0;
    const MAX_AUTO_CHECKS = 4;
    let lastCheckAt = 0;

    const triggerCheck = () => {
      const now = Date.now();
      if (now - lastCheckAt < 5000) return;
      lastCheckAt = now;
      void checkConfirmedNow(false);
    };

    const intervalId = window.setInterval(() => {
      if (autoChecks >= MAX_AUTO_CHECKS) {
        window.clearInterval(intervalId);
        return;
      }
      autoChecks += 1;
      triggerCheck();
    }, 15000);

    const onFocus = () => {
      triggerCheck();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerCheck();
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
      setInfoMsg(t.authResetSentInfo);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authEmailSendError);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || !email.trim()) return;
    setError(null);
    setInfoMsg(null);
    try {
      await resendConfirmationEmail(email);
      setResendCooldown(30);
      setInfoMsg(t.authConfirmSentInfo);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.authEmailSendError);
    }
  };

  const handleGoogleSignIn = () => {
    if (submitting || oauthLoading) return;
    setError(null);
    setInfoMsg(null);
    setOauthLoading(true);
    window.setTimeout(() => {
      setOauthLoading(false);
      setError(t.authGoogleUnavailable);
    }, 350);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    if (isForgot) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setError(t.authInvalidEmail);
        return;
      }
      setSubmitting(true);
      try {
        await requestPasswordReset(email);
        setResetEmailSent(true);
        setResendCooldown(30);
      } catch (err) {
        setError(err instanceof Error ? err.message : t.authEmailSendError);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isReset) {
      if (password.length < 6) {
        setError(t.authNewPasswordMin);
        return;
      }
      if (password !== confirmPassword) {
        setError(t.authPasswordMismatch);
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
        setError(err instanceof Error ? err.message : t.authPasswordChangeFailed);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (isSignup && fullName.trim().length < 2) {
      setError(t.authNameRequired);
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError(t.authInvalidEmail);
      return;
    }
    if (password.length < 6) {
      setError(t.authPasswordMin);
      return;
    }
    if (isSignup && !acceptedTerms) {
      setError(
        lang === 'en'
          ? 'Please accept the Terms & Conditions and Privacy Policy to register.'
          : lang === 'ru'
          ? 'Пожалуйста, прими условия использования и политику конфиденциальности.'
          : 'Bitte akzeptiere die Nutzungsbedingungen und Datenschutzerklärung.'
      );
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
      const msg = err instanceof Error ? err.message : t.authGenericError;
      const lower = msg.toLowerCase();
      if (
        lower.includes('bestätige zuerst') ||
        lower.includes('confirm your email') ||
        lower.includes('подтверди свой email')
      ) {
        setAwaitingConfirmation(true);
        setInfoMsg(t.authEmailUnconfirmedBanner);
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
            <h3 className="text-[20px] font-bold tracking-tight text-[#fafafa]">
              {t.authConfirmTitle}
            </h3>
            <p className="text-[13px] text-[#a1a1aa] leading-relaxed">
              {t.authConfirmBodyPrefix}{' '}
              <span className="font-semibold text-[#fafafa] break-all">{email.trim()}</span>{' '}
              {t.authConfirmBodySuffix}
            </p>
          </div>

          {/* Live waiting status indicator */}
          <div className="rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#fafafa] opacity-60" />
              <span className="status-dot-accent relative inline-flex rounded-full h-2.5 w-2.5 bg-[#fafafa]" />
            </span>
            <span className="text-[12px] text-[#e4e4e7]">
              {t.authWaitingConfirm}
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
              {checkingConfirm ? t.authCheckingConfirm : t.authConfirmedBtn}
            </button>

            <button
              type="button"
              disabled={resendCooldown > 0}
              onClick={handleResend}
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] disabled:opacity-50 text-[#e4e4e7] py-2.5 text-[12.5px] font-medium transition-colors cursor-pointer"
            >
              {resendCooldown > 0
                ? `${t.authResendCooldownPrefix} ${resendCooldown}s`
                : t.authResendConfirmBtn}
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
            {t.authUseOtherEmail}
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
            <h3 className="text-[20px] font-bold tracking-tight text-[#fafafa]">
              {t.authResetSentTitle}
            </h3>
            <p className="text-[13px] text-[#a1a1aa] leading-relaxed">
              {t.authResetSentPrefix}{' '}
              <span className="font-semibold text-[#fafafa] break-all">{email.trim()}</span>{' '}
              {t.authResetSentSuffix}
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
                ? `${t.authResendCooldownPrefix} ${resendCooldown}s`
                : t.authResendResetBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                setResetEmailSent(false);
                onModeChange('login');
              }}
              className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-3 text-[13px] font-semibold transition-colors cursor-pointer"
            >
              {t.authBackToLogin}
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
                {t.authForgotTitle}
              </h3>
              <p className="text-[12.5px] text-[#a1a1aa] mt-1">
                {t.authForgotSub}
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

          <div className="space-y-1">
            <label
              htmlFor="authForgotEmailInput"
              className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
            >
              {t.authEmailLabel}
            </label>
            <input
              id="authForgotEmailInput"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.authEmailPlaceholder}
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
            {submitting ? t.authSendingLink : t.authSendResetBtn}
          </button>

          <p className="text-center text-[11.5px] text-[#a1a1aa]">
            <button
              type="button"
              disabled={submitting}
              onClick={() => onModeChange('login')}
              className="text-[#fafafa] font-semibold hover:underline cursor-pointer"
            >
              {t.authBackToLogin}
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
                {t.authSetPassTitle}
              </h3>
              <p className="text-[12.5px] text-[#a1a1aa] mt-1">
                {t.authSetPassSub}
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

          <div className="space-y-3">
            <div className="space-y-1">
              <label
                htmlFor="authNewPassInput"
                className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
              >
                {t.authNewPassLabel}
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
                  aria-label={showPassword ? t.authHidePassAria : t.authShowPassAria}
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
                {t.authConfirmPassLabel}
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
                  aria-label={showConfirmPassword ? t.authHidePassAria : t.authShowPassAria}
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
            {submitting ? t.authSaving : t.authSavePassBtn}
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
                {isSignup ? t.authSignupTitle : t.authLoginTitle}
              </h3>
              <p className="text-[12.5px] text-[#a1a1aa] mt-1">
                {isSignup ? t.authSignupSub : t.authLoginSub}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting || oauthLoading}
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
                  ? t.authGoogleRedirecting
                  : isSignup
                  ? t.authGoogleContinue
                  : t.authGoogleSignIn}
              </span>
            </button>

            <div className="flex items-center gap-3 py-0.5">
              <div className="h-px flex-1 bg-[#27272a]" />
              <span className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-[#71717a]">
                {t.authOr}
              </span>
              <div className="h-px flex-1 bg-[#27272a]" />
            </div>

            {isSignup && (
              <div className="space-y-1">
                <label
                  htmlFor="authNameInput"
                  className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]"
                >
                  {t.authNameLabel}
                </label>
                <input
                  id="authNameInput"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.authNamePlaceholder}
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
                {t.authEmailLabel}
              </label>
              <input
                id="authEmailInput"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.authEmailPlaceholder}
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
                  {t.authPassLabel}
                </label>
                {!isSignup && (
                  <button
                    type="button"
                    disabled={submitting || oauthLoading}
                    onClick={() => onModeChange('forgot')}
                    className="text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                  >
                    {t.authForgotLink}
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
                  aria-label={showPassword ? t.authHidePassAria : t.authShowPassAria}
                  title={showPassword ? t.authHidePassAria : t.authShowPassAria}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer"
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
            </div>
          </div>

          {isSignup && (
            <label className="flex items-start gap-2.5 text-[11.5px] text-[#a1a1aa] leading-snug cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[#3f3f46] bg-[#0e0e10] accent-[#fafafa] shrink-0 cursor-pointer"
              />
              <span>
                {lang === 'en' ? (
                  <>
                    I agree to the{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal?.('terms');
                      }}
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8] cursor-pointer"
                    >
                      Terms &amp; Conditions
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal?.('privacy');
                      }}
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8] cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                    .
                  </>
                ) : lang === 'ru' ? (
                  <>
                    Я принимаю{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal?.('terms');
                      }}
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8] cursor-pointer"
                    >
                      Условия использования
                    </button>{' '}
                    и{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal?.('privacy');
                      }}
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8] cursor-pointer"
                    >
                      Политику конфиденциальности
                    </button>
                    .
                  </>
                ) : (
                  <>
                    Ich akzeptiere die{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal?.('terms');
                      }}
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8] cursor-pointer"
                    >
                      Nutzungsbedingungen
                    </button>{' '}
                    und{' '}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        onOpenLegal?.('privacy');
                      }}
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8] cursor-pointer"
                    >
                      Datenschutzerklärung
                    </button>
                    .
                  </>
                )}
              </span>
            </label>
          )}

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
                ? t.authCreatingAccount
                : t.authLoggingIn
              : isSignup
              ? t.authRegisterFreeBtn
              : t.authLoginBtn}
          </button>

          <p className="text-center text-[11.5px] text-[#a1a1aa]">
            <span>{isSignup ? t.authHaveAccount : t.authNoAccount}</span>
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
              {isSignup ? t.authLoginBtn : t.authRegisterLink}
            </button>
          </p>
        </form>
      )}
    </div>
  );
};
