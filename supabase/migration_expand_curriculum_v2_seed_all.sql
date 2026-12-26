-- ============================================================================
-- Graph.rs(a) — Curriculum Expansion V2: Seed 48 Trilingual Lessons/Course
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
--
-- Expands EVERY curriculum course (`where school_type is not null or
-- is_default = true`; 32 curriculum courses across Grades 5–13, Mittelschule/
-- Hauptschule, Realschule, Gymnasium, FOS/BOS) from 24 lessons (4×6) to
-- 48 lessons (6×8):
--   • Existing sections 1–4: preserves all `-s[1-4]-l[1-6]` IDs and
--     `user_lesson_progress`, updates `sort_order` to `(sec_idx - 1) * 8 + les_idx`,
--     demotes `l6` from bonus to normal `'lesson'`, and appends `l7`
--     (Common Traps & Decoys, 75 XP) + `l8` (Mastery Challenge bonus, 100 XP).
--   • New sections 5–6: inserts 2 authentic LehrplanPLUS depth sections × 8
--     progressive trilingual (DE/EN/RU) lessons per course using the V2
--     tier generators `_gen_v2_lower`, `_gen_v2_middle`, and `_gen_v2_upper`.
--
-- Adds +24 new lessons per course (+768 new = 1,536 total across 32 courses).
-- 100% idempotent & `pg_safeupdate` safe (explicit `WHERE id = ...` on every
-- UPDATE; zero DELETE statements).
-- ============================================================================

do $$
declare
  c record;
  sec_idx int;
  les_idx int;
  global_order int;
  v_tier text;

  sec_de text[];
  sec_en text[];
  sec_ru text[];
  short_de text[];
  short_en text[];
  short_ru text[];
  sec_v2_kinds text[];
  sec_tuts text[];

  les_suffix_de text[] := array[
    'Einstieg & Grundlagen',
    'Regeln sicher anwenden',
    'Typische Übungen',
    'Vertiefung & Transfer',
    'Anwendungs- & Textaufgaben',
    'Prüfungs-Training',
    'Fehlerfallen & Köderaufgaben',
    'Meister-Challenge'
  ];
  les_suffix_en text[] := array[
    'Intro & Basics',
    'Applying Rules',
    'Classic Practice',
    'Deepening & Transfer',
    'Word & Applied Problems',
    'Exam Practice',
    'Common Traps & Decoys',
    'Mastery Challenge'
  ];
  les_suffix_ru text[] := array[
    'Введение и основы',
    'Применение правил',
    'Типовые задания',
    'Углубление и практика',
    'Текстовые и прикладные задачи',
    'Подготовка к экзамену',
    'Ловушки и частые ошибки',
    'Мастер-челлендж'
  ];

  cur_de text;
  cur_en text;
  cur_ru text;
  cur_sh_de text;
  cur_sh_en text;
  cur_sh_ru text;
  cur_kind text;
  cur_tut text;

  les_id text;
  seed_val int;
  les_num int;
  les_dur int;
  les_xp int;
  les_type text;

  unit_de text;
  unit_en text;
  unit_ru text;
  title_de text;
  title_en text;
  title_ru text;
  sub_de text;
  sub_en text;
  sub_ru text;

  qs_de jsonb;
  qs_en jsonb;
  qs_ru jsonb;
  tr_json jsonb;
