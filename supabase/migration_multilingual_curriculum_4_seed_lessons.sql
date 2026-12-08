-- ============================================================================
-- Graph.rs(a) — Multilingual Curriculum Part 4: Seed 768 Trilingual Lessons
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
--
-- Rebuilds / expands EVERY curriculum course (32 courses across Grades 5–12/13,
-- Hauptschule/Mittelschule, Realschule, Gymnasium, FOS/BOS) to 4 sections × 6
-- lessons = 24 lessons/course (768 lessons total, 6 LaTeX questions each) with
-- complete German (base columns) + English & Russian (`translations` JSONB).
-- Preserves existing `-sX-lY` lesson IDs and `user_lesson_progress`.
-- ============================================================================

do $$
declare
  c record;
  sec_idx int;
  les_idx int;
  global_order int;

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
    'Regeln sicher anwenden',
    'Typische Übungen',
    'Vertiefung & Transfer',
    'Klassenarbeits-Training',
    'Abschnitts-Bonus'
  ];
  les_suffix_en text[] := array[
    'Intro & Basics',
    'Applying Rules',
    'Classic Practice',
    'Deepening & Transfer',
    'Exam Practice',
    'Section Bonus'
  ];
  les_suffix_ru text[] := array[
    'Введение и основы',
    'Применение правил',
    'Типовые задания',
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
  -- Clean up any obsolete non-sectioned starter lessons that have no user progress
  delete from public.lessons
  where course_id in (select id from public.courses where school_type is not null)
    and id !~ '-s[1-4]-l[1-6]$'
    and id not in (select distinct lesson_id from public.user_lesson_progress);

  for c in
    select id, title, school_type, branch, grade_level, sort_order
    from public.courses
    where school_type is not null or is_default = true
    order by sort_order asc, id asc
  loop
    -- Assign 4 authentic, grade- and track-appropriate sections per course
    if c.grade_level = '5. Klasse' then
      sec_de    := array['Natürliche Zahlen & Grundrechenarten', 'Größen, Maßstab & Sachrechnen', 'Umfang & Flächen von Figuren', 'Brüche entdecken & vergleichen'];
      sec_en    := array['Natural Numbers & Arithmetic', 'Units, Scales & Word Problems', 'Perimeter & Area of Shapes', 'Discovering & Comparing Fractions'];
      sec_ru    := array['Натуральные числа и арифметика', 'Величины, масштаб и задачи', 'Периметр и площадь фигур', 'Знакомство с дробями'];
      short_de  := array['Grundrechnen', 'Größen', 'Geometrie', 'Brüche'];
      short_en  := array['Arithmetic', 'Units', 'Geometry', 'Fractions'];
      short_ru  := array['Арифметика', 'Величины', 'Геометрия', 'Дроби'];
      sec_kinds := array['grundrechnen', 'grundrechnen', 'flaechen_koerper', 'brueche'];
      sec_tuts  := array['t1', 't1', 't5', 't1'];

    elsif c.grade_level = '6. Klasse' then
      sec_de    := array['Bruchrechnung sicher beherrschen', 'Dezimalzahlen & rationale Zahlen', 'Prozentrechnung-Einstieg', 'Flächen, Volumen & Quader'];
      sec_en    := array['Mastering Fractions', 'Decimals & Rational Numbers', 'Introduction to Percentages', 'Area, Volume & Cuboids'];
      sec_ru    := array['Действия с дробями', 'Десятичные и рациональные числа', 'Основы процентов', 'Площади, объём и параллелепипед'];
      short_de  := array['Bruchrechnung', 'Dezimalzahlen', 'Prozent-Start', 'Körper'];
      short_en  := array['Fractions', 'Decimals', 'Percentages', 'Solids'];
      short_ru  := array['Дроби', 'Десятичные', 'Проценты', 'Объёмы'];
      sec_kinds := array['brueche', 'brueche', 'prozent_zins', 'flaechen_koerper'];
      sec_tuts  := array['t1', 't1', 't1', 't5'];

    elsif c.grade_level = '7. Klasse' and c.school_type = 'Gymnasium' then
      sec_de    := array['Terme aufstellen & umformen', 'Lineare Gleichungen lösen', 'Winkel & Dreiecksgeometrie', 'Prozent- & Zinsrechnung'];
      sec_en    := array['Algebraic Expressions', 'Linear Equations', 'Angles & Triangles', 'Percentages & Interest'];
      sec_ru    := array['Преобразование выражений', 'Линейные уравнения', 'Углы и треугольники', 'Проценты и ставки'];
      short_de  := array['Terme', 'Gleichungen', 'Geometrie', 'Prozent'];
      short_en  := array['Expressions', 'Equations', 'Geometry', 'Percentages'];
      short_ru  := array['Выражения', 'Уравнения', 'Геометрия', 'Проценты'];
      sec_kinds := array['terme', 'gleichungen', 'geometrie', 'prozent_zins'];
      sec_tuts  := array['t1', 't2', 't5', 't1'];

    elsif c.grade_level = '7. Klasse' then
      sec_de    := array['Rationale Zahlen & Brüche', 'Proportionalität & Prozent', 'Terme & Klammerregeln', 'Einfache Gleichungen lösen'];
      sec_en    := array['Rational Numbers & Fractions', 'Proportions & Percentages', 'Expressions & Brackets', 'Solving Simple Equations'];
      sec_ru    := array['Рациональные числа и дроби', 'Пропорции и проценты', 'Выражения и скобки', 'Решение простых уравнений'];
      short_de  := array['Brüche', 'Prozent', 'Terme', 'Gleichungen'];
      short_en  := array['Fractions', 'Percentages', 'Expressions', 'Equations'];
      short_ru  := array['Дроби', 'Проценты', 'Выражения', 'Уравнения'];
      sec_kinds := array['brueche', 'prozent_zins', 'terme', 'gleichungen'];
      sec_tuts  := array['t1', 't3', 't1', 't2'];

    elsif c.grade_level = '8. Klasse' and c.school_type = 'Realschule' and c.branch = 'Zweig I' then
      sec_de    := array['Quadratische Terme & Binome', 'Extremwerte & Quadratische Ergänzung', 'Lineare Funktionen', 'Dreiecke & Flächeninhalt'];
      sec_en    := array['Quadratic Terms & Binomials', 'Extrema & Completing the Square', 'Linear Functions', 'Triangles & Area'];
      sec_ru    := array['Квадратные выражения', 'Экстремумы и выделение квадрата', 'Линейные функции', 'Треугольники и площади'];
      short_de  := array['Binome', 'Extremwerte', 'Funktionen', 'Flächen'];
      short_en  := array['Binomials', 'Extrema', 'Functions', 'Area'];
      short_ru  := array['Выражения', 'Экстремумы', 'Функции', 'Площади'];
      sec_kinds := array['terme', 'quadratik', 'funktionen', 'flaechen_koerper'];
      sec_tuts  := array['t4', 't6', 't3', 't5'];

    elsif c.grade_level = '8. Klasse' and c.school_type = 'Realschule' then
      sec_de    := array['Terme & Klammern ausmultiplizieren', 'Gleichungen & Ungleichungen', 'Trapez, Kreis & Prismen', 'Prozent- & Zinsrechnung'];
      sec_en    := array['Expressions & Expanding', 'Equations & Inequalities', 'Trapezoids, Circles & Prisms', 'Percentages & Interest'];
      sec_ru    := array['Выражения и скобки', 'Уравнения и неравенства', 'Трапеция, круг и призмы', 'Проценты и ставки'];
      short_de  := array['Terme', 'Gleichungen', 'Geometrie', 'Zinsen'];
      short_en  := array['Expressions', 'Equations', 'Geometry', 'Interest'];
      short_ru  := array['Выражения', 'Уравнения', 'Геометрия', 'Проценты'];
      sec_kinds := array['terme', 'gleichungen', 'flaechen_koerper', 'prozent_zins'];
      sec_tuts  := array['t1', 't2', 't5', 't3'];

    elsif c.grade_level = '8. Klasse' and c.school_type = 'Mittelschule' then
      sec_de    := array['Prozent- & Zinsrechnung', 'Gleichungen & Formeln umstellen', 'Flächen, Prismen & Zylinder', 'Proportionale & lineare Funktionen'];
      sec_en    := array['Percentages & Interest', 'Equations & Formula Rearranging', 'Area, Prisms & Cylinders', 'Proportional & Linear Functions'];
      sec_ru    := array['Проценты и ставки', 'Уравнения и преобразование формул', 'Площади, призмы и цилиндры', 'Прямая и линейная зависимость'];
      short_de  := array['Zinsen', 'Gleichungen', 'Körper', 'Funktionen'];
      short_en  := array['Interest', 'Equations', 'Solids', 'Functions'];
      short_ru  := array['Проценты', 'Уравнения', 'Тела', 'Функции'];
      sec_kinds := array['prozent_zins', 'gleichungen', 'flaechen_koerper', 'funktionen'];
      sec_tuts  := array['t1', 't2', 't5', 't3'];

    elsif c.grade_level = '8. Klasse' then
      sec_de    := array['Lineare Funktionen & Graphen', 'Gleichungssysteme & Ungleichungen', 'Bruchterme & Binomische Formeln', 'Zufall & Laplace-Wahrscheinlichkeit'];
      sec_en    := array['Linear Functions & Graphs', 'Systems & Inequalities', 'Rational Terms & Binomials', 'Probability & Laplace Rules'];
      sec_ru    := array['Линейные функции и графики', 'Системы и неравенства', 'Дробные выражения и биномы', 'Вероятность и правило Лапласа'];
      short_de  := array['Funktionen', 'Gleichungen', 'Terme', 'Stochastik'];
      short_en  := array['Functions', 'Equations', 'Expressions', 'Probability'];
      short_ru  := array['Функции', 'Уравнения', 'Выражения', 'Вероятность'];
      sec_kinds := array['funktionen', 'gleichungen', 'terme', 'stochastik'];
      sec_tuts  := array['t3', 't2', 't4', 't12'];

    elsif c.grade_level = '9. Klasse' and c.school_type = 'Mittelschule' and c.branch = 'Regelklasse' then
      sec_de    := array['Quali: Prozent, Rabatt & Zinsen', 'Quali: Gleichungen & Sachaufgaben', 'Quali: Satz des Pythagoras', 'Quali: Körperberechnung & Volumen'];
      sec_en    := array['Final Prep: Percentages & Discounts', 'Final Prep: Equations & Word Problems', 'Final Prep: Pythagorean Theorem', 'Final Prep: 3D Solids & Volume'];
      sec_ru    := array['Экзамен: Проценты и скидки', 'Экзамен: Уравнения и задачи', 'Экзамен: Теорема Пифагора', 'Экзамен: Объёмы геометрических тел'];
      short_de  := array['Prozent', 'Gleichungen', 'Pythagoras', 'Körper'];
      short_en  := array['Percentages', 'Equations', 'Pythagoras', 'Solids'];
      short_ru  := array['Проценты', 'Уравнения', 'Пифагор', 'Тела'];
      sec_kinds := array['prozent_zins', 'gleichungen', 'geometrie', 'flaechen_koerper'];
      sec_tuts  := array['t1', 't2', 't5', 't5'];

    elsif c.grade_level = '9. Klasse' and c.school_type in ('Realschule', 'Mittelschule') and c.branch in ('Zweig II/III', 'M-Zug') then
      sec_de    := array['Lineare Funktionen vertieft', 'Lineare Gleichungssysteme', 'Satz des Pythagoras & Ähnlichkeit', 'Kreis, Zylinder & Quadratik'];
      sec_en    := array['Linear Functions in Depth', 'Systems of Linear Equations', 'Pythagoras & Similarity', 'Circles, Cylinders & Quadratics'];
      sec_ru    := array['Линейные функции', 'Системы линейных уравнений', 'Теорема Пифагора и подобие', 'Круг, цилиндр и квадратичные основы'];
      short_de  := array['Funktionen', 'LGS', 'Pythagoras', 'Kreis & Körper'];
      short_en  := array['Functions', 'Systems', 'Pythagoras', 'Circles'];
      short_ru  := array['Функции', 'Системы', 'Пифагор', 'Окружность'];
      sec_kinds := array['funktionen', 'gleichungen', 'geometrie', 'flaechen_koerper'];
      sec_tuts  := array['t3', 't2', 't8', 't5'];

    elsif c.grade_level = '9. Klasse' and c.school_type = 'Realschule' then
      sec_de    := array['Lineare Gleichungssysteme (LGS)', 'Quadratische Funktionen & Parabeln', 'Vierstreckensatz & Pythagoras', 'Kreis, Zylinder & Prisma'];
      sec_en    := array['Systems of Linear Equations', 'Quadratic Functions & Parabolas', 'Intercept Theorem & Pythagoras', 'Circles, Cylinders & Prisms'];
      sec_ru    := array['Системы линейных уравнений', 'Квадратичные функции и параболы', 'Теорема Фалеса и Пифагор', 'Круг, цилиндр и призма'];
      short_de  := array['LGS', 'Parabeln', 'Geometrie', 'Körper'];
      short_en  := array['Systems', 'Parabolas', 'Geometry', 'Solids'];
      short_ru  := array['Системы', 'Параболы', 'Геометрия', 'Тела'];
      sec_kinds := array['gleichungen', 'quadratik', 'geometrie', 'flaechen_koerper'];
      sec_tuts  := array['t2', 't6', 't8', 't5'];

    elsif c.grade_level = '9. Klasse' then
      sec_de    := array['Quadratische Funktionen & Scheitelform', 'Quadratische Gleichungen & LGS', 'Pythagoras & Kathetensatz', 'Trigonometrie am rechtwinkligen Dreieck'];
      sec_en    := array['Quadratic Functions & Vertex Form', 'Quadratic Equations & Systems', 'Pythagoras & Right Triangles', 'Right-Triangle Trigonometry'];
      sec_ru    := array['Квадратичные функции', 'Квадратные уравнения и системы', 'Теорема Пифагора и катеты', 'Тригонометрия в треугольнике'];
      short_de  := array['Parabeln', 'Gleichungen', 'Pythagoras', 'Trigonometrie'];
      short_en  := array['Parabolas', 'Equations', 'Pythagoras', 'Trigonometry'];
      short_ru  := array['Параболы', 'Уравнения', 'Пифагор', 'Тригонометрия'];
      sec_kinds := array['quadratik', 'gleichungen', 'geometrie', 'trigo_exp'];
      sec_tuts  := array['t6', 't7', 't8', 't8'];

    elsif c.grade_level = '10. Klasse' and c.school_type = 'Gymnasium' then
      sec_de    := array['Exponential- & Logarithmusfunktionen', 'Sinus, Kosinus & Bogenmaß', 'Ganzrationale Funktionen', 'Kugel, Kegel & Raumgeometrie'];
      sec_en    := array['Exponential & Logarithmic Functions', 'Sine, Cosine & Radians', 'Polynomial Functions', 'Spheres, Cones & 3D Geometry'];
      sec_ru    := array['Показательные и логарифмические функции', 'Синус, косинус и радианы', 'Полиномиальные функции', 'Шар, конус и стереометрия'];
      short_de  := array['Exponential', 'Trigonometrie', 'Polynome', 'Raumgeometrie'];
      short_en  := array['Exponential', 'Trigonometry', 'Polynomials', '3D Solids'];
      short_ru  := array['Экспоненты', 'Тригонометрия', 'Многочлены', 'Стереометрия'];
      sec_kinds := array['trigo_exp', 'trigo_exp', 'funktionen', 'flaechen_koerper'];
      sec_tuts  := array['t9', 't8', 't4', 't5'];

    elsif c.grade_level = '10. Klasse' and c.school_type = 'Realschule' and c.branch = 'Zweig I' then
      sec_de    := array['Trigonometrie & Sinussatz', 'Exponential- & Logarithmusfunktionen', 'Parabeln & Schnittpunkte', 'Raumgeometrie & Pyramide'];
      sec_en    := array['Trigonometry & Law of Sines', 'Exponential & Logarithmic Functions', 'Parabolas & Intersections', '3D Geometry & Pyramids'];
      sec_ru    := array['Тригонометрия и теорема синусов', 'Показательные и логарифмические функции', 'Параболы и точки пересечения', 'Стереометрия и пирамида'];
      short_de  := array['Trigonometrie', 'Logarithmen', 'Parabeln', 'Raumgeometrie'];
      short_en  := array['Trigonometry', 'Logarithms', 'Parabolas', '3D Solids'];
      short_ru  := array['Тригонометрия', 'Логарифмы', 'Параболы', 'Стереометрия'];
      sec_kinds := array['trigo_exp', 'trigo_exp', 'quadratik', 'flaechen_koerper'];
      sec_tuts  := array['t8', 't9', 't6', 't5'];

    elsif c.grade_level = '10. Klasse' then
      sec_de    := array['Parabeln & Abschlussprüfung', 'Trigonometrie am Dreieck', 'Kegel, Pyramide & Kugel', 'Daten & Wahrscheinlichkeit'];
      sec_en    := array['Parabolas & Final Exam', 'Triangle Trigonometry', 'Cones, Pyramids & Spheres', 'Data & Probability'];
      sec_ru    := array['Параболы и выпускной экзамен', 'Тригонометрия в треугольнике', 'Конус, пирамида и шар', 'Данные и вероятность'];
      short_de  := array['Parabeln', 'Trigonometrie', 'Körper', 'Stochastik'];
      short_en  := array['Parabolas', 'Trigonometry', 'Solids', 'Probability'];
      short_ru  := array['Параболы', 'Тригонометрия', 'Тела', 'Вероятность'];
      sec_kinds := array['quadratik', 'trigo_exp', 'flaechen_koerper', 'stochastik'];
      sec_tuts  := array['t6', 't8', 't5', 't12'];

    elsif c.grade_level in ('11. Klasse (Q11)', '11. Klasse (FOS/BOS)') then
      sec_de    := array['Polynomfunktionen & Globalverhalten', 'Differentialrechnung & Tangenten', 'Kurvendiskussion & Extrema', 'Analytische Geometrie & Vektoren'];
      sec_en    := array['Polynomials & End Behavior', 'Derivatives & Tangents', 'Curve Sketching & Extrema', 'Analytic Geometry & Vectors'];
      sec_ru    := array['Полиномиальные функции', 'Производная и касательные', 'Исследование функций и экстремумы', 'Аналитическая геометрия и векторы'];
      short_de  := array['Funktionen', 'Ableitung', 'Extrema', 'Vektoren'];
      short_en  := array['Polynomials', 'Derivatives', 'Extrema', 'Vectors'];
      short_ru  := array['Функции', 'Производная', 'Экстремумы', 'Векторы'];
      sec_kinds := array['funktionen', 'analysis', 'analysis', 'stochastik'];
      sec_tuts  := array['t4', 't10', 't10', 't8'];

    else
      -- Q12 Abitur, FOS/BOS 12 Fachabi, FOS/BOS 13 Abitur, and default courses
      sec_de    := array['Differentialrechnung & e-Funktion', 'Integralrechnung & Flächen', 'Analytische Geometrie & Ebenen', 'Stochastik & Binomialverteilung'];
      sec_en    := array['Differentiation & Exponential Calculus', 'Integrals & Areas', 'Analytic Geometry & Planes', 'Probability & Binomial Distribution'];
      sec_ru    := array['Дифференциальное исчисление и e^x', 'Интегралы и площади', 'Аналитическая геометрия и плоскости', 'Биномиальное распределение'];
      short_de  := array['Analysis', 'Integral', 'Geometrie', 'Stochastik'];
      short_en  := array['Calculus', 'Integrals', '3D Geometry', 'Probability'];
      short_ru  := array['Анализ', 'Интегралы', 'Геометрия', 'Вероятность'];
      sec_kinds := array['analysis', 'analysis', 'stochastik', 'stochastik'];
      sec_tuts  := array['t10', 't11', 't8', 't12'];
    end if;

    global_order := 1;

    for sec_idx in 1..4 loop
      cur_de    := sec_de[sec_idx];
      cur_en    := sec_en[sec_idx];
      cur_ru    := sec_ru[sec_idx];
      cur_sh_de := short_de[sec_idx];
      cur_sh_en := short_en[sec_idx];
      cur_sh_ru := short_ru[sec_idx];
      cur_kind  := sec_kinds[sec_idx];
      cur_tut   := sec_tuts[sec_idx];

      for les_idx in 1..6 loop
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

        if les_idx = 6 then
          unit_de  := 'Bonus';
          unit_en  := 'Bonus';
          unit_ru  := 'Бонус';
          title_de := format('Bonus: %s', cur_sh_de);
          title_en := format('Bonus: %s', cur_sh_en);
          title_ru := format('Бонус: %s', cur_sh_ru);
        else
          unit_de  := format('Lektion 0%s', les_idx);
          unit_en  := format('Lesson 0%s', les_idx);
          unit_ru  := format('Урок 0%s', les_idx);
          title_de := format('%s · %s', cur_sh_de, les_suffix_de[les_idx]);
          title_en := format('%s · %s', cur_sh_en, les_suffix_en[les_idx]);
          title_ru := format('%s · %s', cur_sh_ru, les_suffix_ru[les_idx]);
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
          case when les_idx = 6 then 5 else 4 end,
          case when les_idx = 6 then 95 else 50 + (sec_idx * 5) end,
          case when les_idx = 6 then 'bonus' else 'lesson' end,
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
      end loop;
    end loop;
  end loop;
end $$;

-- Clean up temporary curriculum generator functions after seeding
drop function if exists public._gen_questions_group_a(text, int, int, text);
drop function if exists public._gen_questions_group_b(text, int, int, text);
