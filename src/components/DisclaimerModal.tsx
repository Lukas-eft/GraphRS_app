import React, { useState } from 'react';
import { useI18n } from '../lib/i18n';
import { playTapSound } from '../lib/sounds';

interface DisclaimerModalProps {
  open: boolean;
  onAccept: () => void;
}

const COPY = {
  de: {
    eyebrow: 'Wichtiger Hinweis',
    title: 'Schulprojekt & Disclaimer',
    intro:
      'Bevor du Graph.rs(a) nutzt, lies und bestätige bitte kurz die folgenden Hinweise:',
    points: [
      {
        title: 'Nicht-kommerzielles Schulprojekt',
        body: 'Diese Anwendung wurde ausschließlich im Rahmen eines schulischen Bildungsprojekts erstellt und verfolgt keinerlei kommerzielle Interessen oder Gewinnabsichten.',
      },
      {
        title: 'Kein Wettbewerb mit bestehender Software',
        body: 'Graph.rs(a) steht in keiner Verbindung zu bestehenden Lernplattformen, Verlagen oder KI-Anbietern und beabsichtigt ausdrücklich nicht, mit existierender Software oder Marken zu konkurrieren.',
      },
      {
        title: 'Takedown- & Entfernungsanfragen',
        body: 'Sollten Inhalte, Bezeichnungen oder Designelemente versehentlich Rechte Dritter berühren, kann jederzeit eine Takedown-Anfrage gestellt werden. Betroffene Inhalte werden umgehend geprüft und entfernt.',
      },
      {
        title: 'Nutzung auf eigene Verantwortung',
        body: 'Aufgaben, Lerninhalte und KI-gestützte Erklärungen dienen ausschließlich zu Demonstrations- und Übungszwecken ohne Gewähr auf Vollständigkeit oder Fehlerfreiheit.',
      },
    ],
    takedownLabel: 'Takedown-Anfrage stellen (GitHub Issues)',
    checkbox:
      'Ich habe verstanden, dass dies ein nicht-kommerzielles Schulprojekt ist und akzeptiere diesen Hinweis.',
    acceptBtn: 'Verstanden & Fortfahren',
  },
  en: {
    eyebrow: 'Important Notice',
    title: 'School Project & Disclaimer',
    intro:
      'Before using Graph.rs(a), please read and acknowledge the following notice:',
    points: [
      {
        title: 'Non-Commercial School Project',
        body: 'This application was created purely as a non-commercial educational school project with no financial or commercial intent.',
      },
      {
        title: 'No Competition with Existing Software',
        body: 'Graph.rs(a) is not affiliated with any commercial learning platforms, publishers, or AI providers and does not intend to compete with existing software or trademarks.',
      },
      {
        title: 'Takedown & Removal Requests',
        body: 'If any content, naming, or design element unintentionally affects third-party rights, a takedown request can be submitted at any time and will be addressed promptly.',
      },
      {
        title: 'Educational Purpose Only',
        body: 'Exercises, study materials, and AI-generated explanations are provided solely for demonstration and practice without warranty.',
      },
    ],
    takedownLabel: 'Submit a Takedown Request (GitHub Issues)',
    checkbox:
      'I understand that this is a non-commercial school project and accept this disclaimer.',
    acceptBtn: 'Understand & Continue',
  },
  ru: {
    eyebrow: 'Важное уведомление',
    title: 'Школьный проект и отказ от ответственности',
    intro:
      'Перед использованием Graph.rs(a) пожалуйста прочитай и подтверди следующее уведомление:',
    points: [
      {
        title: 'Некоммерческий школьный проект',
        body: 'Это приложение создано исключительно как учебный школьный проект и не преследует коммерческих целей.',
      },
      {
        title: 'Не конкурирует с существующим ПО',
        body: 'Graph.rs(a) не связано с коммерческими платформами или ИИ-сервисами и не ставит целью конкурировать с существующими программами или брендами.',
      },
      {
        title: 'Запрос на удаление (Takedown)',
        body: 'Если какие-либо материалы или элементы дизайна случайно затрагивают права третьих лиц, вы можете в любой момент отправить запрос на удаление — мы оперативно рассмотрим и удалим их.',
      },
      {
        title: 'Только для учебных целей',
        body: 'Задания и объяснения ИИ предназначены исключительно для демонстрации и практики без гарантии безошибочности.',
      },
    ],
    takedownLabel: 'Отправить запрос на удаление (GitHub Issues)',
    checkbox:
      'Я понимаю, что это некоммерческий школьный проект, и принимаю эти условия.',
    acceptBtn: 'Понятно и продолжить',
  },
} as const;

export const DisclaimerModal: React.FC<DisclaimerModalProps> = ({ open, onAccept }) => {
  const { lang } = useI18n();
  const [checked, setChecked] = useState(false);

  if (!open) return null;

  const c = COPY[lang] || COPY.de;

  return (
    <div
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="safe-area-modal absolute inset-0 z-[100] bg-[#09090b]/92 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="animate-modal-enter w-full max-w-[400px] max-h-full rounded-[26px] border border-[#27272a] bg-[#141416] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="shrink-0 px-5 pt-5 pb-3 border-b border-[#27272a]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl border border-[#27272a] bg-[#09090b] flex items-center justify-center text-[#fafafa] shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                <path d="M12 8v4" />
                <path d="M12 16h.01" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                {c.eyebrow}
              </p>
              <h2 className="text-[17px] font-bold tracking-tight text-[#fafafa] leading-snug">
                {c.title}
              </h2>
            </div>
          </div>
          <p className="text-[12px] text-[#a1a1aa] leading-relaxed mt-2.5">{c.intro}</p>
        </div>

        {/* Scrollable Points */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-3.5 space-y-2.5">
          {c.points.map((pt, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-[#27272a] bg-[#09090b] p-3 space-y-1"
            >
              <p className="text-[12.5px] font-semibold text-[#fafafa] leading-snug">
                {pt.title}
              </p>
              <p className="text-[11.5px] text-[#a1a1aa] leading-relaxed">{pt.body}</p>
            </div>
          ))}

          <a
            href="https://github.com/Lukas-eft/GraphRS_app/issues/new?title=Takedown+Request"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-3.5 py-2.5 text-[11.5px] font-medium text-[#e4e4e7] hover:text-[#fafafa] flex items-center justify-between gap-2 transition-colors"
          >
            <span className="truncate">{c.takedownLabel}</span>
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
              className="shrink-0 text-[#a1a1aa]"
            >
              <path d="M15 3h6v6" />
              <path d="M10 14 21 3" />
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            </svg>
          </a>
        </div>

        {/* Footer Acceptance */}
        <div className="shrink-0 px-5 pt-3 pb-4 border-t border-[#27272a] bg-[#141416] space-y-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => {
                playTapSound();
                setChecked(e.target.checked);
              }}
              className="mt-0.5 w-4 h-4 rounded border-[#3f3f46] accent-[#fafafa] shrink-0 cursor-pointer"
            />
            <span className="text-[11.5px] text-[#e4e4e7] leading-snug">{c.checkbox}</span>
          </label>

          <button
            type="button"
            disabled={!checked}
            onClick={() => {
              playTapSound();
              onAccept();
            }}
            className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-35 disabled:cursor-not-allowed text-[#18181b] py-3 text-[13px] font-semibold transition-all active:scale-[0.99] cursor-pointer"
          >
            {c.acceptBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
