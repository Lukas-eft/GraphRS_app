<div align="center">

# Graph.rs(a)

**Interaktive Mathe-Lern-App für Schule & Prüfungsvorbereitung**

[![React](https://img.shields.io/badge/React-19-18181b?style=flat-square&logo=react&logoColor=61dafb)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-18181b?style=flat-square&logo=typescript&logoColor=3178c6)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-18181b?style=flat-square&logo=vite&logoColor=646cff)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-18181b?style=flat-square&logo=tailwindcss&logoColor=38bdf8)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_&_DB-18181b?style=flat-square&logo=supabase&logoColor=3ecf8e)](https://supabase.com/)
[![KaTeX](https://img.shields.io/badge/KaTeX-Math_Rendering-18181b?style=flat-square)](https://katex.org/)

</div>

---

## Grundkonzept

**Graph.rs(a)** verbindet strukturiertes Schulmathematik-Lernen mit moderner Gamification. Statt trockener Aufgabenblätter führt die App Lernende Schritt für Schritt durch einen interaktiven Lernpfad – abgestimmt auf **Schulart** (Realschule, Mittelschule, Gymnasium) und **Klassenstufe**.

- **Kurze, fokussierte Lektionen:** Jede Einheit kombiniert verständliche Aufgaben, echte mathematische Formeldarstellung via **KaTeX**, Wertetabellen und direktes Feedback.
- **Lernen mit System:** XP-Punkte, tägliche Streaks, Tagesziele und wöchentliche Ligen halten die Motivation hoch.
- **Erklärvideos direkt in der App:** Passende Video-Tutorials mit Kapitelmarken vertiefen schwierige Themen.
- **Graph.rs(a) Studio (Admin Panel):** Lehrkräfte und Admins können direkt in der App Videos hochladen und neue Lektionen inklusive Live-Formelvorschau erstellen.

---

## Screenshots

<div align="center">
<table>
  <tr>
    <td align="center"><b>Lernpfad</b></td>
    <td align="center"><b>Tutorials</b></td>
    <td align="center"><b>Video-Player</b></td>
    <td align="center"><b>Liga &amp; Ranking</b></td>
  </tr>
  <tr>
    <td><img src="UI_infos/screenshots/01_lernen_home.png" alt="Lernpfad" width="200" /></td>
    <td><img src="UI_infos/screenshots/04_tutorials_tab.png" alt="Tutorials" width="200" /></td>
    <td><img src="UI_infos/screenshots/05_video_player_kapitel.png" alt="Video-Player" width="200" /></td>
    <td><img src="UI_infos/screenshots/07_liga_leaderboard.png" alt="Liga" width="200" /></td>
  </tr>
  <tr>
    <td align="center"><b>Profil &amp; Statistik</b></td>
    <td align="center"><b>Dark Mode</b></td>
    <td align="center"><b>Light Mode</b></td>
    <td align="center"><b>Kurs hinzufügen</b></td>
  </tr>
  <tr>
    <td><img src="UI_infos/screenshots/08_profil_tab.png" alt="Profil" width="200" /></td>
    <td><img src="UI_infos/screenshots/09_einstellungen_dark.png" alt="Dark Mode" width="200" /></td>
    <td><img src="UI_infos/screenshots/10_einstellungen_light.png" alt="Light Mode" width="200" /></td>
    <td><img src="UI_infos/screenshots/03_kurs_hinzufuegen_popup.png" alt="Kurs hinzufügen" width="200" /></td>
  </tr>
</table>
</div>

---

## Kernfeatures

| Bereich | Beschreibung |
| :--- | :--- |
| **Interaktiver Lernpfad** | Modulare Sektionen & Lektionen mit Fortschrittsstatus, Kurswechsel und Beitritt per Kurscode |
| **Mathe- & Lektions-Engine** | Multiple-Choice-Aufgaben mit KaTeX-Formeln, Wertetabellen (`tableData`), Erklärungen und First-Try-Auswertung |
| **Video-Tutorials** | HTML5-Video-Player mit Kapitelnavigation, Fortschrittsspeicherung und Supabase-Storage-Anbindung |
| **Liga & Gamification** | Wöchentliches Leaderboard mit Auf-/Abstiegszonen, XP-Tracking, Streak-System und Lernzielen |
| **Profil & Design** | Aktivitäts-Statistiken, 7-Tage-Verlauf, Dark & Light Mode sowie animiertes Pi-Maskottchen |
| **Graph.rs(a) Studio** | Geschütztes Admin Panel für Video-Uploads (`tutorial-videos`) und visuellen Lektionseditor mit Schüler-Vorschau |

---

## Tech-Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS 3.4
- **Mathematik:** KaTeX (`katex`) für sauberes Inline- und Block-LaTeX-Rendering
- **Backend & Auth:** Supabase (PostgreSQL, Row Level Security, Storage, Auth)

---

## Projektstruktur

```text
GraphRS_app/
├── public/                 # Statische Assets & Icons
├── src/
│   ├── components/         # UI-Views, Modals, Lernpfad, Video-Player, Maskottchen
│   │   └── admin/          # Graph.rs(a) Studio (AdminPanelView, VideoManager, LessonEditor)
│   ├── lib/                # Supabase-Client, API-Layer, Curriculum & Sounds
│   └── types/              # TypeScript-Datenbanktypen
├── supabase/               # SQL-Schema & Datenbank-Migrationen
└── UI_infos/               # Design-Referenzen & App-Screenshots
```

---

## Lokales Setup

### 1. Repository klonen & Abhängigkeiten installieren

```bash
git clone https://github.com/Lukas-eft/GraphRS_app.git
cd GraphRS_app
npm install
```

### 2. Umgebungsvariablen konfigurieren

Erstelle eine `.env.local` im Projektroot:

```env
VITE_SUPABASE_URL=https://<dein-projekt>.supabase.co
VITE_SUPABASE_ANON_KEY=<dein-anon-key>
```

### 3. Datenbank einrichten (Supabase)

Führe die SQL-Dateien im Ordner `supabase/` in deinem Supabase SQL-Editor aus:
1. `supabase/schema.sql` (Basisschema)
2. `supabase/migration_fix_all_bugs.sql` & `supabase/migration_admin_panel.sql` (aktuelle Fixes, RLS-Policies, Storage-Bucket & Admin-Schutz)

### 4. Entwicklungsserver starten

```bash
npm run dev
```

Für einen Produktions-Build:

```bash
npm run build
```
