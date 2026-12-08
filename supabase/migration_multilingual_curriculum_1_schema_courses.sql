-- ============================================================================
-- Graph.rs(a) — Multilingual Curriculum Part 1: Translations Schema & 32 Courses
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
--
-- Adds JSONB `translations` columns to `public.courses` and `public.lessons`
-- and upserts all 32 curriculum courses (Grades 5–12/13 across Hauptschule/
-- Mittelschule, Realschule, Gymnasium, and FOS/BOS) with DE, EN, and RU metadata.
-- ============================================================================

alter table public.courses
  add column if not exists translations jsonb not null default '{}'::jsonb;

alter table public.lessons
  add column if not exists translations jsonb not null default '{}'::jsonb;

insert into public.courses (id, title, code, section_label, unit_title, is_default, sort_order, school_type, branch, grade_level, translations)
values
  -- ==========================================================================
  -- GYMNASIUM (5. Klasse – 12. Klasse / Q12)
  -- ==========================================================================
  ('gym-5-all', 'Gymnasium 5 · Natürliche Zahlen & Größen', 'GYM-5', 'LehrplanPLUS · Gym 5 · M5 1–4', 'Grundrechenarten, Geometrie & Größen.', false, 8, 'Gymnasium', 'ALL', '5. Klasse',
    '{
      "en": {"title": "Gymnasium 5 · Natural Numbers & Units", "section_label": "Curriculum · Gym 5 · M5 1–4", "unit_title": "Arithmetic, basic geometry & units."},
      "ru": {"title": "Гимназия 5 · Натуральные числа и величины", "section_label": "Программа · Гимн. 5 · M5 1–4", "unit_title": "Арифметика, базовая геометрия и величины."}
    }'::jsonb),
  ('gym-6-all', 'Gymnasium 6 · Brüche & Dezimalzahlen', 'GYM-6', 'LehrplanPLUS · Gym 6 · M6 1–4', 'Bruchrechnung, Dezimalbrüche & Flächen.', false, 9, 'Gymnasium', 'ALL', '6. Klasse',
    '{
      "en": {"title": "Gymnasium 6 · Fractions & Decimals", "section_label": "Curriculum · Gym 6 · M6 1–4", "unit_title": "Fractions, decimals, percentages & area."},
      "ru": {"title": "Гимназия 6 · Дроби и десятичные числа", "section_label": "Программа · Гимн. 6 · M6 1–4", "unit_title": "Обыкновенные и десятичные дроби, проценты и площади."}
    }'::jsonb),
  ('gym-7-all', 'Gymnasium 7 · Terme & Geometrie', 'GYM-7', 'LehrplanPLUS · Gym 7 · M7 1–3', 'Terme, Gleichungen & Dreiecke.', false, 10, 'Gymnasium', 'ALL', '7. Klasse',
    '{
      "en": {"title": "Gymnasium 7 · Expressions & Geometry", "section_label": "Curriculum · Gym 7 · M7 1–3", "unit_title": "Algebraic terms, equations & triangles."},
      "ru": {"title": "Гимназия 7 · Выражения и геометрия", "section_label": "Программа · Гимн. 7 · M7 1–3", "unit_title": "Алгебраические выражения, уравнения и треугольники."}
    }'::jsonb),
  ('gym-8-all', 'Gymnasium 8 · Funktionen & Stochastik', 'GYM-8', 'LehrplanPLUS · Gym 8 · M8 1–4', 'Lineare Funktionen & Bruchterme.', false, 11, 'Gymnasium', 'ALL', '8. Klasse',
    '{
      "en": {"title": "Gymnasium 8 · Functions & Probability", "section_label": "Curriculum · Gym 8 · M8 1–4", "unit_title": "Linear functions, systems & probability."},
      "ru": {"title": "Гимназия 8 · Функции и вероятность", "section_label": "Программа · Гимн. 8 · M8 1–4", "unit_title": "Линейные функции, системы уравнений и вероятность."}
    }'::jsonb),
  ('gym-9-ntg', 'Gymnasium 9 (NTG) · Quadratik & Wurzeln', 'GYM-9-NTG', 'LehrplanPLUS · Gym 9 NTG · M9 1–4', 'Quadratische Funktionen & Pythagoras.', false, 12, 'Gymnasium', 'NTG', '9. Klasse',
    '{
      "en": {"title": "Gymnasium 9 (STEM) · Quadratics & Roots", "section_label": "Curriculum · Gym 9 STEM · M9 1–4", "unit_title": "Quadratic functions, roots & Pythagoras."},
      "ru": {"title": "Гимназия 9 (Ест.-техн.) · Квадратные функции", "section_label": "Программа · Гимн. 9 · M9 1–4", "unit_title": "Квадратичные функции, корни и теорема Пифагора."}
    }'::jsonb),
  ('gym-9-sg', 'Gymnasium 9 (SG/WSG) · Quadratik', 'GYM-9-SG', 'LehrplanPLUS · Gym 9 · M9 1–3', 'Parabeln, Wurzeln & Rechtwinklige Dreiecke.', false, 13, 'Gymnasium', 'SG/WSG', '9. Klasse',
    '{
      "en": {"title": "Gymnasium 9 (Lang/Econ) · Quadratics", "section_label": "Curriculum · Gym 9 · M9 1–3", "unit_title": "Parabolas, roots & right triangles."},
      "ru": {"title": "Гимназия 9 (Гум./Экон.) · Параболы", "section_label": "Программа · Гимн. 9 · M9 1–3", "unit_title": "Параболы, корни и прямоугольные треугольники."}
    }'::jsonb),
  ('gym-10-ntg', 'Gymnasium 10 (NTG) · Analysis-Einstieg', 'GYM-10-NTG', 'LehrplanPLUS · Gym 10 NTG · M10 1–4', 'Exponential-, Sinus- & Ganzrationale Funktionen.', false, 14, 'Gymnasium', 'NTG', '10. Klasse',
    '{
      "en": {"title": "Gymnasium 10 (STEM) · Intro to Calculus", "section_label": "Curriculum · Gym 10 STEM · M10 1–4", "unit_title": "Exponential, sine & polynomial functions."},
      "ru": {"title": "Гимназия 10 (Ест.-техн.) · Начала анализа", "section_label": "Программа · Гимн. 10 · M10 1–4", "unit_title": "Показательные, тригонометрические и полиномиальные функции."}
    }'::jsonb),
  ('gym-10-sg', 'Gymnasium 10 (SG/WSG) · Funktionen', 'GYM-10-SG', 'LehrplanPLUS · Gym 10 · M10 1–3', 'Wachstum, Trigonometrie & Raumgeometrie.', false, 15, 'Gymnasium', 'SG/WSG', '10. Klasse',
    '{
      "en": {"title": "Gymnasium 10 (Lang/Econ) · Functions", "section_label": "Curriculum · Gym 10 · M10 1–3", "unit_title": "Growth models, trigonometry & 3D geometry."},
      "ru": {"title": "Гимназия 10 (Гум./Экон.) · Функции", "section_label": "Программа · Гимн. 10 · M10 1–3", "unit_title": "Экспоненциальный рост, тригонометрия и стереометрия."}
    }'::jsonb),
  ('gym-11-ntg', 'Q11 (NTG) · Analysis & Vektoren', 'GYM-11-NTG', 'LehrplanPLUS · Q11 NTG · M11 1–3', 'Differentialrechnung & Analytische Geometrie.', false, 16, 'Gymnasium', 'NTG', '11. Klasse (Q11)',
    '{
      "en": {"title": "Grade 11 (STEM) · Calculus & Vectors", "section_label": "Curriculum · Grade 11 STEM · M11 1–3", "unit_title": "Differential calculus & analytic geometry."},
      "ru": {"title": "11 класс (Ест.-техн.) · Анализ и векторы", "section_label": "Программа · 11 кл. · M11 1–3", "unit_title": "Дифференциальное исчисление и аналитическая геометрия."}
    }'::jsonb),
  ('gym-11-sg', 'Q11 (SG/WSG) · Differentialrechnung', 'GYM-11-SG', 'LehrplanPLUS · Q11 · M11 1–2', 'Ableitungen, Monotonie & Extremwerte.', false, 17, 'Gymnasium', 'SG/WSG', '11. Klasse (Q11)',
    '{
      "en": {"title": "Grade 11 (Lang/Econ) · Differentiation", "section_label": "Curriculum · Grade 11 · M11 1–2", "unit_title": "Derivatives, monotonicity & extrema."},
      "ru": {"title": "11 класс (Гум./Экон.) · Производные", "section_label": "Программа · 11 кл. · M11 1–2", "unit_title": "Производная, монотонность и экстремумы."}
    }'::jsonb),
  ('gym-12-all', 'Q12 · Abitur-Training', 'GYM-12', 'LehrplanPLUS · Q12 · Abitur', 'Integralrechnung, Ebenen & Binomialverteilung.', false, 18, 'Gymnasium', 'ALL', '12. Klasse (Q12)',
    '{
      "en": {"title": "Grade 12 · Abitur Prep", "section_label": "Curriculum · Grade 12 · Final Exam", "unit_title": "Integrals, 3D planes & binomial distribution."},
      "ru": {"title": "12 класс · Подготовка к экзамену", "section_label": "Программа · 12 кл. · Экзамен", "unit_title": "Интегралы, плоскости в пространстве и биномиальное распределение."}
    }'::jsonb),

  -- ==========================================================================
  -- REALSCHULE (5. Klasse – 10. Klasse)
  -- ==========================================================================
  ('rs-5-all', 'Realschule 5 · Grundrechenarten & Maße', 'RS-5', 'LehrplanPLUS · RS 5 · M5 1–4', 'Rechnen, Größen, Umfang & Flächen.', false, 19, 'Realschule', 'ALL', '5. Klasse',
    '{
      "en": {"title": "Realschule 5 · Arithmetic & Measures", "section_label": "Curriculum · RS 5 · M5 1–4", "unit_title": "Whole-number arithmetic, units & perimeter."},
      "ru": {"title": "Реальшуле 5 · Арифметика и измерения", "section_label": "Программа · RS 5 · M5 1–4", "unit_title": "Вычисления, единицы измерения, периметр и площадь."}
    }'::jsonb),
  ('rs-6-all', 'Realschule 6 · Brüche & Prozent-Start', 'RS-6', 'LehrplanPLUS · RS 6 · M6 1–4', 'Brüche, Dezimalzahlen, Prozent & Winkel.', false, 19, 'Realschule', 'ALL', '6. Klasse',
    '{
      "en": {"title": "Realschule 6 · Fractions & Intro to %", "section_label": "Curriculum · RS 6 · M6 1–4", "unit_title": "Fractions, decimals, percentages & angles."},
      "ru": {"title": "Реальшуле 6 · Дроби и начало процентов", "section_label": "Программа · RS 6 · M6 1–4", "unit_title": "Дроби, десятичные дроби, проценты и углы."}
    }'::jsonb),
  ('rs-7-all', 'Realschule 7 · Algebra & Winkel', 'RS-7', 'LehrplanPLUS · RS 7 · M7 1–3', 'Rationale Zahlen, Terme & Proportionalität.', false, 20, 'Realschule', 'ALL', '7. Klasse',
    '{
      "en": {"title": "Realschule 7 · Algebra & Angles", "section_label": "Curriculum · RS 7 · M7 1–3", "unit_title": "Rational numbers, algebraic terms & proportions."},
      "ru": {"title": "Реальшуле 7 · Алгебра и углы", "section_label": "Программа · RS 7 · M7 1–3", "unit_title": "Рациональные числа, выражения и пропорции."}
    }'::jsonb),
  ('rs-8-z1', 'Realschule 8 (Zweig I) · Mathe I', 'RS-8-Z1', 'LehrplanPLUS · RS 8 Zweig I · M8 1–4', 'Quadratische Terme, Extremwerte & Funktionen.', false, 21, 'Realschule', 'Zweig I', '8. Klasse',
    '{
      "en": {"title": "Realschule 8 (Track I) · Math I", "section_label": "Curriculum · RS 8 Track I · M8 1–4", "unit_title": "Quadratic terms, extrema & linear functions."},
      "ru": {"title": "Реальшуле 8 (Профиль I) · Математика I", "section_label": "Программа · RS 8 I · M8 1–4", "unit_title": "Квадратные выражения, экстремумы и функции."}
    }'::jsonb),
  ('rs-8-z23', 'Realschule 8 (Zweig II/III) · Mathe II/III', 'RS-8-Z23', 'LehrplanPLUS · RS 8 Zweig II/III · M8 1–3', 'Terme, Gleichungen & Flächeninhalt.', false, 22, 'Realschule', 'Zweig II/III', '8. Klasse',
    '{
      "en": {"title": "Realschule 8 (Track II/III) · Math II/III", "section_label": "Curriculum · RS 8 Track II/III · M8 1–3", "unit_title": "Expressions, equations & plane area."},
      "ru": {"title": "Реальшуле 8 (Профиль II/III) · Математика II/III", "section_label": "Программа · RS 8 II/III · M8 1–3", "unit_title": "Выражения, уравнения и площади фигур."}
    }'::jsonb),
  ('rs-9-z1', 'Realschule 9 (Zweig I) · Mathe I', 'RS-9-Z1', 'LehrplanPLUS · RS 9 Zweig I · M9 1–5', 'LGS, Quadratische Funktionen & Vierstreckensatz.', false, 23, 'Realschule', 'Zweig I', '9. Klasse',
    '{
      "en": {"title": "Realschule 9 (Track I) · Math I", "section_label": "Curriculum · RS 9 Track I · M9 1–5", "unit_title": "Linear systems, parabolas & similarity ratios."},
      "ru": {"title": "Реальшуле 9 (Профиль I) · Математика I", "section_label": "Программа · RS 9 I · M9 1–5", "unit_title": "Системы уравнений, квадратичные функции и подобие."}
    }'::jsonb),
  ('rs-9-z23', 'Realschule 9 (Zweig II/III) · Mathe II/III', 'RS-9-Z23', 'LehrplanPLUS · RS 9 Zweig II/III · M9 1–4', 'Lineare Funktionen, Pythagoras & Kreis.', false, 24, 'Realschule', 'Zweig II/III', '9. Klasse',
    '{
      "en": {"title": "Realschule 9 (Track II/III) · Math II/III", "section_label": "Curriculum · RS 9 Track II/III · M9 1–4", "unit_title": "Linear functions, Pythagoras & circles."},
      "ru": {"title": "Реальшуле 9 (Профиль II/III) · Математика II/III", "section_label": "Программа · RS 9 II/III · M9 1–4", "unit_title": "Линейные функции, Пифагор и окружность."}
    }'::jsonb),
  ('rs-10-z1', 'Realschule 10 (Zweig I) · Abschlussprüfung I', 'RS-10-Z1', 'LehrplanPLUS · RS 10 Zweig I · AP', 'Trigonometrie, Logarithmen & Raumgeometrie.', false, 25, 'Realschule', 'Zweig I', '10. Klasse',
    '{
      "en": {"title": "Realschule 10 (Track I) · Final Exam I", "section_label": "Curriculum · RS 10 Track I · Exam", "unit_title": "Trigonometry, logarithms & 3D geometry."},
      "ru": {"title": "Реальшуле 10 (Профиль I) · Выпускной экзамен", "section_label": "Программа · RS 10 I · Экзамен", "unit_title": "Тригонометрия, логарифмы и стереометрия."}
    }'::jsonb),
  ('rs-10-z23', 'Realschule 10 (Zweig II/III) · Abschlussprüfung II/III', 'RS-10-Z23', 'LehrplanPLUS · RS 10 Zweig II/III · AP', 'Parabeln, Trigonometrie & Körperberechnung.', false, 26, 'Realschule', 'Zweig II/III', '10. Klasse',
    '{
      "en": {"title": "Realschule 10 (Track II/III) · Final Exam II/III", "section_label": "Curriculum · RS 10 Track II/III · Exam", "unit_title": "Parabolas, trigonometry & 3D solids."},
      "ru": {"title": "Реальшуле 10 (Профиль II/III) · Выпускной экзамен", "section_label": "Программа · RS 10 II/III · Экзамен", "unit_title": "Параболы, тригонометрия и геометрические тела."}
    }'::jsonb),

  -- ==========================================================================
  -- FOS / BOS (11. – 13. Klasse)
  -- ==========================================================================
  ('fos-11-tech', 'FOS/BOS 11 (Technik) · Analysis I', 'FOS-11-T', 'LehrplanPLUS · FOS 11 Technik', 'Ganzrationale Funktionen & Ableitung.', false, 30, 'FOS/BOS', 'Technik', '11. Klasse (FOS/BOS)',
    '{
      "en": {"title": "FOS/BOS 11 (Tech) · Calculus I", "section_label": "Curriculum · FOS 11 Tech", "unit_title": "Polynomial functions & differentiation."},
      "ru": {"title": "FOS/BOS 11 (Техн.) · Матанализ I", "section_label": "Программа · FOS 11 Техн.", "unit_title": "Полиномиальные функции и производная."}
    }'::jsonb),
  ('fos-11-nt', 'FOS/BOS 11 (Nicht-Technik) · Funktionen', 'FOS-11-NT', 'LehrplanPLUS · FOS 11 Nicht-Technik', 'Lineare, Quadratische & Polynomfunktionen.', false, 31, 'FOS/BOS', 'Nicht-Technik', '11. Klasse (FOS/BOS)',
    '{
      "en": {"title": "FOS/BOS 11 (Non-Tech) · Functions", "section_label": "Curriculum · FOS 11 Non-Tech", "unit_title": "Linear, quadratic & polynomial models."},
      "ru": {"title": "FOS/BOS 11 (Нетехн.) · Функции", "section_label": "Программа · FOS 11 Нетехн.", "unit_title": "Линейные, квадратичные и полиномиальные модели."}
    }'::jsonb),
  ('fos-12-tech', 'FOS/BOS 12 (Technik) · Fachabitur T', 'FOS-12-T', 'LehrplanPLUS · FOS 12 Technik · Fachabi', 'e-Funktion, Integralrechnung & Vektoren im ℝ³.', false, 32, 'FOS/BOS', 'Technik', '12. Klasse (Fachabi)',
    '{
      "en": {"title": "FOS/BOS 12 (Tech) · Fachabitur Tech", "section_label": "Curriculum · FOS 12 Tech · Exam", "unit_title": "Exponential calculus, integrals & 3D vectors."},
      "ru": {"title": "FOS/BOS 12 (Техн.) · Выпускной экзамен", "section_label": "Программа · FOS 12 Техн.", "unit_title": "Экспоненты, интегралы и векторы в пространстве."}
    }'::jsonb),
  ('fos-12-nt', 'FOS/BOS 12 (Nicht-Technik) · Fachabitur NT', 'FOS-12-NT', 'LehrplanPLUS · FOS 12 Nicht-Technik · Fachabi', 'Kurvendiskussion, Integral & Stochastik.', false, 33, 'FOS/BOS', 'Nicht-Technik', '12. Klasse (Fachabi)',
    '{
      "en": {"title": "FOS/BOS 12 (Non-Tech) · Fachabitur Non-Tech", "section_label": "Curriculum · FOS 12 Non-Tech · Exam", "unit_title": "Curve sketching, integrals & probability."},
      "ru": {"title": "FOS/BOS 12 (Нетехн.) · Выпускной экзамен", "section_label": "Программа · FOS 12 Нетехн.", "unit_title": "Исследование функций, интегралы и вероятность."}
    }'::jsonb),
  ('fos-13-all', 'FOS/BOS 13 · Abitur-Vorbereitung', 'FOS-13', 'LehrplanPLUS · FOS/BOS 13 · Abitur', 'Gebrochen-rationale Funktionen, Ebenen & Tests.', false, 34, 'FOS/BOS', 'ALL', '13. Klasse (Abitur)',
    '{
      "en": {"title": "FOS/BOS 13 · Abitur Preparation", "section_label": "Curriculum · FOS/BOS 13 · Exam", "unit_title": "Rational functions, planes & hypothesis tests."},
      "ru": {"title": "FOS/BOS 13 · Подготовка к Abitur", "section_label": "Программа · FOS/BOS 13 · Экзамен", "unit_title": "Дробно-рациональные функции, плоскости и стохастика."}
    }'::jsonb),

  -- ==========================================================================
  -- HAUPTSCHULE / MITTELSCHULE (5. Klasse – 10. Klasse)
  -- ==========================================================================
  ('ms-5-all', 'Haupt-/Mittelschule 5 · Rechnen & Größen', 'MS-5', 'LehrplanPLUS · MS 5 · M5 1–4', 'Kopfrechnen, Maßeinheiten & Geometrie-Basics.', false, 38, 'Mittelschule', 'ALL', '5. Klasse',
    '{
      "en": {"title": "Haupt-/Mittelschule 5 · Arithmetic & Units", "section_label": "Curriculum · MS 5 · M5 1–4", "unit_title": "Arithmetic, units of measure & basic shapes."},
      "ru": {"title": "Основная школа 5 · Арифметика и величины", "section_label": "Программа · MS 5 · M5 1–4", "unit_title": "Счёт, единицы измерения и простая геометрия."}
    }'::jsonb),
  ('ms-6-all', 'Haupt-/Mittelschule 6 · Brüche & Körper', 'MS-6', 'LehrplanPLUS · MS 6 · M6 1–4', 'Brüche, Dezimalzahlen, Prozent & Quader.', false, 39, 'Mittelschule', 'ALL', '6. Klasse',
    '{
      "en": {"title": "Haupt-/Mittelschule 6 · Fractions & Solids", "section_label": "Curriculum · MS 6 · M6 1–4", "unit_title": "Fractions, decimals, percentages & cuboids."},
      "ru": {"title": "Основная школа 6 · Дроби и объёмы", "section_label": "Программа · MS 6 · M6 1–4", "unit_title": "Дроби, десятичные дроби, проценты и параллелепипед."}
    }'::jsonb),
  ('ms-7-all', 'Haupt-/Mittelschule 7 · Prozent & Gleichungen', 'MS-7', 'LehrplanPLUS · MS 7 · M7 1–4', 'Bruch-, Prozentrechnung & Einfache Gleichungen.', false, 40, 'Mittelschule', 'ALL', '7. Klasse',
    '{
      "en": {"title": "Haupt-/Mittelschule 7 · Percentages & Equations", "section_label": "Curriculum · MS 7 · M7 1–4", "unit_title": "Fractions, percentages & simple equations."},
      "ru": {"title": "Основная школа 7 · Проценты и уравнения", "section_label": "Программа · MS 7 · M7 1–4", "unit_title": "Дроби, проценты и простые уравнения."}
    }'::jsonb),
  ('ms-8-all', 'Haupt-/Mittelschule 8 · Zinsen & Geometrie', 'MS-8', 'LehrplanPLUS · MS 8 · M8 1–4', 'Prozent-/Zinsrechnung, Prismen & Gleichungen.', false, 41, 'Mittelschule', 'ALL', '8. Klasse',
    '{
      "en": {"title": "Haupt-/Mittelschule 8 · Interest & Geometry", "section_label": "Curriculum · MS 8 · M8 1–4", "unit_title": "Percentages, interest, prisms & equations."},
      "ru": {"title": "Основная школа 8 · Проценты и геометрия", "section_label": "Программа · MS 8 · M8 1–4", "unit_title": "Проценты и ставки, призмы и уравнения."}
    }'::jsonb),
  ('ms-9-quali', 'Haupt-/Mittelschule 9 (Quali) · Quali-Training', 'MS-9-Q', 'LehrplanPLUS · MS 9 · Quali', 'Quali-Aufgaben: Pythagoras, Prozent & Körper.', false, 42, 'Mittelschule', 'Regelklasse', '9. Klasse',
    '{
      "en": {"title": "Haupt-/Mittelschule 9 · Quali Exam Prep", "section_label": "Curriculum · MS 9 · Final", "unit_title": "Exam tasks: Pythagoras, percentages & 3D solids."},
      "ru": {"title": "Основная школа 9 · Подготовка к Quali", "section_label": "Программа · MS 9 · Экзамен", "unit_title": "Экзамен: Пифагор, проценты и объёмы тел."}
    }'::jsonb),
  ('ms-9-mzug', 'Haupt-/Mittelschule 9 (M-Zug) · M9 Mathematik', 'MS-9-M', 'LehrplanPLUS · MS 9 M-Zug', 'Lineare Funktionen, Gleichungssysteme & Pythagoras.', false, 43, 'Mittelschule', 'M-Zug', '9. Klasse',
    '{
      "en": {"title": "Haupt-/Mittelschule 9 (M-Track) · M9 Math", "section_label": "Curriculum · MS 9 M-Track", "unit_title": "Linear functions, linear systems & Pythagoras."},
      "ru": {"title": "Основная школа 9 (M-поток) · Математика M9", "section_label": "Программа · MS 9 M-поток", "unit_title": "Линейные функции, системы уравнений и Пифагор."}
    }'::jsonb),
  ('ms-10-mzug', 'Haupt-/Mittelschule 10 (M-Zug) · MSA-Prüfung', 'MS-10-M', 'LehrplanPLUS · MS 10 M-Zug · MSA', 'Quadratische Funktionen, Trigonometrie & Wachstum.', false, 44, 'Mittelschule', 'M-Zug', '10. Klasse',
    '{
      "en": {"title": "Haupt-/Mittelschule 10 (M-Track) · MSA Exam", "section_label": "Curriculum · MS 10 M-Track · MSA", "unit_title": "Quadratics, trigonometry & growth models."},
      "ru": {"title": "Основная школа 10 (M-поток) · Экзамен MSA", "section_label": "Программа · MS 10 M-поток", "unit_title": "Квадратичные функции, тригонометрия и рост."}
    }'::jsonb)
on conflict (id) do update set
  title = excluded.title,
  section_label = excluded.section_label,
  unit_title = excluded.unit_title,
  school_type = excluded.school_type,
  branch = excluded.branch,
  grade_level = excluded.grade_level,
  sort_order = excluded.sort_order,
  translations = excluded.translations;
