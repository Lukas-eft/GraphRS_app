import React, { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { playTapSound } from '../lib/sounds';

export type LegalTab = 'terms' | 'privacy' | 'imprint';

interface LegalModalProps {
  open: boolean;
  initialTab?: LegalTab;
  onClose: () => void;
}

interface ProviderLinkItem {
  id: string;
  name: string;
  roleDe: string;
  roleEn: string;
  termsUrl: string;
  privacyUrl: string;
  logo: React.ReactNode;
}

const THIRD_PARTY_PROVIDERS: ProviderLinkItem[] = [
  {
    id: 'gemini',
    name: 'Google Gemini API',
    roleDe: 'KI-Inferenz & Bildanalyse (Pi)',
    roleEn: 'AI Inference & Vision (Pi)',
    termsUrl: 'https://ai.google.dev/gemini-api/terms',
    privacyUrl: 'https://policies.google.com/privacy',
    logo: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2c.6 5.2 4.8 9.4 10 10-5.2.6-9.4 4.8-10 10-.6-5.2-4.8-9.4-10-10 5.2-.6 9.4-4.8 10-10Z" />
      </svg>
    ),
  },
  {
    id: 'groq',
    name: 'Groq',
    roleDe: 'KI-Inferenz Fallback (Pi)',
    roleEn: 'AI Inference Fallback (Pi)',
    termsUrl: 'https://groq.com/terms-of-use/',
    privacyUrl: 'https://groq.com/privacy-policy/',
    logo: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3a9 9 0 1 0 9 9h-6" />
        <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    roleDe: 'KI-Inferenz Fallback (EU)',
    roleEn: 'AI Inference Fallback (EU)',
    termsUrl: 'https://mistral.ai/terms/',
    privacyUrl: 'https://mistral.ai/privacy-policy/',
    logo: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <rect x="3" y="4" width="4" height="4" />
        <rect x="17" y="4" width="4" height="4" />
        <rect x="3" y="8" width="8" height="4" />
        <rect x="13" y="8" width="8" height="4" />
        <rect x="3" y="12" width="18" height="4" />
        <rect x="3" y="16" width="4" height="4" />
        <rect x="10" y="16" width="4" height="4" />
        <rect x="17" y="16" width="4" height="4" />
      </svg>
    ),
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    roleDe: 'KI-Inferenz Notfall-Fallback (Pi)',
    roleEn: 'AI Inference Emergency Fallback (Pi)',
    termsUrl: 'https://openrouter.ai/terms',
    privacyUrl: 'https://openrouter.ai/privacy',
    logo: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="5" cy="12" r="2.2" />
        <circle cx="19" cy="6" r="2.2" />
        <circle cx="19" cy="18" r="2.2" />
        <path d="M7.2 11.2 16.8 6.8M7.2 12.8l9.6 4.4" />
      </svg>
    ),
  },
  {
    id: 'supabase',
    name: 'Supabase',
    roleDe: 'Auth, PostgreSQL & Storage',
    roleEn: 'Auth, PostgreSQL & Storage',
    termsUrl: 'https://supabase.com/terms',
    privacyUrl: 'https://supabase.com/privacy',
    logo: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M13.3 21.3c-.6.8-1.9.3-1.9-.7V14h8.1c1 0 1.6 1.1 1 1.9l-7.2 5.4Z" opacity="0.65" />
        <path d="M10.7 2.7c.6-.8 1.9-.3 1.9.7V10H4.5c-1 0-1.6-1.1-1-1.9l7.2-5.4Z" />
      </svg>
    ),
  },
  {
    id: 'vercel',
    name: 'Vercel',
    roleDe: 'Web-Hosting & CDN',
    roleEn: 'Web Hosting & CDN',
    termsUrl: 'https://vercel.com/legal/terms',
    privacyUrl: 'https://vercel.com/legal/privacy-policy',
    logo: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 3L22 20H2L12 3Z" />
      </svg>
    ),
  },
];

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

  const docTitle =
    tab === 'terms'
      ? isDe
        ? 'Allgemeine Nutzungsbedingungen (AGB)'
        : 'Terms of Service'
      : tab === 'privacy'
      ? isDe
        ? 'Datenschutzerklärung (DSGVO)'
        : 'Privacy Policy (GDPR)'
      : isDe
      ? 'Impressum & Rechtliche Hinweise'
      : 'Imprint & Legal Notice';

  const docLead =
    tab === 'terms'
      ? isDe
        ? 'Verbindliche Regelungen zur Nutzung der nicht-kommerziellen Lernplattform Graph.rs(a).'
        : 'Binding terms governing access to and use of the non-commercial educational platform Graph.rs(a).'
      : tab === 'privacy'
      ? isDe
        ? 'Transparente Informationen zur Verarbeitung personenbezogener Daten gemäß EU-DSGVO und TDDDG.'
        : 'Transparent disclosure of personal data processing in accordance with EU GDPR and applicable EU law.'
      : isDe
      ? 'Projektangaben, Kontakt, Urheberrechte, Open-Source-Lizenz und Unabhängigkeitserklärung.'
      : 'Project identification, contact details, copyright notices, open-source license, and non-affiliation statement.';

  return (
    <div className="safe-area-modal animate-modal-enter absolute inset-0 z-[85] bg-[#09090b] flex flex-col">
      {/* Top Bar */}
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

        {/* Russian language fallback notice */}
        {lang === 'ru' && (
          <div className="rounded-xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#a1a1aa]">
            Юридические документы (Условия использования, Политика конфиденциальности и Импрессум) доступны на английском и немецком языках.
          </div>
        )}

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

      {/* Scrollable Official Legal Document */}
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-5">
        <div className="max-w-[540px] mx-auto w-full space-y-6">
          {/* Official Document Title Block */}
          <header className="pb-4 border-b border-[#27272a] space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#71717a]">
              {isDe ? 'Rechtliches Dokument · Stand Dezember 2026' : 'Legal Document · Effective December 2026'}
            </p>
            <h1 className="text-[21px] font-bold tracking-tight text-[#fafafa] leading-snug">
              {docTitle}
            </h1>
            <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">{docLead}</p>
          </header>

          {/* Document Body */}
          <article className="divide-y divide-[#27272a]/70 text-[12.5px] leading-relaxed text-[#a1a1aa]">
            {tab === 'terms' && (
              <>
                <section className="pb-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '§ 1 Geltungsbereich, Zielgruppe & Minderjährige' : 'Section 1. Scope, Eligibility & Minors'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Diese Allgemeinen Nutzungsbedingungen (AGB) regeln die Nutzung der Progressive Web App „Graph.rs(a)“ (nachfolgend „App“). Graph.rs(a) ist ein kostenloses, nicht-kommerzielles Bildungs- und Schulprojekt für das interaktive Mathematiklernen. Personen unter 16 Jahren dürfen ein Benutzerkonto gemäß Art. 8 DSGVO nur mit Einwilligung der Erziehungsberechtigten erstellen.'
                      : 'These Terms of Service govern your access to and use of the "Graph.rs(a)" Progressive Web App ("App"). Graph.rs(a) is a free, non-commercial educational project designed for interactive mathematics learning. Pursuant to Art. 8 GDPR, individuals under the age of 16 may only create an account with the consent of a parent or legal guardian.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '§ 2 Benutzerkonto & Sicherheit der Zugangsdaten' : 'Section 2. Account Registration & Security'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Für die geräteübergreifende Speicherung von Lernfortschritten ist ein Benutzerkonto erforderlich. Du bist verpflichtet, deine Zugangsdaten vertraulich zu behandeln und vor unbefugtem Zugriff Dritter zu schützen. Ein Anspruch auf Registrierung oder dauerhafte Aufrechterhaltung einzelner Funktionen besteht nicht.'
                      : 'An account is required to synchronize learning progress across devices. You are solely responsible for maintaining the confidentiality of your credentials and for all activity under your account. We reserve the right to update, limit, or discontinue features at any time.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '§ 3 Zulässige Nutzung & Verbotene Handlungen' : 'Section 3. Acceptable Use & Prohibited Conduct'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Untersagt sind insbesondere: (a) automatisiertes Auslesen (Scraping), Reverse Engineering oder Umgehen von Sicherheits- und Rate-Limit-Mechanismen; (b) Manipulation von XP, Streaks, Ligen oder Kapitel-Tests; (c) Hochladen rechtswidriger, beleidigender, jugendgefährdender oder urheberrechtlich geschützter Inhalte ohne Berechtigung; (d) Störung der Infrastruktur. Verstöße können zur sofortigen Sperrung oder Löschung des Kontos führen.'
                      : 'You agree not to: (a) scrape, reverse engineer, or circumvent security controls or rate limits; (b) manipulate XP, streaks, leagues, or placement test results; (c) upload unlawful, abusive, harmful, or copyright-infringing content; or (d) interfere with technical infrastructure. Violations may result in immediate suspension or permanent account removal.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '§ 4 KI-Assistent „Pi“ & EU-KI-Verordnung (Art. 50 EU AI Act)' : 'Section 4. AI Assistant ("Pi") & EU AI Act Transparency (Art. 50)'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Der integrierte Lernassistent „Pi“ ist ein KI-System im Sinne von Art. 50 der EU-KI-Verordnung (EU AI Act). Antworten werden automatisiert über externe KI-Schnittstellen (Google Gemini API, Groq API sowie optional Mistral AI) generiert und dienen ausschließlich als ergänzende Lernhilfe für Mathematik. Es findet keine automatisierte Entscheidungsfindung mit rechtlicher Wirkung (Art. 22 DSGVO) statt. KI-Ausgaben können Fehler enthalten und ersetzen weder Fachunterricht noch eigene Prüfung. Lade keine sensiblen personenbezogenen Daten oder Fotos fremder Personen hoch.'
                      : 'The integrated math assistant "Pi" is an AI system under Art. 50 of the EU AI Act. Responses are generated automatically via third-party AI inference APIs (Google Gemini API, Groq API, and optionally Mistral AI) strictly as a supplementary mathematics study aid. No automated decision-making with legal effect (Art. 22 GDPR) takes place. AI outputs may contain inaccuracies and do not replace classroom instruction or independent verification. Never upload sensitive personal data or photos of identifiable individuals.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '§ 5 Lehrerkurse & nutzergenerierte Inhalte' : 'Section 5. Teacher Courses & User-Generated Content'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Verifizierte Lehrkräfte können über das Lehrer-Studio eigene Kurse, Aufgaben und Erklärvideos bereitstellen. Die jeweilige Lehrkraft trägt die volle Verantwortung dafür, dass hochgeladene Inhalte keine Urheber- oder Persönlichkeitsrechte Dritter verletzen. Administratoren dürfen gemeldete oder rechtswidrige Inhalte jederzeit entfernen.'
                      : 'Verified teachers may publish private courses, exercises, and tutorial videos via Teacher Studio. Each creator warrants that they hold all necessary rights to uploaded materials and that such content complies with applicable laws. Administrators may remove unlawful or reported content at any time.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '§ 6 Urheberrecht, Open Source & Unabhängigkeit' : 'Section 6. Intellectual Property, License & Non-Affiliation'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Sämtlicher Quellcode, die Aufgaben, das UI-Design sowie das Pi-Maskottchen sind Eigenentwicklungen von Graph.rs(a) (Quellcode lizenziert unter der MIT-Lizenz). Graph.rs(a) ist ein vollständig unabhängiges Projekt und steht in keinerlei Verbindung zu Duolingo, Inc., dem Bayerischen Staatsministerium für Unterricht und Kultus (LehrplanPLUS) oder anderen kommerziellen Lernplattformen.'
                      : 'All source code, UI layouts, exercises, and Pi mascot artwork and vector animations are original works created for Graph.rs(a) (source code released under the MIT License). Graph.rs(a) is an independent project and is not affiliated with, endorsed by, sponsored by, or connected to Duolingo, Inc., the Bavarian State Ministry for Education (LehrplanPLUS), or any other third-party learning platform.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '§ 7 Gewährleistung & Haftungsbeschränkung' : 'Section 7. Warranty & Limitation of Liability'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Die App wird unentgeltlich im Ist-Zustand („as is“) ohne Garantie für ununterbrochene Verfügbarkeit oder Fehlerfreiheit bereitgestellt. Bei unentgeltlicher Bereitstellung ist die Haftung – außer bei Vorsatz, grober Fahrlässigkeit sowie Verletzung von Leben, Körper oder Gesundheit – im gesetzlich zulässigen Umfang ausgeschlossen.'
                      : 'The App is provided free of charge on an "as is" and "as available" basis without warranties of uninterrupted availability or error-free operation. To the maximum extent permitted under EU and German law, liability for slight negligence is excluded, except in cases of intent, gross negligence, or injury to life, body, or health.'}
                  </p>
                </section>

                <section className="pt-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '§ 8 Kündigung, Kontolöschung & Rechtswahl' : 'Section 8. Termination, Account Deletion & Governing Law'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Du kannst dein Konto jederzeit mit sofortiger Wirkung unter Einstellungen → „Konto dauerhaft löschen“ vollständig aus der Datenbank entfernen. Es gilt das Recht der Bundesrepublik Deutschland unter Berücksichtigung zwingender EU-Verbraucherschutzvorschriften. Sollten einzelne Bestimmungen unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen unberührt.'
                      : 'You may permanently delete your account and all associated records at any time via Settings → "Delete account permanently". These Terms are governed by the laws of the Federal Republic of Germany and applicable EU law. If any clause is held invalid, the remaining provisions remain in full force and effect.'}
                  </p>
                </section>
              </>
            )}

            {tab === 'privacy' && (
              <>
                <section className="pb-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '1. Verantwortlicher & Kontakt (Art. 4 Nr. 7 DSGVO)' : '1. Data Controller & Contact (Art. 4(7) GDPR)'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Verantwortlich für die Datenverarbeitung im Rahmen dieses nicht-kommerziellen Bildungsprojekts ist das Graph.rs(a)-Projektteam. Datenschutz-, Auskunfts- und Support-Anfragen erreichst du jederzeit unter '
                      : 'The data controller for this non-commercial educational project is the Graph.rs(a) project team. For privacy, GDPR, or support inquiries, contact us anytime at '}
                    <a
                      href="mailto:ilay.schoenknecht@gmail.com"
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]"
                    >
                      ilay.schoenknecht@gmail.com
                    </a>
                    {isDe
                      ? '. Wir schalten keine Werbung, verkaufen keine Daten und setzen keine Tracking-Cookies ein.'
                      : '. We serve no ads, sell no personal data, and use no advertising or tracking cookies.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '2. Verarbeitete Datenkategorien' : '2. Categories of Personal Data Processed'}
                  </h2>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      {isDe
                        ? 'Konto- & Profildaten: E-Mail-Adresse, Passwort-Hash (Supabase Auth), Anzeigename, Benutzername, optionales Profilbild, Schulform, Zweig und Klassenstufe.'
                        : 'Account & Profile Data: email address, password hash (Supabase Auth), display name, username, optional avatar, school type, branch, and grade level.'}
                    </li>
                    <li>
                      {isDe
                        ? 'Lern- & Aktivitätsdaten: Abgeschlossene Lektionen, Punktzahlen, Übungsfehler, Video-Fortschritte, XP, Lernserie (Streak), Liga-Stufe und Kurs-Mitgliedschaften.'
                        : 'Learning & Progress Data: completed lessons, scores, recorded exercise mistakes, video watch progress, XP, streaks, league tier, and course enrollments.'}
                    </li>
                    <li>
                      {isDe
                        ? 'Pi-Assistent & Notizbücher: Chat-Nachrichten, Sitzungen, Notizen sowie optional hochgeladene Aufgabenfotos (jederzeit löschbar).'
                        : 'Pi Assistant & Notebooks: chat messages, sessions, notebooks, and optional math photos you choose to upload (deletable anytime).'}
                    </li>
                    <li>
                      {isDe
                        ? 'Sicherheitsdaten: Zeitstempel zur Durchsetzung von Rate-Limits und zum Schutz vor Missbrauch.'
                        : 'Security Data: request timestamps used strictly to enforce hourly rate limits and prevent abuse.'}
                    </li>
                  </ul>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '3. Zwecke & Rechtsgrundlagen (Art. 6 DSGVO)' : '3. Purposes & Legal Bases (Art. 6 GDPR)'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Die Verarbeitung erfolgt zur Vertragserfüllung bzw. Bereitstellung der Lernplattform (Art. 6 Abs. 1 lit. b DSGVO), auf Basis deiner Einwilligung für freiwillige Angaben, Profilbilder oder hochgeladene Chat-Bilder (Art. 6 Abs. 1 lit. a DSGVO) sowie aufgrund berechtigter Interessen an IT-Sicherheit und Missbrauchsabwehr (Art. 6 Abs. 1 lit. f DSGVO).'
                      : 'We process data to provide the learning platform and account sync (Art. 6(1)(b) GDPR), based on your consent for optional profile fields, avatars, or uploaded chat images (Art. 6(1)(a) GDPR), and based on legitimate interests in IT security and abuse prevention (Art. 6(1)(f) GDPR).'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '4. Auftragsverarbeiter & Drittlandtransfer (Art. 44 ff. DSGVO)' : '4. Sub-Processors & International Transfers (GDPR Ch. V)'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Wir nutzen spezialisierte Infrastruktur- und KI-Anbieter (Google Gemini, Groq, Mistral AI, OpenRouter als Notfall-Fallback, Supabase und Vercel — siehe Anbieter-Übersicht mit direkten Links am Ende dieser Seite) sowie Google Fonts zur Darstellung der Typografie. Soweit Daten dabei in die USA oder andere Drittländer übermittelt werden, erfolgt dies auf Basis des EU-US Data Privacy Framework (DPF) oder EU-Standardvertragsklauseln (SCCs). Chat-Inhalte werden ausschließlich dann an KI-APIs übermittelt, wenn du aktiv eine Nachricht an „Pi“ sendest.'
                      : 'We use specialized infrastructure and AI providers (Google Gemini, Groq, Mistral AI, OpenRouter as emergency fallback, Supabase, and Vercel — see the provider directory with direct links at the bottom of this page) as well as Google Fonts for typography rendering. Any transfers outside the EEA are safeguarded under the EU-US Data Privacy Framework (DPF) or EU Standard Contractual Clauses (SCCs). Chat prompts are only sent to AI APIs when you actively message "Pi".'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '5. Cookies, Local Storage & Offline-PWA (§ 25 TDDDG)' : '5. Cookies, Local Storage & Offline PWA'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Graph.rs(a) nutzt ausschließlich technisch notwendigen lokalen Speicher (Local Storage & Service-Worker-Cache) für Anmeldung, Sprache, Theme und Offline-Fähigkeit (§ 25 Abs. 2 TDDDG). Es werden keine Marketing- oder Tracking-Cookies gesetzt.'
                      : 'Graph.rs(a) uses strictly necessary local browser storage (Local Storage & Service Worker cache) solely for authentication, theme/language settings, and offline PWA support. No marketing, analytics, or cross-site tracking cookies are used.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '6. Speicherdauer & sofortige Löschung' : '6. Data Retention & Instant Erasure'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Deine Daten werden nur gespeichert, solange dein Konto besteht. Über Einstellungen → „Konto dauerhaft löschen“ werden alle Datenbank-Tabellen, dein Auth-Konto (`auth.users`) sowie hochgeladene Profil- und Chat-Bilder unmittelbar und unwiderruflich entfernt.'
                      : 'Your data is stored only while your account remains active. Using Settings → "Delete account permanently" immediately and irreversibly deletes all database tables, your authentication record (`auth.users`), and uploaded avatar and chat images.'}
                  </p>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '7. Deine Betroffenenrechte (Art. 15–21 & 77 DSGVO)' : '7. Your Rights under GDPR (Art. 15–21 & 77)'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Du hast jederzeit das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), sofortige Löschung (Art. 17 — direkt in den Einstellungen), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20 — direkter JSON-Export in den Einstellungen), Widerspruch (Art. 21), Widerruf von Einwilligungen (Art. 7 Abs. 3) sowie Beschwerde bei einer EU-Aufsichtsbehörde (Art. 77 DSGVO, z. B. '
                      : 'You have the right to access (Art. 15), rectify (Art. 16), erase immediately (Art. 17 — self-service in Settings), restrict processing (Art. 18), export data (Art. 20 — JSON export in Settings), object (Art. 21), withdraw consent (Art. 7(3)), and lodge a complaint with an EU supervisory authority (Art. 77 GDPR, e.g. '}
                    <a
                      href="https://www.lda.bayern.de/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]"
                    >
                      BayLDA
                    </a>
                    ).
                  </p>
                </section>

                <section className="pt-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? '8. Technische Sicherheit (Art. 32 DSGVO)' : '8. Technical Security (Art. 32 GDPR)'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Alle Verbindungen sind per TLS/HTTPS verschlüsselt. Der Datenbankzugriff ist durch PostgreSQL Row Level Security (RLS) isoliert, und sensible Vorgänge (Fortschritt, XP, Kontolöschung) erfolgen ausschließlich über serverseitig validierte RPC-Funktionen.'
                      : 'All traffic is encrypted via TLS/HTTPS. Database access is strictly isolated via PostgreSQL Row Level Security (RLS), and sensitive writes (progress, XP, account deletion) run exclusively through server-side validated RPC functions.'}
                  </p>
                </section>
              </>
            )}

            {tab === 'imprint' && (
              <>
                <section className="pb-4 space-y-2">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? 'Projekt & Kontakt' : 'Project & Contact'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Graph.rs(a) ist ein nicht-kommerzielles, schulisches Open-Source-Bildungsprojekt ohne Gewinnerzielungsabsicht.'
                      : 'Graph.rs(a) is a non-commercial, student-built open-source educational project operated without commercial intent.'}
                  </p>
                  <div className="rounded-xl border border-[#27272a] bg-[#141416] p-3.5 space-y-1.5 text-[#d4d4d8]">
                    <p className="font-semibold text-[#fafafa]">Graph.rs(a) · Version 1.2.1</p>
                    <p>
                      {isDe ? 'Verantwortlicher Ansprechpartner: ' : 'Responsible Contact: '}
                      <span className="text-[#fafafa]">Ilay Schönknecht</span>
                      {isDe ? ' (Schulisches Bildungsprojekt, Bayern, Deutschland)' : ' (Student Educational Project, Bavaria, Germany)'}
                    </p>
                    <p>
                      {isDe ? 'Support & Datenschutz: ' : 'Support & Privacy: '}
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
                  </div>
                </section>

                <section className="py-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? 'Urheberrecht & Open-Source-Lizenz' : 'Copyright & Open-Source License'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Der Quellcode von Graph.rs(a) steht unter der MIT-Lizenz (Copyright © 2026 Graph.rs(a) Contributors). Alle eigenen Aufgaben, UI-Layouts und das Pi-Maskottchen sind Eigenentwicklungen dieses Projekts. Marken- und Produktnamen Dritter sind Eigentum der jeweiligen Rechteinhaber.'
                      : 'Graph.rs(a) source code is released under the MIT License (Copyright © 2026 Graph.rs(a) Contributors). All original exercises, UI layouts, and Pi mascot artwork/animations are original works created for this project. All third-party product names and trademarks remain the property of their respective owners.'}
                  </p>
                </section>

                <section className="pt-4 space-y-1.5">
                  <h2 className="text-[13.5px] font-semibold text-[#fafafa]">
                    {isDe ? 'Unabhängigkeitserklärung (Non-Affiliation)' : 'Non-Affiliation Statement'}
                  </h2>
                  <p>
                    {isDe
                      ? 'Graph.rs(a) ist ein eigenständiges Bildungsprojekt und steht in keiner Verbindung zu Duolingo, Inc., dem Bayerischen Staatsministerium für Unterricht und Kultus (LehrplanPLUS) oder anderen kommerziellen Anbietern. Für Urheberrechts- oder Takedown-Anfragen kontaktiere uns bitte direkt per E-Mail oder über '
                      : 'Graph.rs(a) is an independent educational project and is not affiliated with, endorsed by, sponsored by, or connected to Duolingo, Inc., the Bavarian State Ministry for Education (LehrplanPLUS), or any other commercial platform. For copyright or takedown requests, contact us via email or '}
                    <a
                      href="https://github.com/Lukas-eft/GraphRS_app/issues/new?title=Takedown+Request"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#fafafa] underline underline-offset-2 hover:text-[#d4d4d8]"
                    >
                      GitHub Issues
                    </a>
                    .
                  </p>
                </section>
              </>
            )}
          </article>

          {/* Official Third-Party AI & Infrastructure Legal Directory (with Logos) */}
          <footer className="pt-5 border-t border-[#27272a] space-y-3">
            <div className="space-y-0.5">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#71717a]">
                {isDe ? 'Drittanbieter, KI-APIs & Rechtliches' : 'Third-Party AI & Infrastructure Policies'}
              </p>
              <p className="text-[11.5px] text-[#71717a]">
                {isDe
                  ? 'Offizielle Nutzungsbedingungen, Copyright- und Datenschutzrichtlinien der eingesetzten Dienste:'
                  : 'Official terms of service, copyright notices, and privacy policies of integrated providers:'}
              </p>
            </div>

            <div className="space-y-2">
              {THIRD_PARTY_PROVIDERS.map((provider) => (
                <div
                  key={provider.id}
                  className="rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#0e0e10] flex items-center justify-center text-[#fafafa] shrink-0">
                      {provider.logo}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#fafafa] truncate">
                        {provider.name}
                      </p>
                      <p className="text-[10.5px] text-[#71717a] truncate">
                        {isDe ? provider.roleDe : provider.roleEn}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={provider.termsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] hover:border-[#3f3f46] px-2.5 py-1 text-[10.5px] font-medium text-[#d4d4d8] hover:text-[#fafafa] transition-colors"
                    >
                      Terms
                    </a>
                    <a
                      href={provider.privacyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] hover:border-[#3f3f46] px-2.5 py-1 text-[10.5px] font-medium text-[#d4d4d8] hover:text-[#fafafa] transition-colors"
                    >
                      {isDe ? 'Datenschutz' : 'Privacy'}
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {/* Official Footer Meta */}
            <div className="pt-2 flex flex-col items-center gap-1 text-center text-[11px] text-[#71717a]">
              <p>
                {isDe ? 'Support & Datenschutz: ' : 'Support & Privacy: '}
                <a
                  href="mailto:ilay.schoenknecht@gmail.com"
                  className="text-[#a1a1aa] hover:text-[#fafafa] underline underline-offset-2 transition-colors"
                >
                  ilay.schoenknecht@gmail.com
                </a>
              </p>
              <p className="font-mono text-[10px] text-[#52525b]">
                © 2026 Graph.rs(a) Contributors · MIT License
              </p>
            </div>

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
          </footer>
        </div>
      </div>
    </div>
  );
};
