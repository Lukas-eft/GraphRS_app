-- ============================================================================
-- Graph.rs(a) — Curriculum (Schulform / Zweig / Klasse) & Real-User Leaderboard
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
-- ============================================================================

-- 1. Extend profiles with school_type and branch
alter table public.profiles
  add column if not exists school_type text not null default 'Gymnasium',
  add column if not exists branch text not null default 'NTG';

-- 2. Extend courses with curriculum targeting columns
alter table public.courses
  add column if not exists school_type text,
  add column if not exists branch text,
  add column if not exists grade_level text;

create index if not exists courses_curriculum_idx
  on public.courses (school_type, grade_level, branch);

-- 3. Extend lessons with official curriculum reference
alter table public.lessons
  add column if not exists curriculum_ref text not null default '';

-- 4. Remove ALL seeded dummy/fake entries from leaderboard_entries (keep ONLY real users)
delete from public.leaderboard_entries where user_id is null;

alter table public.leaderboard_entries
  add column if not exists school_type text not null default 'Gymnasium',
  add column if not exists grade_level text not null default '10. Klasse';

drop policy if exists "leaderboard_select_authenticated" on public.leaderboard_entries;
create policy "leaderboard_select_authenticated" on public.leaderboard_entries
  for select to authenticated
  using (user_id is not null);

-- 5. Seed Official LehrplanPLUS Courses (Gymnasium, Realschule, FOS/BOS, Mittelschule)
insert into public.courses (id, title, code, section_label, unit_title, is_default, sort_order, school_type, branch, grade_level)
values
  -- GYMNASIUM (7–12, NTG & SG/WSG)
  ('gym-7-all', 'Gymnasium 7 · Terme & Geometrie', 'GYM-7', 'LehrplanPLUS · Gym 7 · M7 1–3', 'Terme, Gleichungen & Dreiecke.', false, 10, 'Gymnasium', 'ALL', '7. Klasse'),
  ('gym-8-all', 'Gymnasium 8 · Funktionen & Stochastik', 'GYM-8', 'LehrplanPLUS · Gym 8 · M8 1–4', 'Lineare Funktionen & Bruchterme.', false, 11, 'Gymnasium', 'ALL', '8. Klasse'),
  ('gym-9-ntg', 'Gymnasium 9 (NTG) · Quadratik & Wurzeln', 'GYM-9-NTG', 'LehrplanPLUS · Gym 9 NTG · M9 1–4', 'Quadratische Funktionen & Pythagoras.', false, 12, 'Gymnasium', 'NTG', '9. Klasse'),
  ('gym-9-sg', 'Gymnasium 9 (SG/WSG) · Quadratik', 'GYM-9-SG', 'LehrplanPLUS · Gym 9 · M9 1–3', 'Parabeln, Wurzeln & Rechtwinklige Dreiecke.', false, 13, 'Gymnasium', 'SG/WSG', '9. Klasse'),
  ('gym-10-ntg', 'Gymnasium 10 (NTG) · Analysis-Einstieg', 'GYM-10-NTG', 'LehrplanPLUS · Gym 10 NTG · M10 1–4', 'Exponential-, Sinus- & Ganzrationale Funktionen.', false, 14, 'Gymnasium', 'NTG', '10. Klasse'),
  ('gym-10-sg', 'Gymnasium 10 (SG/WSG) · Funktionen', 'GYM-10-SG', 'LehrplanPLUS · Gym 10 · M10 1–3', 'Wachstum, Trigonometrie & Raumgeometrie.', false, 15, 'Gymnasium', 'SG/WSG', '10. Klasse'),
  ('gym-11-ntg', 'Q11 (NTG) · Analysis & Vektoren', 'GYM-11-NTG', 'LehrplanPLUS · Q11 NTG · M11 1–3', 'Differentialrechnung & Analytische Geometrie.', false, 16, 'Gymnasium', 'NTG', '11. Klasse (Q11)'),
  ('gym-11-sg', 'Q11 (SG/WSG) · Differentialrechnung', 'GYM-11-SG', 'LehrplanPLUS · Q11 · M11 1–2', 'Ableitungen, Monotonie & Extremwerte.', false, 17, 'Gymnasium', 'SG/WSG', '11. Klasse (Q11)'),
  ('gym-12-all', 'Q12 · Abitur-Training', 'GYM-12', 'LehrplanPLUS · Q12 · Abitur', 'Integralrechnung, Ebenen & Binomialverteilung.', false, 18, 'Gymnasium', 'ALL', '12. Klasse (Q12)'),

  -- REALSCHULE (7–10, Zweig I vs Zweig II/III)
  ('rs-7-all', 'Realschule 7 · Algebra & Winkel', 'RS-7', 'LehrplanPLUS · RS 7 · M7 1–3', 'Rationale Zahlen, Terme & Proportionalität.', false, 20, 'Realschule', 'ALL', '7. Klasse'),
  ('rs-8-z1', 'Realschule 8 (Zweig I) · Mathe I', 'RS-8-Z1', 'LehrplanPLUS · RS 8 Zweig I · M8 1–4', 'Quadratische Terme, Extremwerte & Funktionen.', false, 21, 'Realschule', 'Zweig I', '8. Klasse'),
  ('rs-8-z23', 'Realschule 8 (Zweig II/III) · Mathe II/III', 'RS-8-Z23', 'LehrplanPLUS · RS 8 Zweig II/III · M8 1–3', 'Terme, Gleichungen & Flächeninhalt.', false, 22, 'Realschule', 'Zweig II/III', '8. Klasse'),
  ('rs-9-z1', 'Realschule 9 (Zweig I) · Mathe I', 'RS-9-Z1', 'LehrplanPLUS · RS 9 Zweig I · M9 1–5', 'LGS, Quadratische Funktionen & Vierstreckensatz.', false, 23, 'Realschule', 'Zweig I', '9. Klasse'),
  ('rs-9-z23', 'Realschule 9 (Zweig II/III) · Mathe II/III', 'RS-9-Z23', 'LehrplanPLUS · RS 9 Zweig II/III · M9 1–4', 'Lineare Funktionen, Pythagoras & Kreis.', false, 24, 'Realschule', 'Zweig II/III', '9. Klasse'),
  ('rs-10-z1', 'Realschule 10 (Zweig I) · Abschlussprüfung I', 'RS-10-Z1', 'LehrplanPLUS · RS 10 Zweig I · AP', 'Trigonometrie, Logarithmen & Raumgeometrie.', false, 25, 'Realschule', 'Zweig I', '10. Klasse'),
  ('rs-10-z23', 'Realschule 10 (Zweig II/III) · Abschlussprüfung II/III', 'RS-10-Z23', 'LehrplanPLUS · RS 10 Zweig II/III · AP', 'Parabeln, Trigonometrie & Körperberechnung.', false, 26, 'Realschule', 'Zweig II/III', '10. Klasse'),

  -- FOS / BOS (11–13, Technik vs Nicht-Technik)
  ('fos-11-tech', 'FOS/BOS 11 (Technik) · Analysis I', 'FOS-11-T', 'LehrplanPLUS · FOS 11 Technik', 'Ganzrationale Funktionen & Ableitung.', false, 30, 'FOS/BOS', 'Technik', '11. Klasse (FOS/BOS)'),
  ('fos-11-nt', 'FOS/BOS 11 (Nicht-Technik) · Funktionen', 'FOS-11-NT', 'LehrplanPLUS · FOS 11 Nicht-Technik', 'Lineare, Quadratische & Polynomfunktionen.', false, 31, 'FOS/BOS', 'Nicht-Technik', '11. Klasse (FOS/BOS)'),
  ('fos-12-tech', 'FOS/BOS 12 (Technik) · Fachabitur T', 'FOS-12-T', 'LehrplanPLUS · FOS 12 Technik · Fachabi', 'e-Funktion, Integralrechnung & Vektoren im ℝ³.', false, 32, 'FOS/BOS', 'Technik', '12. Klasse (Fachabi)'),
  ('fos-12-nt', 'FOS/BOS 12 (Nicht-Technik) · Fachabitur NT', 'FOS-12-NT', 'LehrplanPLUS · FOS 12 Nicht-Technik · Fachabi', 'Kurvendiskussion, Integral & Stochastik.', false, 33, 'FOS/BOS', 'Nicht-Technik', '12. Klasse (Fachabi)'),
  ('fos-13-all', 'FOS/BOS 13 · Abitur-Vorbereitung', 'FOS-13', 'LehrplanPLUS · FOS/BOS 13 · Abitur', 'Gebrochen-rationale Funktionen, Ebenen & Tests.', false, 34, 'FOS/BOS', 'ALL', '13. Klasse (Abitur)'),

  -- MITTELSCHULE / GESAMTSCHULE (7–10, M-Zug vs Regelklasse)
  ('ms-7-all', 'Mittelschule 7 · Prozent & Gleichungen', 'MS-7', 'LehrplanPLUS · MS 7 · M7 1–4', 'Bruch-, Prozentrechnung & Einfache Gleichungen.', false, 40, 'Mittelschule', 'ALL', '7. Klasse'),
  ('ms-8-all', 'Mittelschule 8 · Zinsen & Geometrie', 'MS-8', 'LehrplanPLUS · MS 8 · M8 1–4', 'Prozent-/Zinsrechnung, Prismen & Gleichungen.', false, 41, 'Mittelschule', 'ALL', '8. Klasse'),
  ('ms-9-quali', 'Mittelschule 9 (Regelklasse) · Quali-Training', 'MS-9-Q', 'LehrplanPLUS · MS 9 · Quali', 'Quali-Aufgaben: Pythagoras, Prozent & Körper.', false, 42, 'Mittelschule', 'Regelklasse', '9. Klasse'),
  ('ms-9-mzug', 'Mittelschule 9 (M-Zug) · M9 Mathematik', 'MS-9-M', 'LehrplanPLUS · MS 9 M-Zug', 'Lineare Funktionen, Gleichungssysteme & Pythagoras.', false, 43, 'Mittelschule', 'M-Zug', '9. Klasse'),
  ('ms-10-mzug', 'Mittelschule 10 (M-Zug) · MSA-Prüfung', 'MS-10-M', 'LehrplanPLUS · MS 10 M-Zug · MSA', 'Quadratische Funktionen, Trigonometrie & Wachstum.', false, 44, 'Mittelschule', 'M-Zug', '10. Klasse')
