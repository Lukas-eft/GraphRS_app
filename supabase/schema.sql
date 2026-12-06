-- ============================================================================
-- Graph.rs(a) — Supabase Schema, RLS Policies & Seed Data (Project: GraphRS)
-- ============================================================================

-- 1. PROFILES (1:1 with auth.users, stores all onboarding & settings data)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  username text not null default '',
  avatar_initials text not null default 'DU',
  grade_level text not null default '10. Klasse',
  learning_goals text[] not null default array['exams']::text[],
  daily_minutes_goal integer not null default 15,
  daily_lessons_goal integer not null default 2,
  daily_reminder boolean not null default true,
  sound_effects boolean not null default true,
  haptic_feedback boolean not null default true,
  theme text not null default 'dark' check (theme in ('dark', 'light')),
  active_course_id text not null default 'math-1',
  streak_days integer not null default 1,
  best_streak_days integer not null default 1,
  weekly_xp integer not null default 0,
  total_xp integer not null default 0,
  total_minutes_week integer not null default 0,
  onboarding_completed boolean not null default true,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2. COURSES (Pulled from Supabase + joinable via teacher course codes)
create table if not exists public.courses (
  id text primary key,
  title text not null,
  code text unique,
  section_label text not null default 'Abschnitt 01 · Einheit 01',
  unit_title text not null default 'Grundlagen.',
  is_default boolean not null default false,
  sort_order integer not null default 10,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.courses enable row level security;

drop policy if exists "courses_select_all" on public.courses;
create policy "courses_select_all" on public.courses
  for select to anon, authenticated
  using (true);

drop policy if exists "courses_insert_authenticated" on public.courses;
create policy "courses_insert_authenticated" on public.courses
  for insert to authenticated
  with check ((select auth.uid()) = created_by);

-- 3. USER_COURSES (Courses enrolled by each user)
create table if not exists public.user_courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create index if not exists user_courses_user_id_idx on public.user_courses (user_id);
create index if not exists user_courses_course_id_idx on public.user_courses (course_id);

alter table public.user_courses enable row level security;

drop policy if exists "user_courses_select_own" on public.user_courses;
create policy "user_courses_select_own" on public.user_courses
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_courses_insert_own" on public.user_courses;
create policy "user_courses_insert_own" on public.user_courses
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_courses_delete_own" on public.user_courses;
create policy "user_courses_delete_own" on public.user_courses
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 4. LESSONS (Pulled from Supabase per course, includes interactive questions JSON)
create table if not exists public.lessons (
  id text primary key,
  course_id text not null references public.courses(id) on delete cascade,
  sort_order integer not null default 1,
  unit_label text not null default 'Einheit 01',
  title text not null,
  subtitle text not null default '',
  duration_minutes integer not null default 3,
  xp_reward integer not null default 50,
  node_type text not null default 'lesson' check (node_type in ('lesson', 'bonus')),
  related_tutorial_id text,
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists lessons_course_id_idx on public.lessons (course_id, sort_order);

alter table public.lessons enable row level security;

drop policy if exists "lessons_select_all" on public.lessons;
create policy "lessons_select_all" on public.lessons
  for select to anon, authenticated
  using (true);

drop policy if exists "lessons_insert_own_course" on public.lessons;
create policy "lessons_insert_own_course" on public.lessons
  for insert to authenticated
  with check (
    exists (
      select 1 from public.courses c
      where c.id = course_id and c.created_by = (select auth.uid())
    )
  );

-- 5. USER_LESSON_PROGRESS (Tracks completed lessons per user)
create table if not exists public.user_lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null references public.lessons(id) on delete cascade,
  status text not null default 'completed' check (status in ('in_progress', 'completed')),
  score integer not null default 100,
  completed_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

create index if not exists user_lesson_progress_user_id_idx on public.user_lesson_progress (user_id);

alter table public.user_lesson_progress enable row level security;

drop policy if exists "user_lesson_progress_select_own" on public.user_lesson_progress;
create policy "user_lesson_progress_select_own" on public.user_lesson_progress
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_lesson_progress_insert_own" on public.user_lesson_progress;
create policy "user_lesson_progress_insert_own" on public.user_lesson_progress
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_lesson_progress_update_own" on public.user_lesson_progress;
create policy "user_lesson_progress_update_own" on public.user_lesson_progress
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 6. TUTORIALS (Video tutorials & chapters pulled from Supabase)
create table if not exists public.tutorials (
  id text primary key,
  course_id text references public.courses(id) on delete set null,
  unit_label text not null,
  section_label text not null default 'Abschnitt 01',
  category text not null,
  title text not null,
  subtitle text not null,
  description text not null,
  duration text not null,
  duration_seconds integer not null default 300,
  formula text not null,
  thumb_type text not null default 'graph',
  is_featured boolean not null default false,
  sort_order integer not null default 1,
  chapters jsonb not null default '[]'::jsonb,
  video_url text,
  video_storage_path text
);

alter table public.tutorials enable row level security;

drop policy if exists "tutorials_select_all" on public.tutorials;
create policy "tutorials_select_all" on public.tutorials
  for select to anon, authenticated
  using (true);

-- 7. USER_TUTORIAL_PROGRESS (Per-user tutorial playback progress)
create table if not exists public.user_tutorial_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tutorial_id text not null references public.tutorials(id) on delete cascade,
  progress_percent integer not null default 0,
  status text not null default 'new' check (status in ('new', 'in_progress', 'completed')),
  updated_at timestamptz not null default now(),
  unique (user_id, tutorial_id)
);

create index if not exists user_tutorial_progress_user_id_idx on public.user_tutorial_progress (user_id);

alter table public.user_tutorial_progress enable row level security;

drop policy if exists "user_tutorial_progress_select_own" on public.user_tutorial_progress;
create policy "user_tutorial_progress_select_own" on public.user_tutorial_progress
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_tutorial_progress_insert_own" on public.user_tutorial_progress;
create policy "user_tutorial_progress_insert_own" on public.user_tutorial_progress
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_tutorial_progress_update_own" on public.user_tutorial_progress;
create policy "user_tutorial_progress_update_own" on public.user_tutorial_progress
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 8. DAILY_ACTIVITY (Weekly activity bar chart & sparklines)
create table if not exists public.daily_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null default current_date,
  minutes_learned integer not null default 0,
  lessons_completed integer not null default 0,
  xp_earned integer not null default 0,
  unique (user_id, activity_date)
);

