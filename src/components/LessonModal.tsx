import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { evaluateTypedMathAnswer, generateLessonBonusQuestion } from '../lib/bonusTask';
import { useI18n } from '../lib/i18n';
import { getDoubleXpEventStatus } from '../lib/liveEvents';
import {
  playCorrectSound,
  playLessonCompleteSound,
  playTapSound,
  playWrongSound,
} from '../lib/sounds';
import { PiMascot, type PiState } from './mascot/PiMascot';
import { InteractiveExercise } from './InteractiveExercise';
import { LessonScratchpad } from './LessonScratchpad';
import { MathFormula, SmartMath } from './MathText';
import type { Lesson, LessonQuestion } from '../types/database';

export interface LessonMistakePayload {
  lesson: Lesson;
  questionIndex: number;
  question: LessonQuestion;
  selectedAnswer: string;
  isReview: boolean;
}

interface LessonModalProps {
  lesson: Lesson | null;
  theme: 'dark' | 'light';
  previewMode?: boolean;
  exitRequestSignal?: number;
  onClose: () => void;
  onCompleteLesson: (lesson: Lesson, score: number, durationSeconds?: number) => Promise<boolean | void>;
  onRecordMistake?: (payload: LessonMistakePayload) => void;
  onOpenRelatedTutorial: (tutorialId: string | null) => void;
  onAskPiExplain?: (prompt: string) => void;
}

function deduplicateOptions(options: string[], correctAnswer: string): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const rawOpt of options) {
    const opt = String(rawOpt ?? '');
    if (!seen.has(opt)) {
      seen.add(opt);
      unique.push(opt);
    }
  }
  const safeCorrect = String(correctAnswer ?? '');
  if (safeCorrect && !seen.has(safeCorrect)) {
    unique.unshift(safeCorrect);
  }
  return unique;
}

/**
 * Checks whether a question's correctAnswer can be cleanly typed by a student
 * (plain numbers, decimals, simple fractions, or simple `x = 5` assignments)
 * and returns normalized accepted answers if eligible.
 */
function extractCleanTypedAnswers(rawAnswer: string): string[] | null {
  const stripped = String(rawAnswer ?? '').replace(/^\$+|\$+$/g, '').trim();
  if (!stripped || stripped.length > 24) return null;

  // 1. Plain integer, decimal, or simple fraction: e.g. -4, 12.5, 3,5, 3/4, -7/2
  if (/^[+-]?\d+(?:[.,]\d+)?(?:\/[+-]?\d+)?$/.test(stripped)) {
    return [stripped];
  }

  // 2. Simple LaTeX fraction: \frac{a}{b} or -\frac{a}{b}
  const latexFrac = stripped.match(/^([+-]?)\\frac\{([+-]?\d+)\}\{([+-]?\d+)\}$/);
  if (latexFrac) {
    const sign = latexFrac[1] || '';
    return [stripped, `${sign}${latexFrac[2]}/${latexFrac[3]}`];
  }

  // 3. Simple variable assignment with scalar value: e.g. x = 5, m = -2,5, y = 3/4
  const assignMatch = stripped.match(
    /^[a-zA-Z](?:\([^)]{1,6}\))?\s*=\s*([+-]?\d+(?:[.,]\d+)?(?:\/[+-]?\d+)?)$/
  );
  if (assignMatch) {
    return [stripped, assignMatch[1]];
  }

  return null;
}

/**
 * Returns true if the typed question expects a purely numeric answer
 * (integer, decimal, signed number, or simple fraction) so mobile opens
 * the numeric keypad instead of the full QWERTY keyboard.
 */
function isNumericTypedQuestion(q: LessonQuestion | undefined): boolean {
  if (!q) return false;
  const candidates =
    q.acceptedAnswers && q.acceptedAnswers.length > 0 ? q.acceptedAnswers : [q.correctAnswer];
  const validCandidates = candidates.map((c) => String(c ?? '').trim()).filter(Boolean);
  if (validCandidates.length === 0) return false;
  return validCandidates.some((raw) => {
    const normalized = raw
      .replace(/^\$+|\$+$/g, '')
      .replace(/^([+-]?)\\frac\{([+-]?\d+)\}\{([+-]?\d+)\}$/, '$1$2/$3')
      .trim();
    return /^[+-]?\d+(?:[.,]\d+)?(?:\/[+-]?\d+)?$/.test(normalized);
  });
}

/**
 * Converts a balanced subset (~35-40%) of eligible multiple-choice questions
 * into free-text input tasks so lessons mix MC and self-entered answers naturally.
 */
function mixInTypedQuestions(questions: LessonQuestion[]): LessonQuestion[] {
  let eligibleSeen = 0;
  return questions.map((q, idx) => {
    if (q.inputType === 'text' || q.isBonusStep) return q;
    const accepted = extractCleanTypedAnswers(q.correctAnswer || '');
    if (!accepted) return q;

    eligibleSeen += 1;
    // Keep the first question as MC for a quick warm-up, then convert every 2nd eligible question
    const shouldType = idx > 0 && eligibleSeen % 2 === 0;
    if (!shouldType) return q;

    return {
      ...q,
      inputType: 'text',
      acceptedAnswers:
        q.acceptedAnswers && q.acceptedAnswers.length > 0
          ? Array.from(new Set([...q.acceptedAnswers, ...accepted]))
          : accepted,
    };
  });
}

