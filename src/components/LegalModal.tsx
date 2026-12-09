import React, { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { playTapSound } from '../lib/sounds';

export type LegalTab = 'terms' | 'privacy' | 'imprint';

interface LegalModalProps {
  open: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  open,
  initialTab = 'terms',
  onClose,
}) => {
  const { lang } = useI18n();
  const [tab, setTab] = useState<LegalTab>(initialTab);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const isDe = lang === 'de';
  const tabIdx = tab === 'terms' ? 0 : tab === 'privacy' ? 1 : 2;

  return (
    <div className="safe-area-modal animate-modal-enter absolute inset-0 z-[85] bg-[#09090b] flex flex-col">
      {/* Header */}
      <div className="shrink-0 px-5 pt-4 pb-3 border-b border-[#27272a] bg-[#09090b] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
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
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span>{isDe ? 'Zurück' : 'Back'}</span>
          </button>
          <span className="font-mono text-[10.5px] text-[#71717a]">Graph.rs(a)</span>
        </div>

        <h2 className="text-[20px] font-bold tracking-tight text-[#fafafa]">
          {isDe ? 'Rechtliches & Datenschutz' : 'Legal & Privacy'}
        </h2>

        {/* 3-Tab Segmented Control */}
        <div className="theme-segmented-track relative grid grid-cols-3 rounded-xl border border-[#27272a] bg-[#141416] p-1">
          <div
            aria-hidden="true"
            className="theme-segmented-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-[#27272a] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translateX(${tabIdx * 100}%)` }}
          />
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setTab('terms');
            }}
            className={`relative z-10 rounded-lg py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
              tab === 'terms' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
            }`}
          >
            {isDe ? 'AGB' : 'Terms'}
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setTab('privacy');
            }}
            className={`relative z-10 rounded-lg py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
              tab === 'privacy' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
            }`}
          >
            {isDe ? 'Datenschutz' : 'Privacy'}
          </button>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              setTab('imprint');
            }}
            className={`relative z-10 rounded-lg py-1.5 text-[11.5px] font-semibold transition-colors cursor-pointer ${
              tab === 'imprint' ? 'text-[#fafafa]' : 'text-[#a1a1aa] hover:text-[#fafafa]'
            }`}
          >
            {isDe ? 'Impressum' : 'Imprint'}
          </button>
        </div>
      </div>

      {/* Scrollable Legal Content */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-5 space-y-5 text-[12.5px] leading-relaxed text-[#a1a1aa]">
        {tab === 'terms' && (
          <>
            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '1. Geltungsbereich & Zweck' : '1. Scope & Educational Purpose'}
              </h3>
              <p>
                {isDe
                  ? 'Graph.rs(a) ist ein unabhängiges, nicht-kommerzielles Bildungs- und Schulprojekt zum interaktiven Mathematiklernen. Mit der Registrierung oder Nutzung der App akzeptierst du diese Nutzungsbedingungen.'
                  : 'Graph.rs(a) is an independent, non-commercial educational project designed for interactive mathematics learning. By creating an account or using the app, you agree to these Terms and Conditions.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '2. Benutzerkonto & Fairness' : '2. User Account & Acceptable Use'}
              </h3>
              <p>
                {isDe
                  ? 'Du bist für die Sicherheit deiner Zugangsdaten selbst verantwortlich. Missbräuchliche Nutzung (z. B. automatisiertes Scraping, Manipulation von XP/Ligen, Hochladen rechtswidriger Inhalte oder Belästigung) ist untersagt und kann zur Sperrung oder Löschung des Kontos führen.'
                  : 'You are responsible for keeping your account credentials secure. Abuse of the platform—including automated scraping, XP/league manipulation, uploading unlawful content, or harassment—is prohibited and may result in account suspension or removal.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '3. KI-Assistent „Pi“ (Haftungsausschluss)' : '3. AI Assistant "Pi" Disclaimer'}
              </h3>
              <p>
                {isDe
                  ? 'Der integrierte Lernassistent „Pi“ dient ausschließlich als unterstützende Lernhilfe für mathematische Fragestellungen. KI-generierte Antworten können Rechen- oder Erklärfehler enthalten. Prüfe Lösungen für Prüfungen oder Hausaufgaben stets eigenständig. Es besteht kein Anspruch auf ständige Verfügbarkeit.'
                  : 'The integrated math assistant "Pi" is provided strictly as a supplementary study aid for mathematics. AI-generated responses may contain mistakes. Always verify results independently for exams or homework. Continuous availability is not guaranteed.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '4. Eigene Lehrerkurse & Inhalte' : '4. Teacher-Created Courses & Content'}
              </h3>
              <p>
                {isDe
                  ? 'Verifizierte Lehrkräfte können eigene Kurse, Aufgaben und Videos erstellen. Die jeweilige Lehrkraft trägt die Verantwortung dafür, dass hochgeladene Inhalte keine Urheber- oder Persönlichkeitsrechte Dritter verletzen.'
                  : 'Verified teachers may create private courses, exercises, and tutorial videos. Each author is responsible for ensuring that uploaded content does not infringe third-party copyrights or privacy rights.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '5. Urheberrecht & Unabhängigkeit' : '5. Copyright & Non-Affiliation'}
              </h3>
              <p>
                {isDe
                  ? 'Sämtlicher Quellcode, die Aufgaben, das UI-Design sowie das Pi-Maskottchen sind Eigenentwicklungen von Graph.rs(a). Graph.rs(a) steht in keiner Verbindung zu Duolingo, Inc., dem Bayerischen Staatsministerium für Unterricht und Kultus (LehrplanPLUS) oder anderen Lernplattformen.'
                  : 'All source code, UI layouts, exercises, and Pi mascot artwork/animations are original creations of Graph.rs(a). Graph.rs(a) is not affiliated with, endorsed by, or connected to Duolingo, Inc., LehrplanPLUS, or any other third-party learning platform.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '6. Beendigung & Kontolöschung' : '6. Termination & Account Deletion'}
              </h3>
              <p>
                {isDe
                  ? 'Du kannst dein Konto jederzeit und ohne Angabe von Gründen direkt in den Einstellungen unter „Konto dauerhaft löschen“ vollständig aus unserer Datenbank entfernen.'
                  : 'You may permanently delete your account and all associated data from our database at any time directly inside Settings under "Delete account permanently".'}
              </p>
            </section>
          </>
        )}

        {tab === 'privacy' && (
          <>
            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '1. Grundsätze (DSGVO)' : '1. Privacy Principles (GDPR)'}
              </h3>
              <p>
                {isDe
                  ? 'Wir verarbeiten personenbezogene Daten ausschließlich nach den Vorgaben der Datenschutz-Grundverordnung (DSGVO). Graph.rs(a) schaltet keine Werbung, verkauft keine Daten und verwendet keine Tracking-Cookies von Drittanbietern.'
                  : 'We process personal data strictly in accordance with the EU General Data Protection Regulation (GDPR). Graph.rs(a) displays no ads, sells no data, and uses no third-party advertising or tracking cookies.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '2. Welche Daten gespeichert werden' : '2. Data We Store'}
              </h3>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  {isDe
                    ? 'Kontodaten: E-Mail-Adresse, Anzeigename, Benutzername, optionales Profilbild, gewählte Schulform/Klassenstufe.'
                    : 'Account data: email address, display name, username, optional avatar, selected school type and grade level.'}
                </li>
                <li>
                  {isDe
                    ? 'Lerndaten: Abgeschlossene Lektionen, Übungsfehler, Video-Fortschritt, XP, Lernserie (Streak) und Liga-Rangliste.'
                    : 'Learning data: completed lessons, exercise mistakes, tutorial watch progress, XP, streak, and league ranking.'}
                </li>
                <li>
                  {isDe
                    ? 'Pi-Assistent: Chat-Verläufe, Notizbücher und von dir im Chat hochgeladene Aufgabenbilder (jederzeit in der App löschbar).'
                    : 'Pi Assistant: chat history, notebooks, and math problem photos you choose to upload (deletable anytime inside the app).'}
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '3. Eingesetzte Dienste & Rechtsgrundlage' : '3. Infrastructure & Legal Basis'}
              </h3>
              <p>
                {isDe
                  ? 'Die Verarbeitung erfolgt zur Bereitstellung der Lernplattform (Art. 6 Abs. 1 lit. b DSGVO) bzw. auf Basis deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Als technische Infrastruktur kommen Supabase (Authentifizierung, PostgreSQL-Datenbank, Dateispeicher) und Vercel (Web-Hosting) zum Einsatz. Nachrichten und Bilder im Pi-Chat werden zur Beantwortung an KI-Inferenz-APIs übermittelt.'
                  : 'Data is processed to provide the learning platform (Art. 6(1)(b) GDPR) or based on your consent (Art. 6(1)(a) GDPR). Technical infrastructure is provided by Supabase (authentication, PostgreSQL database, storage) and Vercel (web hosting). Messages and images sent to Pi are transmitted to AI inference APIs to generate responses.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '4. Deine Rechte (Auskunft, Export & Löschung)' : '4. Your Rights (Access, Export & Erasure)'}
              </h3>
              <p>
                {isDe
                  ? 'Du hast jederzeit das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Datenübertragbarkeit (Art. 20 — direkter JSON-Export in den Einstellungen) sowie sofortige, vollständige Löschung deines Kontos und aller gespeicherten Daten (Art. 17 — „Konto dauerhaft löschen“ in den Einstellungen).'
                  : 'You have the right to access (Art. 15 GDPR), rectify (Art. 16), export your data (Art. 20 — instant JSON export in Settings), and permanently erase your account and all stored data (Art. 17 — "Delete account permanently" in Settings).'}
              </p>
            </section>
          </>
        )}

        {tab === 'imprint' && (
          <>
            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? 'Projekt & Verantwortlichkeit' : 'Project & Responsibility'}
              </h3>
              <p>
                {isDe
                  ? 'Graph.rs(a) ist ein nicht-kommerzielles, schulisches Open-Source-Bildungsprojekt.'
                  : 'Graph.rs(a) is a non-commercial, student-built open-source educational project.'}
              </p>
              <div className="rounded-xl border border-[#27272a] bg-[#141416] p-3.5 space-y-1 text-[#d4d4d8]">
                <p className="font-semibold text-[#fafafa]">Graph.rs(a) Project</p>
                <p>Repository: github.com/Lukas-eft/GraphRS_app</p>
                <p>Web: graph-rs-app.vercel.app</p>
                <p>{isDe ? 'Lizenz: MIT License (Copyright © 2026)' : 'License: MIT License (Copyright © 2026)'}</p>
              </div>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? 'Marken- & Urheberrechtshinweis' : 'Trademark & Copyright Notice'}
              </h3>
              <p>
                {isDe
                  ? 'Alle im Projekt verwendeten Marken- und Produktnamen Dritter (z. B. React, TypeScript, Supabase, KaTeX, Vercel) sind Eigentum der jeweiligen Rechteinhaber. Graph.rs(a) ist ein eigenständiges Projekt und steht in keiner Verbindung zu Duolingo, Inc. oder anderen kommerziellen Anbietern.'
                  : 'All third-party product names and trademarks referenced in technical documentation (such as React, TypeScript, Supabase, KaTeX, and Vercel) belong to their respective owners. Graph.rs(a) is an independent project with no affiliation to Duolingo, Inc. or any other commercial learning platform.'}
              </p>
            </section>
          </>
        )}

        <div className="pt-2 pb-4">
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onClose();
            }}
            className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-3 text-[13px] font-semibold transition-colors cursor-pointer"
          >
            {isDe ? 'Schließen' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