create index if not exists daily_activity_user_date_idx on public.daily_activity (user_id, activity_date);

alter table public.daily_activity enable row level security;

drop policy if exists "daily_activity_select_own" on public.daily_activity;
create policy "daily_activity_select_own" on public.daily_activity
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "daily_activity_insert_own" on public.daily_activity;
create policy "daily_activity_insert_own" on public.daily_activity
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "daily_activity_update_own" on public.daily_activity;
create policy "daily_activity_update_own" on public.daily_activity
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 9. LEADERBOARD_ENTRIES (Public Graph-Liga rankings, separated from private profiles)
create table if not exists public.leaderboard_entries (
  id text primary key,
  user_id uuid unique references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_initials text not null,
  streak_days integer not null default 1,
  weekly_xp integer not null default 0,
  trend text not null default 'same' check (trend in ('up', 'same', 'down')),
  league_tier integer not null default 4,
  updated_at timestamptz not null default now()
);

create index if not exists leaderboard_weekly_xp_idx on public.leaderboard_entries (weekly_xp desc);

alter table public.leaderboard_entries enable row level security;

drop policy if exists "leaderboard_select_authenticated" on public.leaderboard_entries;
create policy "leaderboard_select_authenticated" on public.leaderboard_entries
  for select to authenticated
  using (true);

drop policy if exists "leaderboard_insert_own" on public.leaderboard_entries;
create policy "leaderboard_insert_own" on public.leaderboard_entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "leaderboard_update_own" on public.leaderboard_entries;
create policy "leaderboard_update_own" on public.leaderboard_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Grants for Supabase Data API
grant usage on schema public to anon, authenticated;
grant select on public.courses, public.lessons, public.tutorials to anon, authenticated;
grant insert on public.courses, public.lessons to authenticated;
grant select, insert, update, delete on public.profiles, public.user_courses, public.user_lesson_progress, public.user_tutorial_progress, public.daily_activity, public.leaderboard_entries to authenticated;