export const LessonModal: React.FC<LessonModalProps> = ({
  lesson,
  theme,
  previewMode = false,
  exitRequestSignal = 0,
  onClose,
  onCompleteLesson,
  onRecordMistake,
  onOpenRelatedTutorial,
  onAskPiExplain,
}) => {
  const { lang, t } = useI18n();
  const isSkipTest = Boolean(lesson?.id.startsWith('__skip_test__:'));
  const maxSkipMistakes = 3;

  const baseQuestions = useMemo(() => {
    if (!lesson || lesson.questions.length === 0) return [];
    const mixed = mixInTypedQuestions(lesson.questions);
    if (
      lesson.id === '__mistakes_practice__' ||
      lesson.id.startsWith('__skip_test__:') ||
      mixed.some((q) => q.isBonusStep)
    ) {
      return mixed;
    }
    return [...mixed, generateLessonBonusQuestion(lesson, lang)];
  }, [lesson, lang]);

  const [queue, setQueue] = useState<{ origIdx: number; isReview: boolean }[]>(() =>
    baseQuestions.map((_, i) => ({ origIdx: i, isReview: false }))
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [typedError, setTypedError] = useState<string | null>(null);
  const [answerWarning, setAnswerWarning] = useState<string | null>(null);
  const [interactiveState, setInteractiveState] = useState<{ answer: string; isCorrect: boolean } | null>(null);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [firstTryCorrectCount, setFirstTryCorrectCount] = useState(0);
  const [skipMistakesCount, setSkipMistakesCount] = useState(0);
  const [skipTestFailed, setSkipTestFailed] = useState(false);
  const [wrongIndices, setWrongIndices] = useState<Set<number>>(() => new Set());
  const [mascotMood, setMascotMood] = useState<PiState>('thinking');
  const [correctStreak, setCorrectStreak] = useState(0);
  const [correctBurstKey, setCorrectBurstKey] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const activeSecondsRef = useRef(0);

  // Track exact active exercise time ONLY while solving tasks in a visible tab
  useEffect(() => {
    activeSecondsRef.current = 0;
  }, [lesson?.id]);

  useEffect(() => {
    if (!lesson || finished || previewMode) return;
    const timer = window.setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        activeSecondsRef.current = Math.min(3600, activeSecondsRef.current + 1);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finished, previewMode, lesson?.id]);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const lastExitSignalRef = useRef(exitRequestSignal);
  const typedInputRef = useRef<HTMLInputElement>(null);
  const penDownOptRef = useRef<{ opt: string; time: number } | null>(null);
  const lastPenSelectAtRef = useRef<number>(0);

  useEffect(() => {
    setQueue(baseQuestions.map((_, i) => ({ origIdx: i, isReview: false })));
    setStepIdx(0);
    setCompletedCount(0);
    setSelectedOption(null);
    setIsCorrect(null);
    setTypedAnswer('');
    setTypedError(null);
    setAnswerWarning(null);
    setInteractiveState(null);
    setSkipMistakesCount(0);
    setSkipTestFailed(false);
    setWrongIndices(new Set());
    setMascotMood('thinking');
    setCorrectStreak(0);
    setCorrectBurstKey(0);
    setFinished(false);
    setSaving(false);
    setSaveError(null);
    setShowExitConfirm(false);
  }, [lesson?.id, baseQuestions]);

  const handleRequestClose = useCallback(() => {
    if (finished || baseQuestions.length === 0) {
      onClose();
      return;
    }
    playTapSound();
    setShowExitConfirm(true);
  }, [finished, baseQuestions.length, onClose]);

  useEffect(() => {
    if (exitRequestSignal !== lastExitSignalRef.current) {
      lastExitSignalRef.current = exitRequestSignal;
      if (hintRevealed) {
        setHintRevealed(false);
      } else if (showExitConfirm) {
        setShowExitConfirm(false);
      } else {
        handleRequestClose();
      }
    }
  }, [exitRequestSignal, hintRevealed, showExitConfirm, handleRequestClose]);

  const currentItem = queue[stepIdx];
  const currentQ = currentItem ? baseQuestions[currentItem.origIdx] : undefined;
  const isNumericInput = currentQ?.inputType === 'text' && isNumericTypedQuestion(currentQ);
  const displayOptions = useMemo(
    () => (currentQ ? deduplicateOptions(currentQ.options || [], currentQ.correctAnswer) : []),
    [currentQ]
  );

  if (!lesson) return null;

  const recordAnswerOutcome = (answerValue: string, right: boolean) => {
    if (!currentQ || !currentItem || selectedOption !== null) return;
    setSelectedOption(answerValue);
    setSaveError(null);
    setTypedError(null);
    setHintRevealed(false);
    setIsCorrect(right);
    if (right) {
      if (!wrongIndices.has(currentItem.origIdx)) {
        setFirstTryCorrectCount((prev) => prev + 1);
      }
      setCompletedCount((prev) => Math.min(baseQuestions.length, prev + 1));
      setMascotMood('happy');
      const nextStreak = correctStreak + 1;
      setCorrectStreak(nextStreak);
      setCorrectBurstKey((prev) => prev + 1);
      playCorrectSound(nextStreak);
    } else {
      setCorrectStreak(0);
      setWrongIndices((prev) => {
        const next = new Set(prev);
        next.add(currentItem.origIdx);
        return next;
      });
      if (isSkipTest) {
        setSkipMistakesCount((prev) => prev + 1);
        setCompletedCount((prev) => Math.min(baseQuestions.length, prev + 1));
      } else {
        // Re-queue wrong question at the end of the lesson (Duolingo-style review)
        setQueue((prev) => [...prev, { origIdx: currentItem.origIdx, isReview: true }]);
      }
      setMascotMood('sad');
      playWrongSound();
      if (!previewMode && !isSkipTest && onRecordMistake) {
        onRecordMistake({
          lesson,
          questionIndex: currentItem.origIdx,
          question: currentQ,
          selectedAnswer: answerValue,
          isReview: currentItem.isReview,
        });
      }
    }
  };

  const handleSelectOption = (opt: string) => {
    if (!currentQ) return;
    recordAnswerOutcome(opt, opt === currentQ.correctAnswer);
  };

  const handleSubmitTypedAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQ || selectedOption !== null) return;
    const cleaned = typedAnswer.trim();
    if (!cleaned) {
      setTypedError(t.lesEmptyAnswer);
      return;
    }
    const right = evaluateTypedMathAnswer(cleaned, currentQ, lang);
    setAnswerWarning(right.warning);
    recordAnswerOutcome(cleaned, right.isCorrect);
  };

  const handleInteractiveChange = useCallback((answer: string, isCorrectVal: boolean) => {
    setInteractiveState({ answer, isCorrect: isCorrectVal });
  }, []);

  const handleSubmitInteractive = () => {
    if (!currentQ || selectedOption !== null || !interactiveState) return;
    setAnswerWarning(null);
    recordAnswerOutcome(interactiveState.answer, interactiveState.isCorrect);
  };

  const handleRetrySkipTest = () => {
    playTapSound();
    setQueue(baseQuestions.map((_, i) => ({ origIdx: i, isReview: false })));
    setStepIdx(0);
    setCompletedCount(0);
    setSelectedOption(null);
    setIsCorrect(null);
    setTypedAnswer('');
    setTypedError(null);
    setAnswerWarning(null);
    setInteractiveState(null);
    setSkipMistakesCount(0);
    setSkipTestFailed(false);
    setWrongIndices(new Set());
    setSkipMistakesCount(0);
    setSkipTestFailed(false);
    setFinished(false);
    setSaveError(null);
    setMascotMood('thinking');
    setCorrectStreak(0);
    setCorrectBurstKey(0);
  };

  const handleNext = async () => {
    setSaveError(null);
    if (isSkipTest && skipMistakesCount > maxSkipMistakes) {
      setSkipTestFailed(true);
      setMascotMood('sad');
      return;
    }
    if (stepIdx + 1 < queue.length) {
      playTapSound();
      setStepIdx((prev) => prev + 1);
      setSelectedOption(null);
      setIsCorrect(null);
      setTypedAnswer('');
      setTypedError(null);
      setAnswerWarning(null);
      setInteractiveState(null);
      setHintRevealed(false);
      setMascotMood('thinking');
    } else {
      setSaving(true);
      setMascotMood('happy');
      const finalScore = Math.round(
        (firstTryCorrectCount / Math.max(1, baseQuestions.length)) * 100
      );
      if (isSkipTest && (skipMistakesCount > maxSkipMistakes || finalScore < 70)) {
        setSaving(false);
        setSkipTestFailed(true);
        setMascotMood('sad');
        return;
      }
      if (previewMode) {
        playLessonCompleteSound();
        setFinished(true);
        setSaving(false);
        return;
      }
      try {
        const triggeredSectionCelebration = await onCompleteLesson(
          lesson,
          finalScore,
          activeSecondsRef.current
        );
        if (triggeredSectionCelebration) {
          return;
        }
        playLessonCompleteSound();
        setFinished(true);
      } catch (err) {
        setSaveError(
          err instanceof Error
            ? err.message
            : lang === 'en'
            ? 'Could not save progress. Please try again.'
            : lang === 'ru'
            ? 'Не удалось сохранить прогресс. Попробуй ещё раз.'
            : 'Fortschritt konnte nicht gespeichert werden. Bitte erneut versuchen.'
        );
      } finally {
        setSaving(false);
      }
    }
  };

  const activeSegmentIdx = Math.min(
    completedCount,
    Math.max(0, baseQuestions.length - 1)
  );

  const handleAskPiExplain = () => {
    if (!currentQ || !selectedOption || !onAskPiExplain) return;
    playTapSound();
    const formulaLine = currentQ.formula ? `\nFormel: $$${currentQ.formula}$$` : '';
    const formulaLineEn = currentQ.formula ? `\nFormula: $$${currentQ.formula}$$` : '';
    const formulaLineRu = currentQ.formula ? `\nФормула: $$${currentQ.formula}$$` : '';
    const prompt =
      lang === 'en'
        ? `I got this question wrong in "${lesson.title}". Please first identify what I specifically did wrong and reconstruct how I probably calculated my wrong answer, then give the concise correct steps:\n\nQuestion: ${currentQ.prompt}${formulaLineEn}\nMy wrong answer: ${selectedOption}\nCorrect answer: ${currentQ.correctAnswer}`
        : lang === 'ru'
        ? `Я ошибся в этом задании из урока «${lesson.title}». Сначала точно определи, в чём именно моя ошибка и как я, скорее всего, получил свой неверный ответ, а затем кратко покажи правильное решение:\n\nЗадание: ${currentQ.prompt}${formulaLineRu}\nМой неверный ответ: ${selectedOption}\nПравильный ответ: ${currentQ.correctAnswer}`
        : `Ich habe diese Aufgabe in „${lesson.title}“ falsch beantwortet. Bitte erkenne zuerst, was ich genau falsch gemacht habe und wie ich wahrscheinlich auf meine falsche Antwort gekommen bin, und zeige danach kurz den richtigen Rechenweg:\n\nAufgabe: ${currentQ.prompt}${formulaLine}\nMeine falsche Antwort: ${selectedOption}\nRichtige Antwort: ${currentQ.correctAnswer}`;
    onAskPiExplain(prompt);
  };

  return (
    <div className="safe-area-modal animate-modal-enter absolute inset-0 z-50 bg-[#09090b] flex flex-col">
      {/* Top bar */}
      <div className="shrink-0 flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-[#27272a] bg-[#09090b]">
        <button
          type="button"
          onClick={handleRequestClose}
          className="inline-flex items-center gap-1.5 py-1 pr-2 -ml-1 text-xs font-medium text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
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
            <path d="m15 18-6-6 6-6" />
          </svg>
          {t.lesCancel}
        </button>
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
          {previewMode ? (lang === 'en' ? 'Preview · ' : lang === 'ru' ? 'Предпросмотр · ' : 'Vorschau · ') : ''}
          {currentItem?.isReview
            ? t.lesReview
            : `${lesson.unit_label} · ${Math.min(
                (currentItem?.origIdx ?? 0) + 1,
                baseQuestions.length
              )}/${baseQuestions.length}`}
        </span>
        {isSkipTest ? (
          <div
            className="flex items-center gap-1"
            title={
              lang === 'en'
                ? `${Math.max(0, maxSkipMistakes - skipMistakesCount)} mistakes left`
                : lang === 'ru'
                ? `Осталось ошибок: ${Math.max(0, maxSkipMistakes - skipMistakesCount)}`
                : `Noch ${Math.max(0, maxSkipMistakes - skipMistakesCount)} Fehler frei`
            }
          >
            {Array.from({ length: maxSkipMistakes }, (_, i) => {
              const alive = i < maxSkipMistakes - skipMistakesCount;
              return (
                <svg
                  key={i}
                  xmlns="http://www.w3.org/2000/svg"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill={alive ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="2"
                  className={alive ? 'text-[#fafafa]' : 'text-[#3f3f46]'}
                >
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                </svg>
              );
            })}
          </div>
        ) : !finished && baseQuestions.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onOpenRelatedTutorial(lesson.related_tutorial_id);
            }}
            title={t.lesHelpVideo}
            aria-label={t.lesHelpVideo}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#27272a] bg-[#141416] hover:bg-[#18181b] hover:border-[#3f3f46] px-2.5 py-1 text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="shrink-0"
            >
              <circle cx="12" cy="12" r="10" />
              <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
            </svg>
            <span className="hidden sm:inline">{t.navTutorials}</span>
          </button>
        ) : (
          <span className="w-12" />
        )}
      </div>

      {skipTestFailed ? (
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-5 bg-[#09090b]">
          <PiMascot state="sad" theme={theme} size={132} />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              {lang === 'en'
                ? 'Chapter Test'
                : lang === 'ru'
                ? 'Тест раздела'
                : 'Kapitel-Test'}
            </p>
            <h3 className="text-[22px] font-bold tracking-tight text-[#fafafa] mt-1">
              {lang === 'en'
                ? 'Not quite yet'
                : lang === 'ru'
                ? 'Пока не пройдено'
                : 'Test nicht bestanden'}
            </h3>
            <p className="text-[13px] text-[#a1a1aa] mt-1.5 max-w-[290px] mx-auto leading-relaxed">
              {lang === 'en'
                ? `You made more than ${maxSkipMistakes} mistakes. Review the previous topics or try the test again.`
                : lang === 'ru'
                ? `Допущено больше ${maxSkipMistakes} ошибок. Повтори предыдущие темы или попробуй снова.`
                : `Du hast mehr als ${maxSkipMistakes} Fehler gemacht. Übe die vorherigen Themen oder versuche den Test noch einmal.`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full max-w-[260px]">
            <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#a1a1aa]">
                {lang === 'en' ? 'Mistakes' : lang === 'ru' ? 'Ошибки' : 'Fehler'}
              </p>
              <p className="font-mono text-[20px] font-bold text-[#dc2626] mt-0.5">
                {skipMistakesCount}
              </p>
            </div>
            <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#a1a1aa]">{t.lesHits}</p>
              <p className="font-mono text-[20px] font-bold text-[#fafafa] mt-0.5">
                {firstTryCorrectCount}/{baseQuestions.length}
              </p>
            </div>
          </div>

          <div className="w-full max-w-[300px] space-y-2.5">
            <button
              type="button"
              onClick={handleRetrySkipTest}
              className="keep-dark-btn w-full rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-3.5 text-[14px] font-semibold transition-colors cursor-pointer"
            >
              {lang === 'en' ? 'Try again' : lang === 'ru' ? 'Попробовать снова' : 'Nochmal versuchen'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full border border-[#27272a] bg-[#141416] hover:bg-[#18181b] text-[#fafafa] py-3 text-[13.5px] font-semibold transition-colors cursor-pointer"
            >
              {t.lesBackToPath}
            </button>
          </div>
        </div>
      ) : finished ? (() => {
        const doubleXpActive = !previewMode && !isSkipTest && getDoubleXpEventStatus().active;
        const displayedXp = doubleXpActive ? lesson.xp_reward * 2 : lesson.xp_reward;
        return (
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-5 bg-[#09090b]">
          <PiMascot state="happy" theme={theme} size={132} />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              {isSkipTest
                ? lang === 'en'
                  ? 'Chapter Unlocked'
                  : lang === 'ru'
                  ? 'Раздел открыт'
                  : 'Kapitel freigeschaltet'
                : previewMode
                ? t.lesPreviewDone
                : t.lesFinished}
            </p>
            <h3 className="text-[24px] font-bold tracking-tight text-[#fafafa] mt-1">
              {isSkipTest
                ? lang === 'en'
                  ? 'Test passed!'
                  : lang === 'ru'
                  ? 'Тест пройден!'
                  : 'Test bestanden!'
                : t.lesGreatJob}
            </h3>
            <p className="text-[13px] text-[#a1a1aa] mt-1.5">
              {previewMode ? (
                lang === 'en'
                  ? 'No XP or progress are saved in preview mode.'
                  : lang === 'ru'
                  ? 'В режиме предпросмотра XP и прогресс не сохраняются.'
                  : 'Im Vorschau-Modus werden keine XP oder Fortschritte gespeichert.'
              ) : lang === 'en' ? (
                <>
                  You earned <span className="font-mono text-[#fafafa]">+{displayedXp} XP</span> and
                  saved your progress.
                </>
              ) : lang === 'ru' ? (
                <>
                  Ты заработал <span className="font-mono text-[#fafafa]">+{displayedXp} XP</span> и
                  сохранил свой прогресс.
                </>
              ) : (
                <>
                  Du hast <span className="font-mono text-[#fafafa]">+{displayedXp} XP</span> gesammelt
                  und deinen Fortschritt gespeichert.
                </>
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full max-w-[260px]">
            <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3">
              <div className="flex items-center justify-center gap-1.5">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#a1a1aa]">XP</p>
                {doubleXpActive && (
                  <span className="keep-dark-badge rounded bg-[#27272a] px-1.5 py-0.2 font-mono text-[9px] font-bold text-[#fafafa]">
                    2× XP
                  </span>
                )}
              </div>
              <p className="font-mono text-[20px] font-bold text-[#fafafa] mt-0.5">
                +{displayedXp}
              </p>
            </div>
            <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#a1a1aa]">{t.lesHits}</p>
              <p className="font-mono text-[20px] font-bold text-[#fafafa] mt-0.5">
                {firstTryCorrectCount}/{baseQuestions.length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="keep-dark-btn w-full rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-3.5 text-[14px] font-semibold transition-colors cursor-pointer"
          >
            {t.lesBackToPath}
          </button>
        </div>
        );
      })() : baseQuestions.length === 0 ? (
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-4 bg-[#09090b]">
          <PiMascot state="thinking" theme={theme} size={110} />
          <p className="text-sm font-semibold text-[#fafafa]">
            {lang === 'en'
              ? 'No exercises have been added for this lesson yet.'
              : lang === 'ru'
              ? 'Для этого урока задания пока не добавлены.'
              : 'Für diese Lektion sind noch keine Aufgaben hinterlegt.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="keep-dark-btn rounded-full bg-[#fafafa] text-[#18181b] px-6 py-2.5 text-xs font-semibold cursor-pointer"
          >
            {t.lesBackToPath}
          </button>
        </div>
      ) : (
        <div className="flex-1 min-h-0 px-4 py-3 flex flex-col gap-3 overflow-hidden bg-[#09090b] max-w-[680px] mx-auto w-full">
          <div className="space-y-3 shrink-0">
            {/* Segmented Dotted Progress Bar */}
            <div
              className="flex items-center gap-1.5 w-full"
              role="progressbar"
              aria-valuenow={completedCount}
              aria-valuemin={0}
              aria-valuemax={baseQuestions.length}
            >
              {baseQuestions.map((_, idx) => {
                const isDoneSeg = idx < completedCount;
                const isCurrentSeg = !finished && idx === activeSegmentIdx;
                const justCompletedSeg =
                  selectedOption !== null && isCorrect && idx === completedCount - 1;
                return (
                  <div
                    key={justCompletedSeg ? `${idx}-done-${correctBurstKey}` : idx}
                    className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                      justCompletedSeg
                        ? 'progress-bar-fill bg-[#fafafa] animate-segment-pop shadow-[0_0_12px_rgba(250,250,250,0.65)]'
                        : isDoneSeg
                        ? 'progress-bar-fill bg-[#fafafa]'
                        : isCurrentSeg
                        ? 'progress-bar-fill bg-[#fafafa] shadow-[0_0_8px_rgba(255,255,255,0.4)]'
                        : 'bg-[#27272a]'
                    }`}
                  />
                );
              })}
            </div>

            {/* Mascot + Question Header */}
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center shrink-0 w-[62px] h-[62px]">
                {selectedOption !== null && isCorrect && (
                  <div
                    key={correctBurstKey}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
                  >
                    {/* Staggered monochrome expansion rings */}
                    <span className="dopamine-ring animate-dopamine-ring absolute w-11 h-11 rounded-full border-2 border-[#fafafa]/80" />
                    <span
                      style={{ animationDelay: '110ms' }}
                      className="dopamine-ring animate-dopamine-ring absolute w-9 h-9 rounded-full border border-[#fafafa]/55"
                    />
                    {/* 14 crisp geometric monochrome particles bursting outward */}
                    {[
                      { px: '0px', py: '-96px', pr: '45deg', cls: 'w-2 h-2 rounded-full' },
                      { px: '36px', py: '-88px', pr: '120deg', cls: 'w-1.5 h-3 rounded-full' },
                      { px: '72px', py: '-64px', pr: '45deg', cls: 'w-2 h-2 rotate-45 rounded-[2px]' },
                      { px: '98px', py: '-28px', pr: '150deg', cls: 'w-1.5 h-3.5 rounded-full' },
                      { px: '108px', py: '12px', pr: '90deg', cls: 'w-2 h-2 rounded-full' },
                      { px: '84px', py: '48px', pr: '45deg', cls: 'w-2 h-2 rotate-45 rounded-[2px]' },
                      { px: '44px', py: '72px', pr: '130deg', cls: 'w-1.5 h-2.5 rounded-full' },
                      { px: '0px', py: '82px', pr: '60deg', cls: 'w-1.5 h-1.5 rounded-full' },
                      { px: '-46px', py: '70px', pr: '-120deg', cls: 'w-2 h-2 rotate-45 rounded-[2px]' },
                      { px: '-80px', py: '44px', pr: '-60deg', cls: 'w-1.5 h-3 rounded-full' },
                      { px: '-94px', py: '8px', pr: '-90deg', cls: 'w-2 h-2 rounded-full' },
                      { px: '-86px', py: '-34px', pr: '-140deg', cls: 'w-1.5 h-3.5 rounded-full' },
                      { px: '-62px', py: '-68px', pr: '-45deg', cls: 'w-2 h-2 rotate-45 rounded-[2px]' },
                      { px: '-28px', py: '-88px', pr: '-110deg', cls: 'w-1.5 h-2.5 rounded-full' },
                    ].map((p, idx) => (
                      <span
                        key={idx}
                        style={
                          {
                            '--px': p.px,
                            '--py': p.py,
                            '--pr': p.pr,
                            animationDelay: `${(idx % 3) * 28}ms`,
                          } as React.CSSProperties
                        }
                        className={`dopamine-particle animate-dopamine-particle absolute left-1/2 top-1/2 bg-[#fafafa] ${p.cls}`}
                      />
                    ))}
                    {/* Rising tactile reward badge */}
                    <span className="dopamine-float-pill animate-float-reward keep-dark-btn absolute left-1/2 -top-2 inline-flex items-center gap-1 rounded-full border border-[#3f3f46] bg-[#fafafa] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[#18181b] shadow-lg whitespace-nowrap">
                      <span>✓</span>
                      {correctStreak >= 2 && <span>{correctStreak}×</span>}
                    </span>
                  </div>
                )}
                <div
                  key={isCorrect ? `pop-${correctBurstKey}` : 'idle'}
                  className={isCorrect ? 'animate-dopamine-hop' : ''}
                >
                  <PiMascot
                    state={mascotMood}
                    theme="currentColor"
                    size={62}
                    className="text-[#fafafa]"
                  />
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[#fafafa] leading-snug">
                  {currentQ ? <SmartMath text={currentQ.prompt} /> : null}
                </h3>
              </div>
            </div>

            {/* LaTeX Formula Box */}
            {currentQ?.formula && (
              <div className="rounded-2xl border border-[#27272a]/90 bg-[#141416] px-4 py-3 text-center text-[#fafafa] overflow-x-auto no-scrollbar">
                <MathFormula
                  math={currentQ.formula}
                  className="text-[15.5px] text-[#fafafa]"
                />
              </div>
            )}

            {/* Optional Value Table (LaTeX Headers & Values) */}
            {currentQ?.tableData &&
              Array.isArray(currentQ.tableData.x) &&
              Array.isArray(currentQ.tableData.fx) && (
              <div className="rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden text-xs">
                <div
                  className="grid border-b border-[#27272a] text-[#a1a1aa]"
                  style={{
                    gridTemplateColumns: `repeat(${currentQ.tableData.x.length + 1}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="p-2.5 border-r border-[#27272a] text-center">
                    <MathFormula math="x" />
                  </div>
                  {currentQ.tableData.x.map((val, i) => (
                    <div
                      key={i}
                      className={`p-2.5 text-center ${
                        i < currentQ.tableData!.x.length - 1
                          ? 'border-r border-[#27272a]'
                          : 'text-[#fafafa] font-semibold'
                      }`}
                    >
                      <MathFormula math={String(val ?? '')} />
                    </div>
                  ))}
                </div>
                <div
                  className="grid text-[#fafafa]"
                  style={{
                    gridTemplateColumns: `repeat(${currentQ.tableData.fx.length + 1}, minmax(0, 1fr))`,
                  }}
                >
                  <div className="p-2.5 border-r border-[#27272a] text-[#a1a1aa] text-center">
                    <MathFormula math="f(x)" />
                  </div>
                  {currentQ.tableData.fx.map((val, i) => {
                    const cellStr = String(val ?? '');
                    const isBlank = cellStr.trim() === '?';
                    return (
                      <div
                        key={i}
                        className={`p-2.5 text-center ${
                          i < currentQ.tableData!.fx.length - 1 ? 'border-r border-[#27272a]' : ''
                        } ${isBlank ? 'font-bold bg-[#27272a]/70' : ''}`}
                      >
                        <MathFormula
                          math={isBlank && isCorrect ? String(currentQ.correctAnswer ?? '') : cellStr}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Answer Input (interactive widget, free-text input, or answer choices) */}
            {currentQ?.inputType === 'slope_triangle' ||
            currentQ?.inputType === 'angle_slider' ||
            currentQ?.inputType === 'number_line' ||
            currentQ?.inputType === 'match_pairs' ? (
              <div className="space-y-3">
                <InteractiveExercise
                  question={currentQ}
                  disabled={selectedOption !== null}
                  checked={selectedOption !== null}
                  onChangeAnswer={handleInteractiveChange}
                />
                {selectedOption === null && (
                  <button
                    type="button"
                    disabled={!interactiveState}
                    onClick={handleSubmitInteractive}
                    className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] disabled:opacity-35 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                  >
                    {t.lesCheckAnswer}
                  </button>
                )}
              </div>
            ) : currentQ?.inputType === 'text' ? (
              <form onSubmit={handleSubmitTypedAnswer} className="space-y-1.5">
                <div
                  className={`relative overflow-hidden flex items-center gap-1.5 rounded-2xl border pl-3.5 pr-1.5 py-1.5 transition-colors ${
                    selectedOption !== null
                      ? isCorrect
                        ? 'border-[#fafafa] bg-[#141416] animate-answer-correct shadow-[0_0_20px_rgba(250,250,250,0.18)]'
                        : 'border-[#dc2626] bg-[#dc2626]/10'
                      : 'border-[#27272a] bg-[#141416] focus-within:border-[#3f3f46]'
                  }`}
                >
                  {selectedOption !== null && isCorrect && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-shimmer-sweep"
                    />
                  )}
                  <input
                    ref={typedInputRef}
                    type="text"
                    inputMode={isNumericInput ? 'decimal' : 'text'}
                    enterKeyHint="done"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    disabled={selectedOption !== null}
                    value={typedAnswer}
                    onChange={(e) => {
                      setTypedAnswer(e.target.value);
                      if (typedError) setTypedError(null);
                    }}
                    placeholder={t.lesInputPlaceholder}
                    className="flex-1 min-w-0 bg-transparent text-[14.5px] font-medium text-[#fafafa] placeholder:text-[#71717a] focus:outline-none py-1 select-text"
                  />
                  {isNumericInput && selectedOption === null && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setTypedAnswer((prev) =>
                            prev.startsWith('-') ? prev.slice(1) : `-${prev}`
                          );
                          if (typedError) setTypedError(null);
                          typedInputRef.current?.focus();
                        }}
                        aria-label="Minus"
                        title="−"
                        className="w-7 h-7 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[13px] font-mono font-semibold text-[#a1a1aa] hover:text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setTypedAnswer((prev) => {
                            if (prev.includes('/') || !/\d/.test(prev)) return prev;
                            return `${prev}/`;
                          });
                          if (typedError) setTypedError(null);
                          typedInputRef.current?.focus();
                        }}
                        aria-label="Bruchstrich"
                        title="/"
                        className="w-7 h-7 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] text-[13px] font-mono font-semibold text-[#a1a1aa] hover:text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        /
                      </button>
                    </div>
                  )}
                  {currentQ.answerUnit && (
                    <span className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] px-2 py-0.5 font-mono text-[11.5px] font-semibold text-[#a1a1aa]">
                      {currentQ.answerUnit}
                    </span>
                  )}
                  {selectedOption === null && (
                    <button
                      type="submit"
                      disabled={!typedAnswer.trim()}
                      aria-label={t.lesCheckAnswer}
                      title={t.lesCheckAnswer}
                      className="keep-dark-btn w-9 h-9 rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] disabled:opacity-35 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </button>
                  )}
                </div>

                {selectedOption === null && typedError && (
                  <p className="text-[11px] font-medium text-[#dc2626] px-1">
                    {typedError}
                  </p>
                )}
              </form>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {displayOptions.map((opt, optIdx) => {
                  const isPicked = selectedOption === opt;
                  const isRightOption = opt === currentQ?.correctAnswer;
                  let cls =
                    'touch-manipulation select-none rounded-2xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] py-2.5 px-3 text-[13.5px] font-medium text-[#fafafa] transition-all active:scale-[0.985] cursor-pointer flex items-center justify-center min-h-[52px]';
                  if (selectedOption !== null) {
                    if (isPicked && isRightOption) {
                      cls =
                        'keep-dark-btn relative overflow-hidden touch-manipulation select-none rounded-2xl border border-[#fafafa] bg-[#fafafa] text-[#09090b] py-2.5 px-3 text-[13.5px] font-semibold transition-all animate-answer-correct shadow-[0_0_24px_rgba(250,250,250,0.28)] flex items-center justify-center min-h-[52px]';
                    } else if (isPicked && !isRightOption) {
                      cls =
                        'touch-manipulation select-none rounded-2xl border border-[#dc2626] bg-[#dc2626]/15 text-[#fafafa] py-2.5 px-3 text-[13.5px] font-semibold transition-all flex items-center justify-center min-h-[52px]';
                    } else {
                      cls =
                        'touch-manipulation select-none rounded-2xl border border-[#27272a]/70 bg-[#141416] py-2.5 px-3 text-[13.5px] font-medium text-[#fafafa] opacity-40 pointer-events-none transition-all flex items-center justify-center min-h-[52px]';
                    }
                  }
                  return (
                    <button
                      key={`${stepIdx}-${optIdx}`}
                      type="button"
                      disabled={selectedOption !== null}
                      onPointerDown={(e) => {
                        if (e.pointerType === 'pen' && selectedOption === null) {
                          penDownOptRef.current = { opt, time: performance.now() };
                        }
                      }}
                      onPointerUp={(e) => {
                        if (
                          e.pointerType === 'pen' &&
                          selectedOption === null &&
                          penDownOptRef.current?.opt === opt
                        ) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const tol = 8;
                          const inside =
                            e.clientX >= rect.left - tol &&
                            e.clientX <= rect.right + tol &&
                            e.clientY >= rect.top - tol &&
                            e.clientY <= rect.bottom + tol;
                          penDownOptRef.current = null;
                          if (inside) {
                            lastPenSelectAtRef.current = performance.now();
                            handleSelectOption(opt);
                          }
                        }
                      }}
                      onClick={() => {
                        if (performance.now() - lastPenSelectAtRef.current < 350) return;
                        handleSelectOption(opt);
                      }}
                      className={cls}
                    >
                      {selectedOption !== null && isPicked && isRightOption && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-black/15 to-transparent animate-shimmer-sweep"
                        />
                      )}
                      <span className="relative pointer-events-none select-none">
                        <SmartMath text={opt} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Interactive Scratchpad (Draw with finger/Pencil/mouse or Type) filling empty space */}
          <LessonScratchpad theme={theme} resetKey={`${lesson.id}-${stepIdx}`} />

          {/* Unified Bottom Feedback & Action Dock (only mounts after answering, zero question jump) */}
          {(saveError || (selectedOption !== null && currentQ)) && (
            <div className="space-y-2 shrink-0">
              {saveError && (
                <p className="text-[11px] text-[#dc2626] bg-[#dc2626]/10 border border-[#dc2626]/30 rounded-xl px-3 py-1.5">
                  {saveError}
                </p>
              )}

              {selectedOption !== null && currentQ && (
                <div className="animate-accordion-open rounded-2xl border border-[#27272a] bg-[#141416] p-3 space-y-2.5">
                  {isCorrect ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-[#fafafa] shrink-0"
                          >
                            <polyline points="20 6 9 17 4 12" className="animate-check-draw" />
                          </svg>
                          <p className="text-[12.5px] font-semibold text-[#fafafa] truncate">
                            {t.lesCorrectTitle}
                          </p>
                        </div>
                        {correctStreak >= 2 && (
                          <span
                            key={`streak-${correctBurstKey}`}
                            className="animate-dopamine-pop shrink-0 rounded-full border border-[#3f3f46] bg-[#18181b] px-2 py-0.5 font-mono text-[10px] font-bold text-[#fafafa]"
                          >
                            {correctStreak}×{' '}
                            {lang === 'en' ? 'streak' : lang === 'ru' ? 'подряд' : 'in Folge'}
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[#a1a1aa] leading-snug line-clamp-2">
                        <SmartMath text={currentQ.explanation} />
                      </p>
                      {answerWarning && (
                        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11.5px] font-medium text-amber-300 leading-snug">
                          {answerWarning}
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleNext}
                        className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
                      >
                        {saving
                          ? t.lesSaving
                          : stepIdx + 1 < queue.length
                          ? t.lesNextTask
                          : t.lesFinishBtn}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-[#dc2626] shrink-0" />
                          <p className="text-[12.5px] font-semibold text-[#fafafa] truncate">
                            {t.lesWrongTitle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setHintRevealed(true);
                          }}
                          className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] hover:border-[#3f3f46] px-2.5 py-1 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="shrink-0"
                          >
                            <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
                            <path d="M9 18h6" />
                            <path d="M10 22h4" />
                          </svg>
                          <span>{t.lesHintLabel}</span>
                        </button>
                      </div>

                      <div className={`grid gap-2 ${onAskPiExplain ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        {onAskPiExplain && (
                          <button
                            type="button"
                            onClick={handleAskPiExplain}
                            className="group rounded-xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] hover:border-[#3f3f46] text-[#fafafa] py-2.5 px-3 flex items-center justify-center gap-2 text-[12.5px] font-semibold transition-all active:scale-[0.985] cursor-pointer"
                          >
                            <PiMascot
                              state="thinking"
                              theme="currentColor"
                              size={18}
                              className="shrink-0"
                            />
                            <span className="truncate">{t.navAskPi}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleNext}
                          className="group keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 px-3 flex items-center justify-center gap-1.5 text-[12.5px] font-semibold transition-colors cursor-pointer"
                        >
                          <span className="truncate">
                            {saving
                              ? t.lesSaving
                              : stepIdx + 1 < queue.length
                              ? t.lesUnderstoodNext
                              : t.lesFinishBtn}
                          </span>
                          {!saving && stepIdx + 1 < queue.length && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="shrink-0 transition-transform group-hover:translate-x-0.5"
                            >
                              <path d="m9 18 6-6-6-6" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Pop-up Hint Dialog (does not shift lesson layout) */}
      {hintRevealed && currentQ && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setHintRevealed(false);
          }}
          className="absolute inset-0 z-[60] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="animate-modal-enter w-full max-w-[330px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4 text-center">
            <div className="mx-auto w-12 h-12 rounded-2xl border border-[#27272a] bg-[#09090b] flex items-center justify-center text-[#fafafa]">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
                <path d="M9 18h6" />
                <path d="M10 22h4" />
              </svg>
            </div>
            <div className="space-y-1.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                {t.lesHintLabel}
              </p>
              <div className="text-[13px] text-[#fafafa] leading-relaxed">
                <SmartMath text={currentQ.hint || currentQ.explanation} />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setHintRevealed(false);
              }}
              className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
            >
              {t.obUnderstood}
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Dialog before cancelling an active lesson */}
      {showExitConfirm && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowExitConfirm(false);
          }}
          className="absolute inset-0 z-[60] bg-[#09090b]/85 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="animate-modal-enter w-full max-w-[330px] rounded-[24px] border border-[#27272a] bg-[#141416] p-5 shadow-2xl space-y-4 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl border border-[#27272a] bg-[#09090b] flex items-center justify-center">
              <PiMascot state="sad" theme={theme} size={42} />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-[17px] font-bold tracking-tight text-[#fafafa]">
                {t.lesExitTitle}
              </h4>
              <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">
                {t.lesExitSub}
              </p>
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowExitConfirm(false);
                }}
                className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {t.lesExitStay}
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowExitConfirm(false);
                  onClose();
                }}
                className="w-full rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 text-[#dc2626] py-2.5 text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {t.lesExitConfirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