begin
  for c in
    select id, title, school_type, branch, grade_level, sort_order
    from public.courses
    where school_type is not null or is_default = true
    order by sort_order asc, id asc
  loop
    -- Assign tier, sections 1..4 (matching Part 4 metadata verbatim + V2 trap kind),
    -- and brand-new LehrplanPLUS sections 5..6 per grade level & school track.
    if c.grade_level = '5. Klasse' then
      v_tier       := 'lower';
      sec_de       := array[
        'Natürliche Zahlen & Grundrechenarten',
        'Größen, Maßstab & Sachrechnen',
        'Umfang & Flächen von Figuren',
        'Brüche entdecken & vergleichen',
        'Ganze Zahlen & Zahlengerade',
        'Rechenregeln, Klammern & Denksport'
      ];
      sec_en       := array[
        'Natural Numbers & Arithmetic',
        'Units, Scales & Word Problems',
        'Perimeter & Area of Shapes',
        'Discovering & Comparing Fractions',
        'Integers & Number Line',
        'Order of Operations & Logic Traps'
      ];
      sec_ru       := array[
        'Натуральные числа и арифметика',
        'Величины, масштаб и задачи',
        'Периметр и площадь фигур',
        'Знакомство с дробями',
        'Целые числа и числовая прямая',
        'Порядок действий и логические ловушки'
      ];
      short_de     := array['Grundrechnen', 'Größen', 'Geometrie', 'Brüche', 'Ganze Zahlen', 'Rechenfallen'];
      short_en     := array['Arithmetic', 'Units', 'Geometry', 'Fractions', 'Integers', 'Order Traps'];
      short_ru     := array['Арифметика', 'Величины', 'Геометрия', 'Дроби', 'Целые числа', 'Ловушки счёта'];
      sec_v2_kinds := array['v2_rechenfallen', 'v2_prozent_zuordnung', 'v2_geo_winkel_flaechen', 'v2_bruch_fallen', 'v2_neg_zahlen', 'v2_rechenfallen'];
      sec_tuts     := array['t1', 't1', 't5', 't1', 't1', 't1'];

    elsif c.grade_level = '6. Klasse' then
      v_tier       := 'lower';
      sec_de       := array[
        'Bruchrechnung sicher beherrschen',
        'Dezimalzahlen & rationale Zahlen',
        'Prozentrechnung-Einstieg',
        'Flächen, Volumen & Quader',
        'Winkel, Symmetrie & Flächeninhalte',
        'Zuordnungen, Daten & Diagramme'
      ];
      sec_en       := array[
        'Mastering Fractions',
        'Decimals & Rational Numbers',
        'Introduction to Percentages',
        'Area, Volume & Cuboids',
        'Angles, Symmetry & Plane Area',
        'Proportions, Data & Charts'
      ];
      sec_ru       := array[
        'Действия с дробями',
        'Десятичные и рациональные числа',
        'Основы процентов',
        'Площади, объём и параллелепипед',
        'Углы, симметрия и площади фигур',
        'Пропорции, данные и диаграммы'
      ];
      short_de     := array['Bruchrechnung', 'Dezimalzahlen', 'Prozent-Start', 'Körper', 'Winkel & Fläche', 'Zuordnungen'];
      short_en     := array['Fractions', 'Decimals', 'Percentages', 'Solids', 'Angles & Area', 'Data & Ratios'];
      short_ru     := array['Дроби', 'Десятичные', 'Проценты', 'Объёмы', 'Углы и площади', 'Пропорции'];
      sec_v2_kinds := array['v2_bruch_fallen', 'v2_neg_zahlen', 'v2_prozent_zuordnung', 'v2_geo_winkel_flaechen', 'v2_geo_winkel_flaechen', 'v2_prozent_zuordnung'];
      sec_tuts     := array['t1', 't1', 't1', 't5', 't5', 't3'];

    elsif c.grade_level = '7. Klasse' and c.school_type = 'Gymnasium' then
      v_tier       := 'lower';
      sec_de       := array[
        'Terme aufstellen & umformen',
        'Lineare Gleichungen lösen',
        'Winkel & Dreiecksgeometrie',
        'Prozent- & Zinsrechnung',
        'Rationale Zahlen & Doppelbrüche',
        'Kongruenz, Winkel & Kreisgeometrie'
      ];
      sec_en       := array[
        'Algebraic Expressions',
        'Linear Equations',
        'Angles & Triangles',
        'Percentages & Interest',
        'Rational Numbers & Complex Fractions',
        'Congruence, Angles & Circles'
      ];
      sec_ru       := array[
        'Преобразование выражений',
        'Линейные уравнения',
        'Углы и треугольники',
        'Проценты и ставки',
        'Рациональные числа и сложные дроби',
        'Равенство треугольников, углы и круг'
      ];
      short_de     := array['Terme', 'Gleichungen', 'Geometrie', 'Prozent', 'Rat. Zahlen', 'Kongruenz'];
      short_en     := array['Expressions', 'Equations', 'Geometry', 'Percentages', 'Rationals', 'Congruence'];
      short_ru     := array['Выражения', 'Уравнения', 'Геометрия', 'Проценты', 'Рац. числа', 'Треугольники'];
      sec_v2_kinds := array['v2_rechenfallen', 'v2_neg_zahlen', 'v2_geo_winkel_flaechen', 'v2_prozent_zuordnung', 'v2_bruch_fallen', 'v2_geo_winkel_flaechen'];
      sec_tuts     := array['t1', 't2', 't5', 't1', 't1', 't5'];

    elsif c.grade_level = '7. Klasse' then
      v_tier       := 'lower';
      sec_de       := array[
        'Rationale Zahlen & Brüche',
        'Proportionalität & Prozent',
        'Terme & Klammerregeln',
        'Einfache Gleichungen lösen',
        'Negative Zahlen & Vorzeichen-Fallen',
        'Winkelpaare, Dreiecke & Figuren'
      ];
      sec_en       := array[
        'Rational Numbers & Fractions',
        'Proportions & Percentages',
        'Expressions & Brackets',
        'Solving Simple Equations',
        'Negative Numbers & Sign Traps',
        'Angle Pairs, Triangles & Shapes'
      ];
      sec_ru       := array[
        'Рациональные числа и дроби',
        'Пропорции и проценты',
        'Выражения и скобки',
        'Решение простых уравнений',
        'Отрицательные числа и знаки',
        'Пары углов, треугольники и фигуры'
      ];
      short_de     := array['Brüche', 'Prozent', 'Terme', 'Gleichungen', 'Vorzeichen', 'Winkel & Dreieck'];
      short_en     := array['Fractions', 'Percentages', 'Expressions', 'Equations', 'Sign Traps', 'Triangles'];
      short_ru     := array['Дроби', 'Проценты', 'Выражения', 'Уравнения', 'Знаки', 'Углы и фигуры'];
      sec_v2_kinds := array['v2_bruch_fallen', 'v2_prozent_zuordnung', 'v2_rechenfallen', 'v2_neg_zahlen', 'v2_neg_zahlen', 'v2_geo_winkel_flaechen'];
      sec_tuts     := array['t1', 't3', 't1', 't2', 't1', 't5'];

    elsif c.grade_level = '8. Klasse' and c.school_type = 'Realschule' and c.branch = 'Zweig I' then
      v_tier       := 'middle';
      sec_de       := array[
        'Quadratische Terme & Binome',
        'Extremwerte & Quadratische Ergänzung',
        'Lineare Funktionen',
        'Dreiecke & Flächeninhalt',
        'Bruchterme, Definitionsmenge & Binome',
        'Potenzgesetze & Zehnerpotenzen'
      ];
      sec_en       := array[
        'Quadratic Terms & Binomials',
        'Extrema & Completing the Square',
        'Linear Functions',
        'Triangles & Area',
        'Rational Expressions & Binomials',
        'Exponent Laws & Scientific Notation'
      ];
      sec_ru       := array[
        'Квадратные выражения',
        'Экстремумы и выделение квадрата',
        'Линейные функции',
        'Треугольники и площади',
        'Дробные выражения и биномы',
        'Степени и стандартный вид числа'
      ];
      short_de     := array['Binome', 'Extremwerte', 'Funktionen', 'Flächen', 'Bruchterme', 'Potenzen'];
      short_en     := array['Binomials', 'Extrema', 'Functions', 'Area', 'Rational Terms', 'Exponents'];
      short_ru     := array['Выражения', 'Экстремумы', 'Функции', 'Площади', 'Дробн. выр.', 'Степени'];
      sec_v2_kinds := array['v2_terme_binom', 'v2_quadratisch', 'v2_lin_funktionen', 'v2_pythagoras_trig', 'v2_terme_binom', 'v2_potenzen_log'];
      sec_tuts     := array['t4', 't6', 't3', 't5', 't4', 't4'];

    elsif c.grade_level = '8. Klasse' and c.school_type = 'Realschule' then
      v_tier       := 'middle';
      sec_de       := array[
        'Terme & Klammern ausmultiplizieren',
        'Gleichungen & Ungleichungen',
        'Trapez, Kreis & Prismen',
        'Prozent- & Zinsrechnung',
        'Lineare Funktionen & Geradengleichung',
        'Binomische Formeln & Faktorisieren'
      ];
      sec_en       := array[
        'Expressions & Expanding',
        'Equations & Inequalities',
        'Trapezoids, Circles & Prisms',
        'Percentages & Interest',
        'Linear Functions & Line Equations',
        'Binomial Formulas & Factoring'
      ];
      sec_ru       := array[
        'Выражения и скобки',
        'Уравнения и неравенства',
        'Трапеция, круг и призмы',
        'Проценты и ставки',
        'Линейные функции и прямые',
        'Формулы сокращённого умножения'
      ];
      short_de     := array['Terme', 'Gleichungen', 'Geometrie', 'Zinsen', 'Geraden', 'Binome'];
      short_en     := array['Expressions', 'Equations', 'Geometry', 'Interest', 'Lines', 'Binomials'];
      short_ru     := array['Выражения', 'Уравнения', 'Геометрия', 'Проценты', 'Прямые', 'ФСУ'];
      sec_v2_kinds := array['v2_terme_binom', 'v2_quadratisch', 'v2_pythagoras_trig', 'v2_potenzen_log', 'v2_lin_funktionen', 'v2_terme_binom'];
      sec_tuts     := array['t1', 't2', 't5', 't3', 't3', 't4'];

    elsif c.grade_level = '8. Klasse' and c.school_type = 'Mittelschule' then
      v_tier       := 'middle';
      sec_de       := array[
        'Prozent- & Zinsrechnung',
        'Gleichungen & Formeln umstellen',
        'Flächen, Prismen & Zylinder',
        'Proportionale & lineare Funktionen',
        'Klammern, Binome & Term-Umformung',
        'Dreiecke, Wurzeln & Pythagoras-Start'
      ];
      sec_en       := array[
        'Percentages & Interest',
        'Equations & Formula Rearranging',
        'Area, Prisms & Cylinders',
        'Proportional & Linear Functions',
        'Brackets, Binomials & Simplifying',
        'Triangles, Roots & Pythagoras Intro'
      ];
      sec_ru       := array[
        'Проценты и ставки',
        'Уравнения и преобразование формул',
        'Площади, призмы и цилиндры',
        'Прямая и линейная зависимость',
        'Скобки, биномы и преобразования',
        'Треугольники, корни и начало Пифагора'
      ];
      short_de     := array['Zinsen', 'Gleichungen', 'Körper', 'Funktionen', 'Term-Fallen', 'Wurzeln'];
      short_en     := array['Interest', 'Equations', 'Solids', 'Functions', 'Term Traps', 'Roots'];
      short_ru     := array['Проценты', 'Уравнения', 'Тела', 'Функции', 'Преобразования', 'Корни'];
      sec_v2_kinds := array['v2_potenzen_log', 'v2_terme_binom', 'v2_pythagoras_trig', 'v2_lin_funktionen', 'v2_terme_binom', 'v2_pythagoras_trig'];
      sec_tuts     := array['t1', 't2', 't5', 't3', 't4', 't8'];

    elsif c.grade_level = '8. Klasse' then
      v_tier       := 'middle';
      sec_de       := array[
        'Lineare Funktionen & Graphen',
        'Gleichungssysteme & Ungleichungen',
        'Bruchterme & Binomische Formeln',
        'Zufall & Laplace-Wahrscheinlichkeit',
        'Potenzgesetze & Bruchgleichungen',
        'Quadratische Zusammenhänge & Wurzeln'
      ];
      sec_en       := array[
        'Linear Functions & Graphs',
        'Systems & Inequalities',
        'Rational Terms & Binomials',
        'Probability & Laplace Rules',
        'Exponent Laws & Rational Equations',
        'Quadratic Patterns & Square Roots'
      ];
      sec_ru       := array[
        'Линейные функции и графики',
        'Системы и неравенства',
        'Дробные выражения и биномы',
        'Вероятность и правило Лапласа',
        'Степени и дробно-рациональные уравнения',
        'Квадратные корни и параболы'
      ];
      short_de     := array['Funktionen', 'Gleichungen', 'Terme', 'Stochastik', 'Potenzen', 'Wurzeln'];
      short_en     := array['Functions', 'Equations', 'Expressions', 'Probability', 'Exponents', 'Roots'];
      short_ru     := array['Функции', 'Уравнения', 'Выражения', 'Вероятность', 'Степени', 'Корни'];
      sec_v2_kinds := array['v2_lin_funktionen', 'v2_terme_binom', 'v2_terme_binom', 'v2_potenzen_log', 'v2_potenzen_log', 'v2_quadratisch'];
      sec_tuts     := array['t3', 't2', 't4', 't12', 't4', 't6'];

    elsif c.grade_level = '9. Klasse' and c.school_type = 'Mittelschule' and c.branch = 'Regelklasse' then
      v_tier       := 'middle';
      sec_de       := array[
        'Quali: Prozent, Rabatt & Zinsen',
        'Quali: Gleichungen & Sachaufgaben',
        'Quali: Satz des Pythagoras',
        'Quali: Körperberechnung & Volumen',
        'Quali: Funktionen, Tarife & Graphen',
        'Quali: Wurzeln, Potenzen & Prüfungsmix'
      ];
      sec_en       := array[
        'Final Prep: Percentages & Discounts',
        'Final Prep: Equations & Word Problems',
        'Final Prep: Pythagorean Theorem',
        'Final Prep: 3D Solids & Volume',
        'Final Prep: Functions & Graphs',
        'Final Prep: Roots, Powers & Mixed Review'
      ];
      sec_ru       := array[
        'Экзамен: Проценты и скидки',
        'Экзамен: Уравнения и задачи',
        'Экзамен: Теорема Пифагора',
        'Экзамен: Объёмы геометрических тел',
        'Экзамен: Функции и графики',
        'Экзамен: Корни, степени и повторение'
      ];
      short_de     := array['Prozent', 'Gleichungen', 'Pythagoras', 'Körper', 'Quali: Graphen', 'Quali: Mix'];
      short_en     := array['Percentages', 'Equations', 'Pythagoras', 'Solids', 'Graphs', 'Exam Mix'];
      short_ru     := array['Проценты', 'Уравнения', 'Пифагор', 'Тела', 'Графики', 'Микс'];
      sec_v2_kinds := array['v2_potenzen_log', 'v2_terme_binom', 'v2_pythagoras_trig', 'v2_pythagoras_trig', 'v2_lin_funktionen', 'v2_quadratisch'];
      sec_tuts     := array['t1', 't2', 't5', 't5', 't3', 't6'];

    elsif c.grade_level = '9. Klasse' and c.school_type in ('Realschule', 'Mittelschule') and c.branch in ('Zweig II/III', 'M-Zug') then
      v_tier       := 'middle';
      sec_de       := array[
        'Lineare Funktionen vertieft',
        'Lineare Gleichungssysteme',
        'Satz des Pythagoras & Ähnlichkeit',
        'Kreis, Zylinder & Quadratik',
        'Quadratische Funktionen & Gleichungen',
        'Potenzen, Wurzeln & Wachstum'
      ];
      sec_en       := array[
        'Linear Functions in Depth',
        'Systems of Linear Equations',
        'Pythagoras & Similarity',
        'Circles, Cylinders & Quadratics',
        'Quadratic Functions & Equations',
        'Powers, Roots & Growth'
      ];
      sec_ru       := array[
        'Линейные функции',
        'Системы линейных уравнений',
        'Теорема Пифагора и подобие',
        'Круг, цилиндр и квадратичные основы',
        'Квадратичные функции и уравнения',
        'Степени, корни и рост'
      ];
      short_de     := array['Funktionen', 'LGS', 'Pythagoras', 'Kreis & Körper', 'Quadratik', 'Potenzen'];
      short_en     := array['Functions', 'Systems', 'Pythagoras', 'Circles', 'Quadratics', 'Powers & Roots'];
      short_ru     := array['Функции', 'Системы', 'Пифагор', 'Окружность', 'Квадратика', 'Степени'];
      sec_v2_kinds := array['v2_lin_funktionen', 'v2_terme_binom', 'v2_pythagoras_trig', 'v2_pythagoras_trig', 'v2_quadratisch', 'v2_potenzen_log'];
      sec_tuts     := array['t3', 't2', 't8', 't5', 't6', 't9'];

    elsif c.grade_level = '9. Klasse' and c.school_type = 'Realschule' then
      v_tier       := 'middle';
      sec_de       := array[
        'Lineare Gleichungssysteme (LGS)',
        'Quadratische Funktionen & Parabeln',
        'Vierstreckensatz & Pythagoras',
        'Kreis, Zylinder & Prisma',
        'Reelle Zahlen, Wurzeln & Term-Fallen',
        'Potenzen mit rationalen Exponenten'
      ];
      sec_en       := array[
        'Systems of Linear Equations',
        'Quadratic Functions & Parabolas',
        'Intercept Theorem & Pythagoras',
        'Circles, Cylinders & Prisms',
        'Real Numbers, Roots & Algebra Traps',
        'Rational Exponents & Powers'
      ];
      sec_ru       := array[
        'Системы линейных уравнений',
        'Квадратичные функции и параболы',
        'Теорема Фалеса и Пифагор',
        'Круг, цилиндр и призма',
        'Действительные числа и корни',
        'Степени с рациональным показателем'
      ];
      short_de     := array['LGS', 'Parabeln', 'Geometrie', 'Körper', 'Wurzeln', 'Potenzen'];
      short_en     := array['Systems', 'Parabolas', 'Geometry', 'Solids', 'Roots & Traps', 'Exponents'];
      short_ru     := array['Системы', 'Параболы', 'Геометрия', 'Тела', 'Корни', 'Степени'];
      sec_v2_kinds := array['v2_lin_funktionen', 'v2_quadratisch', 'v2_pythagoras_trig', 'v2_pythagoras_trig', 'v2_terme_binom', 'v2_potenzen_log'];
      sec_tuts     := array['t2', 't6', 't8', 't5', 't4', 't9'];

    elsif c.grade_level = '9. Klasse' then
      v_tier       := 'middle';
      sec_de       := array[
        'Quadratische Funktionen & Scheitelform',
        'Quadratische Gleichungen & LGS',
        'Pythagoras & Kathetensatz',
        'Trigonometrie am rechtwinkligen Dreieck',
        'Potenzgesetze, Wurzeln & Logarithmen',
        'Lineare Systeme & Geraden-Parabeln'
      ];
      sec_en       := array[
        'Quadratic Functions & Vertex Form',
        'Quadratic Equations & Systems',
        'Pythagoras & Right Triangles',
        'Right-Triangle Trigonometry',
        'Exponents, Roots & Logarithms',
        'Systems & Line-Parabola Intersections'
      ];
      sec_ru       := array[
        'Квадратичные функции',
        'Квадратные уравнения и системы',
        'Теорема Пифагора и катеты',
        'Тригонометрия в треугольнике',
        'Степени, корни и логарифмы',
        'Системы и пересечения графиков'
      ];
      short_de     := array['Parabeln', 'Gleichungen', 'Pythagoras', 'Trigonometrie', 'Potenzen & Log', 'Schnittpunkte'];
      short_en     := array['Parabolas', 'Equations', 'Pythagoras', 'Trigonometry', 'Powers & Logs', 'Intersections'];
      short_ru     := array['Параболы', 'Уравнения', 'Пифагор', 'Тригонометрия', 'Логарифмы', 'Пересечения'];
      sec_v2_kinds := array['v2_quadratisch', 'v2_quadratisch', 'v2_pythagoras_trig', 'v2_pythagoras_trig', 'v2_potenzen_log', 'v2_lin_funktionen'];
      sec_tuts     := array['t6', 't7', 't8', 't8', 't9', 't3'];

    elsif c.grade_level = '10. Klasse' and c.school_type = 'Gymnasium' then
      v_tier       := 'middle';
      sec_de       := array[
        'Exponential- & Logarithmusfunktionen',
        'Sinus, Kosinus & Bogenmaß',
        'Ganzrationale Funktionen',
        'Kugel, Kegel & Raumgeometrie',
        'Algebra-Vertiefung & Nullstellen-Fallen',
        'Sekanten, Steigung & Analysis-Brücke'
      ];
      sec_en       := array[
        'Exponential & Logarithmic Functions',
        'Sine, Cosine & Radians',
        'Polynomial Functions',
        'Spheres, Cones & 3D Geometry',
        'Algebra Mastery & Root Traps',
        'Secants, Slope & Bridge to Calculus'
      ];
      sec_ru       := array[
        'Показательные и логарифмические функции',
        'Синус, косинус и радианы',
        'Полиномиальные функции',
        'Шар, конус и стереометрия',
        'Алгебра и ловушки поиска нулей',
        'Секущие, наклон и переход к анализу'
      ];
      short_de     := array['Exponential', 'Trigonometrie', 'Polynome', 'Raumgeometrie', 'Nullstellen', 'Analysis-Start'];
      short_en     := array['Exponential', 'Trigonometry', 'Polynomials', '3D Solids', 'Root Traps', 'Pre-Calculus'];
      short_ru     := array['Экспоненты', 'Тригонометрия', 'Многочлены', 'Стереометрия', 'Нули функций', 'Начала анализа'];
      sec_v2_kinds := array['v2_potenzen_log', 'v2_pythagoras_trig', 'v2_quadratisch', 'v2_pythagoras_trig', 'v2_terme_binom', 'v2_lin_funktionen'];
      sec_tuts     := array['t9', 't8', 't4', 't5', 't4', 't3'];

    elsif c.grade_level = '10. Klasse' and c.school_type = 'Realschule' and c.branch = 'Zweig I' then
      v_tier       := 'middle';
      sec_de       := array[
        'Trigonometrie & Sinussatz',
        'Exponential- & Logarithmusfunktionen',
        'Parabeln & Schnittpunkte',
        'Raumgeometrie & Pyramide',
        'Abschlussprüfung: Terme & Gleichungen',
        'Abschlussprüfung: Geraden & Tangenten'
      ];
      sec_en       := array[
        'Trigonometry & Law of Sines',
        'Exponential & Logarithmic Functions',
        'Parabolas & Intersections',
        '3D Geometry & Pyramids',
        'Final Exam: Expressions & Equations',
        'Final Exam: Lines & Tangents'
      ];
      sec_ru       := array[
        'Тригонометрия и теорема синусов',
        'Показательные и логарифмические функции',
        'Параболы и точки пересечения',
        'Стереометрия и пирамида',
        'Экзамен: Выражения и уравнения',
        'Экзамен: Прямые и касательные'
      ];
      short_de     := array['Trigonometrie', 'Logarithmen', 'Parabeln', 'Raumgeometrie', 'AP: Algebra', 'AP: Funktionen'];
      short_en     := array['Trigonometry', 'Logarithms', 'Parabolas', '3D Solids', 'Exam Algebra', 'Exam Lines'];
      short_ru     := array['Тригонометрия', 'Логарифмы', 'Параболы', 'Стереометрия', 'Алгебра', 'Функции'];
      sec_v2_kinds := array['v2_pythagoras_trig', 'v2_potenzen_log', 'v2_quadratisch', 'v2_pythagoras_trig', 'v2_terme_binom', 'v2_lin_funktionen'];
      sec_tuts     := array['t8', 't9', 't6', 't5', 't4', 't3'];

    elsif c.grade_level = '10. Klasse' then
      v_tier       := 'middle';
      sec_de       := array[
        'Parabeln & Abschlussprüfung',
        'Trigonometrie am Dreieck',
        'Kegel, Pyramide & Kugel',
        'Daten & Wahrscheinlichkeit',
        'Wachstum, Zinseszins & Logarithmen',
        'MSA/AP: Algebra & Fehlerfallen-Mix'
      ];
      sec_en       := array[
        'Parabolas & Final Exam',
        'Triangle Trigonometry',
        'Cones, Pyramids & Spheres',
        'Data & Probability',
        'Growth, Compound Interest & Logs',
        'Final Exam: Algebra & Trap Review'
      ];
      sec_ru       := array[
        'Параболы и выпускной экзамен',
        'Тригонометрия в треугольнике',
        'Конус, пирамида и шар',
        'Данные и вероятность',
        'Рост, сложные проценты и логарифмы',
        'Экзамен: Алгебра и разбор ловушек'
      ];
      short_de     := array['Parabeln', 'Trigonometrie', 'Körper', 'Stochastik', 'Wachstum', 'AP: Mix'];
      short_en     := array['Parabolas', 'Trigonometry', 'Solids', 'Probability', 'Growth', 'Exam Mix'];
      short_ru     := array['Параболы', 'Тригонометрия', 'Тела', 'Вероятность', 'Рост', 'Ловушки'];
      sec_v2_kinds := array['v2_quadratisch', 'v2_pythagoras_trig', 'v2_pythagoras_trig', 'v2_potenzen_log', 'v2_potenzen_log', 'v2_terme_binom'];
      sec_tuts     := array['t6', 't8', 't5', 't12', 't9', 't4'];

    elsif c.grade_level in ('11. Klasse (Q11)', '11. Klasse (FOS/BOS)') then
      v_tier       := 'upper';
      sec_de       := array[
        'Polynomfunktionen & Globalverhalten',
        'Differentialrechnung & Tangenten',
        'Kurvendiskussion & Extrema',
        'Analytische Geometrie & Vektoren',
        'Stammfunktionen & Integral-Einstieg',
        'Bedingte Wahrscheinlichkeit & Stochastik'
      ];
      sec_en       := array[
        'Polynomials & End Behavior',
        'Derivatives & Tangents',
        'Curve Sketching & Extrema',
        'Analytic Geometry & Vectors',
        'Antiderivatives & Intro to Integrals',
        'Conditional Probability & Combinatorics'
      ];
      sec_ru       := array[
        'Полиномиальные функции',
        'Производная и касательные',
        'Исследование функций и экстремумы',
        'Аналитическая геометрия и векторы',
        'Первообразные и введение в интегралы',
        'Условная вероятность и комбинаторика'
      ];
      short_de     := array['Funktionen', 'Ableitung', 'Extrema', 'Vektoren', 'Integrale', 'Stochastik'];
      short_en     := array['Polynomials', 'Derivatives', 'Extrema', 'Vectors', 'Integrals', 'Probability'];
      short_ru     := array['Функции', 'Производная', 'Экстремумы', 'Векторы', 'Интегралы', 'Вероятность'];
      sec_v2_kinds := array['v2_funktionen_abi', 'v2_differential', 'v2_differential', 'v2_vektoren_geo', 'v2_integral', 'v2_stochastik_abi'];
      sec_tuts     := array['t4', 't10', 't10', 't8', 't11', 't12'];

    else
      -- Q12 Abitur, FOS/BOS 12 Fachabi, FOS/BOS 13 Abitur, and default courses
      v_tier       := 'upper';
      sec_de       := array[
        'Differentialrechnung & e-Funktion',
        'Integralrechnung & Flächen',
        'Analytische Geometrie & Ebenen',
        'Stochastik & Binomialverteilung',
        'Gebrochen-rationale & e-Funktionen',
        'Abitur-Generalprobe: Analysis & Fallen'
      ];
      sec_en       := array[
        'Differentiation & Exponential Calculus',
        'Integrals & Areas',
        'Analytic Geometry & Planes',
        'Probability & Binomial Distribution',
        'Rational & Exponential Functions',
        'Final Exam Mock: Calculus & Traps'
      ];
      sec_ru       := array[
        'Дифференциальное исчисление и e^x',
        'Интегралы и площади',
        'Аналитическая геометрия и плоскости',
        'Биномиальное распределение',
        'Дробно-рациональные и экспоненциальные функции',
        'Пробный экзамен: Анализ и ловушки'
      ];
      short_de     := array['Analysis', 'Integral', 'Geometrie', 'Stochastik', 'Funktionsklassen', 'Abi-Training'];
      short_en     := array['Calculus', 'Integrals', '3D Geometry', 'Probability', 'Function Classes', 'Exam Mock'];
      short_ru     := array['Анализ', 'Интегралы', 'Геометрия', 'Вероятность', 'Классы функций', 'Пробный экзамен'];
      sec_v2_kinds := array['v2_differential', 'v2_integral', 'v2_vektoren_geo', 'v2_stochastik_abi', 'v2_funktionen_abi', 'v2_differential'];
      sec_tuts     := array['t10', 't11', 't8', 't12', 't9', 't10'];
    end if;

    -- ========================================================================
    -- PART A: Existing Sections 1..4
    --   • Preserve existing l1..l5 (update sort_order only)
    --   • Preserve existing l6 questions & progress (update sort_order,
    --     demote node_type to 'lesson', relabel away from Bonus)
    --   • Upsert new l7 (Common Traps & Decoys, 75 XP) and l8 (Mastery
    --     Challenge bonus, 100 XP)
    -- ========================================================================
    for sec_idx in 1..4 loop
      cur_de    := sec_de[sec_idx];
      cur_en    := sec_en[sec_idx];
      cur_ru    := sec_ru[sec_idx];
      cur_sh_de := short_de[sec_idx];
      cur_sh_en := short_en[sec_idx];
      cur_sh_ru := short_ru[sec_idx];
      cur_kind  := sec_v2_kinds[sec_idx];
      cur_tut   := sec_tuts[sec_idx];

      -- Update sort_order for existing l1..l5 (pg_safeupdate safe: WHERE id = ...)
      for les_idx in 1..5 loop
        les_id       := format('%s-s%s-l%s', c.id, sec_idx, les_idx);
        global_order := (sec_idx - 1) * 8 + les_idx;

        update public.lessons
        set sort_order = global_order
        where id = les_id;
      end loop;

      -- Update existing l6: sort_order + demote from bonus to regular lesson
      les_id       := format('%s-s%s-l6', c.id, sec_idx);
      global_order := (sec_idx - 1) * 8 + 6;

      update public.lessons
      set
        sort_order       = global_order,
        node_type        = 'lesson',
        duration_minutes = 4,
        xp_reward        = 50 + (sec_idx * 5),
        unit_label       = 'Lektion 06',
        title            = format('%s · Vertiefungs-Check', cur_sh_de),
        translations     = case
          when coalesce(translations, '{}'::jsonb) ? 'en'
           and coalesce(translations, '{}'::jsonb) ? 'ru' then
            jsonb_set(
              jsonb_set(
                jsonb_set(
                  jsonb_set(
                    translations,
                    '{en,unit_label}', to_jsonb('Lesson 06'::text), true
                  ),
                  '{en,title}', to_jsonb(format('%s · Review Check', cur_sh_en)), true
                ),
                '{ru,unit_label}', to_jsonb('Урок 06'::text), true
              ),
              '{ru,title}', to_jsonb(format('%s · Закрепление', cur_sh_ru)), true
            )
          when coalesce(translations, '{}'::jsonb) ? 'en' then
            jsonb_set(
              jsonb_set(
                translations,
                '{en,unit_label}', to_jsonb('Lesson 06'::text), true
              ),
              '{en,title}', to_jsonb(format('%s · Review Check', cur_sh_en)), true
            )
          when coalesce(translations, '{}'::jsonb) ? 'ru' then
            jsonb_set(
              jsonb_set(
                translations,
                '{ru,unit_label}', to_jsonb('Урок 06'::text), true
              ),
              '{ru,title}', to_jsonb(format('%s · Закрепление', cur_sh_ru)), true
            )
          else coalesce(translations, '{}'::jsonb)
        end
      where id = les_id;

      -- Insert/upsert new l7 (Common Traps & Decoys) & l8 (Mastery Challenge bonus)
      for les_idx in 7..8 loop
        les_id       := format('%s-s%s-l%s', c.id, sec_idx, les_idx);
        global_order := (sec_idx - 1) * 8 + les_idx;
        seed_val     := (abs(hashtext(les_id)::bigint) % 97 + 1)::int;
        les_num      := ((les_idx + sec_idx - 2) % 6) + 1;

        if v_tier = 'lower' then
          qs_de := public._gen_v2_lower(cur_kind, les_num, seed_val, 'de');
          qs_en := public._gen_v2_lower(cur_kind, les_num, seed_val, 'en');
          qs_ru := public._gen_v2_lower(cur_kind, les_num, seed_val, 'ru');
        elsif v_tier = 'middle' then
          qs_de := public._gen_v2_middle(cur_kind, les_num, seed_val, 'de');
          qs_en := public._gen_v2_middle(cur_kind, les_num, seed_val, 'en');
          qs_ru := public._gen_v2_middle(cur_kind, les_num, seed_val, 'ru');
        else
          qs_de := public._gen_v2_upper(cur_kind, les_num, seed_val, 'de');
          qs_en := public._gen_v2_upper(cur_kind, les_num, seed_val, 'en');
          qs_ru := public._gen_v2_upper(cur_kind, les_num, seed_val, 'ru');
        end if;

        if les_idx = 7 then
          unit_de  := 'Lektion 07';
          unit_en  := 'Lesson 07';
          unit_ru  := 'Урок 07';
          title_de := format('%s · Fehlerfallen & Köderaufgaben', cur_sh_de);
          title_en := format('%s · Common Traps & Decoys', cur_sh_en);
          title_ru := format('%s · Ловушки и частые ошибки', cur_sh_ru);
          les_dur  := 5;
          les_xp   := 75;
          les_type := 'lesson';
        else
          unit_de  := 'Bonus';
          unit_en  := 'Bonus';
          unit_ru  := 'Бонус';
          title_de := format('%s · Meister-Challenge', cur_sh_de);
          title_en := format('%s · Mastery Challenge', cur_sh_en);
          title_ru := format('%s · Мастер-челлендж', cur_sh_ru);
          les_dur  := 6;
          les_xp   := 100;
          les_type := 'bonus';
        end if;

        sub_de := format('Abschnitt 0%s · %s', sec_idx, cur_de);
        sub_en := format('Section 0%s · %s', sec_idx, cur_en);
        sub_ru := format('Раздел 0%s · %s', sec_idx, cur_ru);

        tr_json := jsonb_build_object(
          'en', jsonb_build_object(
            'section_title', cur_en,
            'unit_label', unit_en,
            'title', title_en,
            'subtitle', sub_en,
            'questions', qs_en
          ),
          'ru', jsonb_build_object(
            'section_title', cur_ru,
            'unit_label', unit_ru,
            'title', title_ru,
            'subtitle', sub_ru,
            'questions', qs_ru
          )
        );

        insert into public.lessons (
          id, course_id, section_index, section_title, sort_order,
          unit_label, title, subtitle, duration_minutes, xp_reward,
          node_type, related_tutorial_id, curriculum_ref, questions, translations
        )
        values (
          les_id,
          c.id,
          sec_idx,
          cur_de,
          global_order,
          unit_de,
          title_de,
          sub_de,
          les_dur,
          les_xp,
          les_type,
          cur_tut,
          format('%s · A%s.L%s', coalesce(c.grade_level, 'Lehrplan'), sec_idx, les_idx),
          qs_de,
          tr_json
        )
        on conflict (id) do update set
          course_id = excluded.course_id,
          section_index = excluded.section_index,
          section_title = excluded.section_title,
          sort_order = excluded.sort_order,
          unit_label = excluded.unit_label,
          title = excluded.title,
          subtitle = excluded.subtitle,
          duration_minutes = excluded.duration_minutes,
          xp_reward = excluded.xp_reward,
          node_type = excluded.node_type,
          related_tutorial_id = excluded.related_tutorial_id,
          curriculum_ref = excluded.curriculum_ref,
          questions = excluded.questions,
          translations = excluded.translations;
      end loop;
    end loop;

    -- ========================================================================
    -- PART B: Brand-New Deep Curriculum Sections 5 & 6 (8 lessons each)
    -- ========================================================================
    for sec_idx in 5..6 loop
      cur_de    := sec_de[sec_idx];
      cur_en    := sec_en[sec_idx];
      cur_ru    := sec_ru[sec_idx];
      cur_sh_de := short_de[sec_idx];
      cur_sh_en := short_en[sec_idx];
      cur_sh_ru := short_ru[sec_idx];
      cur_kind  := sec_v2_kinds[sec_idx];
      cur_tut   := sec_tuts[sec_idx];

      for les_idx in 1..8 loop
        les_id       := format('%s-s%s-l%s', c.id, sec_idx, les_idx);
        global_order := (sec_idx - 1) * 8 + les_idx;
        seed_val     := (abs(hashtext(les_id)::bigint) % 97 + 1)::int;
        les_num      := ((les_idx + sec_idx - 2) % 6) + 1;

        if v_tier = 'lower' then
          qs_de := public._gen_v2_lower(cur_kind, les_num, seed_val, 'de');
          qs_en := public._gen_v2_lower(cur_kind, les_num, seed_val, 'en');
          qs_ru := public._gen_v2_lower(cur_kind, les_num, seed_val, 'ru');
        elsif v_tier = 'middle' then
          qs_de := public._gen_v2_middle(cur_kind, les_num, seed_val, 'de');
          qs_en := public._gen_v2_middle(cur_kind, les_num, seed_val, 'en');
          qs_ru := public._gen_v2_middle(cur_kind, les_num, seed_val, 'ru');
        else
          qs_de := public._gen_v2_upper(cur_kind, les_num, seed_val, 'de');
          qs_en := public._gen_v2_upper(cur_kind, les_num, seed_val, 'en');
          qs_ru := public._gen_v2_upper(cur_kind, les_num, seed_val, 'ru');
        end if;

        if les_idx = 8 then
          unit_de  := 'Bonus';
          unit_en  := 'Bonus';
          unit_ru  := 'Бонус';
          les_dur  := 6;
          les_xp   := 100;
          les_type := 'bonus';
        elsif les_idx = 7 then
          unit_de  := 'Lektion 07';
          unit_en  := 'Lesson 07';
          unit_ru  := 'Урок 07';
          les_dur  := 5;
          les_xp   := 75;
          les_type := 'lesson';
        else
          unit_de  := format('Lektion 0%s', les_idx);
          unit_en  := format('Lesson 0%s', les_idx);
          unit_ru  := format('Урок 0%s', les_idx);
          les_dur  := 4;
          les_xp   := case when sec_idx = 5 then 65 else 70 end;
          les_type := 'lesson';
        end if;

        title_de := format('%s · %s', cur_sh_de, les_suffix_de[les_idx]);
        title_en := format('%s · %s', cur_sh_en, les_suffix_en[les_idx]);
        title_ru := format('%s · %s', cur_sh_ru, les_suffix_ru[les_idx]);

        sub_de := format('Abschnitt 0%s · %s', sec_idx, cur_de);
        sub_en := format('Section 0%s · %s', sec_idx, cur_en);
        sub_ru := format('Раздел 0%s · %s', sec_idx, cur_ru);

        tr_json := jsonb_build_object(
          'en', jsonb_build_object(
            'section_title', cur_en,
            'unit_label', unit_en,
            'title', title_en,
            'subtitle', sub_en,
            'questions', qs_en
          ),
          'ru', jsonb_build_object(
            'section_title', cur_ru,
            'unit_label', unit_ru,
            'title', title_ru,
            'subtitle', sub_ru,
            'questions', qs_ru
          )
        );

        insert into public.lessons (
          id, course_id, section_index, section_title, sort_order,
          unit_label, title, subtitle, duration_minutes, xp_reward,
          node_type, related_tutorial_id, curriculum_ref, questions, translations
        )
        values (
          les_id,
          c.id,
          sec_idx,
          cur_de,
          global_order,
          unit_de,
          title_de,
          sub_de,
          les_dur,
          les_xp,
          les_type,
          cur_tut,
          format('%s · A%s.L%s', coalesce(c.grade_level, 'Lehrplan'), sec_idx, les_idx),
          qs_de,
          tr_json
        )
        on conflict (id) do update set
          course_id = excluded.course_id,
          section_index = excluded.section_index,
          section_title = excluded.section_title,
          sort_order = excluded.sort_order,
          unit_label = excluded.unit_label,
          title = excluded.title,
          subtitle = excluded.subtitle,
          duration_minutes = excluded.duration_minutes,
          xp_reward = excluded.xp_reward,
          node_type = excluded.node_type,
          related_tutorial_id = excluded.related_tutorial_id,
          curriculum_ref = excluded.curriculum_ref,
          questions = excluded.questions,
          translations = excluded.translations;
      end loop;
    end loop;
  end loop;
end $$;

-- Clean up temporary V2 curriculum generator functions after seeding
drop function if exists public._gen_v2_lower(text, int, int, text);
drop function if exists public._gen_v2_middle(text, int, int, text);
drop function if exists public._gen_v2_upper(text, int, int, text);
