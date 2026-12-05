import React, { useEffect, useState } from 'react';
import {
  playCorrectSound,
  playLessonCompleteSound,
  playTapSound,
  playWrongSound,
} from '../lib/sounds';
import { PiMascot, type PiState } from './mascot/PiMascot';
import { MathFormula, SmartMath } from './MathText';
import type { Lesson } from '../types/database';

interface LessonModalProps {
  lesson: Lesson | null;
  theme: 'dark' | 'light';
  onClose: () => void;
  onCompleteLesson: (lesson: Lesson, score: number) => Promise<void>;
  onOpenRelatedTutorial: (tutorialId: string | null) => void;
}

export const LessonModal: React.FC<LessonModalProps> = ({
  lesson,
  theme,
  onClose,
  onCompleteLesson,
  onOpenRelatedTutorial,
}) => {
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [mascotMood, setMascotMood] = useState<PiState>('thinking');
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setQuestionIdx(0);
    setSelectedOption(null);
    setIsCorrect(null);
    setCorrectCount(0);
    setMascotMood('thinking');
    setFinished(false);
    setSaving(false);
  }, [lesson?.id]);

  if (!lesson) return null;

  const questions = lesson.questions.length > 0 ? lesson.questions : [];
  const currentQ = questions[questionIdx];

  const handleSelectOption = (opt: string) => {
    if (!currentQ || selectedOption !== null) return;
    setSelectedOption(opt);
    const right = opt === currentQ.correctAnswer;
    setIsCorrect(right);
    if (right) {
      setCorrectCount((prev) => prev + 1);
      setMascotMood('happy');
      playCorrectSound();
    } else {
      setMascotMood('sad');
      playWrongSound();
    }
  };

  const handleNext = async () => {
    if (questionIdx + 1 < questions.length) {
      playTapSound();
      setQuestionIdx((prev) => prev + 1);
      setSelectedOption(null);
      setIsCorrect(null);
      setMascotMood('thinking');
    } else {
      setSaving(true);
      setMascotMood('happy');
      const finalScore = Math.round((correctCount / Math.max(1, questions.length)) * 100);
      try {
        await onCompleteLesson(lesson, finalScore);
        playLessonCompleteSound();
        setFinished(true);
      } finally {
        setSaving(false);
      }
    }
  };

  const handleRetryWrong = () => {
    setSelectedOption(null);
    setIsCorrect(null);
    setMascotMood('thinking');
  };

  const progressPct = finished
    ? 100
    : Math.round(((questionIdx + (selectedOption ? 1 : 0)) / Math.max(1, questions.length)) * 100);

  return (
    <div className="absolute inset-0 z-50 bg-[#09090b] flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-[#27272a] bg-[#09090b]">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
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
          Abbrechen
        </button>
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
          {lesson.unit_label} · Aufgabe {Math.min(questionIdx + 1, questions.length)}/{questions.length}
        </span>
        <span className="w-12" />
      </div>

      {finished ? (
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-5 bg-[#09090b]">
          <PiMascot state="happy" theme={theme} size={132} />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              Lektion abgeschlossen
            </p>
            <h3 className="text-[24px] font-bold tracking-tight text-[#fafafa] mt-1">
              Stark gemacht!
            </h3>
            <p className="text-[13px] text-[#a1a1aa] mt-1.5">
              Du hast <span className="font-mono text-[#fafafa]">+{lesson.xp_reward} XP</span> gesammelt
              und deinen Fortschritt gespeichert.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full max-w-[260px]">
            <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#a1a1aa]">XP</p>
              <p className="font-mono text-[20px] font-bold text-[#fafafa] mt-0.5">
                +{lesson.xp_reward}
              </p>
            </div>
            <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3">
              <p className="text-[10px] uppercase tracking-[0.12em] text-[#a1a1aa]">Treffer</p>
              <p className="font-mono text-[20px] font-bold text-[#fafafa] mt-0.5">
                {correctCount}/{questions.length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="keep-dark-btn w-full rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-3.5 text-[14px] font-semibold transition-colors cursor-pointer"
          >
            Weiter zum Lernpfad
          </button>
        </div>
      ) : (
        <div className="flex-1 p-5 flex flex-col justify-between overflow-y-auto no-scrollbar bg-[#09090b]">
          <div className="space-y-4">
            {/* Progress bar */}
            <div className="h-1.5 w-full rounded-full bg-[#27272a] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#fafafa] transition-all duration-300"
                style={{ width: `${Math.max(12, progressPct)}%` }}
              />
            </div>

            {/* Mascot + Question Header */}
            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-2xl border border-[#27272a] bg-[#141416] flex items-center justify-center shrink-0">
                <PiMascot state={mascotMood} theme={theme} size={52} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                  {lesson.title}
                </p>
                <h3 className="text-[17px] font-bold text-[#fafafa] leading-snug mt-0.5">
                  {currentQ ? <SmartMath text={currentQ.prompt} /> : null}
                </h3>
              </div>
            </div>

            {/* LaTeX Formula Box */}
            {currentQ?.formula && (
              <div className="rounded-2xl border border-[#27272a] bg-[#141416] px-4 py-3.5 text-center text-[#fafafa] overflow-x-auto no-scrollbar">
                <MathFormula
                  math={currentQ.formula}
                  className="text-[17px] text-[#fafafa]"
                />
              </div>
            )}

            {/* Optional Value Table (LaTeX Headers & Values) */}
            {currentQ?.tableData && (
              <div className="rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden text-xs">
                <div className="grid grid-cols-4 border-b border-[#27272a] text-[#a1a1aa]">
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
                      <MathFormula math={val} />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-4 text-[#fafafa]">
                  <div className="p-2.5 border-r border-[#27272a] text-[#a1a1aa] text-center">
                    <MathFormula math="f(x)" />
                  </div>
                  {currentQ.tableData.fx.map((val, i) => {
                    const isBlank = val === '?';
                    return (
                      <div
                        key={i}
                        className={`p-2.5 text-center ${
                          i < currentQ.tableData!.fx.length - 1 ? 'border-r border-[#27272a]' : ''
                        } ${isBlank ? 'font-bold bg-[#27272a]/70' : ''}`}
                      >
                        <MathFormula math={isBlank && isCorrect ? currentQ.correctAnswer : val} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Answer Choices (LaTeX rendered) */}
            <div className="grid grid-cols-2 gap-2.5">
              {currentQ?.options.map((opt) => {
                const isPicked = selectedOption === opt;
                const isRightOption = opt === currentQ.correctAnswer;
                let cls =
                  'rounded-xl border border-[#27272a] bg-[#141416] hover:border-[#3f3f46] py-3 px-2.5 text-sm font-medium text-[#fafafa] transition-colors cursor-pointer flex items-center justify-center min-h-[48px]';
                if (selectedOption !== null) {
                  if (isPicked && isRightOption) {
                    cls =
                      'keep-dark-btn rounded-xl border border-[#fafafa] bg-[#fafafa] text-[#09090b] py-3 px-2.5 text-sm font-semibold transition-colors flex items-center justify-center min-h-[48px]';
                  } else if (isPicked && !isRightOption) {
                    cls =
                      'rounded-xl border border-[#dc2626] bg-[#dc2626]/15 text-[#fafafa] py-3 px-2.5 text-sm font-semibold transition-colors flex items-center justify-center min-h-[48px]';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSelectOption(opt)}
                    className={cls}
                  >
                    <SmartMath text={opt} />
                  </button>
                );
              })}
            </div>

            {/* Feedback with LaTeX */}
            {selectedOption !== null && currentQ && (
              <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3.5 space-y-1">
                <p className="text-[12px] font-semibold text-[#fafafa]">
                  {isCorrect ? 'Richtig gelöst!' : 'Noch nicht ganz richtig'}
                </p>
                <p className="text-[12px] text-[#a1a1aa] leading-relaxed">
                  <SmartMath text={currentQ.explanation} />
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-4">
            {selectedOption !== null && (
              <button
                type="button"
                disabled={saving}
                onClick={isCorrect ? handleNext : handleRetryWrong}
                className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-3 text-[13px] font-semibold transition-colors cursor-pointer"
              >
                {saving
                  ? 'Fortschritt wird gespeichert...'
                  : !isCorrect
                  ? 'Nochmal versuchen'
                  : questionIdx + 1 < questions.length
                  ? 'Nächste Aufgabe →'
                  : 'Lektion abschließen'}
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenRelatedTutorial(lesson.related_tutorial_id)}
              className="w-full rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] text-[#fafafa] py-3 text-xs font-semibold transition-colors cursor-pointer"
            >
              Hilfe? Video-Tutorial ansehen →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
