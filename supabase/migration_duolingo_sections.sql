-- ============================================================================
-- Graph.rs(a) — Duolingo-Style Map Sections (3 Sections × 6 Lessons × 6 Questions)
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
-- ============================================================================

-- 1. Add section_index & section_title to public.lessons
alter table public.lessons
  add column if not exists section_index integer not null default 1,
  add column if not exists section_title text not null default 'Grundlagen';

create index if not exists lessons_course_section_idx
  on public.lessons (course_id, section_index, sort_order);

-- 2. Helper function to generate 6 mathematically verified German math questions per topic & lesson
create or replace function pg_temp.make_6_questions(topic_kind text, seed int)
returns jsonb
language plpgsql
as $$
declare
  qs jsonb := '[]'::jsonb;
  i int;
  a int;
  b int;
  c int;
  x int;
  ans int;
  prompt_txt text;
  formula_txt text;
  correct_txt text;
  expl_txt text;
  opts jsonb;
  tbl jsonb;
begin
  for i in 1..6 loop
    a := ((seed * 3 + i * 2) % 7) + 2;       -- 2..8
    b := ((seed * 5 + i * 3) % 9) + 1;       -- 1..9
    c := ((seed * 2 + i) % 5) + 1;           -- 1..5
    x := ((seed + i) % 5) + 1;               -- 1..5
    tbl := null;

    if topic_kind = 'terme' then
      ans := a + b;
      if i % 3 = 1 then
        prompt_txt := 'Fasse den Term vollständig zusammen.';
        formula_txt := format('%sx + %sy + %sx', a, c, b);
        correct_txt := format('%sx + %sy', ans, c);
        opts := jsonb_build_array(correct_txt, format('%sx + %sy', ans + 1, c), format('%sxy', ans + c), format('%sx + %sy', abs(a - b) + 1, c));
        expl_txt := format('Gleichartige Glieder addieren: %sx + %sx = %sx, plus %sy.', a, b, ans, c);
      elsif i % 3 = 2 then
        ans := a * b;
        prompt_txt := 'Multipliziere die Klammer sauber aus.';
        formula_txt := format('%s · (%sx - %s)', a, c, b);
        correct_txt := format('%sx - %s', a * c, ans);
        opts := jsonb_build_array(correct_txt, format('%sx - %s', a * c, b), format('%sx + %s', a * c, ans), format('%sx - %s', a + c, ans));
        expl_txt := format('Distributivgesetz: %s·%sx - %s·%s = %sx - %s.', a, c, a, b, a * c, ans);
      else
        ans := (a + 3) - c;
        prompt_txt := 'Löse die Minusklammer korrekt auf.';
        formula_txt := format('%sa - (%sa - %s)', a + 3, c, b);
        correct_txt := format('%sa + %s', ans, b);
        opts := jsonb_build_array(correct_txt, format('%sa - %s', ans, b), format('%sa + %s', a + 3 + c, b), format('%sa - %s', a + 3 + c, b));
        expl_txt := format('Minus vor der Klammer dreht alle Vorzeichen: %sa - %sa + %s = %sa + %s.', a + 3, c, b, ans, b);
      end if;

    elsif topic_kind = 'gleichungen' then
      ans := x + 1;
      if i % 2 = 1 then
        prompt_txt := 'Löse die lineare Gleichung nach x auf.';
        formula_txt := format('%sx + %s = %s', a, b, a * ans + b);
        correct_txt := format('x = %s', ans);
        opts := jsonb_build_array(correct_txt, format('x = %s', ans + 1), format('x = %s', greatest(1, ans - 1)), format('x = %s', ans + 2));
        expl_txt := format('Erst -%s (%sx = %s), dann durch %s teilen: x = %s.', b, a, a * ans, a, ans);
      else
        prompt_txt := 'Bestimme x durch Äquivalenzumformungen.';
        formula_txt := format('%sx - %s = %sx + %s', a + 2, b, 2, a * ans - b);
        correct_txt := format('x = %s', ans);
        opts := jsonb_build_array(correct_txt, format('x = %s', ans + 2), format('x = %s', greatest(1, ans - 1)), format('x = %s', ans + 3));
        expl_txt := format('-2x und +%s liefert %sx = %s, also x = %s.', b, a, a * ans, ans);
      end if;

    elsif topic_kind = 'funktionen' then
      ans := a * (x + 1) + b;
      if i % 2 = 1 then
        prompt_txt := format('Welcher Funktionswert fehlt für x = %s?', x + 1);
        formula_txt := format('f(x) = %sx + %s', a, b);
        tbl := jsonb_build_object(
          'x', jsonb_build_array((x - 1)::text, x::text, (x + 1)::text),
          'fx', jsonb_build_array((a * (x - 1) + b)::text, (a * x + b)::text, '?')
        );
        correct_txt := ans::text;
        opts := jsonb_build_array(correct_txt, (ans + a)::text, (ans - 1)::text, (ans + 2)::text);
        expl_txt := format('Einsetzen von x = %s: f(%s) = %s · %s + %s = %s.', x + 1, x + 1, a, x + 1, b, ans);
      else
        prompt_txt := 'Berechne die Steigung m zwischen den beiden Punkten.';
        formula_txt := format('P(0|%s) und Q(%s|%s)', b, c, b + a * c);
        correct_txt := format('m = %s', a);
        opts := jsonb_build_array(correct_txt, format('m = %s', a + 1), format('m = %s', greatest(1, a - 1)), format('m = %s', c));
        expl_txt := format('m = (%s - %s) / (%s - 0) = %s / %s = %s.', b + a * c, b, c, a * c, c, a);
      end if;

    elsif topic_kind = 'quadratik' then
      if i % 3 = 1 then
        prompt_txt := 'Lies den Scheitelpunkt S(d|e) direkt ab.';
        formula_txt := format('f(x) = (x - %s)² + %s', a, b);
        correct_txt := format('S(%s|%s)', a, b);
        opts := jsonb_build_array(correct_txt, format('S(-%s|%s)', a, b), format('S(%s|-%s)', a, b), format('S(%s|%s)', b, a));
        expl_txt := format('In der Scheitelpunktform (x - d)² + e liegt der Scheitel bei S(%s|%s).', a, b);
      elsif i % 3 = 2 then
        prompt_txt := 'Wende die 1. binomische Formel an.';
        formula_txt := format('(x + %s)²', a);
        correct_txt := format('x² + %sx + %s', 2 * a, a * a);
        opts := jsonb_build_array(correct_txt, format('x² + %s', a * a), format('x² + %sx + %s', a, a * a), format('x² + %sx + %s', 2 * a, 2 * a));
        expl_txt := format('(x + %s)² = x² + 2·%sx + %s² = x² + %sx + %s.', a, a, a, 2 * a, a * a);
      else
        prompt_txt := 'Bestimme die positiven und negativen Nullstellen.';
        formula_txt := format('x² - %s = 0', (c + 1) * (c + 1));
        correct_txt := format('-%s und %s', c + 1, c + 1);
        opts := jsonb_build_array(correct_txt, format('Nur %s', c + 1), format('0 und %s', (c + 1) * (c + 1)), format('-%s und %s', c + 2, c + 2));
        expl_txt := format('x² = %s hat die beiden Lösungen x₁ = -%s und x₂ = %s.', (c + 1) * (c + 1), c + 1, c + 1);
      end if;

    elsif topic_kind = 'geometrie' then
      if i % 3 = 1 then
        ans := 180 - (a * 7 + 20) - (b * 5 + 15);
        prompt_txt := format('Im Dreieck sind α = %s° und β = %s°. Wie groß ist γ?', a * 7 + 20, b * 5 + 15);
        formula_txt := 'α + β + γ = 180°';
        correct_txt := format('%s°', ans);
        opts := jsonb_build_array(correct_txt, format('%s°', ans + 10), format('%s°', greatest(10, ans - 10)), format('%s°', ans + 20));
        expl_txt := format('180° - %s° - %s° = %s°.', a * 7 + 20, b * 5 + 15, ans);
      elsif i % 3 = 2 then
        -- Pythagorean triples scaled by c
        prompt_txt := format('Berechne die Hypotenuse c für a = %s cm und b = %s cm.', 3 * c, 4 * c);
        formula_txt := 'c = √(a² + b²)';
        correct_txt := format('%s cm', 5 * c);
        opts := jsonb_build_array(correct_txt, format('%s cm', 7 * c), format('%s cm', 6 * c), format('%s cm', 5 * c + 2));
        expl_txt := format('√(%s + %s) = √%s = %s cm.', 9 * c * c, 16 * c * c, 25 * c * c, 5 * c);
      else
        ans := a * b;
        prompt_txt := format('Berechne das Volumen eines Quaders (%s × %s × %s cm).', a, b, c);
        formula_txt := 'V = a · b · c';
        correct_txt := format('%s cm³', ans * c);
        opts := jsonb_build_array(correct_txt, format('%s cm³', ans + c), format('%s cm³', ans * (c + 1)), format('%s cm³', 2 * (a + b + c)));
        expl_txt := format('V = %s · %s · %s = %s cm³.', a, b, c, ans * c);
      end if;

    elsif topic_kind = 'trigo_exp' then
      if i % 3 = 1 then
        prompt_txt := 'Löse die Exponentialgleichung nach x auf.';
        formula_txt := format('2ˣ = %s', (2 ^ (c + 1))::int);
        correct_txt := format('x = %s', c + 1);
        opts := jsonb_build_array(correct_txt, format('x = %s', c), format('x = %s', c + 2), format('x = %s', (2 ^ c)::int));
        expl_txt := format('2^%s = %s, also x = %s.', c + 1, (2 ^ (c + 1))::int, c + 1);
      elsif i % 3 = 2 then
        prompt_txt := format('Ein Bestand wächst jährlich um %s %%. Wie lautet der Faktor q?', b * 3);
        formula_txt := 'q = 1 + p / 100';
        correct_txt := replace(to_char(1 + (b * 3)::numeric / 100, 'FM90.00'), '.', ',');
        opts := jsonb_build_array(
          correct_txt,
          replace(to_char((b * 3)::numeric / 100, 'FM90.00'), '.', ','),
          replace(to_char(1 - (b * 3)::numeric / 100, 'FM90.00'), '.', ','),
          replace(to_char(1 + (b * 3)::numeric / 10, 'FM90.00'), '.', ',')
        );
        expl_txt := format('Wachstumsfaktor q = 1 + %s/100 = %s.', b * 3, correct_txt);
      else
        prompt_txt := 'Berechne den Logarithmus exakt.';
        formula_txt := format('log₁₀(%s) = ?', (10 ^ c)::int);
        correct_txt := c::text;
        opts := jsonb_build_array(correct_txt, (c + 1)::text, greatest(0, c - 1)::text, (10 * c)::text);
        expl_txt := format('Da 10^%s = %s gilt, ist log₁₀(%s) = %s.', c, (10 ^ c)::int, (10 ^ c)::int, c);
      end if;

    elsif topic_kind = 'analysis' then
      if i % 3 = 1 then
        prompt_txt := 'Bilde die erste Ableitung f''(x).';
        formula_txt := format('f(x) = %sx³ + %sx', a, b);
        correct_txt := format('%sx² + %s', 3 * a, b);
        opts := jsonb_build_array(correct_txt, format('%sx² + %s', a, b), format('%sx³ + %s', 3 * a, b), format('%sx²', 3 * a));
        expl_txt := format('Potenz- und Summenregel: %s·3x² + %s = %sx² + %s.', a, b, 3 * a, b);
      elsif i % 3 = 2 then
        ans := 2 * a * x + b;
        prompt_txt := format('Berechne die Tangentensteigung f''(%s).', x);
        formula_txt := format('f(x) = %sx² + %sx', a, b);
        correct_txt := ans::text;
        opts := jsonb_build_array(correct_txt, (ans + a)::text, greatest(1, ans - b)::text, (a * x + b)::text);
        expl_txt := format('f''(x) = %sx + %s → f''(%s) = %s·%s + %s = %s.', 2 * a, b, x, 2 * a, x, b, ans);
      else
        ans := a * (c * c);
        prompt_txt := 'Berechne das bestimmte Integral.';
        formula_txt := format('∫₀^%s %sx dx', c, 2 * a);
        correct_txt := ans::text;
        opts := jsonb_build_array(correct_txt, (ans + a)::text, (2 * a * c)::text, greatest(1, ans - c)::text);
        expl_txt := format('Stammfunktion F(x) = %sx² → F(%s) - F(0) = %s·%s = %s.', a, c, a, c * c, ans);
      end if;

    else
      -- stochastik / vektoren / prozent
      if i % 2 = 1 then
        ans := a * 10 * c;
        prompt_txt := format('Berechne den Erwartungswert μ für n = %s und p = 0,%s.', a * 100, c);
        formula_txt := 'μ = n · p';
        correct_txt := ans::text;
        opts := jsonb_build_array(correct_txt, (ans + 10)::text, greatest(5, ans - 10)::text, (a * c)::text);
        expl_txt := format('μ = %s · 0,%s = %s.', a * 100, c, ans);
      else
        ans := a * b + c * 2;
        prompt_txt := 'Berechne das Skalarprodukt der Vektoren.';
        formula_txt := format('(%s, %s, 0) · (%s, 2, 5)', a, c, b);
        correct_txt := ans::text;
        opts := jsonb_build_array(correct_txt, (ans + 5)::text, (a * b)::text, (ans - 2)::text);
        expl_txt := format('%s·%s + %s·2 + 0·5 = %s + %s = %s.', a, b, c, a * b, c * 2, ans);
      end if;
    end if;

    -- Rotate options deterministically so correct answer isn't always option 0
    if (seed + i) % 4 = 1 then
      opts := jsonb_build_array(opts->1, opts->0, opts->2, opts->3);
    elsif (seed + i) % 4 = 2 then
      opts := jsonb_build_array(opts->2, opts->1, opts->0, opts->3);
    elsif (seed + i) % 4 = 3 then
      opts := jsonb_build_array(opts->3, opts->1, opts->2, opts->0);
    end if;

    qs := qs || jsonb_build_array(
      case when tbl is not null then
        jsonb_build_object(
          'prompt', prompt_txt,
          'formula', formula_txt,
          'tableData', tbl,
          'options', opts,
          'correctAnswer', correct_txt,
          'explanation', expl_txt
        )
      else
        jsonb_build_object(
          'prompt', prompt_txt,
          'formula', formula_txt,
          'options', opts,
          'correctAnswer', correct_txt,
          'explanation', expl_txt
        )
      end
    );
  end loop;

  return qs;