-- ============================================================================
-- SEED DATA: COURSES
-- ============================================================================
insert into public.courses (id, title, code, section_label, unit_title, is_default, sort_order)
values
  ('math-1', 'Mathematik I.', 'MATH-101', 'Abschnitt 01 · Einheit 03', 'Terme und Gleichungen.', true, 1),
  ('math-2', 'Mathematik II.', 'MATH-201', 'Abschnitt 02 · Einheit 01', 'Quadratische Funktionen.', true, 2),
  ('math-3', 'Mathematik III.', 'MATH-301', 'Abschnitt 03 · Einheit 02', 'Analysis & Ableitungen.', true, 3),
  ('math-8492', 'Kurs MATH-8492', 'MATH-8492', 'Prüfungskurs · Klasse 10', 'Schulaufgabe: Lineare Algebra.', false, 4)
on conflict (id) do update set
  title = excluded.title,
  section_label = excluded.section_label,
  unit_title = excluded.unit_title,
  is_default = excluded.is_default,
  sort_order = excluded.sort_order;

-- ============================================================================
-- SEED DATA: TUTORIALS
-- ============================================================================
insert into public.tutorials (id, course_id, unit_label, section_label, category, title, subtitle, description, duration, duration_seconds, formula, thumb_type, is_featured, sort_order, chapters)
values
  (
    't1', 'math-1', 'Einheit 01', 'Abschnitt 01', 'Terme',
    'Terme zusammenfassen',
    'Gleichartige Glieder erkennen & kürzen',
    'Erkenne gleichartige Variablen auf einen Blick und fasse Terme fehlerfrei mit den richtigen Vorzeichen zusammen.',
    '04:15', 255, '3x + 2y + 5x = 8x + 2y', 'terms', false, 1,
    '[
      {"time": "00:00", "label": "Was sind gleichartige Terme?"},
      {"time": "01:25", "label": "Vorzeichen richtig mitnehmen"},
      {"time": "03:00", "label": "Typische Fehler vermeiden"}
    ]'::jsonb
  ),
  (
    't2', 'math-1', 'Einheit 02', 'Abschnitt 01', 'Gleichungen',
    'Lineare Gleichungen lösen',
    'Äquivalenzumformungen einfach erklärt',
    'Verstehe das Waage-Prinzip und löse lineare Gleichungen systematisch durch saubere Äquivalenzumformungen.',
    '05:30', 330, '2x + 4 = 10  ⇒  x = 3', 'linear', false, 2,
    '[
      {"time": "00:00", "label": "Das Waage-Modell verstehen"},
      {"time": "02:10", "label": "Isolieren der Variable x"},
      {"time": "04:15", "label": "Probe durchführen"}
    ]'::jsonb
  ),
  (
    't3', 'math-1', 'Einheit 03', 'Abschnitt 01', 'Funktionen',
    'Wertetabellen & Graphen',
    'Punkte berechnen und einzeichnen',
    'Lerne, wie du aus einer Funktionsgleichung sauber eine Wertetabelle erstellst und die Punkte ins Koordinatensystem überträgst.',
    '06:42', 402, 'f(x) = 2x + 1', 'graph', true, 3,
    '[
      {"time": "00:00", "label": "Aufbau einer Wertetabelle"},
      {"time": "02:05", "label": "x-Werte sinnvoll einsetzen"},
      {"time": "04:20", "label": "Gerade im Koordinatensystem"}
    ]'::jsonb
  ),
  (
    't4', 'math-1', 'Einheit 04', 'Abschnitt 01', 'Terme',
    'Binomische Formeln',
    '1., 2. & 3. Formel sicher anwenden',
    'Geometrische Herleitung und schnelle Anwendung aller drei binomischen Formeln — inklusive Rückwärts-Faktorisieren.',
    '07:10', 430, '(a + b)² = a² + 2ab + b²', 'binom', false, 4,
    '[
      {"time": "00:00", "label": "Geometrische Herleitung"},
      {"time": "02:45", "label": "Alle drei Formeln im Vergleich"},
      {"time": "05:20", "label": "Rückwärts faktorisieren"}
    ]'::jsonb
  ),
  (
    't5', 'math-1', 'Einheit 05', 'Abschnitt 01', 'Geometrie',
    'Steigungsdreieck ablesen',
    'Steigung m & Achsenabschnitt bestimmen',
    'Lies die Steigung m direkt aus dem Graphen über ein Steigungsdreieck ab und bestimme die komplette Geradengleichung.',
    '04:55', 295, 'm = Δy / Δx', 'slope', false, 5,
    '[
      {"time": "00:00", "label": "Zwei Gitterpunkte wählen"},
      {"time": "01:50", "label": "Δy und Δx ablesen"},
      {"time": "03:30", "label": "Negative Steigungen erkennen"}
    ]'::jsonb
  )
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  description = excluded.description,
  formula = excluded.formula,
  chapters = excluded.chapters,
  is_featured = excluded.is_featured;

