-- ============================================================================
-- Graph.rs(a) — Expand Curriculum to 100+ Lessons per Course (120 for Grades 8 & 9)
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
--
-- Prerequisites:
--   Requires `public._gen_questions_group_a` and `public._gen_questions_group_b`
--   from `migration_multilingual_curriculum_2_generators_a.sql` and `_3_generators_b.sql`.
--
-- Expands EVERY curriculum course:
--   - Grades 5, 6, 7, 10, 11 (Q11/FOS), 12 (Q12/Fachabi), 13 (Abitur):
--       10 sections x 10 lessons = 100 lessons per course
--   - Grades 8 & 9 (all tracks — special focus):
--       12 sections x 10 lessons = 120 lessons per course
-- Preserves all existing lesson IDs (`-sX-lY`) and `user_lesson_progress`.
-- ============================================================================

create or replace function public._seed_curriculum_course_100(p_course_id text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  c record;
  sec_idx int;
  les_idx int;
  max_sec int;
  global_order int := 1;
  inserted_count int := 0;

  sec_de text[];
  sec_en text[];
  sec_ru text[];
  short_de text[];
  short_en text[];
  short_ru text[];
  sec_kinds text[];
  sec_tuts text[];

  les_suffix_de text[] := array[
    'Einstieg & Grundlagen',
    'Regeln verstehen',
    'Erste Übungen',
    'Regeln sicher anwenden',
    'Typische Aufgaben',
    'Fehler vermeiden',
    'Gemischtes Training',
    'Vertiefung & Transfer',
    'Klassenarbeits-Training',
    'Abschnitts-Bonus'
  ];
  les_suffix_en text[] := array[
    'Intro & Basics',
    'Understanding Rules',
    'First Practice',
    'Applying Rules',
    'Classic Tasks',
    'Avoiding Mistakes',
    'Mixed Practice',
    'Deepening & Transfer',
    'Exam Practice',
    'Section Bonus'
  ];
  les_suffix_ru text[] := array[
    'Введение и основы',
    'Понимание правил',
    'Первая практика',
    'Применение правил',
    'Типовые задания',
    'Работа над ошибками',
    'Смешанный тренинг',
    'Углубление и практика',
    'Подготовка к контрольной',
    'Бонус раздела'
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
  select id, title, school_type, branch, grade_level, sort_order
    into c
    from public.courses
   where id = p_course_id;

  if not found then
    return 0;
  end if;

  if c.grade_level = '5. Klasse' then
    sec_de := array[
      'Natürliche Zahlen & Stellenwert',
      'Schriftlich addieren & subtrahieren',
      'Multiplikation & Division',
      'Rechengesetze & Klammern',
      'Größen, Geld & Zeit',
      'Längen, Gewichte & Maßstab',
      'Geometrische Grundbegriffe',
      'Umfang von Rechteck & Quadrat',
      'Flächeninhalt & Flächenmaße',
      'Brüche entdecken & vergleichen'
    ];
    sec_en := array[
      'Natural Numbers & Place Value',
      'Written Addition & Subtraction',
      'Multiplication & Division',
      'Arithmetic Laws & Brackets',
      'Units, Money & Time',
      'Length, Mass & Scales',
      'Basic Geometry Concepts',
      'Perimeter of Rectangles & Squares',
      'Area & Square Units',
      'Discovering & Comparing Fractions'
    ];
    sec_ru := array[
      'Натуральные числа и разряды',
      'Письменное сложение и вычитание',
      'Умножение и деление',
      'Законы арифметики и скобки',
      'Величины, деньги и время',
      'Длина, масса и масштаб',
      'Основы геометрии',
      'Периметр прямоугольника и квадрата',
      'Площадь и единицы площади',
      'Знакомство с дробями'
    ];
    short_de  := array['Zahlen', 'Add/Sub', 'Mult/Div', 'Gesetze', 'Größen', 'Maßstab', 'Geometrie', 'Umfang', 'Flächen', 'Brüche'];
    short_en  := array['Numbers', 'Add/Sub', 'Mult/Div', 'Laws', 'Units', 'Scales', 'Geometry', 'Perimeter', 'Area', 'Fractions'];
    short_ru  := array['Числа', 'Сложение', 'Умножение', 'Законы', 'Величины', 'Масштаб', 'Геометрия', 'Периметр', 'Площадь', 'Дроби'];
    sec_kinds := array['grundrechnen', 'grundrechnen', 'grundrechnen', 'grundrechnen', 'grundrechnen', 'grundrechnen', 'flaechen_koerper', 'flaechen_koerper', 'flaechen_koerper', 'brueche'];
    sec_tuts  := array['t1', 't1', 't1', 't1', 't1', 't1', 't5', 't5', 't5', 't1'];

  elsif c.grade_level = '6. Klasse' then
    sec_de := array[
      'Brüche erweitern, kürzen & ordnen',
      'Brüche addieren & subtrahieren',
      'Brüche multiplizieren & dividieren',
      'Dezimalzahlen & Runden',
      'Rechnen mit Dezimalzahlen',
      'Rationale Zahlen & Zahlengerade',
      'Prozentrechnung-Einstieg',
      'Winkel messen & zeichnen',
      'Flächeninhalt von Dreieck & Parallelogramm',
      'Volumen & Oberfläche von Quadern'
    ];
    sec_en := array[
      'Expanding, Simplifying & Ordering Fractions',
      'Adding & Subtracting Fractions',
      'Multiplying & Dividing Fractions',
      'Decimals & Rounding',
      'Arithmetic with Decimals',
      'Rational Numbers & Number Line',
      'Introduction to Percentages',
      'Measuring & Drawing Angles',
      'Area of Triangles & Parallelograms',
      'Volume & Surface Area of Cuboids'
    ];
    sec_ru := array[
      'Сокращение и сравнение дробей',
      'Сложение и вычитание дробей',
      'Умножение и деление дробей',
      'Десятичные дроби и округление',
      'Действия с десятичными дробями',
      'Рациональные числа и координатная ось',
      'Основы процентов',
      'Измерение и построение углов',
      'Площадь треугольника и параллелограмма',
      'Объём и поверхность параллелепипеда'
    ];
    short_de  := array['Brüche I', 'Brüche +/-', 'Brüche ·/:', 'Dezimal', 'Dezimal-Mix', 'Rational', 'Prozent', 'Winkel', 'Flächen', 'Quader'];
    short_en  := array['Fractions I', 'Fractions +/-', 'Fractions ·/:', 'Decimals', 'Decimal Mix', 'Rationals', 'Percentages', 'Angles', 'Area', 'Cuboids'];
    short_ru  := array['Дроби I', 'Дроби +/-', 'Дроби ·/:', 'Десятичные', 'Микс', 'Рацион.', 'Проценты', 'Углы', 'Площади', 'Объёмы'];
    sec_kinds := array['brueche', 'brueche', 'brueche', 'brueche', 'brueche', 'grundrechnen', 'prozent_zins', 'geometrie', 'flaechen_koerper', 'flaechen_koerper'];
    sec_tuts  := array['t1', 't1', 't1', 't1', 't1', 't1', 't1', 't5', 't5', 't5'];

  elsif c.grade_level = '7. Klasse' and c.school_type = 'Gymnasium' then
    sec_de := array[
      'Terme aufstellen & zusammenfassen',
      'Klammern auflösen & ausmultiplizieren',
      'Lineare Gleichungen lösen',
      'Gleichungen mit Klammern & Brüchen',
      'Prozentrechnung & Rabatte',
      'Zinsrechnung im Alltag',
      'Winkel an Geradenkreuzungen',
      'Winkelsumme & Dreieckstypen',
      'Kongruenzsätze & Konstruktionen',
      'Daten, Mittelwert & Diagramme'
    ];
    sec_en := array[
      'Building & Simplifying Expressions',
      'Expanding & Removing Brackets',
      'Solving Linear Equations',
      'Equations with Brackets & Fractions',
      'Percentages & Discounts',
      'Everyday Interest Calculations',
      'Angles at Intersecting Lines',
      'Angle Sum & Triangle Types',
      'Congruence & Constructions',
      'Data, Averages & Charts'
    ];
    sec_ru := array[
      'Составление и упрощение выражений',
      'Раскрытие скобок',
      'Решение линейных уравнений',
      'Уравнения со скобками и дробями',
      'Проценты и скидки',
      'Простые проценты в жизни',
      'Углы при пересечении прямых',
      'Сумма углов и виды треугольников',
      'Признаки равенства треугольников',
      'Данные, среднее и диаграммы'
    ];
    short_de  := array['Terme', 'Klammern', 'Gleichungen', 'Gleichungen II', 'Prozent', 'Zinsen', 'Winkel', 'Dreiecke', 'Kongruenz', 'Daten'];
    short_en  := array['Terms', 'Brackets', 'Equations', 'Equations II', 'Percent', 'Interest', 'Angles', 'Triangles', 'Congruence', 'Data'];
    short_ru  := array['Выражения', 'Скобки', 'Уравнения', 'Уравнения II', 'Проценты', 'Ставки', 'Углы', 'Треугольники', 'Равенство', 'Данные'];
    sec_kinds := array['terme', 'terme', 'gleichungen', 'gleichungen', 'prozent_zins', 'prozent_zins', 'geometrie', 'geometrie', 'geometrie', 'stochastik'];
    sec_tuts  := array['t1', 't1', 't2', 't2', 't1', 't1', 't5', 't5', 't5', 't12'];

  elsif c.grade_level = '7. Klasse' then
    sec_de := array[
      'Rationale Zahlen sicher rechnen',
      'Bruch- & Dezimalmix',
      'Direkte & indirekte Proportionalität',
      'Dreisatz & Prozentrechnung',
      'Rabatt, Skonto & Mehrwertsteuer',
      'Terme & Klammerregeln',
      'Einfache Gleichungen lösen',
      'Textaufgaben als Gleichung',
      'Winkel & Dreiecksgeometrie',
      'Umfang, Flächen & Prismen-Start'
    ];
    sec_en := array[
      'Arithmetic with Rational Numbers',
      'Fractions & Decimals Mix',
      'Direct & Inverse Proportions',
      'Rule of Three & Percentages',
      'Discounts & Tax Calculations',
      'Expressions & Bracket Rules',
      'Solving Simple Equations',
      'Word Problems as Equations',
      'Angles & Triangle Geometry',
      'Perimeter, Area & Intro to Prisms'
    ];
    sec_ru := array[
      'Действия с рациональными числами',
      'Дроби и десятичные числа',
      'Прямая и обратная пропорциональность',
      'Пропорции и проценты',
      'Скидки и налоги',
      'Выражения и скобки',
      'Решение простых уравнений',
      'Текстовые задачи через уравнения',
      'Углы и геометрия треугольника',
      'Периметр, площади и призмы'
    ];
    short_de  := array['Rational', 'Brüche', 'Proportional', 'Prozent', 'Rabatte', 'Terme', 'Gleichungen', 'Sachaufgaben', 'Dreiecke', 'Flächen'];
    short_en  := array['Rationals', 'Fractions', 'Proportions', 'Percent', 'Discounts', 'Terms', 'Equations', 'Word Probs', 'Triangles', 'Area'];
    short_ru  := array['Рацион.', 'Дроби', 'Пропорции', 'Проценты', 'Скидки', 'Выражения', 'Уравнения', 'Задачи', 'Треугольники', 'Площади'];
    sec_kinds := array['brueche', 'brueche', 'prozent_zins', 'prozent_zins', 'prozent_zins', 'terme', 'gleichungen', 'gleichungen', 'geometrie', 'flaechen_koerper'];
    sec_tuts  := array['t1', 't1', 't3', 't1', 't1', 't1', 't2', 't2', 't5', 't5'];

  -- ==========================================================================
  -- 8. KLASSE — FOKUS (12 Abschnitte x 10 Lektionen = 120 Lektionen pro Kurs!)
  -- ==========================================================================
  elsif c.grade_level = '8. Klasse' and c.school_type = 'Realschule' and c.branch = 'Zweig I' then
    sec_de := array[
      'Summenterme & Klammern auflösen',
      'Produkte von Summen ausmultiplizieren',
      '1. & 2. Binomische Formel',
      '3. Binomische Formel & Faktorisieren',
      'Extremwerte quadratischer Terme',
      'Quadratische Ergänzung meistern',
      'Lineare Gleichungen & Ungleichungen',
      'Lineare Funktionen & Steigung',
      'Geradengleichung & Nullstellen',
      'Dreiecke, Höhen & Flächeninhalt',
      'Parallelogramm, Trapez & Drachenviereck',
      'Laplace-Wahrscheinlichkeit & Baumdiagramme'
    ];
    sec_en := array[
      'Sum Terms & Removing Brackets',
      'Expanding Products of Sums',
      '1st & 2nd Binomial Formulas',
      '3rd Binomial Formula & Factoring',
      'Extrema of Quadratic Terms',
      'Mastering Completing the Square',
      'Linear Equations & Inequalities',
      'Linear Functions & Slope',
      'Line Equations & Roots',
      'Triangles, Altitudes & Area',
      'Parallelogram, Trapezoid & Kite',
      'Laplace Probability & Tree Diagrams'
    ];
    sec_ru := array[
      'Суммы и раскрытие скобок',
      'Умножение многочленов',
      '1-я и 2-я формулы квадрата',
      'Разность квадратов и разложение',
      'Экстремумы квадратных выражений',
      'Выделение полного квадрата',
      'Линейные уравнения и неравенства',
      'Линейные функции и наклон',
      'Уравнение прямой и нули',
      'Треугольники, высоты и площадь',
      'Параллелограмм, трапеция и ромб',
      'Вероятность Лапласа и деревья'
    ];
    short_de  := array['Terme', 'Ausmult.', 'Binom 1/2', 'Binom 3', 'Extremwerte', 'Quad. Erg.', 'Ungleichung', 'Funktionen', 'Geraden', 'Dreiecke', 'Vierecke', 'Stochastik'];
    short_en  := array['Terms', 'Expanding', 'Binomial 1/2', 'Binomial 3', 'Extrema', 'Compl. Sq.', 'Inequalities', 'Functions', 'Lines', 'Triangles', 'Quads', 'Probability'];
    short_ru  := array['Выражения', 'Раскрытие', 'Бином 1/2', 'Бином 3', 'Экстремумы', 'Квадрат', 'Неравенства', 'Функции', 'Прямые', 'Треуг.', 'Четырехуг.', 'Вероятность'];
    sec_kinds := array['terme', 'terme', 'terme', 'terme', 'quadratik', 'quadratik', 'gleichungen', 'funktionen', 'funktionen', 'flaechen_koerper', 'flaechen_koerper', 'stochastik'];
    sec_tuts  := array['t1', 't1', 't4', 't4', 't6', 't6', 't2', 't3', 't3', 't5', 't5', 't12'];

  elsif c.grade_level = '8. Klasse' and c.school_type = 'Realschule' then
    sec_de := array[
      'Terme ordnen & zusammenfassen',
      'Klammern & Ausmultiplizieren',
      'Binomische Formeln Basics',
      'Lineare Gleichungen lösen',
      'Ungleichungen & Lösungsmenge',
      'Prozent- & Zinsrechnung vertieft',
      'Lineare Zuordnungen & Funktionen',
      'Dreiecke & Parallelogramme',
      'Trapez, Raute & Drachenviereck',
      'Kreisumfang & Kreisfläche',
      'Gerade Prismen & Volumen',
      'Zufallsexperimente & Wahrscheinlichkeit'
    ];
    sec_en := array[
      'Ordering & Simplifying Terms',
      'Brackets & Expanding',
      'Binomial Formulas Basics',
      'Solving Linear Equations',
      'Inequalities & Solution Sets',
      'Percentages & Interest in Depth',
      'Linear Relations & Functions',
      'Triangles & Parallelograms',
      'Trapezoid, Rhombus & Kite',
      'Circle Circumference & Area',
      'Right Prisms & Volume',
      'Random Experiments & Probability'
    ];
    sec_ru := array[
      'Упорядочивание и упрощение выражений',
      'Скобки и раскрытие',
      'Основы формул сокращённого умножения',
      'Решение линейных уравнений',
      'Неравенства и множества решений',
      'Проценты и сложные задачи',
      'Линейные зависимости и функции',
      'Треугольники и параллелограммы',
      'Трапеция, ромб и дельтоид',
      'Длина окружности и площадь круга',
      'Прямые призмы и объём',
      'Случайные опыты и вероятность'
    ];
    short_de  := array['Terme', 'Klammern', 'Binome', 'Gleichungen', 'Ungleichung', 'Zinsen', 'Funktionen', 'Dreiecke', 'Trapez', 'Kreis', 'Prismen', 'Stochastik'];
    short_en  := array['Terms', 'Brackets', 'Binomials', 'Equations', 'Inequalities', 'Interest', 'Functions', 'Triangles', 'Trapezoid', 'Circles', 'Prisms', 'Probability'];
    short_ru  := array['Выражения', 'Скобки', 'Биномы', 'Уравнения', 'Неравенства', 'Проценты', 'Функции', 'Треуг.', 'Трапеция', 'Круг', 'Призмы', 'Вероятность'];
    sec_kinds := array['terme', 'terme', 'terme', 'gleichungen', 'gleichungen', 'prozent_zins', 'funktionen', 'flaechen_koerper', 'flaechen_koerper', 'flaechen_koerper', 'flaechen_koerper', 'stochastik'];
    sec_tuts  := array['t1', 't1', 't4', 't2', 't2', 't1', 't3', 't5', 't5', 't5', 't5', 't12'];

  elsif c.grade_level = '8. Klasse' and c.school_type = 'Mittelschule' then
    sec_de := array[
      'Prozentrechnung sicher anwenden',
      'Zinsrechnung & Jahreszins',
      'Terme mit Variablen vereinfachen',
      'Gleichungen & Formeln umstellen',
      'Textaufgaben mit Gleichungen',
      'Proportionale Zuordnungen',
      'Lineare Funktionen im Alltag',
      'Dreiecke & Vierecke berechnen',
      'Kreisumfang & Kreisfläche',
      'Prismen: Oberfläche & Volumen',
      'Zylinder: Mantelfläche & Volumen',
      'Daten, Häufigkeiten & Wahrscheinlichkeit'
    ];
    sec_en := array[
      'Applying Percentages Confidently',
      'Interest & Annual Rates',
      'Simplifying Variable Expressions',
      'Equations & Rearranging Formulas',
      'Equation Word Problems',
      'Proportional Relations',
      'Linear Functions in Daily Life',
      'Triangles & Quadrilaterals',
      'Circle Circumference & Area',
      'Prisms: Surface & Volume',
      'Cylinders: Lateral Area & Volume',
      'Data, Frequencies & Probability'
    ];
    sec_ru := array[
      'Уверенное применение процентов',
      'Процентные ставки и годовые',
      'Упрощение буквенных выражений',
      'Уравнения и преобразование формул',
      'Текстовые задачи на уравнения',
      'Пропорциональные зависимости',
      'Линейные функции в жизни',
      'Треугольники и четырёхугольники',
      'Окружность и площадь круга',
      'Призмы: поверхность и объём',
      'Цилиндр: боковая поверхность и объём',
      'Данные, частоты и вероятность'
    ];
    short_de  := array['Prozent', 'Zinsen', 'Terme', 'Formeln', 'Sachaufgaben', 'Proportional', 'Funktionen', 'Vierecke', 'Kreis', 'Prismen', 'Zylinder', 'Daten'];
    short_en  := array['Percent', 'Interest', 'Terms', 'Formulas', 'Word Probs', 'Proportions', 'Functions', 'Quads', 'Circles', 'Prisms', 'Cylinders', 'Data'];
    short_ru  := array['Проценты', 'Ставки', 'Выражения', 'Формулы', 'Задачи', 'Пропорции', 'Функции', 'Четырехуг.', 'Круг', 'Призмы', 'Цилиндр', 'Данные'];
    sec_kinds := array['prozent_zins', 'prozent_zins', 'terme', 'gleichungen', 'gleichungen', 'prozent_zins', 'funktionen', 'flaechen_koerper', 'flaechen_koerper', 'flaechen_koerper', 'flaechen_koerper', 'stochastik'];
    sec_tuts  := array['t1', 't1', 't1', 't2', 't2', 't3', 't3', 't5', 't5', 't5', 't5', 't12'];

  elsif c.grade_level = '8. Klasse' then
    -- Gymnasium 8
    sec_de := array[
      'Funktionen & Graphen verstehen',
      'Lineare Funktionen & Steigung',
      'Geradengleichungen & Schnittpunkte',
      'Lineare Gleichungssysteme (LGS)',
      'LGS-Verfahren & Sachaufgaben',
      'Ungleichungen & Intervalle',
      'Bruchterme & Definitionsmenge',
      'Bruchgleichungen lösen',
      'Binomische Formeln & Faktorisieren',
      'Zufall & Laplace-Wahrscheinlichkeit',
      'Mehrstufige Zufallsexperimente',
      'Strahlensätze & Ähnlichkeit-Start'
    ];
    sec_en := array[
      'Understanding Functions & Graphs',
      'Linear Functions & Slope',
      'Line Equations & Intersections',
      'Systems of Linear Equations',
      'Solving Systems & Applications',
      'Inequalities & Intervals',
      'Rational Terms & Domains',
      'Solving Rational Equations',
      'Binomial Formulas & Factoring',
      'Probability & Laplace Rules',
      'Multi-Stage Random Experiments',
      'Intercept Theorem & Similarity'
    ];
    sec_ru := array[
      'Функции и графики',
      'Линейные функции и наклон',
      'Уравнения прямых и пересечения',
      'Системы линейных уравнений',
      'Методы решения систем и задачи',
      'Неравенства и интервалы',
      'Дробные выражения и ОДЗ',
      'Дробно-рациональные уравнения',
      'Биномы и разложение на множители',
      'Вероятность и правило Лапласа',
      'Многошаговые случайные опыты',
      'Теорема Фалеса и подобие'
    ];
    short_de  := array['Graphen', 'Linear', 'Geraden', 'LGS', 'LGS-Mix', 'Ungleichung', 'Bruchterme', 'Bruchgl.', 'Binome', 'Laplace', 'Bäume', 'Ähnlichkeit'];
    short_en  := array['Graphs', 'Linear', 'Lines', 'Systems', 'Systems Mix', 'Inequalities', 'Rat. Terms', 'Rat. Eq.', 'Binomials', 'Laplace', 'Trees', 'Similarity'];
    short_ru  := array['Графики', 'Линейные', 'Прямые', 'Системы', 'Задачи', 'Неравенства', 'Дроби', 'Уравнения', 'Биномы', 'Лаплас', 'Деревья', 'Подобие'];
    sec_kinds := array['funktionen', 'funktionen', 'funktionen', 'gleichungen', 'gleichungen', 'gleichungen', 'terme', 'gleichungen', 'terme', 'stochastik', 'stochastik', 'geometrie'];
    sec_tuts  := array['t3', 't3', 't3', 't2', 't2', 't2', 't4', 't4', 't4', 't12', 't12', 't8'];

  -- ==========================================================================
  -- 9. KLASSE — FOKUS (12 Abschnitte x 10 Lektionen = 120 Lektionen pro Kurs!)
  -- ==========================================================================
  elsif c.grade_level = '9. Klasse' and c.school_type = 'Mittelschule' and c.branch = 'Regelklasse' then
    sec_de := array[
      'Quali: Grundrechnen & Brüche',
      'Quali: Prozent & Rabatt',
      'Quali: Zinsrechnung & Wachstum',
      'Quali: Gleichungen lösen',
      'Quali: Formeln umstellen',
      'Quali: Sachaufgaben & Dreisatz',
      'Quali: Umfang & Flächeninhalt',
      'Quali: Satz des Pythagoras',
      'Quali: Kreis & Kreisteile',
      'Quali: Prisma & Zylinder',
      'Quali: Pyramide, Kegel & Volumen',
      'Quali: Daten, Diagramme & Wahrscheinlichkeit'
    ];
    sec_en := array[
      'Final Prep: Arithmetic & Fractions',
      'Final Prep: Percentages & Discounts',
      'Final Prep: Interest & Growth',
      'Final Prep: Solving Equations',
      'Final Prep: Rearranging Formulas',
      'Final Prep: Word Problems & Proportions',
      'Final Prep: Perimeter & Area',
      'Final Prep: Pythagorean Theorem',
      'Final Prep: Circles & Sectors',
      'Final Prep: Prisms & Cylinders',
      'Final Prep: Pyramids, Cones & Volume',
      'Final Prep: Data, Charts & Probability'
    ];
    sec_ru := array[
      'Экзамен: Арифметика и дроби',
      'Экзамен: Проценты и скидки',
      'Экзамен: Ставки и рост',
      'Экзамен: Решение уравнений',
      'Экзамен: Преобразование формул',
      'Экзамен: Текстовые задачи',
      'Экзамен: Периметр и площадь',
      'Экзамен: Теорема Пифагора',
      'Экзамен: Круг и его части',
      'Экзамен: Призма и цилиндр',
      'Экзамен: Пирамида, конус и объём',
      'Экзамен: Данные и вероятность'
    ];
    short_de  := array['Brüche', 'Prozent', 'Zinsen', 'Gleichungen', 'Formeln', 'Sachaufgaben', 'Flächen', 'Pythagoras', 'Kreis', 'Zylinder', 'Körper', 'Stochastik'];
    short_en  := array['Fractions', 'Percent', 'Interest', 'Equations', 'Formulas', 'Word Probs', 'Area', 'Pythagoras', 'Circles', 'Cylinders', 'Solids', 'Data'];
    short_ru  := array['Дроби', 'Проценты', 'Ставки', 'Уравнения', 'Формулы', 'Задачи', 'Площади', 'Пифагор', 'Круг', 'Цилиндр', 'Тела', 'Данные'];
    sec_kinds := array['brueche', 'prozent_zins', 'prozent_zins', 'gleichungen', 'gleichungen', 'prozent_zins', 'flaechen_koerper', 'geometrie', 'flaechen_koerper', 'flaechen_koerper', 'flaechen_koerper', 'stochastik'];
    sec_tuts  := array['t1', 't1', 't1', 't2', 't2', 't3', 't5', 't8', 't5', 't5', 't5', 't12'];

  elsif c.grade_level = '9. Klasse' and c.school_type in ('Realschule', 'Mittelschule') and c.branch in ('Zweig II/III', 'M-Zug') then
    sec_de := array[
      'Lineare Funktionen vertieft',
      'Geradengleichung & Nullstellen',
      'Lineare Gleichungssysteme (LGS)',
      'LGS-Textaufgaben meistern',
      'Reelle Zahlen & Quadratwurzeln',
      'Satz des Pythagoras',
      'Pythagoras in Figuren & Körpern',
      'Ähnlichkeit & zentrische Streckung',
      'Kreis, Kreissektor & Bogenlänge',
      'Zylinder: Oberfläche & Volumen',
      'Quadratische Gleichungen-Start',
      'Parabeln & Scheitelpunkt-Einstieg'
    ];
    sec_en := array[
      'Linear Functions in Depth',
      'Line Equations & Roots',
      'Systems of Linear Equations',
      'Mastering System Word Problems',
      'Real Numbers & Square Roots',
      'Pythagorean Theorem',
      'Pythagoras in Shapes & Solids',
      'Similarity & Dilation',
      'Circles, Sectors & Arcs',
      'Cylinders: Surface & Volume',
      'Intro to Quadratic Equations',
      'Intro to Parabolas & Vertices'
    ];
    sec_ru := array[
      'Линейные функции углублённо',
      'Уравнения прямых и нули',
      'Системы линейных уравнений',
      'Текстовые задачи на системы',
      'Действительные числа и корни',
      'Теорема Пифагора',
      'Пифагор в фигурах и телах',
      'Подобие и гомотетия',
      'Круг, сектор и длина дуги',
      'Цилиндр: поверхность и объём',
      'Начала квадратных уравнений',
      'Введение в параболы и вершины'
    ];
    short_de  := array['Funktionen', 'Geraden', 'LGS', 'LGS-Text', 'Wurzeln', 'Pythagoras', 'Pyth. 3D', 'Ähnlichkeit', 'Kreis', 'Zylinder', 'Quadratik', 'Parabeln'];
    short_en  := array['Functions', 'Lines', 'Systems', 'Word Probs', 'Roots', 'Pythagoras', '3D Pyth.', 'Similarity', 'Circles', 'Cylinders', 'Quadratics', 'Parabolas'];
    short_ru  := array['Функции', 'Прямые', 'Системы', 'Задачи', 'Корни', 'Пифагор', 'Пиф. 3D', 'Подобие', 'Круг', 'Цилиндр', 'Уравнения', 'Параболы'];
    sec_kinds := array['funktionen', 'funktionen', 'gleichungen', 'gleichungen', 'terme', 'geometrie', 'geometrie', 'geometrie', 'flaechen_koerper', 'flaechen_koerper', 'quadratik', 'quadratik'];
    sec_tuts  := array['t3', 't3', 't2', 't2', 't4', 't8', 't8', 't8', 't5', 't5', 't7', 't6'];

  elsif c.grade_level = '9. Klasse' and c.school_type = 'Realschule' then
    -- Realschule 9 Zweig I
    sec_de := array[
      'Lineare Gleichungssysteme (LGS)',
      'Determinanten & Lösungsfälle',
      'Reelle Zahlen & Wurzelgesetze',
      'Normalparabel & Verschiebungen',
      'Scheitelpunktform & Parabeln',
      'Quadratische Gleichungen & Mitternachtsformel',
      'Parabel-Gerade-Schnittpunkte',
      'Zentrische Streckung & Ähnlichkeit',
      'Vierstreckensatz (Strahlensätze)',
      'Satz des Pythagoras & Höhensatz',
      'Kreis, Prisma & Zylinder',
      'Trigonometrie-Einstieg (sin, cos, tan)'
    ];
    sec_en := array[
      'Systems of Linear Equations',
      'Determinants & Solution Cases',
      'Real Numbers & Radical Rules',
      'Basic Parabola & Shifts',
      'Vertex Form & Parabolas',
      'Quadratic Equations & Formula',
      'Parabola & Line Intersections',
      'Dilation & Similarity',
      'Intercept Theorem',
      'Pythagoras & Altitude Theorem',
      'Circles, Prisms & Cylinders',
      'Intro to Trigonometry'
    ];
    sec_ru := array[
      'Системы линейных уравнений',
      'Определители и случаи решений',
      'Действительные числа и корни',
      'Базовая парабола и сдвиги',
      'Вершинная форма параболы',
      'Квадратные уравнения и формула',
      'Пересечение параболы и прямой',
      'Гомотетия и подобие',
      'Теорема Фалеса',
      'Пифагор и теорема о высоте',
      'Круг, призма и цилиндр',
      'Введение в тригонометрию'
    ];
    short_de  := array['LGS', 'LGS II', 'Wurzeln', 'Parabel I', 'Scheitel', 'Mitternacht', 'Schnittpkt.', 'Ähnlichkeit', 'Vierstrecken', 'Pythagoras', 'Körper', 'Trigo-Start'];
    short_en  := array['Systems', 'Systems II', 'Roots', 'Parabolas I', 'Vertex Form', 'Quad. Form.', 'Intersections', 'Similarity', 'Intercept', 'Pythagoras', 'Solids', 'Intro Trig'];
    short_ru  := array['Системы', 'Системы II', 'Корни', 'Параболы I', 'Вершина', 'Формула', 'Пересечения', 'Подобие', 'Фалес', 'Пифагор', 'Тела', 'Тригоном.'];
    sec_kinds := array['gleichungen', 'gleichungen', 'terme', 'quadratik', 'quadratik', 'quadratik', 'quadratik', 'geometrie', 'geometrie', 'geometrie', 'flaechen_koerper', 'trigo_exp'];
    sec_tuts  := array['t2', 't2', 't4', 't6', 't6', 't7', 't6', 't8', 't8', 't8', 't5', 't8'];

  elsif c.grade_level = '9. Klasse' then
    -- Gymnasium 9 (NTG & SG/WSG)
    sec_de := array[
      'Reelle Zahlen & Quadratwurzeln',
      'Wurzelterme vereinfachen',
      'Quadratische Funktionen & Parabeln',
      'Scheitelpunktform & Quadratische Ergänzung',
      'Quadratische Gleichungen & Diskriminante',
      'Lösungsformel & Satz von Vieta',
      'Potenzen mit rationalen Exponenten',
      'Satz des Pythagoras',
      'Kathetensatz & Höhensatz',
      'Trigonometrie am rechtwinkligen Dreieck',
      'Sinus, Kosinus & Tangens anwenden',
      'Mehrstufige Zufallsexperimente & Pfadregeln'
    ];
    sec_en := array[
      'Real Numbers & Square Roots',
      'Simplifying Radical Expressions',
      'Quadratic Functions & Parabolas',
      'Vertex Form & Completing the Square',
      'Quadratic Equations & Discriminant',
      'Quadratic Formula & Vieta',
      'Rational Exponents & Powers',
      'Pythagorean Theorem',
      'Leg & Altitude Theorems',
      'Right-Triangle Trigonometry',
      'Applying Sine, Cosine & Tangent',
      'Multi-Stage Probability & Path Rules'
    ];
    sec_ru := array[
      'Действительные числа и корни',
      'Упрощение иррациональных выражений',
      'Квадратичные функции и параболы',
      'Вершинная форма и полный квадрат',
      'Квадратные уравнения и дискриминант',
      'Формула корней и теорема Виета',
      'Степени с рациональным показателем',
      'Теорема Пифагора',
      'Теоремы о катете и высоте',
      'Тригонометрия в треугольнике',
      'Синус, косинус и тангенс на практике',
      'Многошаговая вероятность и правила путей'
    ];
    short_de  := array['Wurzeln', 'Wurzelterme', 'Parabeln', 'Scheitel', 'Diskriminante', 'Vieta', 'Potenzen', 'Pythagoras', 'Kathetensatz', 'Trigonometrie', 'Trig-Praxis', 'Stochastik'];
    short_en  := array['Roots', 'Radicals', 'Parabolas', 'Vertex Form', 'Discriminant', 'Vieta', 'Powers', 'Pythagoras', 'Leg Theorem', 'Trig Basics', 'Trig Practice', 'Probability'];
    short_ru  := array['Корни', 'Радикалы', 'Параболы', 'Вершина', 'Дискрим.', 'Виет', 'Степени', 'Пифагор', 'Катеты', 'Тригоном.', 'Практика', 'Вероятность'];
    sec_kinds := array['terme', 'terme', 'quadratik', 'quadratik', 'quadratik', 'quadratik', 'trigo_exp', 'geometrie', 'geometrie', 'trigo_exp', 'trigo_exp', 'stochastik'];
    sec_tuts  := array['t4', 't4', 't6', 't6', 't7', 't7', 't9', 't8', 't8', 't8', 't8', 't12'];

  elsif c.grade_level = '10. Klasse' and c.school_type = 'Gymnasium' then
    sec_de := array[
      'Exponentielles Wachstum & Zerfall',
      'Exponentialfunktionen & Gleichungen',
      'Logarithmen sicher anwenden',
      'Sinus, Kosinus & Bogenmaß',
      'Trigonometrische Funktionen',
      'Ganzrationale Funktionen',
      'Nullstellen & Polynomdivision',
      'Symmetrie & Globalverhalten',
      'Kugel, Kegel & Pyramide',
      'Bedingte Wahrscheinlichkeit & Vierfeldertafel'
    ];
    sec_en := array[
      'Exponential Growth & Decay',
      'Exponential Functions & Equations',
      'Working with Logarithms',
      'Sine, Cosine & Radians',
      'Trigonometric Functions',
      'Polynomial Functions',
      'Roots & Polynomial Division',
      'Symmetry & End Behavior',
      'Spheres, Cones & Pyramids',
      'Conditional Probability & Two-Way Tables'
    ];
    sec_ru := array[
      'Экспоненциальный рост и распад',
      'Показательные функции и уравнения',
      'Логарифмы на практике',
      'Синус, косинус и радианы',
      'Тригонометрические функции',
      'Полиномиальные функции',
      'Нули и деление многочленов',
      'Симметрия и асимптотика',
      'Шар, конус и пирамида',
      'Условная вероятность и таблицы'
    ];
    short_de  := array['Wachstum', 'Exp.-Fkt.', 'Logarithmen', 'Bogenmaß', 'Trig-Fkt.', 'Polynome', 'Nullstellen', 'Globalverh.', 'Raumkörper', 'Stochastik'];
    short_en  := array['Growth', 'Exp. Func.', 'Logarithms', 'Radians', 'Trig Func.', 'Polynomials', 'Roots', 'End Behav.', '3D Solids', 'Probability'];
    short_ru  := array['Рост', 'Показат.', 'Логарифмы', 'Радианы', 'Триг-функц.', 'Многочлены', 'Нули', 'Поведение', 'Стереом.', 'Вероятность'];
    sec_kinds := array['trigo_exp', 'trigo_exp', 'trigo_exp', 'trigo_exp', 'trigo_exp', 'funktionen', 'quadratik', 'analysis', 'flaechen_koerper', 'stochastik'];
    sec_tuts  := array['t9', 't9', 't9', 't8', 't8', 't4', 't7', 't10', 't5', 't12'];

  elsif c.grade_level = '10. Klasse' and c.school_type = 'Realschule' and c.branch = 'Zweig I' then
    sec_de := array[
      'Trigonometrie am rechtwinkligen Dreieck',
      'Sinussatz & Kosinussatz',
      'Trigonometrie in Körpern',
      'Exponentialfunktionen & Wachstum',
      'Logarithmen & Gleichungen',
      'Parabeln & Funktionsscharen',
      'Parabel-Schnittpunkte & Extremwerte',
      'Pyramide: Volumen & Oberfläche',
      'Kegel & Rotationskörper',
      'Abschlussprüfung I Training'
    ];
    sec_en := array[
      'Right-Triangle Trigonometry',
      'Law of Sines & Law of Cosines',
      'Trigonometry in 3D Solids',
      'Exponential Functions & Growth',
      'Logarithms & Equations',
      'Parabolas & Function Families',
      'Intersections & Extrema',
      'Pyramids: Volume & Surface',
      'Cones & Solids of Revolution',
      'Final Exam I Practice'
    ];
    sec_ru := array[
      'Тригонометрия в треугольнике',
      'Теоремы синусов и косинусов',
      'Тригонометрия в стереометрии',
      'Показательные функции и рост',
      'Логарифмы и уравнения',
      'Параболы и семейства функций',
      'Пересечения и экстремумы',
      'Пирамида: объём и поверхность',
      'Конус и тела вращения',
      'Подготовка к экзамену I'
    ];
    short_de  := array['Trig-Basis', 'Sin/Cos-Satz', 'Trig 3D', 'Exponential', 'Logarithmen', 'Parabeln', 'Extremwerte', 'Pyramide', 'Kegel', 'AP-Training'];
    short_en  := array['Trig Basics', 'Sine/Cosine', '3D Trig', 'Exponential', 'Logarithms', 'Parabolas', 'Extrema', 'Pyramids', 'Cones', 'Exam Prep'];
    short_ru  := array['Триг. база', 'Син./Кос.', 'Триг. 3D', 'Экспонента', 'Логарифмы', 'Параболы', 'Экстремумы', 'Пирамида', 'Конус', 'Экзамен'];
    sec_kinds := array['trigo_exp', 'trigo_exp', 'geometrie', 'trigo_exp', 'trigo_exp', 'quadratik', 'quadratik', 'flaechen_koerper', 'flaechen_koerper', 'quadratik'];
    sec_tuts  := array['t8', 't8', 't8', 't9', 't9', 't6', 't6', 't5', 't5', 't7'];

  elsif c.grade_level = '10. Klasse' then
    sec_de := array[
      'Lineare Funktionen & LGS-Wiederholung',
      'Parabeln & Scheitelpunktform',
      'Quadratische Gleichungen',
      'Trigonometrie am Dreieck',
      'Wachstumsprozesse & Prozent',
      'Pyramide & Kegel berechnen',
      'Kugel & zusammengesetzte Körper',
      'Daten, Boxplots & Kennwerte',
      'Wahrscheinlichkeit & Baumdiagramme',
      'Abschlussprüfung-Training'
    ];
    sec_en := array[
      'Linear Functions & Systems Review',
      'Parabolas & Vertex Form',
      'Quadratic Equations',
      'Triangle Trigonometry',
      'Growth & Percentage Models',
      'Pyramids & Cones',
      'Spheres & Composite Solids',
      'Data, Boxplots & Metrics',
      'Probability & Tree Diagrams',
      'Final Exam Practice'
    ];
    sec_ru := array[
      'Линейные функции и системы',
      'Параболы и вершинная форма',
      'Квадратные уравнения',
      'Тригонометрия в треугольнике',
      'Процессы роста и проценты',
      'Пирамида и конус',
      'Шар и составные тела',
      'Данные, диаграммы и метрики',
      'Вероятность и деревья решений',
      'Подготовка к выпускному экзамену'
    ];
    short_de  := array['Linear/LGS', 'Parabeln', 'Quadratik', 'Trigonometrie', 'Wachstum', 'Pyramide', 'Kugel', 'Daten', 'Stochastik', 'AP-Training'];
    short_en  := array['Linear/Sys', 'Parabolas', 'Quadratics', 'Trig', 'Growth', 'Pyramids', 'Spheres', 'Data', 'Probability', 'Exam Prep'];
    short_ru  := array['Системы', 'Параболы', 'Уравнения', 'Тригоном.', 'Рост', 'Пирамида', 'Шар', 'Данные', 'Вероятность', 'Экзамен'];
    sec_kinds := array['funktionen', 'quadratik', 'quadratik', 'trigo_exp', 'prozent_zins', 'flaechen_koerper', 'flaechen_koerper', 'stochastik', 'stochastik', 'quadratik'];
    sec_tuts  := array['t3', 't6', 't7', 't8', 't9', 't5', 't5', 't12', 't12', 't7'];

  elsif c.grade_level in ('11. Klasse (Q11)', '11. Klasse (FOS/BOS)') then
    sec_de := array[
      'Ganzrationale Funktionen & Grad',
      'Nullstellen & Linearfaktoren',
      'Grenzwerte & Stetigkeit',
      'Differenzen- & Differentialquotient',
      'Ableitungsregeln sicher anwenden',
      'Tangenten & Normalen',
      'Monotonie & Extrempunkte',
      'Wendepunkte & Krümmung',
      'Steckbriefaufgaben & Optimierung',
      'Analytische Geometrie & Vektoren'
    ];
    sec_en := array[
      'Polynomial Functions & Degree',
      'Roots & Linear Factors',
      'Limits & Continuity',
      'Difference & Differential Quotient',
      'Applying Derivative Rules',
      'Tangents & Normals',
      'Monotonicity & Extrema',
      'Inflection Points & Concavity',
      'Optimization & Function Modeling',
      'Analytic Geometry & Vectors'
    ];
    sec_ru := array[
      'Полиномиальные функции и степень',
      'Нули и линейные множители',
      'Пределы и непрерывность',
      'Производная как предел',
      'Правила дифференцирования',
      'Касательные и нормали',
      'Монотонность и экстремумы',
      'Точки перегиба и выпуклость',
      'Задачи на оптимизацию',
      'Аналитическая геометрия и векторы'
    ];
    short_de  := array['Polynome', 'Nullstellen', 'Grenzwerte', 'Diff.-Quot.', 'Ableitung', 'Tangenten', 'Extrema', 'Wendepunkte', 'Optimierung', 'Vektoren'];
    short_en  := array['Polynomials', 'Roots', 'Limits', 'Diff. Quot.', 'Derivatives', 'Tangents', 'Extrema', 'Inflection', 'Optimization', 'Vectors'];
    short_ru  := array['Многочлены', 'Нули', 'Пределы', 'Определение', 'Производная', 'Касательные', 'Экстремумы', 'Перегибы', 'Оптимизация', 'Векторы'];
    sec_kinds := array['funktionen', 'quadratik', 'analysis', 'analysis', 'analysis', 'analysis', 'analysis', 'analysis', 'analysis', 'geometrie'];
    sec_tuts  := array['t4', 't7', 't10', 't10', 't10', 't10', 't10', 't10', 't10', 't8'];

  else
    -- Grade 12 (Q12 / Fachabi), Grade 13 (FOS/BOS Abitur) & default courses
    sec_de := array[
      'e-Funktion & Kettenregel',
      'Produkt- & Quotientenregel',
      'Kurvendiskussion mit e- & ln-Funktion',
      'Stammfunktionen & unbestimmtes Integral',
      'Bestimmtes Integral & Flächeninhalt',
      'Flächen zwischen zwei Graphen',
      'Geraden & Ebenen im Raum',
      'Lagebeziehungen & Abstände',
      'Zufallsgrößen & Erwartungswert',
      'Binomialverteilung & Hypothesentest'
    ];
    sec_en := array[
      'Exponential Calculus & Chain Rule',
      'Product & Quotient Rules',
      'Curve Sketching with e^x & ln(x)',
      'Antiderivatives & Indefinite Integrals',
      'Definite Integrals & Areas',
      'Area Between Two Curves',
      'Lines & Planes in 3D Space',
      'Intersections & Distances in 3D',
      'Random Variables & Expected Value',
      'Binomial Distribution & Hypothesis Tests'
    ];
    sec_ru := array[
      'Экспонента и цепное правило',
      'Производная произведения и частного',
      'Исследование функций с e^x и ln(x)',
      'Первообразная и неопределённый интеграл',
      'Определённый интеграл и площадь',
      'Площадь между двумя графиками',
      'Прямые и плоскости в пространстве',
      'Взаимное расположение и расстояния',
      'Случайные величины и матожидание',
      'Биномиальное распределение и тесты'
    ];
    short_de  := array['e-Funktion', 'Regeln', 'Kurvendisk.', 'Stammfkt.', 'Integral', 'Flächen 2F', 'Ebenen 3D', 'Abstände', 'Erwartungsw.', 'Binomial'];
    short_en  := array['e^x Calculus', 'Rules', 'Curve Sketch', 'Antideriv.', 'Integrals', '2-Curve Area', '3D Planes', 'Distances', 'Expectation', 'Binomial'];
    short_ru  := array['Экспонента', 'Правила', 'Анализ', 'Первообраз.', 'Интегралы', 'Площади', 'Плоскости', 'Расстояния', 'Матожида.', 'Биномиал.'];
    sec_kinds := array['analysis', 'analysis', 'analysis', 'analysis', 'analysis', 'analysis', 'geometrie', 'geometrie', 'stochastik', 'stochastik'];
    sec_tuts  := array['t10', 't10', 't10', 't11', 't11', 't11', 't8', 't8', 't12', 't12'];
  end if;

  max_sec := array_length(sec_de, 1);

  -- Clean up any out-of-range lessons without user progress
  delete from public.lessons
   where course_id = c.id
     and (section_index > max_sec or id !~ format('^%s-s[0-9]+-l[0-9]+$', c.id))
     and id not in (select distinct lesson_id from public.user_lesson_progress);

  for sec_idx in 1..max_sec loop
    cur_de    := sec_de[sec_idx];
    cur_en    := sec_en[sec_idx];
    cur_ru    := sec_ru[sec_idx];
    cur_sh_de := short_de[sec_idx];
    cur_sh_en := short_en[sec_idx];
    cur_sh_ru := short_ru[sec_idx];
    cur_kind  := sec_kinds[sec_idx];
    cur_tut   := sec_tuts[sec_idx];

    for les_idx in 1..10 loop
      les_id   := format('%s-s%s-l%s', c.id, sec_idx, les_idx);
      seed_val := abs(hashtext(les_id)) % 97 + 1;
      les_num  := ((les_idx + sec_idx - 2) % 6) + 1;

      if cur_kind in ('grundrechnen', 'brueche', 'prozent_zins', 'flaechen_koerper', 'terme', 'gleichungen') then
        qs_de := public._gen_questions_group_a(cur_kind, les_num, seed_val, 'de');
        qs_en := public._gen_questions_group_a(cur_kind, les_num, seed_val, 'en');
        qs_ru := public._gen_questions_group_a(cur_kind, les_num, seed_val, 'ru');
      else
        qs_de := public._gen_questions_group_b(cur_kind, les_num, seed_val, 'de');
        qs_en := public._gen_questions_group_b(cur_kind, les_num, seed_val, 'en');
        qs_ru := public._gen_questions_group_b(cur_kind, les_num, seed_val, 'ru');
      end if;

      if les_idx = 10 then
        unit_de  := 'Bonus';
        unit_en  := 'Bonus';
        unit_ru  := 'Бонус';
        title_de := format('Bonus: %s', cur_sh_de);
        title_en := format('Bonus: %s', cur_sh_en);
        title_ru := format('Бонус: %s', cur_sh_ru);
      else
        unit_de  := format('Lektion %s', lpad(les_idx::text, 2, '0'));
        unit_en  := format('Lesson %s', lpad(les_idx::text, 2, '0'));
        unit_ru  := format('Урок %s', lpad(les_idx::text, 2, '0'));
        title_de := format('%s · %s', cur_sh_de, les_suffix_de[les_idx]);
        title_en := format('%s · %s', cur_sh_en, les_suffix_en[les_idx]);
        title_ru := format('%s · %s', cur_sh_ru, les_suffix_ru[les_idx]);
      end if;

      sub_de := format('Abschnitt %s · %s', lpad(sec_idx::text, 2, '0'), cur_de);
      sub_en := format('Section %s · %s', lpad(sec_idx::text, 2, '0'), cur_en);
      sub_ru := format('Раздел %s · %s', lpad(sec_idx::text, 2, '0'), cur_ru);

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
        case when les_idx = 10 then 5 else 4 end,
        case when les_idx = 10 then 95 else 50 + (sec_idx * 5) end,
        case when les_idx = 10 then 'bonus' else 'lesson' end,
        cur_tut,
        format('%s · A%s.L%s', coalesce(c.grade_level, 'Lehrplan'), sec_idx, les_idx),
        qs_de,
        tr_json
      )
      on conflict (id) do update set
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

      global_order := global_order + 1;
      inserted_count := inserted_count + 1;
    end loop;
  end loop;

  return inserted_count;
end;
$$;
