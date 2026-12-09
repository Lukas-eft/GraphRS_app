<div align="center">

<img src="public/icon.svg" alt="Graph.rs(a) Logo" width="72" height="72" />

# Graph.rs(a)

**Mobile-first Mathe-Lernplattform & PWA für Schule, Unterricht und Prüfungsvorbereitung**

[![React](https://img.shields.io/badge/React-19-18181b?style=flat-square&logo=react&logoColor=61dafb)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-18181b?style=flat-square&logo=typescript&logoColor=3178c6)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-18181b?style=flat-square&logo=vite&logoColor=646cff)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-18181b?style=flat-square&logo=tailwindcss&logoColor=38bdf8)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%26_Auth-18181b?style=flat-square&logo=supabase&logoColor=3ecf8e)](https://supabase.com/)
[![KaTeX](https://img.shields.io/badge/KaTeX-LaTeX-18181b?style=flat-square)](https://katex.org/)
[![License: MIT](https://img.shields.io/badge/Lizenz-MIT-18181b?style=flat-square)](LICENSE)

</div>

---

## Überblick

**Graph.rs(a)** ist eine Progressive Web App für strukturiertes Mathematik-Lernen nach bayerischem **LehrplanPLUS** (Gymnasium, Realschule und Mittelschule, Klassenstufen 5–13). Die Anwendung verbindet einen modularen Lernpfad mit präziser mathematischer Formeldarstellung (**KaTeX**), einem integrierten Skizzen- und Rechenfeld, Erklärvideos, einem kontextbezogenen Mathe-Assistenten (**Pi**) sowie einem eigenen **Lehrer-Studio** für individuelle Klassenkurse.

---

## Screenshots

<div align="center">
<table>
  <tr>
    <td align="center"><b>Lernpfad</b></td>
    <td align="center"><b>Interaktive Übung</b></td>
    <td align="center"><b>Frag Pi</b></td>
    <td align="center"><b>Video-Tutorials</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/01_home.png" alt="Lernpfad" width="195" /></td>
    <td><img src="docs/screenshots/02_lesson.png" alt="Interaktive Übung mit KaTeX und Skizzenfeld" width="195" /></td>
    <td><img src="docs/screenshots/03_pi_chat.png" alt="Frag Pi Mathe-Assistent" width="195" /></td>
    <td><img src="docs/screenshots/04_tutorials.png" alt="Video-Tutorials" width="195" /></td>
  </tr>
  <tr>
    <td align="center"><b>Graph-Liga</b></td>
    <td align="center"><b>Profil &amp; Statistik</b></td>
    <td align="center"><b>Dark Mode</b></td>
    <td align="center"><b>Light Mode</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05_liga.png" alt="Graph-Liga Rangliste" width="195" /></td>
    <td><img src="docs/screenshots/06_profil.png" alt="Profil und Wochenstatistik" width="195" /></td>
    <td><img src="docs/screenshots/07_settings_dark.png" alt="Einstellungen im Dark Mode" width="195" /></td>
    <td><img src="docs/screenshots/08_settings_light.png" alt="Einstellungen im Light Mode" width="195" /></td>
  </tr>
</table>
</div>

---

## Funktionsumfang

| Bereich | Details |
| :--- | :--- |
| **Lernpfad & Kapitel-Tests** | Lehrplanbasierte Abschnitte mit Fortschrittsstatus, gezieltem Schwächentraining für vergangene Fehler und Einstufungs-/Kapitel-Tests zum Überspringen bereits beherrschter Themen. |
| **Mathe- & Aufgaben-Engine** | Gemischte Multiple-Choice- und Freitext-Aufgaben mit KaTeX-Formelrendering, Wertetabellen, interaktivem Stift-/Skizzenfeld (`LessonScratchpad`), Hinweisen und schrittweisen Erklärungen. |
| **Frag Pi (Mathe-Assistent)** | Servergestützter Chat mit Live-Streaming, Bilderkennung für abfotografierte Aufgaben, persistentem Bildarchiv, Chat-Verlauf und Notizbüchern. |
| **Video-Tutorials** | Eingebetteter Video-Player mit Kapitelmarken, Themenfilter, Suche und automatischer Fortschrittsspeicherung. |
| **Liga, XP & Streak** | 5-stufiges Liga-System mit wöchentlichem Auf-/Abstieg, Tageszielen, Lernserien-Tracking und 7-Tage-Aktivitätsverlauf. |
| **Lehrer-Studio & Admin-Panel** | Lehrkräfte erstellen eigene Kurse mit Beitrittscode, Aufgaben und Videos; Admins verwalten Lektionen, Videos, Lehrer-Anfragen sowie Kurs-Mitgliedschaften und Austrittsrechte. |
| **Offline-PWA & Sprachen** | Installierbare Web-App mit Service Worker, lokaler Offline-Synchronisation, Dark/Light-Theme und Oberfläche auf Deutsch, Englisch und Russisch. |

---

## Architektur & Tech-Stack

- **Frontend:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS 3.4
- **Mathematik-Rendering:** KaTeX für Inline- und Block-LaTeX
- **Backend & Sicherheit:** Supabase (PostgreSQL, Row Level Security, RPC-Funktionen für Fortschritt/XP/Ligen, Storage, Auth & Edge Functions)
- **Maskottchen-Engine:** Eigenes vektorbasiertes Animationssystem für **Pi** (`Maskottchen/Animationen/`) mit Zero-Dependency-Implementierungen für React/TypeScript und Rust

---

## Lokales Setup

### Voraussetzungen

- Node.js `>= 18`
- Ein Supabase-Projekt mit ausgeführten Migrationen aus `supabase/`

### Installation & Start

```bash
# 1. Repository klonen
git clone https://github.com/Lukas-eft/GraphRS_app.git
cd GraphRS_app

# 2. Abhängigkeiten installieren
npm install

# 3. Umgebungsvariablen anlegen
cp .env.example .env
# VITE_SUPABASE_URL und VITE_SUPABASE_ANON_KEY in .env eintragen

# 4. Entwicklungsserver starten
npm run dev
```

### Produktions-Build

```bash
npm run build
npm run preview
```

---

## Projektstruktur

```text
GraphRS_app/
├── docs/
│   └── screenshots/        # Aktuelle App-Screenshots
├── Maskottchen/            # Pi-Vektorassets & Animations-Export (React, Rust, Lottie, SVG)
├── public/                 # PWA-Manifest, Service Worker, Icons & Logos
├── src/
│   ├── components/         # Views, Modals, Lernpfad, Pi-Chat, Video-Player, Maskottchen
│   │   ├── admin/          # Admin-Panel (Lektionen, Videos, Nutzer, Lehrer-Anfragen)
│   │   └── teacher/        # Lehrer-Studio für eigene Kurse
│   ├── lib/                # Supabase-Client, API-Layer, Offline-Sync, i18n, Curriculum
│   └── types/              # TypeScript-Datenbanktypen
├── supabase/
│   ├── functions/pi-chat/  # Edge Function für den Pi-Assistenten
│   ├── schema.sql          # Basis-Datenbankschema
│   └── migration_*.sql     # Inkrementelle Datenbank- & RLS-Migrationen
├── .env.example            # Vorlage für Umgebungsvariablen
└── vite.config.ts
```

---

## Lizenz

Dieses Projekt steht unter der [MIT-Lizenz](LICENSE).
