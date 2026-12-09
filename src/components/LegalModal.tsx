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
        </div>

        <div>
          <h2 className="text-[20px] font-bold tracking-tight text-[#fafafa]">
            {isDe ? 'Rechtliches & Datenschutz' : 'Legal & Privacy'}
          </h2>
          <p className="text-[11px] text-[#71717a] mt-0.5">
            {isDe ? 'Stand: Dezember 2026 · Gültig für Web & PWA' : 'Effective: December 2026 · Applicable to Web & PWA'}
          </p>
        </div>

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
                {isDe ? '1. Geltungsbereich, Zielgruppe & Minderjährige' : '1. Scope, Eligibility & Minors'}
              </h3>
              <p>
                {isDe
                  ? 'Diese Nutzungsbedingungen regeln die Nutzung der Progressive Web App „Graph.rs(a)“ (nachfolgend „App“). Graph.rs(a) ist ein kostenloses, nicht-kommerzielles Bildungs- und Schulprojekt für das interaktive Mathematiklernen. Personen unter 16 Jahren dürfen ein Benutzerkonto gemäß Art. 8 DSGVO nur mit Zustimmung der Erziehungsberechtigten anlegen.'
                  : 'These Terms of Service govern your access to and use of the "Graph.rs(a)" Progressive Web App ("App"). Graph.rs(a) is a free, non-commercial educational project designed for interactive mathematics learning. In accordance with Art. 8 GDPR, users under the age of 16 may only create an account with the consent of a parent or legal guardian.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '2. Benutzerkonto & Zugangsdaten' : '2. Account Registration & Security'}
              </h3>
              <p>
                {isDe
                  ? 'Für die Nutzung personalisierter Lernfortschritte ist ein Benutzerkonto erforderlich. Du bist verpflichtet, deine Zugangsdaten vertraulich zu behandeln und vor unbefugtem Zugriff Dritter zu schützen. Ein Anspruch auf Registrierung oder dauerhafte Aufrechterhaltung bestimmter Funktionen besteht nicht.'
                  : 'An account is required to synchronize learning progress across devices. You are solely responsible for maintaining the confidentiality of your login credentials and for all activity occurring under your account. We reserve the right to modify or discontinue features at any time.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '3. Zulässige Nutzung & Verbote' : '3. Acceptable Use & Prohibited Conduct'}
              </h3>
              <p>
                {isDe
                  ? 'Untersagt sind insbesondere: (a) automatisiertes Auslesen (Scraping), Reverse Engineering oder Umgehen von Sicherheits- und Rate-Limit-Mechanismen; (b) Manipulation von XP, Streaks, Ligen oder Testergebnissen; (c) Hochladen rechtswidriger, beleidigender, jugendgefährdender oder urheberrechtlich geschützter Inhalte ohne Berechtigung; (d) Störung der technischen Infrastruktur. Bei Verstößen können Konten vorübergehend gesperrt oder dauerhaft entfernt werden.'
                  : 'You agree not to: (a) scrape, reverse engineer, or bypass security controls or rate limits; (b) manipulate XP, streaks, leagues, or placement test outcomes; (c) upload unlawful, offensive, harmful, or infringing content; or (d) disrupt the technical infrastructure. Violations may result in immediate suspension or permanent account termination.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '4. KI-Lernassistent „Pi“ & EU-KI-Verordnung (Transparenzhinweis)' : '4. AI Math Assistant ("Pi") & EU AI Act Transparency'}
              </h3>
              <p>
                {isDe
                  ? 'Der integrierte Lernassistent „Pi“ ist ein KI-System im Sinne von Art. 50 der EU-KI-Verordnung (EU AI Act). Antworten werden automatisiert über externe KI-Schnittstellen (Google Gemini API, Groq API sowie optional Mistral AI) generiert und dienen ausschließlich als ergänzende Lernhilfe für Mathematik. Es findet keine automatisierte Entscheidungsfindung mit rechtlicher Wirkung (Art. 22 DSGVO) statt. KI-Antworten können Fehler enthalten und ersetzen weder Fachunterricht noch eigene Prüfung. Lade keine sensiblen personenbezogenen Daten oder Fotos fremder Personen hoch.'
                  : 'The integrated math assistant "Pi" is an AI system within the meaning of Art. 50 of the EU AI Act. Replies are generated automatically via third-party AI inference APIs (Google Gemini API, Groq API, and optionally Mistral AI) strictly as a supplementary mathematics study aid. No automated decision-making with legal or similarly significant effect (Art. 22 GDPR) takes place. AI-generated outputs may contain errors and do not replace classroom instruction or independent verification. Do not upload sensitive personal data or photos of identifiable individuals.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '5. Lehrerkurse & nutzergenerierte Inhalte' : '5. Teacher Courses & User-Generated Content'}
              </h3>
              <p>
                {isDe
                  ? 'Verifizierte Lehrkräfte können über das Lehrer-Studio eigene Kurse, Aufgaben und Erklärvideos bereitstellen. Die jeweilige Lehrkraft sichert zu, über alle erforderlichen Nutzungsrechte an hochgeladenen Materialien zu verfügen. Administratoren behalten sich das Recht vor, rechtswidrige oder gemeldete Inhalte ohne Vorankündigung zu entfernen.'
                  : 'Verified teachers may publish private courses, exercises, and tutorial videos via Teacher Studio. Each creator warrants that they hold all necessary rights to any uploaded materials and that such content complies with applicable laws. Administrators reserve the right to remove unlawful or reported content without prior notice.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '6. Urheberrecht, Open Source & Unabhängigkeit' : '6. Intellectual Property, License & Non-Affiliation'}
              </h3>
              <p>
                {isDe
                  ? 'Sämtlicher Quellcode, die Aufgaben, das Designsystem sowie die Illustrationen und Vektor-Animationen des Pi-Maskottchens sind Eigenentwicklungen von Graph.rs(a) (Quellcode lizenziert unter der MIT-Lizenz). Graph.rs(a) ist ein vollständig unabhängiges Projekt und steht in keinerlei Verbindung zu Duolingo, Inc., dem Bayerischen Staatsministerium für Unterricht und Kultus (LehrplanPLUS) oder anderen kommerziellen Lernplattformen.'
                  : 'All source code, UI layouts, exercises, and Pi mascot artwork and vector animations are original works created for Graph.rs(a) (source code released under the MIT License). Graph.rs(a) is an independent project and is not affiliated with, endorsed by, sponsored by, or connected to Duolingo, Inc., the Bavarian State Ministry for Education (LehrplanPLUS), or any other third-party learning platform.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '7. Verfügbarkeit & Haftungsbeschränkung' : '7. Availability, Warranty & Limitation of Liability'}
              </h3>
              <p>
                {isDe
                  ? 'Die App wird kostenlos im Ist-Zustand („as is“) ohne Garantie für ununterbrochene Verfügbarkeit, Datenverlustfreiheit oder Fehlerfreiheit bereitgestellt. Bei unentgeltlicher Bereitstellung ist die Haftung – außer bei Vorsatz, grober Fahrlässigkeit sowie Verletzung von Leben, Körper oder Gesundheit – im gesetzlich zulässigen Umfang ausgeschlossen.'
                  : 'The App is provided free of charge on an "as is" and "as available" basis without warranties of uninterrupted availability or error-free operation. To the maximum extent permitted by applicable EU and German law, liability for slight negligence is excluded, except in cases of intent, gross negligence, or injury to life, body, or health.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '8. Kündigung, Kontolöschung & Rechtswahl' : '8. Termination, Account Deletion & Governing Law'}
              </h3>
              <p>
                {isDe
                  ? 'Du kannst dein Konto jederzeit mit sofortiger Wirkung unter Einstellungen → „Konto dauerhaft löschen“ vollständig aus der Datenbank entfernen. Es gilt das Recht der Bundesrepublik Deutschland unter Berücksichtigung zwingender EU-Verbraucherschutzvorschriften. Sollten einzelne Bestimmungen unwirksam sein, bleibt die Wirksamkeit der übrigen Regelungen unberührt.'
                  : 'You may permanently delete your account and all associated records at any time via Settings → "Delete account permanently". These Terms are governed by the laws of the Federal Republic of Germany and applicable EU law. If any provision is held invalid, the remaining provisions shall remain in full force and effect.'}
              </p>
            </section>
          </>
        )}

        {tab === 'privacy' && (
          <>
            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '1. Verantwortlicher, Kontakt & Grundsätze (DSGVO)' : '1. Data Controller, Contact & GDPR Principles'}
              </h3>
              <p>
                {isDe
                  ? 'Verantwortlich für die Datenverarbeitung im Rahmen dieses nicht-kommerziellen Bildungsprojekts ist das Graph.rs(a)-Projektteam. Bei Fragen zum Datenschutz, Auskunft oder Löschanfragen erreichst du uns jederzeit unter '
                  : 'The data controller for this non-commercial educational project is the Graph.rs(a) project team. For any privacy, GDPR, or support inquiries, contact us anytime at '}
                <a
                  href="mailto:ilay.schoenknecht@gmail.com"
                  className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]"
                >
                  ilay.schoenknecht@gmail.com
                </a>
                {isDe
                  ? '. Wir verarbeiten personenbezogene Daten strikt nach der EU-Datenschutz-Grundverordnung (DSGVO). Es gibt keine Werbung, keinen Datenverkauf und keine Tracking-Cookies.'
                  : '. We process personal data strictly in compliance with the EU General Data Protection Regulation (GDPR). We do not serve ads, sell data, or use tracking cookies.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '2. Verarbeitete Datenkategorien' : '2. Categories of Personal Data Processed'}
              </h3>
              <ul className="list-disc pl-4 space-y-1">
                <li>
                  {isDe
                    ? 'Konto- & Profildaten: E-Mail-Adresse, Passwort-Hash (verwaltet durch Supabase Auth), Anzeigename, Benutzername, optionales Profilbild, gewählte Schulform, Zweig und Klassenstufe.'
                    : 'Account & Profile Data: email address, password hash (managed by Supabase Auth), display name, username, optional avatar image, selected school type, branch, and grade level.'}
                </li>
                <li>
                  {isDe
                    ? 'Lern- & Aktivitätsdaten: Abgeschlossene Lektionen, Punktzahlen, gespeicherte Übungsfehler, Video-Fortschritte, XP, tägliche Lernserien (Streak), Liga-Stufe und Kurs-Mitgliedschaften.'
                    : 'Learning & Progress Data: completed lessons, scores, recorded exercise mistakes, video watch progress, XP, daily streaks, league tier, and course enrollments.'}
                </li>
                <li>
                  {isDe
                    ? 'Pi-Assistent & Notizbücher: Chat-Nachrichten, Sitzungstitel, Notizen sowie optional hochgeladene Fotos von Mathe-Aufgaben (jederzeit einzeln oder gesamt löschbar).'
                    : 'Pi Assistant & Notebooks: chat messages, session titles, notebooks, and optional math problem photos you upload (individually or fully deletable at any time).'}
                </li>
                <li>
                  {isDe
                    ? 'Sicherheits- & Protokolldaten: Zeitstempel zur Durchsetzung von Rate-Limits und zum Schutz vor Missbrauch.'
                    : 'Security & Abuse-Prevention Data: request timestamps used exclusively to enforce hourly rate limits and prevent abuse.'}
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '3. Zwecke & Rechtsgrundlagen' : '3. Purposes & Legal Bases'}
              </h3>
              <p>
                {isDe
                  ? 'Die Verarbeitung erfolgt zur Bereitstellung der Lernfunktionen und Synchronisation deines Kontos (Art. 6 Abs. 1 lit. b DSGVO), auf Grundlage deiner Einwilligung für freiwillige Angaben, Profilbilder oder hochgeladene Chat-Bilder (Art. 6 Abs. 1 lit. a DSGVO) sowie auf Grundlage berechtigter Interessen an IT-Sicherheit und Missbrauchsabwehr (Art. 6 Abs. 1 lit. f DSGVO).'
                  : 'We process data to deliver the learning platform and sync your account (Art. 6(1)(b) GDPR), based on your consent for optional profile details, avatars, or uploaded chat images (Art. 6(1)(a) GDPR), and based on legitimate interests in maintaining security and preventing abuse (Art. 6(1)(f) GDPR).'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '4. Auftragsverarbeiter, KI-APIs & Drittlandtransfer (Art. 44 ff. DSGVO)' : '4. Sub-Processors, AI APIs & International Transfers (GDPR Ch. V)'}
              </h3>
              <p>
                {isDe
                  ? 'Zur Bereitstellung der App nutzen wir spezialisierte Infrastruktur- und KI-Anbieter. Soweit Daten dabei in die USA oder andere Drittländer übermittelt werden, erfolgt dies auf Basis des EU-US Data Privacy Framework (DPF) oder EU-Standardvertragsklauseln (SCCs). Es gelten ergänzend die jeweiligen Nutzungs-, Urheberrechts- und Datenschutzbedingungen der Anbieter:'
                  : 'We rely on specialized infrastructure and AI providers. Where data is transferred outside the EEA (e.g., to the US), transfers are safeguarded under the EU-US Data Privacy Framework (DPF) or EU Standard Contractual Clauses (SCCs). The respective terms, copyright notices, and privacy policies of these providers apply:'}
              </p>
              <ul className="list-disc pl-4 space-y-1.5 pt-1">
                <li>
                  <span className="text-[#e4e4e7] font-medium">Google Gemini API</span> —{' '}
                  <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    API Terms
                  </a>
                  {' · '}
                  <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <span className="text-[#e4e4e7] font-medium">Groq API</span> —{' '}
                  <a href="https://groq.com/terms-of-use/" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Terms of Use
                  </a>
                  {' · '}
                  <a href="https://groq.com/privacy-policy/" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <span className="text-[#e4e4e7] font-medium">Mistral AI</span> —{' '}
                  <a href="https://mistral.ai/terms/" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Terms of Service
                  </a>
                  {' · '}
                  <a href="https://mistral.ai/privacy-policy/" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <span className="text-[#e4e4e7] font-medium">Supabase (Auth, DB &amp; Storage)</span> —{' '}
                  <a href="https://supabase.com/terms" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Terms
                  </a>
                  {' · '}
                  <a href="https://supabase.com/privacy" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <span className="text-[#e4e4e7] font-medium">Vercel (Hosting)</span> —{' '}
                  <a href="https://vercel.com/legal/terms" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Terms
                  </a>
                  {' · '}
                  <a href="https://vercel.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]">
                    Privacy Policy
                  </a>
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '5. Cookies, Local Storage & Offline-PWA' : '5. Cookies, Local Storage & Offline PWA'}
              </h3>
              <p>
                {isDe
                  ? 'Graph.rs(a) verwendet ausschließlich technisch notwendigen lokalen Speicher (Local Storage & Service-Worker-Cache) zur Aufrechterhaltung deiner Anmeldung, Sprache, Theme-Wahl und Offline-Lernfähigkeit (§ 25 Abs. 2 TDDDG). Es werden keine Marketing- oder Tracking-Cookies gesetzt.'
                  : 'Graph.rs(a) uses strictly necessary browser storage (Local Storage & Service Worker cache) solely to maintain your login session, theme/language preferences, and offline PWA functionality. No marketing, analytics, or cross-site tracking cookies are used.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '6. Speicherdauer & sofortige Löschung' : '6. Data Retention & Instant Deletion'}
              </h3>
              <p>
                {isDe
                  ? 'Deine Daten werden nur so lange gespeichert, wie dein Benutzerkonto besteht. Über Einstellungen → „Konto dauerhaft löschen“ werden sämtliche Datenbank-Tabellen, deine Authentifizierungsdaten (`auth.users`) sowie deine gespeicherten Profil- und Chat-Bilder unmittelbar und unwiderruflich gelöscht.'
                  : 'Your data is retained only for as long as your account remains active. Using Settings → "Delete account permanently" immediately and irreversibly purges all database records, your authentication account (`auth.users`), and your uploaded avatar and chat images.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '7. Deine Betroffenenrechte (Art. 15–21 & 77 DSGVO)' : '7. Your Rights under GDPR (Art. 15–21 & 77)'}
              </h3>
              <p>
                {isDe
                  ? 'Du hast jederzeit das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), sofortige Löschung (Art. 17 — direkt in den Einstellungen), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20 — direkter JSON-Export in den Einstellungen), Widerspruch (Art. 21), Widerruf erteilter Einwilligungen (Art. 7 Abs. 3) sowie Beschwerde bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO, z. B. '
                  : 'You have the right to request access (Art. 15), rectification (Art. 16), immediate erasure (Art. 17 — self-service in Settings), restriction of processing (Art. 18), data portability (Art. 20 — instant JSON export in Settings), objection (Art. 21), withdrawal of consent (Art. 7(3)), and the right to lodge a complaint with an EU supervisory authority (Art. 77 GDPR, e.g. '}
                <a
                  href="https://www.lda.bayern.de/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]"
                >
                  BayLDA
                </a>
                {isDe ? ').' : ').'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? '8. Datensicherheit' : '8. Technical & Organizational Security'}
              </h3>
              <p>
                {isDe
                  ? 'Alle Verbindungen sind per TLS/HTTPS verschlüsselt. Der Datenbankzugriff ist auf Zeilenebene (PostgreSQL Row Level Security) abgesichert, und sensible Schreibvorgänge (Fortschritt, XP, Kontolöschung) laufen ausschließlich über serverseitig geprüfte Datenbankfunktionen.'
                  : 'All data in transit is encrypted via TLS/HTTPS. Database access is strictly isolated via PostgreSQL Row Level Security (RLS), and sensitive operations (progress updates, XP, account deletion) are enforced exclusively through server-side validated RPC functions.'}
              </p>
            </section>
          </>
        )}

        {tab === 'imprint' && (
          <>
            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? 'Angaben zum Projekt' : 'Project & Legal Notice'}
              </h3>
              <p>
                {isDe
                  ? 'Graph.rs(a) ist ein nicht-kommerzielles, schulisches Open-Source-Bildungsprojekt ohne Gewinnerzielungsabsicht.'
                  : 'Graph.rs(a) is a non-commercial, student-built open-source educational project operated without commercial intent.'}
              </p>
              <div className="rounded-xl border border-[#27272a] bg-[#141416] p-3.5 space-y-1.5 text-[#d4d4d8]">
                <p className="font-semibold text-[#fafafa]">Graph.rs(a) · Version 1.2.1</p>
                <p>
                  Support &amp; Datenschutz:{' '}
                  <a
                    href="mailto:ilay.schoenknecht@gmail.com"
                    className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]"
                  >
                    ilay.schoenknecht@gmail.com
                  </a>
                </p>
                <p>
                  Web:{' '}
                  <a
                    href="https://graph-rs-app.vercel.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]"
                  >
                    graph-rs-app.vercel.app
                  </a>
                </p>
                <p>
                  GitHub:{' '}
                  <a
                    href="https://github.com/Lukas-eft/GraphRS_app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]"
                  >
                    github.com/Lukas-eft/GraphRS_app
                  </a>
                </p>
                <p>{isDe ? 'Lizenz: MIT License · Copyright © 2026 Graph.rs(a) Contributors' : 'License: MIT License · Copyright © 2026 Graph.rs(a) Contributors'}</p>
              </div>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? 'KI-Drittanbieter & Urheberrechtshinweise' : 'Third-Party AI & Copyright Notices'}
              </h3>
              <p>
                {isDe
                  ? 'Der KI-Assistent „Pi“ nutzt API-Schnittstellen von Google (Gemini API), Groq und optional Mistral AI. Marken, Modelle und API-Bedingungen liegen bei den jeweiligen Anbietern:'
                  : 'The "Pi" math assistant uses APIs provided by Google (Gemini API), Groq, and optionally Mistral AI. All trademarks, models, and API terms belong to their respective owners:'}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href="https://ai.google.dev/gemini-api/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2.5 py-1.5 text-[11.5px] font-medium text-[#fafafa] transition-colors"
                >
                  Google Gemini API Terms ↗
                </a>
                <a
                  href="https://groq.com/terms-of-use/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2.5 py-1.5 text-[11.5px] font-medium text-[#fafafa] transition-colors"
                >
                  Groq Terms &amp; Legal ↗
                </a>
                <a
                  href="https://mistral.ai/terms/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2.5 py-1.5 text-[11.5px] font-medium text-[#fafafa] transition-colors"
                >
                  Mistral AI Terms ↗
                </a>
                <a
                  href="https://github.com/Lukas-eft/GraphRS_app/issues/new?title=Takedown+Request"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2.5 py-1.5 text-[11.5px] font-medium text-[#fafafa] transition-colors"
                >
                  Takedown / Copyright Inquiry ↗
                </a>
              </div>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? 'Urheberrecht & Markenrechte' : 'Copyright & Trademark Notice'}
              </h3>
              <p>
                {isDe
                  ? 'Der Quellcode von Graph.rs(a) steht unter der MIT-Lizenz. Alle eigenen Aufgaben, Layouts und das Pi-Maskottchen unterliegen dem Urheberrecht der Graph.rs(a) Contributors. Sämtliche erwähnten Marken- und Produktnamen Dritter (z. B. React, TypeScript, Vite, Tailwind CSS, Supabase, KaTeX, Vercel) sind Eigentum der jeweiligen Rechteinhaber.'
                  : 'Graph.rs(a) source code is released under the MIT License. All original exercises, UI layouts, and Pi mascot artwork/animations are Copyright © 2026 Graph.rs(a) Contributors. All third-party product names and trademarks (including React, TypeScript, Vite, Tailwind CSS, Supabase, KaTeX, and Vercel) remain the property of their respective owners.'}
              </p>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[14px] font-semibold text-[#fafafa]">
                {isDe ? 'Unabhängigkeitserklärung (Non-Affiliation)' : 'Non-Affiliation Statement'}
              </h3>
              <p>
                {isDe
                  ? 'Graph.rs(a) ist ein eigenständiges Bildungsprojekt und steht in keiner Verbindung zu Duolingo, Inc., dem Bayerischen Staatsministerium für Unterricht und Kultus (LehrplanPLUS) oder anderen kommerziellen Anbietern. Es werden keine geschützten fremden Grafiken, Texte oder Marken übernommen.'
                  : 'Graph.rs(a) is an independent educational project and is not affiliated with, endorsed by, sponsored by, or associated with Duolingo, Inc., the Bavarian State Ministry for Education (LehrplanPLUS), or any other commercial platform. No copyrighted third-party characters, graphics, or proprietary assets are used.'}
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