on conflict (id) do update set
  title = excluded.title,
  section_label = excluded.section_label,
  unit_title = excluded.unit_title,
  school_type = excluded.school_type,
  branch = excluded.branch,
  grade_level = excluded.grade_level;

-- 6. Seed Curriculum-Specific Lessons pulled from Supabase per Course
insert into public.lessons (id, course_id, sort_order, unit_label, title, subtitle, duration_minutes, xp_reward, node_type, related_tutorial_id, curriculum_ref, questions)
values
  -- GYMNASIUM 7
  ('gym7-l1', 'gym-7-all', 1, 'Einheit 01', 'Terme aufstellen & kürzen', 'LehrplanPLUS Gym 7 · M7 1', 3, 45, 'lesson', 't1', 'M7 1.1',
    '[{"prompt":"Vereinfache den Term vollständig.","formula":"5x - 2y + 3x + 6y","options":["8x + 4y","8x + 8y","2x + 4y","12xy"],"correctAnswer":"8x + 4y","explanation":"5x + 3x = 8x und -2y + 6y = +4y."},{"prompt":"Löse die Klammer korrekt auf.","formula":"3 · (2a - 4)","options":["6a - 4","6a - 12","5a - 7","6a + 12"],"correctAnswer":"6a - 12","explanation":"Distributivgesetz: 3·2a - 3·4 = 6a - 12."}]'::jsonb),
  ('gym7-l2', 'gym-7-all', 2, 'Einheit 02', 'Lineare Gleichungen', 'LehrplanPLUS Gym 7 · M7 2', 4, 50, 'lesson', 't2', 'M7 2.1',
    '[{"prompt":"Löse die Gleichung nach x auf.","formula":"4x - 5 = 19","options":["x = 4","x = 5","x = 6","x = 7"],"correctAnswer":"x = 6","explanation":"4x = 24, also x = 6."}]'::jsonb),
  ('gym7-l3', 'gym-7-all', 3, 'Einheit 03', 'Winkelsumme im Dreieck', 'LehrplanPLUS Gym 7 · M7 3', 3, 55, 'lesson', 't5', 'M7 3.1',
    '[{"prompt":"In einem Dreieck sind α = 48° und β = 72°. Wie groß ist γ?","formula":"α + β + γ = 180°","options":["50°","60°","70°","80°"],"correctAnswer":"60°","explanation":"180° - 48° - 72° = 60°."}]'::jsonb),
  ('gym7-l4', 'gym-7-all', 4, 'Bonus', 'Gym 7 Bonus-Check', 'Gemischte Schulaufgaben-Übung', 4, 80, 'bonus', 't1', 'M7 Bonus',
    '[{"prompt":"Wie groß ist der Basiswinkel eines gleichschenkligen Dreiecks mit Spitzenwinkel 40°?","formula":"40° + 2α = 180°","options":["60°","70°","80°","140°"],"correctAnswer":"70°","explanation":"(180° - 40°) / 2 = 70°."}]'::jsonb),

  -- GYMNASIUM 8
  ('gym8-l1', 'gym-8-all', 1, 'Einheit 01', 'Lineare Funktionen', 'Steigung & y-Achsenabschnitt', 4, 50, 'lesson', 't3', 'M8 1.2',
    '[{"prompt":"Welchen Wert hat f(2) für diese Gerade?","formula":"f(x) = -1,5x + 5","tableData":{"x":["0","1","2"],"fx":["5","3,5","?"]},"options":["1","2","3","8"],"correctAnswer":"2","explanation":"f(2) = -1,5·2 + 5 = -3 + 5 = 2."}]'::jsonb),
  ('gym8-l2', 'gym-8-all', 2, 'Einheit 02', 'Bruchgleichungen', 'Definitionsmenge & Lösung', 4, 55, 'lesson', 't2', 'M8 2.2',
    '[{"prompt":"Welche Zahl gehört NICHT zur Definitionsmenge?","formula":"f(x) = 5 / (x - 3)","options":["x = 0","x = 3","x = -3","x = 5"],"correctAnswer":"x = 3","explanation":"Der Nenner x - 3 darf nicht 0 werden, also x ≠ 3."}]'::jsonb),
  ('gym8-l3', 'gym-8-all', 3, 'Einheit 03', 'Laplace-Wahrscheinlichkeit', 'Zufallsexperimente berechnen', 3, 55, 'lesson', 't5', 'M8 4.1',
    '[{"prompt":"Wie hoch ist die Wahrscheinlichkeit bei einem Würfelwurf eine Zahl > 4 zu werfen?","formula":"P(E) = |E| / |Ω|","options":["1/6","1/3","1/2","2/3"],"correctAnswer":"1/3","explanation":"Günstige Ergebnisse: {5, 6} → 2/6 = 1/3."}]'::jsonb),
  ('gym8-l4', 'gym-8-all', 4, 'Bonus', 'Gym 8 Bonus', 'Schnittpunkt zweier Geraden', 4, 85, 'bonus', 't3', 'M8 Bonus',
    '[{"prompt":"Bei welchem x-Wert schneiden sich f(x) = 2x + 1 und g(x) = x + 4?","formula":"2x + 1 = x + 4","options":["x = 2","x = 3","x = 4","x = 5"],"correctAnswer":"x = 3","explanation":"2x - x = 4 - 1 → x = 3."}]'::jsonb),

  -- GYMNASIUM 9 (NTG)
  ('gym9n-l1', 'gym-9-ntg', 1, 'Einheit 01', 'Quadratische Funktionen', 'Scheitelpunkt & Nullstellen', 4, 55, 'lesson', 't4', 'M9 NTG 1',
    '[{"prompt":"Bestimme den Scheitelpunkt der Parabel.","formula":"f(x) = 2(x + 3)² - 4","options":["S(3|-4)","S(-3|-4)","S(-3|4)","S(2|-4)"],"correctAnswer":"S(-3|-4)","explanation":"Bei a(x - d)² + e gilt d = -3 und e = -4 → S(-3|-4)."}]'::jsonb),
  ('gym9n-l2', 'gym-9-ntg', 2, 'Einheit 02', 'Mitternachtsformel', 'Diskriminante & Lösungen', 5, 60, 'lesson', 't2', 'M9 NTG 2',
    '[{"prompt":"Wie viele reelle Lösungen hat die Gleichung?","formula":"x² - 4x + 4 = 0","options":["Keine","Genau eine","Zwei","Unendlich viele"],"correctAnswer":"Genau eine","explanation":"Diskriminante D = (-4)² - 4·1·4 = 0 → genau eine doppelte Lösung x = 2."}]'::jsonb),
  ('gym9n-l3', 'gym-9-ntg', 3, 'Einheit 03', 'Pythagoras & Kathetensatz', 'Rechtwinklige Dreiecke (NTG)', 4, 65, 'lesson', 't5', 'M9 NTG 3',
    '[{"prompt":"Berechne die Hypotenuse c für a = 6 cm und b = 8 cm.","formula":"a² + b² = c²","options":["10 cm","12 cm","14 cm","100 cm"],"correctAnswer":"10 cm","explanation":"c = √(36 + 64) = √100 = 10 cm."}]'::jsonb),
  ('gym9n-l4', 'gym-9-ntg', 4, 'Bonus', 'NTG-Bonus: Trigonometrie', 'Sinus & Kosinus am Dreieck', 4, 90, 'bonus', 't5', 'M9 NTG Bonus',
    '[{"prompt":"Was gilt im rechtwinkligen Dreieck für sin(α)?","formula":"sin(α) = ?","options":["Gegenkathete / Hypotenuse","Ankathete / Hypotenuse","Gegenkathete / Ankathete","Hypotenuse / Gegenkathete"],"correctAnswer":"Gegenkathete / Hypotenuse","explanation":"Sinus ist definiert als Gegenkathete geteilt durch Hypotenuse."}]'::jsonb),

  -- GYMNASIUM 9 (SG/WSG)
  ('gym9s-l1', 'gym-9-sg', 1, 'Einheit 01', 'Normalparabel & Verschiebung', 'LehrplanPLUS Gym 9', 4, 50, 'lesson', 't4', 'M9 SG 1',
    '[{"prompt":"Wo liegt der Scheitelpunkt von f(x) = (x - 4)² + 1?","formula":"f(x) = (x - 4)² + 1","options":["S(4|1)","S(-4|1)","S(4|-1)","S(1|4)"],"correctAnswer":"S(4|1)","explanation":"Verschiebung um +4 nach rechts und +1 nach oben → S(4|1)."}]'::jsonb),
  ('gym9s-l2', 'gym-9-sg', 2, 'Einheit 02', 'Quadratwurzeln vereinfachen', 'Teilweises Radizieren', 4, 55, 'lesson', 't1', 'M9 SG 2',
    '[{"prompt":"Vereinfache die Quadratwurzel.","formula":"√50","options":["5√2","2√5","25√2","10√5"],"correctAnswer":"5√2","explanation":"√50 = √(25 · 2) = 5√2."}]'::jsonb),
  ('gym9s-l3', 'gym-9-sg', 3, 'Einheit 03', 'Satz des Pythagoras', 'Strecken berechnen', 4, 60, 'lesson', 't5', 'M9 SG 3',
    '[{"prompt":"Berechne die Kathete a bei c = 13 und b = 5.","formula":"a² = c² - b²","options":["8","10","12","14"],"correctAnswer":"12","explanation":"a = √(169 - 25) = √144 = 12."}]'::jsonb),

  -- GYMNASIUM 10 (NTG)
  ('gym10n-l1', 'gym-10-ntg', 1, 'Einheit 01', 'Exponentialfunktionen', 'Wachstum & Logarithmus', 4, 60, 'lesson', 't3', 'M10 NTG 1',
    '[{"prompt":"Löse die Exponentialgleichung nach x auf.","formula":"2ˣ = 32","options":["x = 4","x = 5","x = 6","x = 16"],"correctAnswer":"x = 5","explanation":"2⁵ = 32, also x = log₂(32) = 5."}]'::jsonb),
  ('gym10n-l2', 'gym-10-ntg', 2, 'Einheit 02', 'Sinus- & Kosinusfunktion', 'Amplitude & Periode (NTG)', 4, 65, 'lesson', 't5', 'M10 NTG 2',
    '[{"prompt":"Welche Periode p hat die Funktion f(x) = sin(2x)?","formula":"p = 2π / b","options":["π/2","π","2π","4π"],"correctAnswer":"π","explanation":"Mit b = 2 gilt p = 2π / 2 = π."}]'::jsonb),
  ('gym10n-l3', 'gym-10-ntg', 3, 'Einheit 03', 'Ganzrationale Funktionen', 'Globalverhalten & Nullstellen', 5, 70, 'lesson', 't4', 'M10 NTG 3',
    '[{"prompt":"Wie verhält sich f(x) = -x³ + 2x für x → +∞?","formula":"lim(x→+∞) (-x³ + 2x)","options":["→ +∞","→ -∞","→ 0","→ 2"],"correctAnswer":"→ -∞","explanation":"Der Leitterm -x³ dominiert; für große positive x geht -x³ gegen -∞."}]'::jsonb),
  ('gym10n-l4', 'gym-10-ntg', 4, 'Bonus', 'NTG-Bonus: Raumgeometrie', 'Kugel & Kegel Volumen', 4, 95, 'bonus', 't5', 'M10 NTG Bonus',
    '[{"prompt":"Welches Volumen hat ein Zylinder mit Radius r = 3 und Höhe h = 5?","formula":"V = π · r² · h","options":["15π","30π","45π","75π"],"correctAnswer":"45π","explanation":"V = π · 3² · 5 = 45π."}]'::jsonb),

  -- GYMNASIUM 10 (SG/WSG)
  ('gym10s-l1', 'gym-10-sg', 1, 'Einheit 01', 'Exponentielles Wachstum', 'Wachstumsfaktor bestimmen', 4, 55, 'lesson', 't3', 'M10 SG 1',
    '[{"prompt":"Ein Bestand wächst jährlich um 12 %. Wie lautet der Wachstumsfaktor q?","formula":"q = 1 + p/100","options":["0,12","1,012","1,12","12"],"correctAnswer":"1,12","explanation":"1 + 12/100 = 1,12."}]'::jsonb),
  ('gym10s-l2', 'gym-10-sg', 2, 'Einheit 02', 'Bogenmaß & Sinus', 'Grad in Bogenmaß umrechnen', 4, 60, 'lesson', 't5', 'M10 SG 2',
    '[{"prompt":"Welchem Bogenmaß entspricht 90°?","formula":"x = α · π / 180°","options":["π/4","π/2","π","2π"],"correctAnswer":"π/2","explanation":"90° / 180° · π = π/2."}]'::jsonb),
  ('gym10s-l3', 'gym-10-sg', 3, 'Einheit 03', 'Polynom-Nullstellen', 'Ausklammern & Satz vom Nullprodukt', 4, 65, 'lesson', 't4', 'M10 SG 3',
    '[{"prompt":"Welche Nullstellen hat f(x) = x(x - 5)?","formula":"x(x - 5) = 0","options":["0 und 5","0 und -5","1 und 5","Nur 5"],"correctAnswer":"0 und 5","explanation":"Nach dem Satz vom Nullprodukt ist x = 0 oder x - 5 = 0 (x = 5)."}]'::jsonb),

  -- GYMNASIUM Q11 (NTG & SG)
  ('gym11n-l1', 'gym-11-ntg', 1, 'Einheit 01', 'Ableitungsregeln', 'Potenz-, Produkt- & Kettenregel', 5, 70, 'lesson', 't5', 'Q11 NTG 1',
    '[{"prompt":"Bilde die Ableitung mit der Kettenregel.","formula":"f(x) = (2x + 1)³","options":["3(2x + 1)²","6(2x + 1)²","2(2x + 1)²","6x²"],"correctAnswer":"6(2x + 1)²","explanation":"Äußere Ableitung 3(2x+1)² mal innere Ableitung 2 = 6(2x+1)²."}]'::jsonb),
  ('gym11n-l2', 'gym-11-ntg', 2, 'Einheit 02', 'Extrem- & Wendepunkte', 'Kurvendiskussion', 5, 75, 'lesson', 't3', 'Q11 NTG 2',
    '[{"prompt":"Wo hat f(x) = x² - 6x + 5 seinen Tiefpunkt?","formula":"f''(x) = 2x - 6 = 0","options":["x = -3","x = 3","x = 5","x = 6"],"correctAnswer":"x = 3","explanation":"2x - 6 = 0 → x = 3, und f''''(3) = 2 > 0 (Tiefpunkt)."}]'::jsonb),
  ('gym11n-l3', 'gym-11-ntg', 3, 'Einheit 03', 'Vektoren im Raum', 'Betrag & Skalarprodukt', 5, 75, 'lesson', 't5', 'Q11 NTG 3',
    '[{"prompt":"Berechne die Länge (Betrag) des Vektors v = (3, 4, 0).","formula":"|v| = √(v₁² + v₂² + v₃²)","options":["5","7","12","25"],"correctAnswer":"5","explanation":"√(9 + 16 + 0) = √25 = 5."}]'::jsonb),

  ('gym11s-l1', 'gym-11-sg', 1, 'Einheit 01', 'Erste Ableitung', 'Potenz- & Summenregel', 4, 65, 'lesson', 't5', 'Q11 SG 1',
    '[{"prompt":"Leite f(x) = 3x³ - 4x + 9 ab.","formula":"f''(x) = ?","options":["9x² - 4","3x² - 4","9x² + 5","9x - 4"],"correctAnswer":"9x² - 4","explanation":"3·3x² - 4 + 0 = 9x² - 4."}]'::jsonb),
  ('gym11s-l2', 'gym-11-sg', 2, 'Einheit 02', 'Monotonie & Extrema', 'Steigungsverhalten prüfen', 4, 70, 'lesson', 't3', 'Q11 SG 2',
    '[{"prompt":"Wann ist ein Graph streng monoton steigend?","formula":"Vorzeichen von f''(x)","options":["f''(x) > 0","f''(x) < 0","f''(x) = 0","f(x) > 0"],"correctAnswer":"f''(x) > 0","explanation":"Ist die Ableitung positiv (f''(x) > 0), steigt der Graph."}]'::jsonb),

  -- GYMNASIUM Q12
  ('gym12-l1', 'gym-12-all', 1, 'Einheit 01', 'Stammfunktionen & Integral', 'Hauptsatz der Differential- & Integralrechnung', 5, 75, 'lesson', 't5', 'Q12 Analysis',
    '[{"prompt":"Berechne das bestimmte Integral.","formula":"∫₀² 3x² dx","options":["4","6","8","12"],"correctAnswer":"8","explanation":"Stammfunktion F(x) = x³ → F(2) - F(0) = 8 - 0 = 8."}]'::jsonb),
  ('gym12-l2', 'gym-12-all', 2, 'Einheit 02', 'Binomialverteilung', 'Erwartungswert & Varianz', 5, 75, 'lesson', 't3', 'Q12 Stochastik',
    '[{"prompt":"Berechne den Erwartungswert μ bei n = 100 und p = 0,25.","formula":"μ = n · p","options":["20","25","40","75"],"correctAnswer":"25","explanation":"μ = 100 · 0,25 = 25."}]'::jsonb),
  ('gym12-l3', 'gym-12-all', 3, 'Einheit 03', 'Ebenen im ℝ³', 'Normalenvektor & Koordinatenform', 5, 80, 'lesson', 't5', 'Q12 Geometrie',
    '[{"prompt":"Wie lautet ein Normalenvektor der Ebene E: 2x₁ - x₂ + 4x₃ = 7?","formula":"E: n₁x₁ + n₂x₂ + n₃x₃ = d","options":["(2, -1, 4)","(2, 1, 4)","(2, -1, 7)","(-1, 4, 7)"],"correctAnswer":"(2, -1, 4)","explanation":"Die Koeffizienten vor x₁, x₂, x₃ bilden direkt den Normalenvektor (2, -1, 4)."}]'::jsonb),

  -- REALSCHULE 7
  ('rs7-l1', 'rs-7-all', 1, 'Einheit 01', 'Rationale Zahlen', 'Rechnen mit negativen Zahlen', 3, 45, 'lesson', 't1', 'RS M7 1',
    '[{"prompt":"Berechne das Ergebnis.","formula":"(-7) + 12 - (-3)","options":["2","8","-2","16"],"correctAnswer":"8","explanation":"-7 + 12 = 5; 5 - (-3) = 5 + 3 = 8."}]'::jsonb),
  ('rs7-l2', 'rs-7-all', 2, 'Einheit 02', 'Proportionalität & Dreisatz', 'Direkt & indirekt proportional', 4, 50, 'lesson', 't3', 'RS M7 3',
    '[{"prompt":"3 Hefte kosten 4,50 €. Wie viel kosten 5 Hefte?","formula":"Dreisatz (direkt)","options":["6,50 €","7,00 €","7,50 €","8,00 €"],"correctAnswer":"7,50 €","explanation":"1 Heft kostet 1,50 €, also kosten 5 Hefte 5 · 1,50 € = 7,50 €."}]'::jsonb),
  ('rs7-l3', 'rs-7-all', 3, 'Einheit 03', 'Terme & Gleichungen', 'Äquivalenzumformungen', 4, 50, 'lesson', 't2', 'RS M7 2',
    '[{"prompt":"Löse nach x auf.","formula":"3x + 7 = 22","options":["x = 3","x = 4","x = 5","x = 6"],"correctAnswer":"x = 5","explanation":"3x = 15 → x = 5."}]'::jsonb),

  -- REALSCHULE 8 (Zweig I vs Zweig II/III)
  ('rs8z1-l1', 'rs-8-z1', 1, 'Einheit 01', 'Quadratische Ergänzung (Zweig I)', 'Extremwerte quadratischer Terme', 5, 60, 'lesson', 't4', 'RS M8 I 1',
    '[{"prompt":"Bestimme den minimalen Wert T_min des Terms.","formula":"T(x) = (x - 3)² + 5","options":["T_min = 3","T_min = 5","T_min = -3","T_min = 8"],"correctAnswer":"T_min = 5","explanation":"Da (x - 3)² ≥ 0, ist der kleinste Wert 5 für x = 3."}]'::jsonb),
  ('rs8z1-l2', 'rs-8-z1', 2, 'Einheit 02', 'Binomische Formeln (Zweig I)', 'Ausmultiplizieren & Faktorisieren', 4, 60, 'lesson', 't4', 'RS M8 I 2',
    '[{"prompt":"Multipliziere vollständig aus.","formula":"(2x - 5)²","options":["4x² - 25","4x² - 20x + 25","4x² - 10x + 25","2x² - 20x + 25"],"correctAnswer":"4x² - 20x + 25","explanation":"(2x)² - 2·2x·5 + 5² = 4x² - 20x + 25."}]'::jsonb),
  ('rs8z1-l3', 'rs-8-z1', 3, 'Einheit 03', 'Lineare Funktionen (Zweig I)', 'Geradengleichung bestimmen', 4, 65, 'lesson', 't3', 'RS M8 I 3',
    '[{"prompt":"Welcher Wert fehlt in der Wertetabelle für f(x) = 2x + 1?","formula":"f(x) = 2x + 1","tableData":{"x":["0","1","2"],"fx":["1","3","?"]},"options":["4","5","6","7"],"correctAnswer":"5","explanation":"f(2) = 2 · 2 + 1 = 5."}]'::jsonb),

  ('rs8z23-l1', 'rs-8-z23', 1, 'Einheit 01', 'Terme & Klammern (Zweig II/III)', 'Summe mal Summe', 4, 50, 'lesson', 't1', 'RS M8 II/III 1',
    '[{"prompt":"Multipliziere die Klammern aus.","formula":"(x + 2)(x + 3)","options":["x² + 5x + 6","x² + 6x + 5","x² + 6","2x + 5"],"correctAnswer":"x² + 5x + 6","explanation":"x² + 3x + 2x + 6 = x² + 5x + 6."}]'::jsonb),
  ('rs8z23-l2', 'rs-8-z23', 2, 'Einheit 02', 'Gleichungen & Ungleichungen', 'Lösungsmenge bestimmen', 4, 55, 'lesson', 't2', 'RS M8 II/III 2',
    '[{"prompt":"Löse die Gleichung.","formula":"2(x + 4) = 18","options":["x = 4","x = 5","x = 7","x = 10"],"correctAnswer":"x = 5","explanation":"x + 4 = 9 → x = 5."}]'::jsonb),
  ('rs8z23-l3', 'rs-8-z23', 3, 'Einheit 03', 'Flächeninhalt Trapez & Dreieck', 'Geometrie-Formeln sicher nutzen', 4, 55, 'lesson', 't5', 'RS M8 II/III 3',
    '[{"prompt":"Berechne den Flächeninhalt eines Dreiecks mit g = 10 cm und h = 6 cm.","formula":"A = 0,5 · g · h","options":["16 cm²","30 cm²","60 cm²","20 cm²"],"correctAnswer":"30 cm²","explanation":"A = 0,5 · 10 · 6 = 30 cm²."}]'::jsonb),

  -- REALSCHULE 9 (Zweig I vs Zweig II/III)
  ('rs9z1-l1', 'rs-9-z1', 1, 'Einheit 01', 'Lineare Gleichungssysteme (Zweig I)', 'Additions- & Einsetzungsverfahren', 5, 65, 'lesson', 't2', 'RS M9 I 1',
    '[{"prompt":"Löse das LGS: x + y = 10 und x - y = 2.","formula":"(I) x + y = 10, (II) x - y = 2","options":["(6|4)","(4|6)","(7|3)","(5|5)"],"correctAnswer":"(6|4)","explanation":"Addieren liefert 2x = 12 → x = 6, somit y = 4."}]'::jsonb),
  ('rs9z1-l2', 'rs-9-z1', 2, 'Einheit 02', 'Quadratische Funktionen (Zweig I)', 'Parabeln & Schnittpunkte', 5, 70, 'lesson', 't4', 'RS M9 I 2',
    '[{"prompt":"Bestimme den Scheitelpunkt von y = -0,5(x - 4)² + 3.","formula":"y = -0,5(x - 4)² + 3","options":["S(4|3)","S(-4|3)","S(4|-3)","S(-0,5|3)"],"correctAnswer":"S(4|3)","explanation":"Scheitelpunkt direkt ablesbar: S(4|3), nach unten geöffnet."}]'::jsonb),
  ('rs9z1-l3', 'rs-9-z1', 3, 'Einheit 03', 'Vierstreckensatz (Zweig I)', 'Zentrische Streckung', 4, 65, 'lesson', 't5', 'RS M9 I 3',
    '[{"prompt":"Eine Strecke von 4 cm wird mit k = 2,5 gestreckt. Wie lang ist das Bild?","formula":"a'' = |k| · a","options":["6,5 cm","8 cm","10 cm","12 cm"],"correctAnswer":"10 cm","explanation":"2,5 · 4 cm = 10 cm."}]'::jsonb),

  ('rs9z23-l1', 'rs-9-z23', 1, 'Einheit 01', 'Lineare Funktionen (Zweig II/III)', 'Wertetabelle & Graph', 4, 55, 'lesson', 't3', 'RS M9 II/III 1',
    '[{"prompt":"Welcher Punkt liegt auf g(x) = 3x - 2?","formula":"g(x) = 3x - 2","options":["(1|2)","(2|4)","(3|5)","(0|2)"],"correctAnswer":"(2|4)","explanation":"g(2) = 3 · 2 - 2 = 4 → (2|4)."}]'::jsonb),
  ('rs9z23-l2', 'rs-9-z23', 2, 'Einheit 02', 'Satz des Pythagoras', 'Anwendung in Figuren', 4, 60, 'lesson', 't5', 'RS M9 II/III 2',
    '[{"prompt":"Berechne die Diagonale d eines Rechtecks mit a = 3 cm und b = 4 cm.","formula":"d = √(a² + b²)","options":["5 cm","6 cm","7 cm","12 cm"],"correctAnswer":"5 cm","explanation":"√(9 + 16) = √25 = 5 cm."}]'::jsonb),
  ('rs9z23-l3', 'rs-9-z23', 3, 'Einheit 03', 'Kreisumfang & Kreisfläche', 'Rechnen mit π', 4, 60, 'lesson', 't5', 'RS M9 II/III 3',
    '[{"prompt":"Wie lautet die Formel für den Flächeninhalt eines Kreises?","formula":"A_Kreis = ?","options":["2 · π · r","π · r²","π · d","4 · π · r²"],"correctAnswer":"π · r²","explanation":"Die Kreisfläche beträgt A = π · r²."}]'::jsonb),

  -- REALSCHULE 10 (Zweig I vs Zweig II/III)
  ('rs10z1-l1', 'rs-10-z1', 1, 'Einheit 01', 'Trigonometrie & Sinussatz (Zweig I)', 'Abschlussprüfung Mathe I', 5, 70, 'lesson', 't5', 'RS M10 I AP',
    '[{"prompt":"Welcher Wert entspricht sin(30°)?","formula":"sin(30°) = ?","options":["0","0,5","√2 / 2","1"],"correctAnswer":"0,5","explanation":"sin(30°) = 1/2 = 0,5."}]'::jsonb),
  ('rs10z1-l2', 'rs-10-z1', 2, 'Einheit 02', 'Logarithmusfunktionen (Zweig I)', 'Exponential- & Logarithmusgleichungen', 5, 75, 'lesson', 't3', 'RS M10 I AP',
    '[{"prompt":"Berechne den Logarithmus.","formula":"log₁₀(1000) = ?","options":["2","3","10","100"],"correctAnswer":"3","explanation":"10³ = 1000, also log₁₀(1000) = 3."}]'::jsonb),
  ('rs10z1-l3', 'rs-10-z1', 3, 'Einheit 03', 'Raumgeometrie & Pyramide (Zweig I)', 'Abschlussprüfung Teil B', 5, 80, 'lesson', 't5', 'RS M10 I AP',
    '[{"prompt":"Welches Volumen hat eine quadratische Pyramide mit a = 6 cm und h = 10 cm?","formula":"V = 1/3 · G · h","options":["60 cm³","120 cm³","180 cm³","360 cm³"],"correctAnswer":"120 cm³","explanation":"V = 1/3 · 36 · 10 = 120 cm³."}]'::jsonb),

  ('rs10z23-l1', 'rs-10-z23', 1, 'Einheit 01', 'Parabeln (AP Zweig II/III)', 'Scheitelform & Normalform', 5, 65, 'lesson', 't4', 'RS M10 II/III AP',
    '[{"prompt":"Wandle y = (x + 2)² - 1 in die Normalform um.","formula":"y = (x + 2)² - 1","options":["x² + 4x + 3","x² + 4x + 5","x² + 2x + 3","x² + 3"],"correctAnswer":"x² + 4x + 3","explanation":"x² + 4x + 4 - 1 = x² + 4x + 3."}]'::jsonb),
  ('rs10z23-l2', 'rs-10-z23', 2, 'Einheit 02', 'Trigonometrie im Dreieck', 'Sinus, Kosinus, Tangens', 5, 65, 'lesson', 't5', 'RS M10 II/III AP',
    '[{"prompt":"Wie ist tan(α) im rechtwinkligen Dreieck definiert?","formula":"tan(α) = ?","options":["Gegenkathete / Ankathete","Ankathete / Gegenkathete","Gegenkathete / Hypotenuse","Ankathete / Hypotenuse"],"correctAnswer":"Gegenkathete / Ankathete","explanation":"Tangens = Gegenkathete / Ankathete."}]'::jsonb),
  ('rs10z23-l3', 'rs-10-z23', 3, 'Einheit 03', 'Kegel & Kugel (AP)', 'Rotationskörper berechnen', 5, 70, 'lesson', 't5', 'RS M10 II/III AP',
    '[{"prompt":"Wie lautet die Volumenformel eines Kegels?","formula":"V_Kegel = ?","options":["π · r² · h","1/3 · π · r² · h","2 · π · r · h","4/3 · π · r³"],"correctAnswer":"1/3 · π · r² · h","explanation":"Ein Kegel hat ein Drittel des Zylindervolumens: V = 1/3 · π · r² · h."}]'::jsonb),

  -- FOS / BOS
  ('fos11t-l1', 'fos-11-tech', 1, 'Einheit 01', 'Polynomfunktionen (Technik)', 'Nullstellen & Vielfachheit', 5, 65, 'lesson', 't4', 'FOS 11 T',
    '[{"prompt":"Wie lautet das Verhalten von f(x) = x⁴ - 3x² für x → ±∞?","formula":"Leitterm x⁴","options":["Beide → +∞","Beide → -∞","+∞ und -∞","→ 0"],"correctAnswer":"Beide → +∞","explanation":"Gerader Exponent mit positivem Leitkoeffizient → beide Seiten gehen gegen +∞."}]'::jsonb),
  ('fos11t-l2', 'fos-11-tech', 2, 'Einheit 02', 'Differentialrechnung Grundlagen', 'Tangentensteigung berechnen', 5, 70, 'lesson', 't5', 'FOS 11 T',
    '[{"prompt":"Berechne die Steigung von f(x) = 0,5x² + 2x bei x = 2.","formula":"f''(2) = ?","options":["2","3","4","6"],"correctAnswer":"4","explanation":"f''(x) = x + 2 → f''(2) = 4."}]'::jsonb),

  ('fos11nt-l1', 'fos-11-nt', 1, 'Einheit 01', 'Lineare & Quadratische Modelle', 'Kosten- und Erlösfunktion', 4, 60, 'lesson', 't3', 'FOS 11 NT',
    '[{"prompt":"Bei welcher Menge x gilt Erlös = Kosten?","formula":"E(x) = 15x, K(x) = 5x + 200","options":["x = 10","x = 20","x = 25","x = 40"],"correctAnswer":"x = 20","explanation":"15x = 5x + 200 → 10x = 200 → x = 20."}]'::jsonb),
  ('fos11nt-l2', 'fos-11-nt', 2, 'Einheit 02', 'Ableitung von Polynomen', 'Erste Ableitung bilden', 4, 65, 'lesson', 't5', 'FOS 11 NT',
    '[{"prompt":"Bilde f''(x) für f(x) = 2x³ - 5x² + x.","formula":"f''(x) = ?","options":["6x² - 10x + 1","6x² - 5x + 1","2x² - 10x","6x² - 10x"],"correctAnswer":"6x² - 10x + 1","explanation":"2·3x² - 5·2x + 1 = 6x² - 10x + 1."}]'::jsonb),

  ('fos12t-l1', 'fos-12-tech', 1, 'Einheit 01', 'e-Funktion ableiten (Technik)', 'Produkt- & Kettenregel', 5, 75, 'lesson', 't5', 'FOS 12 T Fachabi',
    '[{"prompt":"Wie lautet die Ableitung von f(x) = e^(3x)?","formula":"(e^(3x))'' = ?","options":["e^(3x)","3 · e^(3x)","3x · e^(3x)","e^(3x-1)"],"correctAnswer":"3 · e^(3x)","explanation":"Kettenregel: äußere Ableitung e^(3x) mal innere Ableitung 3."}]'::jsonb),
  ('fos12t-l2', 'fos-12-tech', 2, 'Einheit 02', 'Integral & Flächeninhalt', 'Bestimmtes Integral berechnen', 5, 80, 'lesson', 't3', 'FOS 12 T Fachabi',
    '[{"prompt":"Berechne ∫₀³ 2x dx.","formula":"[x²]₀³","options":["3","6","9","18"],"correctAnswer":"9","explanation":"Stammfunktion x²: 3² - 0² = 9."}]'::jsonb),

  ('fos12nt-l1', 'fos-12-nt', 1, 'Einheit 01', 'Kurvendiskussion (Fachabi NT)', 'Hoch- & Tiefpunkte', 5, 70, 'lesson', 't3', 'FOS 12 NT Fachabi',
    '[{"prompt":"Welche Bedingung prüft auf einen Hochpunkt?","formula":"Hinreichende Bedingung","options":["f''(x) = 0 und f''''(x) < 0","f''(x) = 0 und f''''(x) > 0","f(x) = 0 und f''(x) < 0","f''''(x) = 0"],"correctAnswer":"f''(x) = 0 und f''''(x) < 0","explanation":"Rechtskrümmung (f''''(x) < 0) an einer waagrechten Tangente ergibt einen Hochpunkt."}]'::jsonb),
  ('fos12nt-l2', 'fos-12-nt', 2, 'Einheit 02', 'Stochastik & Baumdiagramm', 'Pfadregeln anwenden', 5, 70, 'lesson', 't5', 'FOS 12 NT Fachabi',
    '[{"prompt":"Zwei Münzen werden geworfen. Wie groß ist P(zweimal Kopf)?","formula":"1. Pfadregel (Multiplikation)","options":["1/2","1/4","1/8","3/4"],"correctAnswer":"1/4","explanation":"0,5 · 0,5 = 0,25 = 1/4."}]'::jsonb),

  ('fos13-l1', 'fos-13-all', 1, 'Einheit 01', 'Gebrochen-rationale Funktionen', 'Polstellen & Asymptoten', 5, 80, 'lesson', 't3', 'FOS/BOS 13 Abi',
    '[{"prompt":"Wo hat f(x) = 1 / (x - 4) eine senkrechte Asymptote?","formula":"Nenner = 0","options":["x = 0","x = 1","x = 4","x = -4"],"correctAnswer":"x = 4","explanation":"Nullstelle des Nenners (ohne Zählernullstelle) liegt bei x = 4."}]'::jsonb),
  ('fos13-l2', 'fos-13-all', 2, 'Einheit 02', 'Skalarprodukt & Orthogonalität', 'Analytische Geometrie', 5, 80, 'lesson', 't5', 'FOS/BOS 13 Abi',
    '[{"prompt":"Wann stehen zwei Vektoren a und b senkrecht aufeinander?","formula":"a · b = ?","options":["a · b = 0","a · b = 1","|a| = |b|","a + b = 0"],"correctAnswer":"a · b = 0","explanation":"Zwei Vektoren (≠ 0) sind genau dann orthogonal, wenn ihr Skalarprodukt 0 ist."}]'::jsonb),

  -- MITTELSCHULE / GESAMTSCHULE
  ('ms7-l1', 'ms-7-all', 1, 'Einheit 01', 'Prozentrechnung Basics', 'Prozentwert berechnen', 3, 45, 'lesson', 't1', 'MS M7 2',
    '[{"prompt":"Wie viel sind 20 % von 150 €?","formula":"W = G · p / 100","options":["15 €","25 €","30 €","35 €"],"correctAnswer":"30 €","explanation":"150 · 0,20 = 30 €."}]'::jsonb),
  ('ms7-l2', 'ms-7-all', 2, 'Einheit 02', 'Einfache Gleichungen', 'Unbekannte x bestimmen', 3, 45, 'lesson', 't2', 'MS M7 3',
    '[{"prompt":"Löse die Gleichung nach x auf.","formula":"x + 14 = 29","options":["x = 13","x = 15","x = 17","x = 43"],"correctAnswer":"x = 15","explanation":"29 - 14 = 15."}]'::jsonb),

  ('ms8-l1', 'ms-8-all', 1, 'Einheit 01', 'Zinsrechnung', 'Jahreszinsen berechnen', 4, 50, 'lesson', 't1', 'MS M8 1',
    '[{"prompt":"Wie hoch sind die Jahreszinsen für 500 € bei 4 % Zinssatz?","formula":"Z = K · p / 100","options":["10 €","20 €","25 €","40 €"],"correctAnswer":"20 €","explanation":"500 · 0,04 = 20 €."}]'::jsonb),
  ('ms8-l2', 'ms-8-all', 2, 'Einheit 02', 'Prisma & Volumen', 'Grundfläche mal Höhe', 4, 50, 'lesson', 't5', 'MS M8 3',
    '[{"prompt":"Ein Quader hat a = 5 cm, b = 4 cm, h = 3 cm. Wie groß ist V?","formula":"V = a · b · h","options":["12 cm³","20 cm³","60 cm³","94 cm³"],"correctAnswer":"60 cm³","explanation":"5 · 4 · 3 = 60 cm³."}]'::jsonb),

  ('ms9q-l1', 'ms-9-quali', 1, 'Einheit 01', 'Quali: Prozent & Rabatt', 'Prüfungsaufgabe Sachrechnen', 4, 55, 'lesson', 't1', 'MS 9 Quali',
    '[{"prompt":"Ein Fahrrad für 400 € wird um 15 % reduziert. Was kostet es jetzt?","formula":"400 € · 0,85","options":["320 €","340 €","360 €","385 €"],"correctAnswer":"340 €","explanation":"15 % von 400 € sind 60 € → 400 € - 60 € = 340 €."}]'::jsonb),
  ('ms9q-l2', 'ms-9-quali', 2, 'Einheit 02', 'Quali: Satz des Pythagoras', 'Dreiecksseiten berechnen', 4, 60, 'lesson', 't5', 'MS 9 Quali',
    '[{"prompt":"Berechne c bei a = 9 cm und b = 12 cm.","formula":"c = √(a² + b²)","options":["14 cm","15 cm","18 cm","21 cm"],"correctAnswer":"15 cm","explanation":"√(81 + 144) = √225 = 15 cm."}]'::jsonb),

  ('ms9m-l1', 'ms-9-mzug', 1, 'Einheit 01', 'M-Zug: Lineare Funktionen', 'Steigung & Wertetabelle', 4, 60, 'lesson', 't3', 'MS 9 M-Zug',
    '[{"prompt":"Berechne f(3) für f(x) = 2x - 1.","formula":"f(x) = 2x - 1","tableData":{"x":["1","2","3"],"fx":["1","3","?"]},"options":["4","5","6","7"],"correctAnswer":"5","explanation":"2 · 3 - 1 = 5."}]'::jsonb),
  ('ms9m-l2', 'ms-9-mzug', 2, 'Einheit 02', 'M-Zug: Gleichungssysteme', 'Zwei Gleichungen lösen', 4, 60, 'lesson', 't2', 'MS 9 M-Zug',
    '[{"prompt":"Löse: y = 2x und x + y = 9.","formula":"Einsetzungsverfahren","options":["x = 2, y = 4","x = 3, y = 6","x = 4, y = 5","x = 1, y = 8"],"correctAnswer":"x = 3, y = 6","explanation":"x + 2x = 9 → 3x = 9 → x = 3, y = 6."}]'::jsonb),

  ('ms10m-l1', 'ms-10-mzug', 1, 'Einheit 01', 'MSA: Quadratische Funktionen', 'Scheitel & Nullstellen', 5, 65, 'lesson', 't4', 'MS 10 MSA',
    '[{"prompt":"Bestimme die Nullstellen von y = x² - 16.","formula":"x² - 16 = 0","options":["x = 4","x₁ = -4, x₂ = 4","x₁ = 0, x₂ = 16","x = 8"],"correctAnswer":"x₁ = -4, x₂ = 4","explanation":"x² = 16 hat die Lösungen -4 und +4."}]'::jsonb),
  ('ms10m-l2', 'ms-10-mzug', 2, 'Einheit 02', 'MSA: Trigonometrie', 'Winkel & Seiten berechnen', 5, 70, 'lesson', 't5', 'MS 10 MSA',
    '[{"prompt":"Welche Winkelfunktion verknüpft Ankathete und Hypotenuse?","formula":"Rechtwinkliges Dreieck","options":["Sinus","Kosinus","Tangens","Pythagoras"],"correctAnswer":"Kosinus","explanation":"cos(α) = Ankathete / Hypotenuse."}]'::jsonb)
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  curriculum_ref = excluded.curriculum_ref,
  questions = excluded.questions,
  xp_reward = excluded.xp_reward;
