import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Quantum } from 'ldrs/react';
import 'ldrs/react/Quantum.css';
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
  const normalized = text.replace(/\\\((.+?)\\\)/g, '$$$1$$');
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
          className="font-mono text-[12px] rounded-md border border-[#27272a] bg-[#1e1e22] px-1.5 py-0.5 text-[#fafafa]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const ChatMarkdownMath: React.FC<{ content: string }> = React.memo(({ content }) => {
  const normalized = useMemo(
    () => content.replace(/\\\[([\s\S]+?)\\\]/g, (_, inner) => `$$${inner}$$`),
    [content]
  );

  const blocks = useMemo(() => normalized.split(/(\$\$[\s\S]+?\$\$)/g), [normalized]);

  return (
    <div className="space-y-2.5 break-words">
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
                className="rounded-2xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5 text-center text-[#fafafa] overflow-x-auto no-scrollbar"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          } catch {
            return (
              <div
                key={bIdx}
                className="rounded-2xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5 font-mono text-xs text-[#fafafa] overflow-x-auto"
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
                  <p key={lIdx} className="text-[14px] font-bold text-[#fafafa] pt-1">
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
  const [streamingContent, setStreamingContent] = useState('');
  const [clearing, setClearing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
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
  const copyTimerRef = useRef<number | null>(null);

  const loaderColor = theme === 'light' ? '#18181b' : '#fafafa';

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
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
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
    el.scrollTo({ top: el.scrollHeight, behavior: streamingContent ? 'auto' : 'smooth' });
  }, [messages.length, sending, streamingContent]);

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
    el.style.height = `${Math.min(110, Math.max(24, el.scrollHeight))}px`;
  };

  const handleCopyText = async (id: string, content: string) => {
    playTapSound();
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard restrictions
    }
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
    setStreamingContent('');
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
        textareaRef.current.style.height = '24px';
      }
    }

    try {
      const res = await sendPiChatMessage({
        message: text,
        language: lang,
        onMeta: (meta) => {
          if (meta.offTopic) setPiMood('mad');
        },
        onDelta: (chunk) => {
          setStreamingContent((prev) => prev + chunk);
        },
      });
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        res.userMessage,
        res.assistantMessage,
      ]);
      setRateLimit(res.rateLimit);
      scheduleMoodReset(res.offTopic ? 'mad' : 'happy', 2600);
    } catch (err) {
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
      setStreamingContent('');
    }
  };

  const handleClearOrFocus = async () => {
    playTapSound();
    if (messages.length === 0) {
      textareaRef.current?.focus();
      return;
    }
    if (clearing || sending) return;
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

  const handleRegenerateLast = () => {
    if (sending) return;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        void handleSend(messages[i].content);
        break;
      }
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
    <div className="animate-view-enter relative flex-1 flex flex-col min-h-0 overflow-hidden max-w-[680px] mx-auto w-full">
      {/* Scrollable Editorial Chat Transcript */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 pt-5 pb-4 space-y-5"
      >
        {loadingHistory ? (
          <div className="h-full flex flex-col items-center justify-center gap-4 py-10">
            <PiMascot state="thinking" theme={theme} size={74} />
            <Quantum size="28" speed="1.6" color={loaderColor} />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center text-center pt-6 pb-2 space-y-4">
            <div className="w-24 h-24 rounded-[26px] border border-[#27272a] bg-[#141416] flex items-center justify-center">
              <PiMascot state={piMood} theme={theme} size={76} />
            </div>

            <div className="space-y-1.5 max-w-[300px]">
              <h2 className="text-[19px] font-bold tracking-tight text-[#fafafa]">
                {firstName ? `${t.piWelcomeTitle.replace('!', '')}, ${firstName}!` : t.piWelcomeTitle}
              </h2>
              <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">{t.piWelcomeSub}</p>
            </div>

            {/* Personalized Quick-Start Prompts */}
            <div className="w-full space-y-2 pt-2">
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
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const isCopied = copiedId === msg.id;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex flex-col items-end">
                    <div className="max-w-[85%] rounded-[20px] border border-[#27272a] bg-[#1e1e22] text-[#fafafa] px-4 py-2.5 text-[13.5px] leading-relaxed select-text whitespace-pre-wrap break-words">
                      {msg.content}
                    </div>
                    <div className="mt-1.5 pr-1 flex items-center gap-2 text-[#71717a]">
                      <button
                        type="button"
                        onClick={() => void handleCopyText(msg.id, msg.content)}
                        aria-label="Kopieren"
                        className="p-1 rounded-md hover:text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-[#fafafa]"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                );
              }

              const isLatestAssistant = idx === messages.length - 1;

              return (
                <div key={msg.id} className="flex flex-col items-start">
                  <div className="w-full text-[13.5px] text-[#e4e4e7] select-text">
                    <ChatMarkdownMath content={msg.content} />
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-[#71717a]">
                    <button
                      type="button"
                      onClick={() => void handleCopyText(msg.id, msg.content)}
                      aria-label="Kopieren"
                      className="p-1 rounded-md hover:text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-[#fafafa]"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                        </svg>
                      )}
                    </button>
                    {isLatestAssistant && !sending && (
                      <button
                        type="button"
                        onClick={handleRegenerateLast}
                        aria-label="Neu generieren"
                        className="p-1 rounded-md hover:text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                          <path d="M3 3v5h5" />
                          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                          <path d="M16 16h5v5" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex flex-col items-start animate-accordion-open">
                {streamingContent ? (
                  <div className="w-full text-[13.5px] text-[#e4e4e7] select-text">
                    <ChatMarkdownMath content={streamingContent} />
                  </div>
                ) : (
                  <div className="py-1 flex items-center gap-2.5">
                    <Quantum size="20" speed="1.65" color={loaderColor} />
                    <span className="text-[12.5px] text-[#a1a1aa]">{t.piThinking}</span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Two-row Rounded Composer Card anchored above the floating BottomNav */}
      <div className="shrink-0 px-4 pt-2 pb-[108px] bg-[#09090b] relative z-[25]">
        {errorMsg && (
          <div className="mb-2 rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 px-3 py-2 text-[11.5px] text-[#dc2626]">
            {errorMsg}
          </div>
        )}

        <div className="rounded-[22px] border border-[#27272a] focus-within:border-[#3f3f46] bg-[#141416] px-4 pt-3 pb-2.5 transition-colors">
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
            className="w-full bg-transparent text-[14px] text-[#fafafa] placeholder:text-[#71717a] resize-none outline-none leading-snug max-h-[110px] no-scrollbar select-text"
          />

          <div className="mt-2.5 flex items-center justify-between">
            <button
              type="button"
              disabled={clearing || sending}
              onClick={() => void handleClearOrFocus()}
              title={t.piNewChat}
              aria-label={t.piNewChat}
              className="w-8 h-8 rounded-full border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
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
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </svg>
            </button>

            <button
              type="button"
              disabled={sending || isLimitReached || !input.trim()}
              onClick={() => void handleSend()}
              aria-label={t.piSendAria}
              className="keep-dark-btn w-8 h-8 rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#09090b] disabled:opacity-35 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12 7-7 7 7" />
                <path d="M12 19V5" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