-- ============================================================================
-- SEED DATA: LESSONS (Pulled per Course from Supabase)
-- ============================================================================
insert into public.lessons (id, course_id, sort_order, unit_label, title, subtitle, duration_minutes, xp_reward, node_type, related_tutorial_id, questions)
values
  -- Mathematik I. (5 Roadmap Nodes)
  (
    'm1-l1', 'math-1', 1, 'Einheit 01', 'Terme zusammenfassen', 'Gleichartige Glieder vereinfachen', 3, 40, 'lesson', 't1',
    '[
      {
        "prompt": "Fasse den Term vollständig zusammen.",
        "formula": "3x + 2y + 5x",
        "options": ["8x + 2y", "10xy", "8x² + 2y", "6x + 4y"],
        "correctAnswer": "8x + 2y",
        "explanation": "Nur gleichartige Glieder mit derselben Variable (3x und 5x) werden addiert: 3x + 5x = 8x."
      },
      {
        "prompt": "Vereinfache den Term mit Minuszeichen.",
        "formula": "7a - 4b - 2a + b",
        "options": ["5a - 3b", "5a - 5b", "9a - 3b", "2ab"],
        "correctAnswer": "5a - 3b",
        "explanation": "7a - 2a = 5a und -4b + 1b = -3b."
      }
    ]'::jsonb
  ),
  (
    'm1-l2', 'math-1', 2, 'Einheit 02', 'Lineare Gleichungen', 'Nach x auflösen', 4, 45, 'lesson', 't2',
    '[
      {
        "prompt": "Löse die lineare Gleichung nach x auf.",
        "formula": "2x + 4 = 10",
        "options": ["x = 2", "x = 3", "x = 4", "x = 7"],
        "correctAnswer": "x = 3",
        "explanation": "Erst -4 auf beiden Seiten (2x = 6), dann durch 2 teilen: x = 3."
      },
      {
        "prompt": "Welcher Wert für x löst diese Gleichung?",
        "formula": "5x - 3 = 12",
        "options": ["x = 2", "x = 3", "x = 4", "x = 5"],
        "correctAnswer": "x = 3",
        "explanation": "5x = 15, also x = 15 / 5 = 3."
      }
    ]'::jsonb
  ),
  (
    'm1-l3', 'math-1', 3, 'Einheit 03', 'Wertetabellen', 'Funktionswerte bestimmen', 3, 55, 'lesson', 't3',
    '[
      {
        "prompt": "Welcher Wert fehlt für x = 2?",
        "formula": "f(x) = 2x + 1",
        "tableData": {"x": ["0", "1", "2"], "fx": ["1", "3", "?"]},
        "options": ["4", "5", "6", "7"],
        "correctAnswer": "5",
        "explanation": "Einsetzen von x = 2 ergibt f(2) = 2 · 2 + 1 = 5."
      },
      {
        "prompt": "Bestimme f(3) für die lineare Funktion.",
        "formula": "f(x) = 3x - 2",
        "tableData": {"x": ["1", "2", "3"], "fx": ["1", "4", "?"]},
        "options": ["5", "6", "7", "9"],
        "correctAnswer": "7",
        "explanation": "f(3) = 3 · 3 - 2 = 9 - 2 = 7."
      },
      {
        "prompt": "Wo schneidet der Graph die y-Achse (x = 0)?",
        "formula": "f(x) = -2x + 4",
        "options": ["y = -2", "y = 0", "y = 2", "y = 4"],
        "correctAnswer": "y = 4",
        "explanation": "Für x = 0 ist f(0) = -2 · 0 + 4 = 4."
      }
    ]'::jsonb
  ),
  (
    'm1-l4', 'math-1', 4, 'Einheit 04', 'Binomische Formeln', 'Ausmultiplizieren & Faktorisieren', 5, 60, 'lesson', 't4',
    '[
      {
        "prompt": "Wende die 1. binomische Formel an.",
        "formula": "(x + 3)²",
        "options": ["x² + 9", "x² + 6x + 9", "x² + 3x + 9", "2x + 6"],
        "correctAnswer": "x² + 6x + 9",
        "explanation": "(a + b)² = a² + 2ab + b² = x² + 6x + 9."
      },
      {
        "prompt": "Wende die 3. binomische Formel an.",
        "formula": "(x - 4)(x + 4)",
        "options": ["x² - 16", "x² + 16", "x² - 8x + 16", "x² - 8"],
        "correctAnswer": "x² - 16",
        "explanation": "(a - b)(a + b) = a² - b² = x² - 16."
      }
    ]'::jsonb
  ),
  (
    'm1-l5', 'math-1', 5, 'Bonus', 'Bonus-Challenge: Steigung', 'Schnellrunde für Extra-XP', 4, 90, 'bonus', 't5',
    '[
      {
        "prompt": "Berechne die Steigung m durch P(1|2) und Q(3|8).",
        "formula": "m = (y₂ - y₁) / (x₂ - x₁)",
        "options": ["m = 2", "m = 3", "m = 4", "m = 6"],
        "correctAnswer": "m = 3",
        "explanation": "m = (8 - 2) / (3 - 1) = 6 / 2 = 3."
      }
    ]'::jsonb
  ),

  -- Mathematik II. (Quadratische Funktionen)
  (
    'm2-l1', 'math-2', 1, 'Einheit 01', 'Normalparabel', 'Form & Symmetrie verstehen', 3, 50, 'lesson', 't3',
    '[
      {
        "prompt": "Welchen Funktionswert hat die Normalparabel bei x = -3?",
        "formula": "f(x) = x²",
        "options": ["-9", "-6", "6", "9"],
        "correctAnswer": "9",
        "explanation": "(-3)² = (-3) · (-3) = 9."
      }
    ]'::jsonb
  ),
  (
    'm2-l2', 'math-2', 2, 'Einheit 02', 'Scheitelpunktform', 'Scheitel direkt ablesen', 4, 55, 'lesson', 't4',
    '[
      {
        "prompt": "Bestimme den Scheitelpunkt S(d|e) der Parabel.",
        "formula": "f(x) = (x - 2)² + 5",
        "options": ["S(-2|5)", "S(2|5)", "S(2|-5)", "S(5|2)"],
        "correctAnswer": "S(2|5)",
        "explanation": "Bei f(x) = (x - d)² + e liegt der Scheitelpunkt bei S(d|e) = S(2|5)."
      }
    ]'::jsonb
  ),
  (
    'm2-l3', 'math-2', 3, 'Einheit 03', 'Nullstellen & pq-Formel', 'Quadratische Gleichungen lösen', 5, 65, 'lesson', 't2',
    '[
      {
        "prompt": "Welche Nullstellen hat die Funktion?",
        "formula": "f(x) = x² - 9",
        "options": ["x = 3", "x₁ = -3, x₂ = 3", "x₁ = 0, x₂ = 9", "Keine Nullstellen"],
        "correctAnswer": "x₁ = -3, x₂ = 3",
        "explanation": "x² = 9 hat die beiden Lösungen x = -3 und x = 3."
      }
    ]'::jsonb
  ),
  (
    'm2-l4', 'math-2', 4, 'Einheit 04', 'Streckfaktor a', 'Öffnung & Breite bestimmen', 4, 60, 'lesson', 't5',
    '[
      {
        "prompt": "Wie ist die Parabel f(x) = -2x² + 1 geöffnet?",
        "formula": "a = -2",
        "options": ["Nach oben, enger", "Nach unten, enger", "Nach oben, breiter", "Nach unten, breiter"],
        "correctAnswer": "Nach unten, enger",
        "explanation": "Da a < 0 ist die Parabel nach unten geöffnet; |a| = 2 > 1 macht sie enger."
      }
    ]'::jsonb
  ),
  (
    'm2-l5', 'math-2', 5, 'Bonus', 'Parabel-Mastery', 'Bonus-Runde Quadratik', 4, 90, 'bonus', 't4',
    '[
      {
        "prompt": "Forme in die Normalform um.",
        "formula": "f(x) = (x - 1)² + 3",
        "options": ["x² - 2x + 4", "x² - 2x + 2", "x² + 2x + 4", "x² - 1 + 3"],
        "correctAnswer": "x² - 2x + 4",
        "explanation": "(x - 1)² + 3 = x² - 2x + 1 + 3 = x² - 2x + 4."
      }
    ]'::jsonb
  ),

  -- Mathematik III. (Analysis)
  (
    'm3-l1', 'math-3', 1, 'Einheit 01', 'Potenzregel', 'Erste Ableitung bilden', 4, 60, 'lesson', 't5',
    '[
      {
        "prompt": "Bilde die erste Ableitung f''(x).",
        "formula": "f(x) = x³",
        "options": ["3x", "3x²", "x²", "3x³"],
        "correctAnswer": "3x²",
        "explanation": "Nach der Potenzregel: (xⁿ)'' = n · xⁿ⁻¹ = 3x²."
      }
    ]'::jsonb
  ),
  (
    'm3-l2', 'math-3', 2, 'Einheit 02', 'Summenregel', 'Polynome ableiten', 4, 65, 'lesson', 't1',
    '[
      {
        "prompt": "Was ist die Ableitung von f(x)?",
        "formula": "f(x) = 4x² + 5x - 7",
        "options": ["8x + 5", "4x + 5", "8x² + 5", "8x - 7"],
        "correctAnswer": "8x + 5",
        "explanation": "4·2x + 5 - 0 = 8x + 5."
      }
    ]'::jsonb
  ),
  (
    'm3-l3', 'math-3', 3, 'Einheit 03', 'Extremstellen', 'Hoch- & Tiefpunkte finden', 5, 70, 'lesson', 't3',
    '[
      {
        "prompt": "Welche Bedingung gilt für jede Extremstelle?",
        "formula": "Notwendige Bedingung",
        "options": ["f(x) = 0", "f''(x) = 0", "f''''(x) = 0", "f''(x) = 1"],
        "correctAnswer": "f''(x) = 0",
        "explanation": "An Hoch- oder Tiefpunkten ist die Tangentensteigung f''(x) = 0."
      }
    ]'::jsonb
  ),
  (
    'm3-l4', 'math-3', 4, 'Bonus', 'Analysis-Bonus', 'Tangente bestimmen', 4, 95, 'bonus', 't5',
    '[
      {
        "prompt": "Wie groß ist die Steigung von f(x) = x² an der Stelle x = 3?",
        "formula": "f''(3) = ?",
        "options": ["3", "6", "9", "12"],
        "correctAnswer": "6",
        "explanation": "f''(x) = 2x, also f''(3) = 2 · 3 = 6."
      }
    ]'::jsonb
  ),

  -- Teacher Course MATH-8492
  (
    'm8492-l1', 'math-8492', 1, 'Einheit 01', 'Prüfungs-Check: Gleichungen', 'Klassen-Aufgabe deiner Lehrkraft', 4, 60, 'lesson', 't2',
    '[
      {
        "prompt": "Löse nach x auf.",
        "formula": "4(x - 2) = 12",
        "options": ["x = 3", "x = 4", "x = 5", "x = 6"],
        "correctAnswer": "x = 5",
        "explanation": "Durch 4 teilen ergibt x - 2 = 3, also x = 5."
      }
    ]'::jsonb
  ),
  (
    'm8492-l2', 'math-8492', 2, 'Einheit 02', 'Wertetabelle & Gerade', 'Geradengleichung prüfen', 4, 65, 'lesson', 't3',
    '[
      {
        "prompt": "Welcher Punkt liegt auf g(x) = 2x - 1?",
        "formula": "g(x) = 2x - 1",
        "options": ["(1|2)", "(2|3)", "(3|4)", "(0|1)"],
        "correctAnswer": "(2|3)",
        "explanation": "g(2) = 2 · 2 - 1 = 3, also liegt (2|3) auf der Geraden."
      }
    ]'::jsonb
  )
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  questions = excluded.questions,
  xp_reward = excluded.xp_reward;

-- ============================================================================
-- SEED DATA: GRAPH-LIGA CLASSMATES
-- ============================================================================
insert into public.leaderboard_entries (id, user_id, display_name, avatar_initials, streak_days, weekly_xp, trend, league_tier)
values
  ('seed-elena', null, 'Elena M.', 'EM', 19, 485, 'same', 4),
  ('seed-jonas', null, 'Jonas K.', 'JK', 9, 410, 'up', 4),
  ('seed-mia', null, 'Mia S.', 'MS', 6, 340, 'down', 4),
  ('seed-tim', null, 'Tim R.', 'TR', 4, 295, 'same', 4)
on conflict (id) do update set
  display_name = excluded.display_name,
  weekly_xp = excluded.weekly_xp,
  streak_days = excluded.streak_days;
