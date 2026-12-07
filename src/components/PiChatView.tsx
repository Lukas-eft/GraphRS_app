import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {
  AccountRevokedError,
  PiRateLimitError,
  clearPiChatHistory,
  fetchPiChatHistory,
  fetchPiRateLimitStatus,
  sendPiChatMessage,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import { playTapSound } from '../lib/sounds';
import { PiMascot, type PiState } from './mascot/PiMascot';
import type {
  Course,
  ExerciseMistake,
  Lesson,
  PiChatMessage,
  PiRateLimitStatus,
  Profile,
  UserLessonProgress,
} from '../types/database';

interface PiChatViewProps {
  userId: string;
  profile: Profile;
  activeCourse: Course | null;
  lessons: Lesson[];
  lessonProgress: Record<string, UserLessonProgress>;
  recentMistakes: ExerciseMistake[];
  theme: 'dark' | 'light';
  onShowToast: (msg: string) => void;
  onSessionRevoked: (msg?: string) => void;
}

function renderInlineMarkdownAndMath(text: string): React.ReactNode[] {
  // Normalize \(...\) to $...$ just in case the model ever emits parenthesis delimiters
  const normalized = text.replace(/\\\((.+?)\\\)/g, '$$$1$$');
  // Split on inline math $...$, bold **...**, and inline code `...`
  const tokenRegex = /(\$[^$\n]+\$|\*\*[^*\n]+\*\*|`[^`\n]+`)/g;
  const parts = normalized.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      const expr = part.slice(1, -1).trim();
      try {
        const html = katex.renderToString(expr, {
          displayMode: false,
          throwOnError: false,
          strict: false,
        });
        return (
          <span
            key={idx}
            className="inline-block align-baseline mx-0.5 text-[#fafafa]"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } catch {
        return <span key={idx}>{part}</span>;
      }
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#fafafa]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[12px] rounded-md bg-[#27272a] px-1.5 py-0.5 text-[#fafafa]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const ChatMarkdownMath: React.FC<{ content: string }> = React.memo(({ content }) => {
  // Normalize \[...\] display math blocks into $$...$$
  const normalized = useMemo(
    () => content.replace(/\\\[([\s\S]+?)\\\]/g, (_, inner) => `$$${inner}$$`),
    [content]
  );

  // Split out display-math $$...$$ blocks first
  const blocks = useMemo(() => normalized.split(/(\$\$[\s\S]+?\$\$)/g), [normalized]);

  return (
    <div className="space-y-2 break-words">
      {blocks.map((block, bIdx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
          const expr = trimmed.slice(2, -2).trim();
          try {
            const html = katex.renderToString(expr, {
              displayMode: true,
              throwOnError: false,
              strict: false,
            });
            return (
              <div
                key={bIdx}
                className="rounded-xl border border-[#27272a] bg-[#18181b] px-3 py-2 text-center text-[#fafafa] overflow-x-auto no-scrollbar"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return (
              <div
                key={bIdx}
                className="rounded-xl border border-[#27272a] bg-[#18181b] px-3 py-2 font-mono text-xs text-[#fafafa] overflow-x-auto"
              >
                {expr}
              </div>
            );
          }
        }

        const lines = block.split('\n');
        return (
          <div key={bIdx} className="space-y-1.5">
            {lines.map((rawLine, lIdx) => {
              const line = rawLine.trim();
              if (!line) return null;

              const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
              if (headingMatch) {
                return (
                  <p key={lIdx} className="text-[13.5px] font-bold text-[#fafafa] pt-1">
                    {renderInlineMarkdownAndMath(headingMatch[1])}
                  </p>
                );
              }

              const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
              if (bulletMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-0.5">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#71717a] shrink-0" />
                    <p className="flex-1 leading-relaxed">
                      {renderInlineMarkdownAndMath(bulletMatch[1])}
                    </p>
                  </div>
                );
              }

              const orderedMatch = line.match(/^(\d+)[.)]\s+(.+)$/);
              if (orderedMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-0.5">
                    <span className="font-mono text-[11.5px] font-semibold text-[#a1a1aa] mt-0.5 shrink-0">
                      {orderedMatch[1]}.
                    </span>
                    <p className="flex-1 leading-relaxed">
                      {renderInlineMarkdownAndMath(orderedMatch[2])}
                    </p>
                  </div>
                );
              }

              return (
                <p key={lIdx} className="leading-relaxed">
                  {renderInlineMarkdownAndMath(line)}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
});

export const PiChatView: React.FC<PiChatViewProps> = ({
  userId,
  profile,
  activeCourse,
  lessons,
  lessonProgress,
  recentMistakes,
  theme,
  onShowToast,
  onSessionRevoked,
}) => {
  const { lang, t } = useI18n();
  const [messages, setMessages] = useState<PiChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [piMood, setPiMood] = useState<PiState>('default');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rateLimit, setRateLimit] = useState<PiRateLimitStatus>({
    used: 0,
    remaining: 30,
    limit: 30,
    resetAt: null,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const moodTimerRef = useRef<number | null>(null);

  const scheduleMoodReset = (nextMood: PiState, durationMs = 2600) => {
    setPiMood(nextMood);
    if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
    moodTimerRef.current = window.setTimeout(() => {
      setPiMood('default');
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadingHistory(true);
    Promise.all([fetchPiChatHistory(userId), fetchPiRateLimitStatus()])
      .then(([hist, rl]) => {
        if (cancelled) return;
        setMessages(hist);
        setRateLimit(rl);
      })
      .catch(() => {
        // non-fatal on initial load
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, sending]);

  const activeLesson = useMemo(
    () => lessons.find((l) => lessonProgress[l.id]?.status !== 'completed') || lessons[0] || null,
    [lessons, lessonProgress]
  );

  const latestMistake = recentMistakes[0] || null;
  const firstName = useMemo(
    () => (profile.full_name || '').trim().split(/\s+/)[0] || '',
    [profile.full_name]
  );

  const quickPrompts = useMemo(() => {
    const items: Array<{ label: string; sub: string; prompt: string }> = [];

    if (latestMistake) {
      items.push({
        label: t.piPromptLastMistake,
        sub: latestMistake.lesson_title || latestMistake.section_title || activeCourse?.title || '',
        prompt:
          lang === 'en'
            ? `Can you explain my latest mistake in "${latestMistake.lesson_title}" step by step so I don't make it again?`
            : lang === 'ru'
            ? `Объясни, пожалуйста, шаг за шагом мою последнюю ошибку в уроке «${latestMistake.lesson_title}», чтобы я её больше не делал.`
            : `Kannst du mir meinen letzten Fehler aus „${latestMistake.lesson_title}“ Schritt für Schritt erklären, damit ich ihn beim nächsten Mal sicher löse?`,
      });
    }

    const topicLabel = activeLesson?.title || activeCourse?.unit_title || activeCourse?.title || '';
    items.push({
      label: t.piPromptCurrentTopic,
      sub: topicLabel,
      prompt:
        lang === 'en'
          ? `Explain "${topicLabel || 'my current math topic'}" simply with a clear example.`
          : lang === 'ru'
          ? `Объясни просто и на понятном примере тему «${topicLabel || 'моя текущая тема по математике'}».`
          : `Erkläre mir mein aktuelles Thema „${topicLabel || 'im Kurs'}“ einfach anhand eines Beispiels.`,
    });

    items.push({
      label: t.piPromptPracticeTip,
      sub: `${profile.school_type} · ${profile.grade_level}`,
      prompt:
        lang === 'en'
          ? 'Based on my progress and mistakes, what math topic should I focus on next?'
          : lang === 'ru'
          ? 'Исходя из моего прогресса и ошибок, какую тему по математике мне лучше повторить следующей?'
          : 'Was sollte ich basierend auf meinem Lernstand und meinen bisherigen Fehlern als Nächstes in Mathe üben?',
    });

    return items;
  }, [latestMistake, activeLesson, activeCourse, profile.school_type, profile.grade_level, lang, t]);

  const resizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(108, Math.max(38, el.scrollHeight))}px`;
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || sending) return;

    if (rateLimit.remaining <= 0) {
      scheduleMoodReset('sad', 2400);
      setErrorMsg(t.piRateLimitBanner);
      return;
    }

    playTapSound();
    setErrorMsg(null);
    setSending(true);
    setPiMood('thinking');

    const optimisticId = `temp-user-${Date.now()}`;
    const optimisticMsg: PiChatMessage = {
      id: optimisticId,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    if (!customText) {
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = '38px';
      }
    }

    try {
      const res = await sendPiChatMessage({ message: text, language: lang });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        res.userMessage,
        res.assistantMessage,
      ]);
      setRateLimit(res.rateLimit);
      scheduleMoodReset(res.offTopic ? 'mad' : 'happy', 2600);
    } catch (err) {
      // Remove optimistic user message if sending failed
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      if (!customText) setInput(text);

      if (err instanceof AccountRevokedError) {
        onSessionRevoked(err.message);
        return;
      }
      if (err instanceof PiRateLimitError) {
        setRateLimit(err.rateLimit);
        setErrorMsg(err.message);
        scheduleMoodReset('sad', 2800);
        return;
      }

      const msg = err instanceof Error ? err.message : 'Anfrage fehlgeschlagen.';
      setErrorMsg(msg);
      scheduleMoodReset('sad', 2400);
    } finally {
      setSending(false);
    }
  };

  const handleClearChat = async () => {
    if (clearing || sending || messages.length === 0) return;
    playTapSound();
    setClearing(true);
    setErrorMsg(null);
    try {
      await clearPiChatHistory(userId);
      setMessages([]);
      scheduleMoodReset('default', 400);
      onShowToast(t.piClearedToast);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Chat konnte nicht geleert werden.');
    } finally {
      setClearing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const isLimitReached = rateLimit.remaining <= 0;

  return (
    <div className="animate-view-enter flex-1 flex flex-col min-h-0 overflow-hidden max-w-[680px] mx-auto w-full">
      {/* Header matching ProfilView & TutorialsView */}
      <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[#27272a] bg-[#09090b] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
            {t.piEyebrow}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <h1 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-tight">
              {t.piTitle}
            </h1>
            <span
              className={`font-mono text-[10.5px] font-semibold rounded-full border px-2 py-0.5 ${
                isLimitReached
                  ? 'border-[#dc2626]/40 bg-[#dc2626]/10 text-[#dc2626]'
                  : 'border-[#27272a] bg-[#141416] text-[#a1a1aa]'
              }`}
            >
              {rateLimit.remaining}/{rateLimit.limit}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="w-10 h-10 rounded-xl border border-[#27272a] bg-[#141416] flex items-center justify-center">
            <PiMascot state={piMood} theme={theme} size={30} />
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              disabled={clearing || sending}
              onClick={() => void handleClearChat()}
              title={t.piNewChat}
              aria-label={t.piNewChat}
              className="w-10 h-10 rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] disabled:opacity-40 transition-colors cursor-pointer"
            >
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
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Chat Transcript */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-4 space-y-3.5"
      >
        {loadingHistory ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 py-10">
            <PiMascot state="thinking" theme={theme} size={74} />
            <div className="w-5 h-5 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center text-center pt-3 pb-2 space-y-4">
            <div className="w-24 h-24 rounded-[26px] border border-[#27272a] bg-[#141416] flex items-center justify-center">
              <PiMascot state={piMood} theme={theme} size={76} />
            </div>

            <div className="space-y-1.5 max-w-[300px]">
              <h2 className="text-[19px] font-bold tracking-tight text-[#fafafa]">
                {firstName ? `${t.piWelcomeTitle.replace('!', '')}, ${firstName}!` : t.piWelcomeTitle}
              </h2>
              <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">{t.piWelcomeSub}</p>
            </div>

            {/* Personalization Context Pills */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="rounded-full border border-[#27272a] bg-[#141416] px-2.5 py-1 text-[10.5px] font-medium text-[#a1a1aa]">
                {profile.school_type} · {profile.grade_level}
              </span>
              {recentMistakes.length > 0 && (
                <span className="rounded-full border border-[#3f3f46] bg-[#18181b] px-2.5 py-1 text-[10.5px] font-medium text-[#e4e4e7]">
                  {recentMistakes.length}{' '}
                  {recentMistakes.length === 1 ? t.piMistakeBadgeSingle : t.piMistakeBadgePlural}
                </span>
              )}
            </div>

            {/* Personalized Quick-Start Prompts */}
            <div className="w-full space-y-2 pt-1">
              {quickPrompts.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={sending || isLimitReached}
                  onClick={() => void handleSend(item.prompt)}
                  className="w-full rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] hover:bg-[#18181b] px-3.5 py-3 text-left flex items-center justify-between gap-3 transition-colors disabled:opacity-45 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#fafafa] leading-snug">
                      {item.label}
                    </p>
                    {item.sub && (
                      <p className="text-[11px] text-[#a1a1aa] truncate mt-0.5">{item.sub}</p>
                    )}
                  </div>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-[#71717a] shrink-0"
                  >
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              if (isUser) {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="keep-dark-btn max-w-[84%] rounded-2xl rounded-br-md bg-[#fafafa] text-[#18181b] px-3.5 py-2.5 text-[13.5px] leading-relaxed font-medium select-text whitespace-pre-wrap break-words">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              return (
                <div key={msg.id} className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg border border-[#27272a] bg-[#141416] flex items-center justify-center shrink-0 mt-0.5">
                    <PiMascot
                      state={msg.off_topic ? 'mad' : 'default'}
                      theme={theme}
                      size={20}
                    />
                  </div>
                  <div className="min-w-0 max-w-[86%] rounded-2xl rounded-bl-md border border-[#27272a] bg-[#141416] px-3.5 py-2.5 text-[13.5px] text-[#e4e4e7] select-text">
                    <ChatMarkdownMath content={msg.content} />
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex items-start gap-2.5 animate-accordion-open">
                <div className="w-7 h-7 rounded-lg border border-[#27272a] bg-[#141416] flex items-center justify-center shrink-0 mt-0.5">
                  <PiMascot state="thinking" theme={theme} size={20} />
                </div>
                <div className="rounded-2xl rounded-bl-md border border-[#27272a] bg-[#141416] px-3.5 py-2.5 flex items-center gap-2">
                  <span className="text-[12.5px] text-[#a1a1aa]">{t.piThinking}</span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#71717a] animate-pulse" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#a1a1aa] animate-pulse [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#fafafa] animate-pulse [animation-delay:300ms]" />
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Composer anchored cleanly above the floating BottomNav + Pi dome */}
      <div className="shrink-0 px-4 pt-2 pb-[112px] bg-[#09090b] border-t border-[#27272a]/70 relative z-[25]">
        {errorMsg && (
          <div className="mb-2 rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 px-3 py-2 text-[11.5px] text-[#dc2626]">
            {errorMsg}
          </div>
        )}

        <div className="rounded-2xl border border-[#27272a] focus-within:border-[#3f3f46] bg-[#141416] pl-3.5 pr-1.5 py-1.5 flex items-end gap-2 transition-colors">
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            disabled={sending || isLimitReached}
            onChange={(e) => {
              setInput(e.target.value);
              resizeTextarea(e.target);
            }}
            onKeyDown={handleKeyDown}
            placeholder={isLimitReached ? t.piRateLimitBanner : t.piInputPlaceholder}
            maxLength={2000}
            className="flex-1 bg-transparent text-[13.5px] text-[#fafafa] placeholder:text-[#71717a] resize-none outline-none py-1.5 leading-snug max-h-[108px] no-scrollbar select-text"
          />
          <button
            type="button"
            disabled={sending || isLimitReached || !input.trim()}
            onClick={() => void handleSend()}
            aria-label={t.piSendAria}
            className="keep-dark-btn w-9 h-9 rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] disabled:opacity-35 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m5 12 7-7 7 7" />
              <path d="M12 19V5" />
            </svg>
          </button>
        </div>

        <p className="text-[10px] text-[#71717a] text-center mt-1.5">
          {t.piMathOnlyHint} · {rateLimit.remaining}/{rateLimit.limit} {t.piRemainingUnit}
        </p>
      </div>
    </div>
  );
};
