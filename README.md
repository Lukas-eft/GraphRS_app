<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pi-logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/pi-logo-light.svg" />
  <img src="docs/pi-logo-dark.svg" alt="Graph.rs(a) Pi Logo" width="84" height="84" />
</picture>

# Graph.rs(a)

**Mobile-first Math Learning Platform & PWA for School, Classroom, and Exam Prep**

[![Live Demo](https://img.shields.io/badge/Live_Demo-graph--rs--app.vercel.app-10b981?style=flat-square&logo=vercel&logoColor=ffffff)](https://graph-rs-app.vercel.app/)
[![CI](https://github.com/Lukas-eft/GraphRS_app/actions/workflows/ci.yml/badge.svg)](https://github.com/Lukas-eft/GraphRS_app/actions/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-19-18181b?style=flat-square&logo=react&logoColor=61dafb)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-18181b?style=flat-square&logo=typescript&logoColor=3178c6)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-18181b?style=flat-square&logo=vite&logoColor=646cff)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-18181b?style=flat-square&logo=tailwindcss&logoColor=38bdf8)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%26_Auth-18181b?style=flat-square&logo=supabase&logoColor=3ecf8e)](https://supabase.com/)
[![KaTeX](https://img.shields.io/badge/KaTeX-LaTeX-18181b?style=flat-square)](https://katex.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-18181b?style=flat-square)](LICENSE)

</div>

---

## Overview

**Graph.rs(a)** is a Progressive Web App built for structured mathematics learning aligned with the Bavarian **LehrplanPLUS** curriculum (Gymnasium, Realschule, and Mittelschule, grades 5–13). It combines a modular learning path with clean mathematical typesetting (**KaTeX**), an integrated drawing and calculation scratchpad, chaptered video tutorials, a context-aware math assistant (**Pi**), and a dedicated **Teacher Studio** for custom classroom courses.


> *"Your project combines mathematics learning, software development, and practical hardware applications in an exciting way."*  
> — **Major Tech Company**

> **Academic Support & Special Thanks**  
> **Prof. Dr. Stephanie Kron** — LMU Munich (*Lehrstuhl für Didaktik der Mathematik*)

---

## Screenshots

<div align="center">
<table>
  <tr>
    <td align="center"><b>Learning Path</b></td>
    <td align="center"><b>Interactive Exercise</b></td>
    <td align="center"><b>Ask Pi</b></td>
    <td align="center"><b>Video Tutorials</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/01_home.png" alt="Learning Path" width="195" /></td>
    <td><img src="docs/screenshots/02_lesson.png" alt="Interactive Exercise with KaTeX and Scratchpad" width="195" /></td>
    <td><img src="docs/screenshots/03_pi_chat.png" alt="Ask Pi Math Assistant" width="195" /></td>
    <td><img src="docs/screenshots/04_tutorials.png" alt="Video Tutorials" width="195" /></td>
  </tr>
  <tr>
    <td align="center"><b>Graph League</b></td>
    <td align="center"><b>Profile &amp; Stats</b></td>
    <td align="center"><b>Dark Mode</b></td>
    <td align="center"><b>Light Mode</b></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05_liga.png" alt="Graph League Leaderboard" width="195" /></td>
    <td><img src="docs/screenshots/06_profil.png" alt="Profile and Weekly Activity" width="195" /></td>
    <td><img src="docs/screenshots/07_settings_dark.png" alt="Settings in Dark Mode" width="195" /></td>
    <td><img src="docs/screenshots/08_settings_light.png" alt="Settings in Light Mode" width="195" /></td>
  </tr>
</table>
</div>

---

## Key Features

| Module | Details |
| :--- | :--- |
| **Learning Path & Chapter Skip Tests** | Curriculum-aligned sections with progress tracking, targeted weakness practice for past mistakes, and comprehensive placement tests to jump ahead to locked chapters. |
| **Math Exercise Engine** | Mixed multiple-choice and free-text input tasks with KaTeX formula rendering, value tables, interactive pen/text scratchpad (`LessonScratchpad`), hints, and step-by-step explanations. |
| **Ask Pi (Math Assistant)** | Server-backed streaming chat with image recognition for photographed math problems, persistent image gallery, chat history, and notebooks. |
| **Video Tutorials** | Embedded video player with chapter markers, topic filters, search, and automatic watch-progress persistence. |
| **Leagues, XP & Streaks** | 5-tier league system with weekly promotion/relegation, daily goals, streak tracking, and a 7-day activity overview. |
| **Teacher Studio & Admin Panel** | Teachers create private courses with join codes, lessons, and videos; admins manage curriculum content, video assets, teacher applications, and course enrollments. |
| **Offline PWA & Localization** | Installable web app with Service Worker caching, local offline sync queue, Dark/Light themes, and full UI support for German, English, and Russian. |

---

## Architecture & Tech Stack

- **Frontend:** React 19, TypeScript 5.8, Vite 8, Tailwind CSS 3.4
- **Math Typesetting:** KaTeX for inline and display LaTeX rendering
- **Backend & Security:** Supabase (PostgreSQL, Row Level Security, RPC functions for progress/XP/leagues, Storage, Auth, and Edge Functions)
- **Mascot Engine:** Custom vector animation system for **Pi** (`Maskottchen/Animationen/`) with zero-dependency implementations for both React/TypeScript and Rust

---

## Local Setup

### Prerequisites

- Node.js `>= 18`
- A [Supabase](https://supabase.com/) project

### 1. Supabase Backend Setup

1. Open the **SQL Editor** in your Supabase project and run `supabase/schema.sql` to create the base tables, policies, and RPC functions.
2. Apply the incremental `supabase/migration_*.sql` files as needed for leagues, multilingual curriculum, teacher studio, and Pi AI features.
3. *(Optional, for Ask Pi)* Deploy the Edge Function and configure your AI provider API keys as Supabase Edge Function secrets:
   ```bash
   supabase functions deploy pi-chat
   ```

### 2. Installation & Development

```bash
# 1. Clone the repository
git clone https://github.com/Lukas-eft/GraphRS_app.git
cd GraphRS_app

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env

# 4. Start the development server
npm run dev
```

### 3. Production Build

```bash
npm run build
npm run preview
```

---

## Project Structure

```text
GraphRS_app/
├── .github/                # Issue/PR templates & Dependabot configuration
├── docs/
│   └── screenshots/        # Up-to-date app screenshots
├── Maskottchen/            # Pi vector assets & animation exports (React, Rust, Lottie, SVG)
├── public/                 # PWA manifest, Service Worker, icons & logos
├── src/
│   ├── components/         # Views, modals, learning path, Pi chat, video player, mascot
│   │   ├── admin/          # Admin panel (lessons, videos, course members, teacher requests)
│   │   └── teacher/        # Teacher studio for private courses
│   ├── lib/                # Supabase client, API layer, offline sync, i18n, curriculum
│   └── types/              # TypeScript database models
├── supabase/
│   ├── functions/pi-chat/  # Edge Function for the Pi math assistant
│   ├── schema.sql          # Base database schema
│   └── migration_*.sql     # Incremental database & RLS migrations
├── .env.example            # Environment variable template
└── vite.config.ts
```

---

## Roadmap

- Interactive graphing & function plotter directly inside lessons
- Expanded curriculum coverage and additional exercise formats
- Companion embedded display hardware integration using the Rust vector mascot engine

---

## Supported By

<div align="center">
<table>
  <tr>
    <td align="center">
      <a href="https://eckstein-shop.de" target="_blank" rel="noopener noreferrer">
        <img src="docs/supporters/eckstein-komponente.png" alt="Eckstein Komponente" height="52" />
      </a>
    </td>
    <td align="center">
      <a href="https://www.roboter-bausatz.de" target="_blank" rel="noopener noreferrer">
        <img src="docs/supporters/roboter-bausatz.png" alt="Roboter-Bausatz.de (anzado GmbH)" height="52" />
      </a>
    </td>
  </tr>
</table>
</div>

- **[Eckstein Komponente / Eckstein Education](https://eckstein-shop.de)**
- **[Roboter-Bausatz.de (anzado GmbH)](https://www.roboter-bausatz.de)**

---

## Special Thanks

- **Prof. Dr. Stephanie Kron** — LMU Munich (*Lehrstuhl für Didaktik der Mathematik*)
- **Sebastian Helmel**
- **Lyska Radovskii**
- *…and many more*

---

## Contributing & Security

- Contributions, bug reports, and ideas are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) or join [GitHub Discussions](https://github.com/Lukas-eft/GraphRS_app/discussions).
- To report a security issue privately, please follow [SECURITY.md](SECURITY.md).

---

## Disclaimer & Copyright

- **Independent Educational Project:** **Graph.rs(a)** is an independent, non-commercial educational software project. It is **not affiliated with, endorsed by, sponsored by, or connected to** Duolingo, Inc., the Bavarian State Ministry for Education and Cultural Affairs (LehrplanPLUS), or any other third-party learning platform or brand.
- **Original Assets & Code:** All source code, UI layouts, interactive exercises, and the **Pi** mascot illustrations and vector animations in this repository are original works created specifically for Graph.rs(a). No copyrighted assets, characters, audio, or proprietary materials from third-party applications are used or redistributed.
- **Third-Party AI & Infrastructure Notices:** The optional **Pi** math assistant uses the [Google Gemini API](https://ai.google.dev/gemini-api/terms), [Groq API](https://groq.com/terms-of-use/), and [Mistral AI](https://mistral.ai/terms/) in compliance with EU AI Act transparency principles. Backend and hosting are powered by [Supabase](https://supabase.com/terms) and [Vercel](https://vercel.com/legal/terms).
- **Privacy & Support Contact:** Graph.rs(a) is built with EU GDPR (DSGVO) compliance in mind, including self-service JSON data export and instant permanent account deletion inside Settings. For support, privacy, or takedown requests, contact [ilay.schoenknecht@gmail.com](mailto:ilay.schoenknecht@gmail.com).
- **Trademarks:** All product names, logos, and trademarks mentioned in documentation (such as React, TypeScript, Vite, Tailwind CSS, Supabase, and KaTeX) are the property of their respective owners and are used solely for technical identification.

---

## License

Copyright © 2026 Graph.rs(a) Contributors. This project is licensed under the [MIT License](LICENSE).