end;
$$;

-- 3. Rebuild ALL curriculum courses into 3 Duolingo Map Sections × 6 Lessons (18 lessons/course, 6 questions/lesson)
do $$
declare
  c record;
  sec_idx int;
  les_idx int;
  global_order int;
  sec_titles text[];
  sec_kinds text[];
  sec_tuts text[];
  les_suffixes text[] := array[
    'Einstieg & Grundlagen',
    'Regeln sicher anwenden',
    'Typische Übungen',
    'Vertiefung & Transfer',
    'Schulaufgaben-Training',
    'Abschnitts-Bonus'
  ];
  cur_title text;
  cur_kind text;
  cur_tut text;
  les_id text;
  seed_val int;
begin
  -- Clear old auto-expanded lessons so each curriculum course has a clean 3×6 = 18 lesson Duolingo map
  delete from public.lessons
  where course_id in (select id from public.courses where school_type is not null or is_default = true)
    and id not in (select distinct lesson_id from public.user_lesson_progress);

  for c in
    select id, title, school_type, branch, grade_level, sort_order
    from public.courses
    where school_type is not null or is_default = true
  loop
    -- Assign 3 official LehrplanPLUS Map Sections per School Type / Grade
    if c.grade_level in ('11. Klasse (Q11)', '11. Klasse (FOS/BOS)') then
      sec_titles := array['Differentialrechnung', 'Kurvendiskussion & Extrema', 'Analytische Geometrie'];
      sec_kinds  := array['analysis', 'analysis', 'stochastik'];
      sec_tuts   := array['t10', 't10', 't8'];
    elsif c.grade_level in ('12. Klasse (Q12)', '12. Klasse (Fachabi)', '13. Klasse (Abitur)') then
      sec_titles := array['Integralrechnung & Flächen', 'Stochastik & Binomialverteilung', 'Vektoren & Ebenen im ℝ³'];
      sec_kinds  := array['analysis', 'stochastik', 'stochastik'];
      sec_tuts   := array['t11', 't12', 't8'];
    elsif c.grade_level = '10. Klasse' then
      sec_titles := array['Exponential- & Logarithmusfunktionen', 'Trigonometrie & Sinus', 'Raumgeometrie & Abschlussprüfung'];
      sec_kinds  := array['trigo_exp', 'geometrie', 'quadratik'];
      sec_tuts   := array['t9', 't8', 't6'];
    elsif c.grade_level = '9. Klasse' then
      sec_titles := array['Lineare Gleichungssysteme', 'Quadratische Funktionen & Parabeln', 'Pythagoras & Geometrie'];
      sec_kinds  := array['gleichungen', 'quadratik', 'geometrie'];
      sec_tuts   := array['t2', 't6', 't8'];
    elsif c.grade_level = '8. Klasse' then
      sec_titles := array['Terme & Binomische Formeln', 'Lineare Funktionen & Graphen', 'Gleichungen & Flächen'];
      sec_kinds  := array['terme', 'funktionen', 'gleichungen'];
      sec_tuts   := array['t4', 't3', 't2'];
    else
      sec_titles := array['Terme & Klammerregeln', 'Lineare Gleichungen lösen', 'Geometrie & Zuordnungen'];
      sec_kinds  := array['terme', 'gleichungen', 'geometrie'];
      sec_tuts   := array['t1', 't2', 't5'];
    end if;

    global_order := 1;
    for sec_idx in 1..3 loop
      cur_title := sec_titles[sec_idx];
      cur_kind  := sec_kinds[sec_idx];
      cur_tut   := sec_tuts[sec_idx];

      for les_idx in 1..6 loop
        les_id := format('%s-s%s-l%s', c.id, sec_idx, les_idx);
        seed_val := abs(hashtext(les_id)) % 97 + 1;

        insert into public.lessons (
          id, course_id, section_index, section_title, sort_order,
          unit_label, title, subtitle, duration_minutes, xp_reward,
          node_type, related_tutorial_id, curriculum_ref, questions
        )
        values (
          les_id,
          c.id,
          sec_idx,
          cur_title,
          global_order,
          case when les_idx = 6 then 'Bonus' else format('Lektion 0%s', les_idx) end,
          case
            when les_idx = 6 then format('Bonus: %s', split_part(cur_title, ' ', 1))
            else format('%s · %s', split_part(cur_title, ' ', 1), les_suffixes[les_idx])
          end,
          format('Abschnitt 0%s · %s', sec_idx, cur_title),
          case when les_idx = 6 then 5 else 4 end,
          case when les_idx = 6 then 90 else 55 + (sec_idx * 5) end,
          case when les_idx = 6 then 'bonus' else 'lesson' end,
          cur_tut,
          format('%s · A%s.L%s', coalesce(c.grade_level, 'Lehrplan'), sec_idx, les_idx),
          pg_temp.make_6_questions(cur_kind, seed_val)
        )
        on conflict (id) do update set
          section_index = excluded.section_index,
          section_title = excluded.section_title,
          sort_order = excluded.sort_order,
          title = excluded.title,
          subtitle = excluded.subtitle,
          questions = excluded.questions;

        global_order := global_order + 1;
      end loop;
    end loop;
  end loop;

  -- Also ensure any remaining legacy/custom lessons (e.g. already completed or teacher-code courses) have >= 6 questions
  update public.lessons
  set questions = questions || pg_temp.make_6_questions('gleichungen', abs(hashtext(id)) % 50 + 1)
  where jsonb_array_length(questions) < 6;
end $$;
