import React, { useState } from 'react';
import { playTapSound } from '../lib/sounds';

interface DisclaimerModalProps {
  open: boolean;
  onAccept: () => void;
}

const SECTIONS = [
  {
    title: '1. Non-Commercial School Project',
    body: 'Graph.rs(a) is an independent, strictly non-commercial student and educational project created solely for school coursework and learning demonstration purposes. This application generates no revenue, displays no advertisements, offers no paid subscriptions, and is operated without any commercial or financial intent.',
  },
  {
    title: '2. No Affiliation & Non-Competition',
    body: 'This project is not affiliated with, endorsed by, sponsored by, or officially connected to any existing learning platform, educational publisher, software vendor, or AI provider. Graph.rs(a) explicitly does not intend to compete with, replace, or imitate any existing commercial software, service, or trademark. Any visual or structural similarities to modern mobile learning or chat interfaces are purely incidental and used solely for educational study.',
  },
  {
    title: '3. Intellectual Property & Takedown Requests',
    body: 'We fully respect the intellectual property, copyrights, and trademarks of all third parties. If you are a rights holder or representative and believe that any content, layout, wording, or asset used in this school project infringes upon your rights or causes any concern, please submit a takedown request immediately using the link below. All valid requests will be reviewed with highest priority and affected content will be modified or removed without delay.',
  },
  {
    title: '4. Educational Use & EU AI Act Transparency Notice',
    body: 'All math exercises, tutorials, progress metrics, and AI-assisted explanations ("Ask Pi", powered by Google Gemini API and Groq API) are provided strictly for personal practice and demonstration purposes on an "as-is" basis without warranty of any kind. In accordance with EU AI Act transparency principles, all Pi chat replies are clearly marked as AI-generated and may occasionally contain inaccuracies. They do not replace official school instruction or verified textbooks.',
  },
  {
    title: '5. Account Data, EU GDPR Privacy & Self-Service Deletion',
    body: 'User accounts, learning progress, and chat histories are stored solely to provide application functionality in compliance with the EU GDPR (DSGVO). No ads or third-party tracking cookies are used. You can export all your data (JSON) or permanently erase your entire account and database records at any time directly inside Settings, or contact us at ilay.schoenknecht@gmail.com.',
  },
] as const;

export const DisclaimerModal: React.FC<DisclaimerModalProps> = ({ open, onAccept }) => {
  const [checked, setChecked] = useState(false);

  if (!open) return null;

  return (
    <div
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className="safe-area-modal animate-modal-enter absolute inset-0 z-[100] bg-[#09090b] flex flex-col overflow-hidden"
    >
      {/* Clean Typographic Fullscreen Header (no icon/logo) */}
      <div className="shrink-0 border-b border-[#27272a] bg-[#09090b] px-5 pt-6 pb-4">
        <div className="max-w-[540px] mx-auto w-full space-y-1.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#a1a1aa]">
            Legal Notice &amp; Terms of Use
          </p>
          <h1 className="text-[24px] font-bold tracking-tight text-[#fafafa] leading-tight">
            School Project Disclaimer
          </h1>
          <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed pt-0.5">
            Please read and acknowledge the following notice carefully before accessing Graph.rs(a).
          </p>
        </div>
      </div>

      {/* Scrollable Fullscreen Content */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-5">
        <div className="max-w-[540px] mx-auto w-full space-y-4">
          {SECTIONS.map((sec) => (
            <section
              key={sec.title}
              className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-1.5"
            >
              <h2 className="text-[13.5px] font-semibold text-[#fafafa] leading-snug">
                {sec.title}
              </h2>
              <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">{sec.body}</p>
            </section>
          ))}

          {/* Direct Takedown & Support Links */}
          <a
            href="mailto:ilay.schoenknecht@gmail.com?subject=Graph.rs(a)%20Support%20%2F%20Legal%20Inquiry"
            className="w-full rounded-2xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] hover:border-[#3f3f46] px-4 py-3 text-[12.5px] font-medium text-[#fafafa] flex items-center justify-between gap-3 transition-colors"
          >
            <div className="min-w-0">
              <p className="font-semibold text-[#fafafa]">Support &amp; Privacy Contact</p>
              <p className="text-[11px] text-[#a1a1aa] truncate mt-0.5">
                ilay.schoenknecht@gmail.com
              </p>
            </div>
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
              className="shrink-0 text-[#a1a1aa]"
            >
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          </a>

          <a
            href="https://github.com/Lukas-eft/GraphRS_app/issues/new?title=Takedown+Request"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full rounded-2xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] hover:border-[#3f3f46] px-4 py-3 text-[12.5px] font-medium text-[#fafafa] flex items-center justify-between gap-3 transition-colors"
          >
            <div className="min-w-0">
              <p className="font-semibold text-[#fafafa]">Submit a Takedown Request</p>
              <p className="text-[11px] text-[#a1a1aa] truncate mt-0.5">
                github.com/Lukas-eft/GraphRS_app/issues
              </p>
            </div>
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
              className="shrink-0 text-[#a1a1aa]"
            >
              <path d="M15 3h6v6" />
              <path d="M10 14 21 3" />
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            </svg>
          </a>
        </div>
      </div>

      {/* Fixed Bottom Acceptance Bar */}
      <div className="shrink-0 border-t border-[#27272a] bg-[#09090b] px-5 pt-4 pb-6">
        <div className="max-w-[540px] mx-auto w-full space-y-3.5">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => {
                playTapSound();
                setChecked(e.target.checked);
              }}
              className="mt-0.5 w-4 h-4 rounded border-[#3f3f46] accent-[#fafafa] shrink-0 cursor-pointer"
            />
            <span className="text-[12px] text-[#e4e4e7] leading-relaxed">
              I have read and understood that Graph.rs(a) is a non-commercial school project not
              intended to compete with existing software, and I accept this disclaimer.
            </span>
          </label>

          <button
            type="button"
            disabled={!checked}
            onClick={() => {
              playTapSound();
              onAccept();
            }}
            className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-35 disabled:cursor-not-allowed text-[#18181b] py-3.5 text-[13.5px] font-semibold transition-all active:scale-[0.99] cursor-pointer"
          >
            I Understand &amp; Continue
          </button>
        </div>
      </div>
    </div>
  );
};
