-- ============================================================================
-- Graph.rs(a) — Comprehensive Bugfix Migration (Idempotent)
-- Project: GraphRS (qmokfuflfsxsalsaqksg)
-- Fixes:
--   1. Missing curriculum course: Mittelschule · Regelklasse · 10. Klasse
--   2. Legacy duplicate lessons in math-1, gym-12-all, rs-9-z1 + stray custom-math-7ctg
--   3. Truncated section lesson titles (e.g. "Exponential- · ...")
--   4. Tutorial thumbnail mismatches & user_tutorial_progress unique index/RLS
--   5. 276 duplicate options + 14 GCD factoring bugs + 2 parallel line bugs in questions
--   6. Server-side complete_lesson_secure RPC + profile/leaderboard tamper protection
-- ============================================================================

-- 1. Ensure user_tutorial_progress has the expected unique constraint and clean RLS
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.user_tutorial_progress'::regclass
      and contype = 'u'
      and conname = 'user_tutorial_progress_user_id_tutorial_id_key'
  ) then
    alter table public.user_tutorial_progress
      add constraint user_tutorial_progress_user_id_tutorial_id_key unique (user_id, tutorial_id);
  end if;
exception when duplicate_table or duplicate_object then
  null;
end $$;

-- 2. Add missing Mittelschule 10 (Regelklasse) curriculum course
insert into public.courses (
  id, title, code, section_label, unit_title, is_default, sort_order,
  school_type, branch, grade_level
)
values (
  'ms-10-regel',
  'Mittelschule 10 (Regelklasse) · Abschluss-Training',
  'MS-10-R',
  'LehrplanPLUS · MS 10 Regelklasse',
  'Wachstum, Trigonometrie & Raumgeometrie.',
  false,
  45,
  'Mittelschule',
  'Regelklasse',
  '10. Klasse'
)
on conflict (id) do update set
  title = excluded.title,
  code = excluded.code,
  section_label = excluded.section_label,
  unit_title = excluded.unit_title,
  school_type = excluded.school_type,
  branch = excluded.branch,
  grade_level = excluded.grade_level;

-- 3. Remove stray test course custom-math-7ctg & migrate legacy duplicate lessons
update public.profiles
set active_course_id = 'math-1'
where active_course_id = 'custom-math-7ctg';

delete from public.user_courses
where course_id = 'custom-math-7ctg';

delete from public.courses
where id = 'custom-math-7ctg';

do $$
declare
  mapping record;
begin
  for mapping in
    select * from (values
      ('m1-l1', 'math-1-s1-l1'),
      ('gym12-l1', 'gym-12-all-s1-l1'),
      ('rs9z1-l1', 'rs-9-z1-s1-l1'),
      ('rs9z1-l2', 'rs-9-z1-s2-l1'),
      ('rs9z1-l3', 'rs-9-z1-s3-l1'),
      ('rs-9-z1-exp-4', 'rs-9-z1-s2-l2')
    ) as t(old_id, new_id)
  loop
    if exists (select 1 from public.lessons where id = mapping.new_id) then
      insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at)
      select user_id, mapping.new_id, status, score, completed_at
      from public.user_lesson_progress
      where lesson_id = mapping.old_id
      on conflict (user_id, lesson_id) do nothing;

      delete from public.user_lesson_progress where lesson_id = mapping.old_id;
      delete from public.lessons where id = mapping.old_id;
    end if;
  end loop;
end $$;

-- 4. Fix tutorial thumbnail types
update public.tutorials set thumb_type = 'binom' where id = 't7';
update public.tutorials set thumb_type = 'slope' where id = 't8';
update public.tutorials set thumb_type = 'graph' where id = 't10';
update public.tutorials set thumb_type = 'binom' where id = 't12';

-- 5. Question generator with guaranteed unique options & verified math correctness
create or replace function pg_temp.ensure_4_unique_options(opts jsonb, topic_kind text, seed_off int)
returns jsonb
language plpgsql
as $$
declare
  res jsonb := '[]'::jsonb;
  seen text[] := array[]::text[];
  elem text;
  candidate text;
  k int := 1;
begin
  for elem in select jsonb_array_elements_text(opts) loop
    if not (elem = any(seen)) then
      seen := array_append(seen, elem);
      res := res || jsonb_build_array(elem);
    end if;
  end loop;

  while jsonb_array_length(res) < 4 loop
    if topic_kind = 'gleichungen' then
      candidate := format('$x = %s$', seed_off + k + 20);
    elsif topic_kind = 'funktionen' then
      candidate := format('$%s$', seed_off + k + 30);
    elsif topic_kind = 'geometrie' then
      candidate := format('$%s\,\text{cm}$', seed_off + k + 25);
    else
      candidate := format('$%s$', seed_off + k + 40);
    end if;
    if not (candidate = any(seen)) then
      seen := array_append(seen, candidate);
      res := res || jsonb_build_array(candidate);
    end if;
    k := k + 1;
  end loop;

  return res;
end;
$$;

create or replace function pg_temp.make_diverse_6_questions_fixed(topic_kind text, lesson_num int, seed int)
returns jsonb
language plpgsql
as $$
declare
  qs jsonb := '[]'::jsonb;
  i int;
  variant int;
  a int;
  b int;
  c int;
  d int;
  x int;
  y int;
  ans int;
  g int;
  a_red int;
  b_red int;
  alt_slope int;
  prompt_txt text;
  formula_txt text;
  correct_txt text;
  expl_txt text;
  opts jsonb;
  tbl jsonb;
begin
  for i in 0..5 loop
    variant := ((lesson_num - 1) * 2 + i) % 12;
    a := ((seed * 7 + lesson_num * 3 + i * 5) % 8) + 2;    -- 2..9
    b := ((seed * 11 + lesson_num * 5 + i * 3) % 9) + 2;   -- 2..10
    c := ((seed * 5 + lesson_num * 2 + i * 7) % 6) + 2;    -- 2..7
    d := ((seed * 3 + lesson_num * 4 + i * 2) % 5) + 1;    -- 1..5
    x := ((seed + lesson_num + i * 2) % 6) + 2;            -- 2..7
    y := ((seed * 2 + lesson_num + i * 3) % 5) + 1;        -- 1..5
    tbl := null;

    if topic_kind = 'gleichungen' then
      case variant
        when 0 then
          prompt_txt := 'Löse die lineare Gleichung nach $x$ auf.';
          formula_txt := format('$%sx + %s = %s$', a, b, a * x + b);
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', x + 1), format('$x = %s$', x - 1), format('$x = %s$', x + 2));
          expl_txt := format('Subtrahiere $%s$, dann gilt $%sx = %s$. Teilen durch $%s$ liefert $x = %s$.', b, a, a * x, a, x);
        when 1 then
          prompt_txt := 'Löse zuerst die Klammer auf und bestimme $x$.';
          formula_txt := format('$%s(x - %s) = %s$', c, d, c * (x - d));
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', x + d), format('$x = %s$', x + 2), format('$x = %s$', x - 2));
          expl_txt := format('Teile beide Seiten durch $%s$: $x - %s = %s$, also $x = %s$.', c, d, x - d, x);
        when 2 then
          prompt_txt := 'Bringe $x$ auf eine Seite und löse die Gleichung.';
          formula_txt := format('$%sx - %s = %sx + %s$', a + 3, b, 3, a * x - b);
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', x + 2), format('$x = %s$', x - 1), format('$x = %s$', x + 3));
          expl_txt := format('Mit $-3x$ und $+%s$ entsteht $%sx = %s$, also $x = %s$.', b, a, a * x, x);
        when 3 then
          prompt_txt := 'Achte auf das Minuszeichen vor $x$.';
          formula_txt := format('$%s - %sx = %s$', a * x + b, a, b);
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = -%s$', x), format('$x = %s$', x + 1), format('$x = %s$', x + 2));
          expl_txt := format('Subtrahiere $%s$: $-%sx = -%s$. Teilen durch $-%s$ ergibt $x = %s$.', a * x + b, a, a * x, a, x);
        when 4 then
          prompt_txt := 'Löse die Bruchgleichung nach $x$ auf.';
          formula_txt := format('$\frac{x + %s}{%s} = %s$', b, c, d + 2);
          ans := c * (d + 2) - b;
          correct_txt := format('$x = %s$', ans);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', ans + b), format('$x = %s$', ans + c + 1), format('$x = %s$', ans - 2));
          expl_txt := format('Multipliziere mit $%s$: $x + %s = %s$, somit $x = %s$.', c, b, c * (d + 2), ans);
        when 5 then
          prompt_txt := format('Das $%s$-Fache einer Zahl vermehrt um $%s$ ergibt $%s$. Wie lautet die Zahl?', a, b, a * x + b);
          formula_txt := format('$%sx + %s = %s$', a, b, a * x + b);
          correct_txt := format('$%s$', x);
          opts := jsonb_build_array(correct_txt, format('$%s$', x + 1), format('$%s$', x + 3), format('$%s$', x - 1));
          expl_txt := format('Die Gleichung $%sx + %s = %s$ hat die Lösung $x = %s$.', a, b, a * x + b, x);
        when 6 then
          prompt_txt := 'Löse das lineare Gleichungssystem mit dem Additionsverfahren.';
          if x = y then
            y := y + 1;
          end if;
          formula_txt := format('$x + y = %s \quad \text{und} \quad x - y = %s$', x + y, x - y);
          correct_txt := format('$(%s \mid %s)$', x, y);
          opts := jsonb_build_array(correct_txt, format('$(%s \mid %s)$', y, x), format('$(%s \mid %s)$', x + 1, y), format('$(%s \mid %s)$', x, y + 2));
          expl_txt := format('Addieren beider Gleichungen liefert $2x = %s$, also $x = %s$ und $y = %s$.', 2 * x, x, y);
        when 7 then
          prompt_txt := 'Löse das LGS mit dem Einsetzungsverfahren.';
          formula_txt := format('$y = %sx \quad \text{und} \quad x + y = %s$', d + 1, (d + 2) * x);
          correct_txt := format('$x = %s,\; y = %s$', x, (d + 1) * x);
          opts := jsonb_build_array(correct_txt, format('$x = %s,\; y = %s$', x + 1, (d + 1) * x), format('$x = %s,\; y = %s$', (d + 1) * x, x), format('$x = %s,\; y = %s$', x, (d + 2) * x));
          expl_txt := format('Einsetzen ergibt $x + %sx = %s$, also $%sx = %s$ und $x = %s$, $y = %s$.', d + 1, (d + 2) * x, d + 2, (d + 2) * x, x, (d + 1) * x);
        when 8 then
          prompt_txt := 'Löse die Ungleichung nach $x$ auf.';
          formula_txt := format('$%sx + %s > %s$', c, b, c * x + b);
          correct_txt := format('$x > %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x < %s$', x), format('$x > %s$', x + 1), format('$x \ge %s$', x + 2));
          expl_txt := format('Subtrahiere $%s$ und teile durch die positive Zahl $%s$: $x > %s$.', b, c, x);
        when 9 then
          prompt_txt := 'Bestimme den Parameter $k$, sodass $x = 2$ eine Lösung ist.';
          formula_txt := format('$%sx + k = %s$', a, 2 * a + b);
          correct_txt := format('$k = %s$', b);
          opts := jsonb_build_array(correct_txt, format('$k = %s$', b + 2), format('$k = %s$', b + 4), format('$k = %s$', 2 * a + b));
          expl_txt := format('Setze $x = 2$ ein: $%s \cdot 2 + k = %s$, also $k = %s$.', a, 2 * a + b, b);
        when 10 then
          prompt_txt := 'Löse die Verhältnisgleichung nach $x$ auf.';
          formula_txt := format('$\frac{x}{%s} = \frac{%s}{%s}$', c * d, a, d);
          ans := a * c;
          correct_txt := format('$x = %s$', ans);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', ans + c), format('$x = %s$', ans + 2), format('$x = %s$', ans - 2));
          expl_txt := format('Multipliziere mit $%s$: $x = %s \cdot \frac{%s}{%s} = %s$.', c * d, c * d, a, d, ans);
        else
          prompt_txt := 'Mache die Probe: Für welches $x$ stimmt die Gleichung?';
          formula_txt := format('$%s(x + %s) = %sx + %s$', d + 2, c, 2, d * x + (d + 2) * c);
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', x + 1), format('$x = %s$', x + 2), format('$x = %s$', x - 1));
          expl_txt := format('Ausmultiplizieren: $%sx + %s = 2x + %s$, also $%sx = %s$ und $x = %s$.', d + 2, (d + 2) * c, d * x + (d + 2) * c, d, d * x, x);
      end case;

    elsif topic_kind = 'quadratik' then
      case variant
        when 0 then
          prompt_txt := 'Lies den Scheitelpunkt $S(d \mid e)$ direkt ab.';
          if a = b then
            b := b + 1;
          end if;
          formula_txt := format('$f(x) = (x - %s)^2 + %s$', a, b);
          correct_txt := format('$S(%s \mid %s)$', a, b);
          opts := jsonb_build_array(correct_txt, format('$S(-%s \mid %s)$', a, b), format('$S(%s \mid -%s)$', a, b), format('$S(%s \mid %s)$', b, a));
          expl_txt := format('In $f(x) = (x - d)^2 + e$ gilt $d = %s$ und $e = %s$, also $S(%s \mid %s)$.', a, b, a, b);
        when 1 then
          prompt_txt := 'Wende die 1. binomische Formel an.';
          formula_txt := format('$(x + %s)^2$', a);
          correct_txt := format('$x^2 + %sx + %s$', 2 * a, a * a);
          opts := jsonb_build_array(correct_txt, format('$x^2 + %s$', a * a), format('$x^2 + %sx + %s$', a, a * a), format('$x^2 + %sx + %s$', 2 * a, 2 * a + 1));
          expl_txt := format('$(x + %s)^2 = x^2 + 2 \cdot %s x + %s^2 = x^2 + %sx + %s$.', a, a, a, 2 * a, a * a);
        when 2 then
          prompt_txt := 'Wende die 2. binomische Formel an.';
          formula_txt := format('$(x - %s)^2$', c);
          correct_txt := format('$x^2 - %sx + %s$', 2 * c, c * c);
          opts := jsonb_build_array(correct_txt, format('$x^2 - %s$', c * c), format('$x^2 - %sx - %s$', 2 * c, c * c), format('$x^2 + %sx + %s$', 2 * c, c * c));
          expl_txt := format('$(x - %s)^2 = x^2 - 2 \cdot %s x + %s^2 = x^2 - %sx + %s$.', c, c, c, 2 * c, c * c);
        when 3 then
          prompt_txt := 'Faktorisiere mit der 3. binomischen Formel.';
          formula_txt := format('$x^2 - %s$', a * a);
          correct_txt := format('$(x - %s)(x + %s)$', a, a);
          opts := jsonb_build_array(correct_txt, format('$(x - %s)^2$', a), format('$(x + %s)^2$', a), format('$(x - %s)(x + 1)$', a * a));
          expl_txt := format('$a^2 - b^2 = (a - b)(a + b)$, also $x^2 - %s = (x - %s)(x + %s)$.', a * a, a, a);
        when 4 then
          prompt_txt := 'Bestimme alle Nullstellen der Gleichung.';
          formula_txt := format('$x^2 - %s = 0$', c * c);
          correct_txt := format('$x_1 = -%s,\; x_2 = %s$', c, c);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', c), format('$x_1 = 0,\; x_2 = %s$', c * c), format('$x_1 = -%s,\; x_2 = %s$', c + 1, c + 1));
          expl_txt := format('$x^2 = %s$ besitzt die beiden Lösungen $x_1 = -%s$ und $x_2 = %s$.', c * c, c, c);
        when 5 then
          prompt_txt := 'Bestimme die beiden Nullstellen mit dem Satz von Vieta.';
          if d = 1 then
            d := 2;
          end if;
          if c = d then
            c := c + 1;
          end if;
          formula_txt := format('$x^2 - %sx + %s = 0$', d + c, d * c);
          correct_txt := format('$x_1 = %s,\; x_2 = %s$', d, c);
          opts := jsonb_build_array(correct_txt, format('$x_1 = -%s,\; x_2 = -%s$', d, c), format('$x_1 = 1,\; x_2 = %s$', d * c), format('$x_1 = %s,\; x_2 = %s$', d + 1, c + 1));
          expl_txt := format('Da $%s + %s = %s$ und $%s \cdot %s = %s$, gilt $(x - %s)(x - %s) = 0$.', d, c, d + c, d, c, d * c, d, c);
        when 6 then
          prompt_txt := 'Wo schneidet die Parabel die $y$-Achse?';
          if d = b then
            d := d + 1;
          end if;
          formula_txt := format('$f(x) = %sx^2 - %sx + %s$', d, a, b);
          correct_txt := format('$(0 \mid %s)$', b);
          opts := jsonb_build_array(correct_txt, format('$(%s \mid 0)$', b), format('$(0 \mid -%s)$', a), format('$(0 \mid %s)$', d));
          expl_txt := format('Für $x = 0$ erhält man $f(0) = %s$, also den Schnittpunkt $(0 \mid %s)$.', b, b);
        when 7 then
          prompt_txt := 'Welche Zahl ergänzt den Term quadratisch zu einem Binom?';
          formula_txt := format('$x^2 + %sx + \square = (x + %s)^2$', 2 * c, c);
          correct_txt := format('$%s$', c * c);
          opts := jsonb_build_array(correct_txt, format('$%s$', c), format('$%s$', 2 * c + 1), format('$%s$', c * c + 2));
          expl_txt := format('Die quadratische Ergänzung ist $\left(\frac{%s}{2}\right)^2 = %s^2 = %s$.', 2 * c, c, c * c);
        when 8 then
          prompt_txt := 'Wie ist diese Parabel geöffnet und geformt?';
          formula_txt := format('$f(x) = -%s(x - %s)^2 + %s$', d + 1, a, b);
          correct_txt := 'Nach unten, enger';
          opts := jsonb_build_array(correct_txt, 'Nach oben, enger', 'Nach unten, breiter', 'Nach oben, breiter');
          expl_txt := format('Wegen $a = -%s < 0$ ist sie nach unten geöffnet; $|a| = %s > 1$ macht sie enger.', d + 1, d + 1);
        when 9 then
          prompt_txt := format('Welcher Funktionswert fehlt für $x = %s$?', d + 2);
          formula_txt := format('$f(x) = x^2 + %s$', b);
          ans := (d + 2) * (d + 2) + b;
          tbl := jsonb_build_object(
            'x', jsonb_build_array(d::text, (d + 1)::text, (d + 2)::text),
            'fx', jsonb_build_array((d * d + b)::text, ((d + 1) * (d + 1) + b)::text, '?')
          );
          correct_txt := format('$%s$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s$', ans + 2), format('$%s$', ans - b), format('$%s$', 2 * (d + 2) + b + 1));
          expl_txt := format('Einsetzen: $f(%s) = %s^2 + %s = %s + %s = %s$.', d + 2, d + 2, b, (d + 2) * (d + 2), b, ans);
        when 10 then
          prompt_txt := 'Berechne die Diskriminante $D = b^2 - 4ac$.';
          formula_txt := format('$x^2 + %sx + %s = 0$', 2 * c, c * c);
          correct_txt := '$D = 0$';
          opts := jsonb_build_array(correct_txt, format('$D = %s$', c * c), format('$D = -%s$', c), format('$D = %s$', c * c + 4));
          expl_txt := format('$D = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = 0$ (genau eine Lösung).', 2 * c, c * c, 4 * c * c, 4 * c * c);
        else
          prompt_txt := 'Wandle in die Normalform um.';
          formula_txt := format('$f(x) = (x - %s)^2 + %s$', d, b);
          correct_txt := format('$x^2 - %sx + %s$', 2 * d, d * d + b);
          opts := jsonb_build_array(correct_txt, format('$x^2 - %sx + %s$', 2 * d, b), format('$x^2 + %sx + %s$', 2 * d, d * d + b), format('$x^2 + %s$', d * d + b));
          expl_txt := format('$(x - %s)^2 + %s = x^2 - %sx + %s + %s = x^2 - %sx + %s$.', d, b, 2 * d, d * d, b, 2 * d, d * d + b);
      end case;

    elsif topic_kind = 'terme' then
      case variant
        when 0 then
          prompt_txt := 'Fasse gleichartige Glieder zusammen.';
          formula_txt := format('$%sx + %sy + %sx$', a, c, b);
          correct_txt := format('$%sx + %sy$', a + b, c);
          opts := jsonb_build_array(correct_txt, format('$%sx + %sy$', a + b + 1, c), format('$%sxy$', a + b + c), format('$%sx + %sy$', a + b + 2, c));
          expl_txt := format('Nur gleichartige Glieder addieren: $%sx + %sx = %sx$, plus $%sy$.', a, b, a + b, c);
        when 1 then
          prompt_txt := 'Multipliziere die Klammer aus.';
          formula_txt := format('$%s \cdot (%sx - %s)$', a, c, b);
          correct_txt := format('$%sx - %s$', a * c, a * b);
          opts := jsonb_build_array(correct_txt, format('$%sx - %s$', a * c, b), format('$%sx + %s$', a * c, a * b), format('$%sx - %s$', a + c, a * b));
          expl_txt := format('Distributivgesetz: $%s \cdot %sx - %s \cdot %s = %sx - %s$.', a, c, a, b, a * c, a * b);
        when 2 then
          prompt_txt := 'Löse die Minusklammer korrekt auf.';
          formula_txt := format('$%sa - (%sa - %s)$', a + 4, c, b);
          correct_txt := format('$%sa + %s$', a + 4 - c, b);
          opts := jsonb_build_array(correct_txt, format('$%sa - %s$', a + 4 - c, b), format('$%sa + %s$', a + 4 + c, b), format('$%sa - %s$', a + 4 + c, b));
          expl_txt := format('Das Minus dreht alle Vorzeichen: $%sa - %sa + %s = %sa + %s$.', a + 4, c, b, a + 4 - c, b);
        when 3 then
          prompt_txt := 'Multipliziere Summe mal Summe aus.';
          formula_txt := format('$(x + %s)(x + %s)$', d, c);
          correct_txt := format('$x^2 + %sx + %s$', d + c, d * c);
          opts := jsonb_build_array(correct_txt, format('$x^2 + %s$', d * c), format('$x^2 + %sx + %s$', d * c + 1, d + c), format('$2x + %s$', d + c));
          expl_txt := format('$x^2 + %sx + %sx + %s = x^2 + %sx + %s$.', c, d, d * c, d + c, d * c);
        when 4 then
          -- Fix GCD bug: divide a and b by gcd(a, b) so c*g is truly the GREATEST common factor
          g := gcd(a, b);
          a_red := a / g;
          b_red := b / g;
          prompt_txt := 'Klammere den größten gemeinsamen Faktor aus.';
          formula_txt := format('$%sx + %sy$', c * g * a_red, c * g * b_red);
          correct_txt := format('$%s(%sx + %sy)$', c * g, a_red, b_red);
          opts := jsonb_build_array(
            correct_txt,
            format('$%s(x + %sy)$', c * g, b_red + 1),
            format('$%s(%sx + y)$', c * g + 1, a_red),
            format('$%s(%sx + %sy)$', c * g + 2, a_red, b_red)
          );
          expl_txt := format('Der größte gemeinsame Faktor ist $%s$: $%s(%sx + %sy)$.', c * g, c * g, a_red, b_red);
        when 5 then
          prompt_txt := format('Berechne den Termwert für $x = %s$.', d + 1);
          formula_txt := format('$T(x) = %sx^2 - %s$', c, b);
          ans := c * (d + 1) * (d + 1) - b;
          correct_txt := format('$%s$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s$', ans + b), format('$%s$', ans - 2), format('$%s$', ans + c + 1));
          expl_txt := format('$T(%s) = %s \cdot %s^2 - %s = %s - %s = %s$.', d + 1, c, d + 1, b, c * (d + 1) * (d + 1), b, ans);
        when 6 then
          prompt_txt := 'Vereinfache mithilfe der Potenzgesetze.';
          if c = d then
            c := c + 1;
          end if;
          formula_txt := format('$x^{%s} \cdot x^{%s}$', c, d);
          correct_txt := format('$x^{%s}$', c + d);
          opts := jsonb_build_array(correct_txt, format('$x^{%s}$', c * d + 1), format('$2x^{%s}$', c + d), format('$x^{%s}$', abs(c - d) + 1));
          expl_txt := format('Bei gleicher Basis werden Exponenten addiert: $x^{%s + %s} = x^{%s}$.', c, d, c + d);
        when 7 then
          prompt_txt := 'Potenziere die Potenz korrekt.';
          formula_txt := format('$(x^{%s})^{%s}$', c, d + 1);
          correct_txt := format('$x^{%s}$', c * (d + 1));
          opts := jsonb_build_array(correct_txt, format('$x^{%s}$', c + d + 1), format('$%sx^{%s}$', d + 1, c), format('$x^{%s}$', c * (d + 1) + 2));
          expl_txt := format('Exponenten werden multipliziert: $x^{%s \cdot %s} = x^{%s}$.', c, d + 1, c * (d + 1));
        when 8 then
          prompt_txt := 'Kürze den Bruchterm vollständig ($x \neq 0$).';
          formula_txt := format('$\frac{%sx^2}{%sx}$', a * c, c);
          correct_txt := format('$%sx$', a);
          opts := jsonb_build_array(correct_txt, format('$%sx^2$', a), format('$%s$', a), format('$%sx$', a * c));
          expl_txt := format('Kürze Zähler und Nenner durch $%sx$: es bleibt $%sx$.', c, a);
        when 9 then
          prompt_txt := 'Welcher Term beschreibt den Umfang eines Rechtecks?';
          formula_txt := format('$\text{Seiten: } %sx \text{ und } %s$', c, b);
          correct_txt := format('$%sx + %s$', 2 * c, 2 * b);
          opts := jsonb_build_array(correct_txt, format('$%sx + %s$', c, b), format('$%sx$', c * b), format('$%sx + %s$', 2 * c, b));
          expl_txt := format('$U = 2 \cdot (%sx + %s) = %sx + %s$.', c, b, 2 * c, 2 * b);
        when 10 then
          prompt_txt := 'Berechne den Prozentwert.';
          formula_txt := format('$%s\%% \text{ von } %s\,\text{€}$', d * 10, a * 20);
          ans := (d * 10 * a * 20) / 100;
          correct_txt := format('$%s\,\text{€}$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s\,\text{€}$', ans + 15), format('$%s\,\text{€}$', ans * 2), format('$%s\,\text{€}$', ans + 5));
          expl_txt := format('$W = %s \cdot \frac{%s}{100} = %s\,\text{€}$.', a * 20, d * 10, ans);
        else
          prompt_txt := 'Wann nimmt der Term den Wert $0$ an?';
          formula_txt := format('$T(x) = %sx - %s$', c, c * x);
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = -%s$', x), format('$x = %s$', x + c), format('$x = %s$', c * x));
          expl_txt := format('$%sx - %s = 0 \Rightarrow %sx = %s \Rightarrow x = %s$.', c, c * x, c, c * x, x);
      end case;

    elsif topic_kind = 'funktionen' then
      case variant
        when 0 then
          prompt_txt := format('Welcher Wert fehlt in der Wertetabelle für $x = %s$?', x + 1);
          formula_txt := format('$f(x) = %sx + %s$', c, b);
          ans := c * (x + 1) + b;
          tbl := jsonb_build_object(
            'x', jsonb_build_array((x - 1)::text, x::text, (x + 1)::text),
            'fx', jsonb_build_array((c * (x - 1) + b)::text, (c * x + b)::text, '?')
          );
          correct_txt := format('$%s$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s$', ans + c), format('$%s$', ans - 1), format('$%s$', ans + 2));
          expl_txt := format('$f(%s) = %s \cdot %s + %s = %s$.', x + 1, c, x + 1, b, ans);
        when 1 then
          prompt_txt := 'Berechne die Steigung $m$ durch beide Punkte.';
          formula_txt := format('$P(0 \mid %s) \quad \text{und} \quad Q(%s \mid %s)$', b, c, b + a * c);
          correct_txt := format('$m = %s$', a);
          opts := jsonb_build_array(correct_txt, format('$m = %s$', a + 1), format('$m = %s$', a - 1), format('$m = %s$', a + 2));
          expl_txt := format('$m = \frac{%s - %s}{%s - 0} = \frac{%s}{%s} = %s$.', b + a * c, b, c, a * c, c, a);
        when 2 then
          prompt_txt := 'Wo schneidet die Gerade die $y$-Achse?';
          formula_txt := format('$g(x) = -%sx + %s$', c, b);
          correct_txt := format('$(0 \mid %s)$', b);
          opts := jsonb_build_array(correct_txt, format('$(0 \mid -%s)$', c), format('$(%s \mid 0)$', b), format('$(0 \mid %s)$', b + c));
          expl_txt := format('Der $y$-Achsenabschnitt ist $t = g(0) = %s$, also $(0 \mid %s)$.', b, b);
        when 3 then
          prompt_txt := 'Bestimme die Nullstelle der linearen Funktion.';
          formula_txt := format('$f(x) = %sx - %s$', c, c * x);
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = -%s$', x), format('$x = %s$', c * x), format('$x = %s$', x + 1));
          expl_txt := format('Setze $f(x) = 0$: $%sx = %s \Rightarrow x = %s$.', c, c * x, x);
        when 4 then
          -- Fix parallel lines bug: ensure alt_slope != a
          alt_slope := case when b = a then b + 2 else b end;
          prompt_txt := 'Welche Gerade ist parallel zu $f(x)$?';
          formula_txt := format('$f(x) = %sx + %s$', a, b);
          correct_txt := format('$g(x) = %sx - %s$', a, d);
          opts := jsonb_build_array(
            correct_txt,
            format('$g(x) = -%sx + %s$', a, b),
            format('$g(x) = %sx + %s$', alt_slope, a),
            format('$g(x) = %sx + %s$', a + 1, b)
          );
          expl_txt := format('Parallele Geraden haben dieselbe Steigung $m = %s$.', a);
        when 5 then
          prompt_txt := 'Welcher Punkt liegt auf dem Graphen von $f$?';
          formula_txt := format('$f(x) = %sx - %s$', c, d);
          correct_txt := format('$(%s \mid %s)$', x, c * x - d);
          opts := jsonb_build_array(correct_txt, format('$(%s \mid %s)$', x, c * x + d), format('$(%s \mid %s)$', x + 1, c * x - d), format('$(0 \mid %s)$', d));
          expl_txt := format('$f(%s) = %s \cdot %s - %s = %s$, also liegt $(%s \mid %s)$ auf der Geraden.', x, c, x, d, c * x - d, x, c * x - d);
        when 6 then
          prompt_txt := 'Bei welchem $x$-Wert schneiden sich beide Geraden?';
          formula_txt := format('$f(x) = %sx + %s,\quad g(x) = %sx + %s$', c + 2, d, 2, c * x + d);
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', x + 1), format('$x = %s$', x + 3), format('$x = %s$', x - 1));
          expl_txt := format('Gleichsetzen: $%sx + %s = 2x + %s \Rightarrow %sx = %s \Rightarrow x = %s$.', c + 2, d, c * x + d, c, c * x, x);
        when 7 then
          prompt_txt := 'Wie lautet die Steigung einer orthogonalen Geraden?';
          formula_txt := format('$m_1 = %s,\quad m_1 \cdot m_2 = -1$', c);
          correct_txt := format('$m_2 = -\frac{1}{%s}$', c);
          opts := jsonb_build_array(correct_txt, format('$m_2 = \frac{1}{%s}$', c), format('$m_2 = -%s$', c), format('$m_2 = %s$', c));
          expl_txt := format('Für senkrechte Geraden gilt $m_2 = -\frac{1}{m_1} = -\frac{1}{%s}$.', c);
        when 8 then
          prompt_txt := 'Steigt oder fällt der Funktionsgraph?';
          formula_txt := format('$f(x) = -%sx + %s$', a, b);
          correct_txt := 'Streng monoton fallend';
          opts := jsonb_build_array(correct_txt, 'Streng monoton steigend', 'Waagrecht (konstant)', 'Nach oben geöffnet');
          expl_txt := format('Da die Steigung $m = -%s < 0$ ist, fällt die Gerade.', a);
        when 9 then
          prompt_txt := format('Für welches $x$ gilt $f(x) = %s$?', c * x + b);
          formula_txt := format('$f(x) = %sx + %s$', c, b);
          correct_txt := format('$x = %s$', x);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', x + 1), format('$x = %s$', x + 2), format('$x = %s$', x - 1));
          expl_txt := format('$%sx + %s = %s \Rightarrow %sx = %s \Rightarrow x = %s$.', c, b, c * x + b, c, c * x, x);
        when 10 then
          prompt_txt := 'Stelle die Geradengleichung aus Steigung und $y$-Achsenabschnitt auf.';
          formula_txt := format('$m = %s,\quad P(0 \mid -%s)$', a, d);
          correct_txt := format('$f(x) = %sx - %s$', a, d);
          opts := jsonb_build_array(correct_txt, format('$f(x) = -%sx + %s$', d, a), format('$f(x) = %sx + %s$', a, d), format('$f(x) = %sx - %s$', a + 1, d));
          expl_txt := format('Mit $f(x) = mx + t$ folgt direkt $f(x) = %sx - %s$.', a, d);
        else
          prompt_txt := format('Ein Tarif kostet $%s\,\text{€}$ Grundgebühr plus $%s\,\text{€}$ pro Stunde. Wie viel kosten $%s$ Stunden?', b * 5, c, x);
          formula_txt := format('$K(x) = %sx + %s$', c, b * 5);
          ans := c * x + b * 5;
          correct_txt := format('$%s\,\text{€}$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s\,\text{€}$', ans + c), format('$%s\,\text{€}$', c * x), format('$%s\,\text{€}$', ans + b + 1));
          expl_txt := format('$K(%s) = %s \cdot %s + %s = %s\,\text{€}$.', x, c, x, b * 5, ans);
      end case;

    elsif topic_kind = 'geometrie' then
      case variant
        when 0 then
          ans := 180 - (a * 6 + 24) - (c * 5 + 16);
          prompt_txt := format('Im Dreieck sind $\alpha = %s^{\circ}$ und $\beta = %s^{\circ}$. Berechne $\gamma$.', a * 6 + 24, c * 5 + 16);
          formula_txt := '$\alpha + \beta + \gamma = 180^{\circ}$';
          correct_txt := format('$%s^{\circ}$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s^{\circ}$', ans + 10), format('$%s^{\circ}$', ans - 10), format('$%s^{\circ}$', ans + 15));
          expl_txt := format('$\gamma = 180^{\circ} - %s^{\circ} - %s^{\circ} = %s^{\circ}$.', a * 6 + 24, c * 5 + 16, ans);
        when 1 then
          prompt_txt := format('Berechne die Hypotenuse $c$ für $a = %s\,\text{cm}$ und $b = %s\,\text{cm}$.', 3 * d, 4 * d);
          formula_txt := '$c = \sqrt{a^2 + b^2}$';
          correct_txt := format('$%s\,\text{cm}$', 5 * d);
          opts := jsonb_build_array(correct_txt, format('$%s\,\text{cm}$', 7 * d), format('$%s\,\text{cm}$', 6 * d), format('$%s\,\text{cm}$', 5 * d + 3));
          expl_txt := format('$c = \sqrt{%s + %s} = \sqrt{%s} = %s\,\text{cm}$.', 9 * d * d, 16 * d * d, 25 * d * d, 5 * d);
        when 2 then
          prompt_txt := format('Berechne die fehlende Kathete $b$ bei $c = %s\,\text{cm}$ und $a = %s\,\text{cm}$.', 5 * d, 3 * d);
          formula_txt := '$b = \sqrt{c^2 - a^2}$';
          correct_txt := format('$%s\,\text{cm}$', 4 * d);
          opts := jsonb_build_array(correct_txt, format('$%s\,\text{cm}$', 2 * d), format('$%s\,\text{cm}$', 5 * d), format('$%s\,\text{cm}$', 4 * d + 3));
          expl_txt := format('$b = \sqrt{%s - %s} = \sqrt{%s} = %s\,\text{cm}$.', 25 * d * d, 9 * d * d, 16 * d * d, 4 * d);
        when 3 then
          prompt_txt := format('Berechne den Flächeninhalt eines Dreiecks mit $g = %s\,\text{cm}$ und $h = %s\,\text{cm}$.', 2 * a, c);
          formula_txt := '$A = \frac{1}{2} \cdot g \cdot h$';
          correct_txt := format('$%s\,\text{cm}^2$', a * c);
          opts := jsonb_build_array(correct_txt, format('$%s\,\text{cm}^2$', 2 * a * c), format('$%s\,\text{cm}^2$', a * c + 5), format('$%s\,\text{cm}^2$', a * c + 9));
          expl_txt := format('$A = \frac{1}{2} \cdot %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, c, a * c);
        when 4 then
          prompt_txt := format('Berechne das Volumen eines Quaders ($%s \times %s \times %s\,\text{cm}$).', a, c, d + 1);
          formula_txt := '$V = a \cdot b \cdot c$';
          ans := a * c * (d + 1);
          correct_txt := format('$%s\,\text{cm}^3$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s\,\text{cm}^3$', ans + a), format('$%s\,\text{cm}^3$', a * c), format('$%s\,\text{cm}^3$', ans + c + 7));
          expl_txt := format('$V = %s \cdot %s \cdot %s = %s\,\text{cm}^3$.', a, c, d + 1, ans);
        when 5 then
          prompt_txt := format('Welches Volumen hat ein Zylinder mit $r = %s\,\text{cm}$ und $h = %s\,\text{cm}$?', d + 1, c);
          formula_txt := '$V = \pi \cdot r^2 \cdot h$';
          ans := (d + 1) * (d + 1) * c;
          correct_txt := format('$%s\pi\,\text{cm}^3$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s\pi\,\text{cm}^3$', (d + 1) * c), format('$%s\pi\,\text{cm}^3$', ans + 2), format('$%s\pi\,\text{cm}^3$', ans + c + 5));
          expl_txt := format('$V = \pi \cdot %s^2 \cdot %s = %s\pi\,\text{cm}^3$.', d + 1, c, ans);
        when 6 then
          prompt_txt := format('Eine Strecke von $%s\,\text{cm}$ wird zentrisch mit $k = %s$ gestreckt. Wie lang ist das Bild?', c, d + 1);
          formula_txt := '$a'' = |k| \cdot a$';
          ans := c * (d + 1);
          correct_txt := format('$%s\,\text{cm}$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s\,\text{cm}$', ans + 3), format('$%s\,\text{cm}$', ans - 2), format('$%s\,\text{cm}$', c * (d + 2) + 1));
          expl_txt := format('$a'' = %s \cdot %s\,\text{cm} = %s\,\text{cm}$.', d + 1, c, ans);
        when 7 then
          prompt_txt := 'Wie ist $\sin(\alpha)$ im rechtwinkligen Dreieck definiert?';
          formula_txt := '$\sin(\alpha) = \; ?$';
          correct_txt := 'Gegenkathete / Hypotenuse';
          opts := jsonb_build_array(correct_txt, 'Ankathete / Hypotenuse', 'Gegenkathete / Ankathete', 'Hypotenuse / Gegenkathete');
          expl_txt := 'Der Sinus ist das Verhältnis von Gegenkathete zur Hypotenuse.';
        when 8 then
          prompt_txt := 'Welchen exakten Wert hat $\tan(45^{\circ})$?';
          formula_txt := '$\tan(45^{\circ}) = \frac{\sin(45^{\circ})}{\cos(45^{\circ})}$';
          correct_txt := '$1$';
          opts := jsonb_build_array(correct_txt, '$0$', '$\frac{1}{2}$', '$\sqrt{2}$');
          expl_txt := 'Bei $45^{\circ}$ sind beide Katheten gleich lang, also $\tan(45^{\circ}) = 1$.';
        when 9 then
          prompt_txt := format('Berechne die Fläche eines Kreises mit Radius $r = %s\,\text{cm}$.', c);
          formula_txt := '$A = \pi \cdot r^2$';
          correct_txt := format('$%s\pi\,\text{cm}^2$', c * c);
          opts := jsonb_build_array(correct_txt, format('$%s\pi\,\text{cm}^2$', c * c + 3), format('$%s\pi\,\text{cm}^2$', c), format('$%s\pi\,\text{cm}^2$', 4 * c * c));
          expl_txt := format('$A = \pi \cdot %s^2 = %s\pi\,\text{cm}^2$.', c, c * c);
        when 10 then
          prompt_txt := format('Berechne das Volumen einer quadratischen Pyramide ($a = %s\,\text{cm}$, $h = %s\,\text{cm}$).', 3, c * 2);
          formula_txt := '$V = \frac{1}{3} \cdot a^2 \cdot h$';
          ans := 3 * c * 2;
          correct_txt := format('$%s\,\text{cm}^3$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s\,\text{cm}^3$', ans * 3), format('$%s\,\text{cm}^3$', ans + 6), format('$%s\,\text{cm}^3$', 9 + c * 2 + 2));
          expl_txt := format('$V = \frac{1}{3} \cdot 9 \cdot %s = 3 \cdot %s = %s\,\text{cm}^3$.', c * 2, c * 2, ans);
        else
          prompt_txt := format('Ein Würfel hat Kantenlänge $a = %s\,\text{cm}$. Wie groß ist seine Oberfläche $O$?', c);
          formula_txt := '$O = 6 \cdot a^2$';
          ans := 6 * c * c;
          opts := jsonb_build_array(
            format('$%s\,\text{cm}^2$', ans),
            format('$%s\,\text{cm}^2$', ans + 12),
            format('$%s\,\text{cm}^2$', 4 * c * c),
            format('$%s\,\text{cm}^2$', 6 * c)
          );
          correct_txt := format('$%s\,\text{cm}^2$', ans);
          expl_txt := format('Ein Würfel hat $6$ quadratische Seitenflächen: $O = 6 \cdot %s^2 = %s\,\text{cm}^2$.', c, ans);
      end case;

    elsif topic_kind = 'trigo_exp' then
      case variant
        when 0 then
          prompt_txt := 'Löse die Exponentialgleichung nach $x$ auf.';
          formula_txt := format('$2^x = %s$', (2 ^ (d + 2))::int);
          correct_txt := format('$x = %s$', d + 2);
          opts := jsonb_build_array(correct_txt, format('$x = %s$', d + 1), format('$x = %s$', d + 3), format('$x = %s$', (2 ^ d)::int + 10));
          expl_txt := format('Da $2^{%s} = %s$ gilt, ist $x = %s$.', d + 2, (2 ^ (d + 2))::int, d + 2);
        when 1 then
          prompt_txt := format('Ein Bestand wächst jährlich um $%s\%%$. Wie lautet der Faktor $q$?', b * 3);
          formula_txt := '$q = 1 + \frac{p}{100}$';
          correct_txt := format('$%s$', replace(to_char(1 + (b * 3)::numeric / 100, 'FM90.00'), '.', ','));
          opts := jsonb_build_array(
            correct_txt,
            format('$%s$', replace(to_char((b * 3)::numeric / 100, 'FM90.00'), '.', ',')),
            format('$%s$', replace(to_char(1 - (b * 3)::numeric / 100, 'FM90.00'), '.', ',')),
            format('$%s$', replace(to_char(1 + (b * 3)::numeric / 10, 'FM90.00'), '.', ','))
          );
          expl_txt := format('$q = 1 + \frac{%s}{100} = %s$.', b * 3, replace(to_char(1 + (b * 3)::numeric / 100, 'FM90.00'), '.', ','));
        when 2 then
          prompt_txt := format('Ein Wert sinkt pro Jahr um $%s\%%$. Wie lautet der Zerfallsfaktor $q$?', c * 5);
          formula_txt := '$q = 1 - \frac{p}{100}$';
          correct_txt := format('$%s$', replace(to_char(1 - (c * 5)::numeric / 100, 'FM90.00'), '.', ','));
          opts := jsonb_build_array(
            correct_txt,
            format('$%s$', replace(to_char((c * 5)::numeric / 100, 'FM90.00'), '.', ',')),
            format('$%s$', replace(to_char(1 + (c * 5)::numeric / 100, 'FM90.00'), '.', ',')),
            format('$-%s$', replace(to_char((c * 5)::numeric / 100, 'FM90.00'), '.', ','))
          );
          expl_txt := format('$q = 1 - \frac{%s}{100} = %s$.', c * 5, replace(to_char(1 - (c * 5)::numeric / 100, 'FM90.00'), '.', ','));
        when 3 then
          prompt_txt := 'Berechne den Zehnerlogarithmus exakt.';
          formula_txt := format('$\log_{10}(%s) = \; ?$', (10 ^ d)::int);
          correct_txt := format('$%s$', d);
          opts := jsonb_build_array(correct_txt, format('$%s$', d + 1), format('$%s$', d - 1), format('$%s$', 10 * d));
          expl_txt := format('Wegen $10^{%s} = %s$ ist $\log_{10}(%s) = %s$.', d, (10 ^ d)::int, (10 ^ d)::int, d);
        when 4 then
          prompt_txt := 'Berechne den Zweierlogarithmus.';
          formula_txt := format('$\log_{2}(%s) = \; ?$', (2 ^ (d + 1))::int);
          correct_txt := format('$%s$', d + 1);
          opts := jsonb_build_array(correct_txt, format('$%s$', d), format('$%s$', d + 2), format('$%s$', (2 ^ d)::int + 5));
          expl_txt := format('$2^{%s} = %s \Rightarrow \log_2(%s) = %s$.', d + 1, (2 ^ (d + 1))::int, (2 ^ (d + 1))::int, d + 1);
        when 5 then
          prompt_txt := 'Rechne den Winkel ins Bogenmaß um.';
          formula_txt := '$\alpha = 60^{\circ}$';
          correct_txt := '$\frac{\pi}{3}$';
          opts := jsonb_build_array(correct_txt, '$\frac{\pi}{6}$', '$\frac{\pi}{4}$', '$\frac{\pi}{2}$');
          expl_txt := '$x = 60^{\circ} \cdot \frac{\pi}{180^{\circ}} = \frac{\pi}{3}$.';
        when 6 then
          prompt_txt := 'Bestimme die Amplitude der Sinusfunktion.';
          formula_txt := format('$f(x) = %s \cdot \sin(%sx)$', a, c);
          correct_txt := format('$%s$', a);
          opts := jsonb_build_array(correct_txt, format('$%s$', a + 1), format('$%s$', a * c), '$1$');
          expl_txt := format('Bei $f(x) = a \cdot \sin(bx)$ gibt $|a| = %s$ die Amplitude an.', a);
        when 7 then
          prompt_txt := 'Welche Periode $p$ hat diese Sinusfunktion?';
          formula_txt := '$f(x) = \sin(2x)$';
          correct_txt := '$\pi$';
          opts := jsonb_build_array(correct_txt, '$2\pi$', '$\frac{\pi}{2}$', '$4\pi$');
          expl_txt := 'Mit $p = \frac{2\pi}{b}$ und $b = 2$ folgt $p = \frac{2\pi}{2} = \pi$.';
        when 8 then
          prompt_txt := 'Wende das Logarithmusgesetz für Produkte an.';
          formula_txt := format('$\log_{10}(%s) + \log_{10}(%s)$', a, c);
          correct_txt := format('$\log_{10}(%s)$', a * c);
          opts := jsonb_build_array(correct_txt, format('$\log_{10}(%s)$', a + c), format('$\log_{10}\left(\frac{%s}{%s}\right)$', a, c), format('$%s \cdot \log_{10}(%s)$', a, c));
          expl_txt := format('$\log(u) + \log(v) = \log(u \cdot v) = \log_{10}(%s \cdot %s) = \log_{10}(%s)$.', a, c, a * c);
        when 9 then
          prompt_txt := 'Welchen Wert hat jeder Logarithmus von $1$?';
          formula_txt := format('$\log_{%s}(1) = \; ?$', c);
          correct_txt := '$0$';
          opts := jsonb_build_array(correct_txt, '$1$', format('$%s$', c), 'Nicht definiert');
          expl_txt := format('Da $%s^0 = 1$ gilt, ist $\log_{%s}(1) = 0$.', c, c);
        when 10 then
          prompt_txt := format('Ein Startwert von $%s$ verdoppelt sich $3$-mal. Wie groß ist der Endwert?', a * 10);
          formula_txt := format('$N(3) = %s \cdot 2^3$', a * 10);
          correct_txt := format('$%s$', a * 80);
          opts := jsonb_build_array(correct_txt, format('$%s$', a * 60), format('$%s$', a * 40), format('$%s$', a * 160));
          expl_txt := format('$2^3 = 8$, also $%s \cdot 8 = %s$.', a * 10, a * 80);
        else
          prompt_txt := 'Rechne das Bogenmaß zurück ins Gradmaß.';
          formula_txt := '$x = \frac{\pi}{4}$';
          correct_txt := '$45^{\circ}$';
          opts := jsonb_build_array(correct_txt, '$30^{\circ}$', '$60^{\circ}$', '$90^{\circ}$');
          expl_txt := '$\alpha = \frac{\pi}{4} \cdot \frac{180^{\circ}}{\pi} = 45^{\circ}$.';
      end case;

    elsif topic_kind = 'analysis' then
      case variant
        when 0 then
          prompt_txt := 'Bilde die erste Ableitung $f''(x)$.';
          formula_txt := format('$f(x) = %sx^3 + %sx$', a, b);
          correct_txt := format('$%sx^2 + %s$', 3 * a, b);
          opts := jsonb_build_array(correct_txt, format('$%sx^2 + %s$', a, b), format('$%sx^3 + %s$', 3 * a, b), format('$%sx^2$', 3 * a));
          expl_txt := format('Potenz- und Summenregel: $%s \cdot 3x^2 + %s = %sx^2 + %s$.', a, b, 3 * a, b);
        when 1 then
          prompt_txt := format('Berechne die Tangentensteigung $f''(%s)$.', d);
          formula_txt := format('$f(x) = %sx^2 + %sx$', c, b);
          ans := 2 * c * d + b;
          correct_txt := format('$%s$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s$', ans + c), format('$%s$', ans + 2), format('$%s$', ans - b));
          expl_txt := format('$f''(x) = %sx + %s$, also $f''(%s) = %s \cdot %s + %s = %s$.', 2 * c, b, d, 2 * c, d, b, ans);
        when 2 then
          prompt_txt := 'Leite mithilfe der Kettenregel ab.';
          formula_txt := format('$f(x) = e^{%sx}$', c);
          correct_txt := format('$%s \cdot e^{%sx}$', c, c);
          opts := jsonb_build_array(correct_txt, format('$e^{%sx}$', c), format('$%sx \cdot e^{%sx}$', c, c), format('$e^{%sx - 1}$', c));
          expl_txt := format('Äußere Ableitung $e^{%sx}$ mal innere Ableitung $%s$ ergibt $%s \cdot e^{%sx}$.', c, c, c, c);
        when 3 then
          prompt_txt := 'Bestimme die Ableitung der Logarithmusfunktion.';
          formula_txt := format('$f(x) = %s \cdot \ln(x)$', a);
          correct_txt := format('$\frac{%s}{x}$', a);
          opts := jsonb_build_array(correct_txt, format('$\frac{1}{%sx}$', a), format('$%s \cdot e^x$', a), format('$\frac{%s}{x^2}$', a));
          expl_txt := format('Da $(\ln(x))'' = \frac{1}{x}$, gilt $f''(x) = \frac{%s}{x}$.', a);
        when 4 then
          prompt_txt := 'An welcher Stelle $x$ liegt der Tiefpunkt von $f$?';
          if b = c then
            b := b + 2;
          end if;
          formula_txt := format('$f(x) = x^2 - %sx + %s$', 2 * c, b);
          correct_txt := format('$x = %s$', c);
          opts := jsonb_build_array(correct_txt, format('$x = -%s$', c), format('$x = %s$', 2 * c), format('$x = %s$', b));
          expl_txt := format('$f''(x) = 2x - %s = 0 \Rightarrow x = %s$ (mit $f''''(%s) = 2 > 0$).', 2 * c, c, c);
        when 5 then
          prompt_txt := 'Was bedeutet $f''''(x_0) < 0$ bei $f''(x_0) = 0$?';
          formula_txt := '$f''(x_0) = 0 \quad \text{und} \quad f''''(x_0) < 0$';
          correct_txt := 'Lokaler Hochpunkt';
          opts := jsonb_build_array(correct_txt, 'Lokaler Tiefpunkt', 'Wendepunkt', 'Polstelle');
          expl_txt := 'Eine Rechtskrümmung ($f'''' < 0$) an einer waagrechten Tangente ergibt einen Hochpunkt.';
        when 6 then
          prompt_txt := 'Welche Funktion $F(x)$ ist eine Stammfunktion von $f(x)$?';
          formula_txt := format('$f(x) = %sx^{%s}$', d + 2, d + 1);
          correct_txt := format('$x^{%s}$', d + 2);
          opts := jsonb_build_array(correct_txt, format('$%sx^{%s}$', d + 2, d + 2), format('$%sx^{%s}$', (d + 2) * (d + 1), d), format('$x^{%s}$', d + 1));
          expl_txt := format('Ableiten von $F(x) = x^{%s}$ liefert wieder $%sx^{%s}$.', d + 2, d + 2, d + 1);
        when 7 then
          prompt_txt := 'Berechne das bestimmte Integral.';
          formula_txt := format('$\int_{0}^{%s} %sx \, dx$', c, 2 * d);
          ans := d * c * c;
          correct_txt := format('$%s$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s$', ans + 2), format('$%s$', ans + d + 3), format('$%s$', ans - 1));
          expl_txt := format('Stammfunktion $F(x) = %sx^2$: $F(%s) - F(0) = %s \cdot %s = %s$.', d, c, d, c * c, ans);
        when 8 then
          -- Fix duplicate options in analysis variant 8
          prompt_txt := 'Berechne das Integral der konstanten Funktion.';
          formula_txt := format('$\int_{1}^{%s} %s \, dx$', c + 1, a);
          ans := a * c;
          correct_txt := format('$%s$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s$', a * (c + 1)), format('$%s$', a + c), format('$%s$', ans + a + 2));
          expl_txt := format('$[%sx]_{1}^{%s} = %s \cdot %s - %s \cdot 1 = %s$.', a, c + 1, a, c + 1, a, ans);
        when 9 then
          prompt_txt := 'Wie lautet die zweite Ableitung $f''''(x)$?';
          formula_txt := format('$f(x) = %sx^3 - %sx^2 + %s$', d, c, b);
          correct_txt := format('$%sx - %s$', 6 * d, 2 * c);
          opts := jsonb_build_array(correct_txt, format('$%sx^2 - %sx$', 3 * d, 2 * c), format('$%sx - %s$', 3 * d, c), format('$%s$', 6 * d));
          expl_txt := format('$f''(x) = %sx^2 - %sx \Rightarrow f''''(x) = %sx - %s$.', 3 * d, 2 * c, 6 * d, 2 * c);
        when 10 then
          prompt_txt := 'Wie verhält sich $f(x)$ für $x \to +\infty$?';
          formula_txt := format('$f(x) = -%sx^3 + %sx^2$', d, a);
          correct_txt := '$f(x) \to -\infty$';
          opts := jsonb_build_array(correct_txt, '$f(x) \to +\infty$', '$f(x) \to 0$', format('$f(x) \to -%s$', d));
          expl_txt := format('Der Leitterm $-%sx^3$ dominiert und geht für $x \to +\infty$ gegen $-\infty$.', d);
        else
          prompt_txt := 'Welche notwendige Bedingung gilt für jede Wendestelle?';
          formula_txt := '$\text{Wendepunkt bei } x_W$';
          correct_txt := '$f''''(x_W) = 0$';
          opts := jsonb_build_array(correct_txt, '$f''(x_W) = 0$', '$f(x_W) = 0$', '$f''''''(x_W) = 0$');
          expl_txt := 'Am Wendepunkt ändert sich die Krümmung, daher muss $f''''(x_W) = 0$ gelten.';
      end case;

    else
      case variant
        when 0 then
          ans := a * 10 * d;
          prompt_txt := format('Berechne den Erwartungswert $\mu$ bei $n = %s$ und $p = 0,%s$.', a * 100, d);
          formula_txt := '$\mu = n \cdot p$';
          correct_txt := format('$%s$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s$', ans + 10), format('$%s$', ans - 10), format('$%s$', a * d));
          expl_txt := format('$\mu = %s \cdot 0,%s = %s$.', a * 100, d, ans);
        when 1 then
          prompt_txt := 'Berechne die Varianz $V(X)$ bei $n = 100$ und $p = 0,5$.';
          formula_txt := '$V(X) = n \cdot p \cdot (1 - p)$';
          correct_txt := '$25$';
          opts := jsonb_build_array(correct_txt, '$50$', '$5$', '$10$');
          expl_txt := '$V(X) = 100 \cdot 0,5 \cdot 0,5 = 25$.';
        when 2 then
          prompt_txt := 'Berechne das Skalarprodukt der beiden Vektoren.';
          formula_txt := format('$\begin{pmatrix} %s \\ %s \\ 0 \end{pmatrix} \cdot \begin{pmatrix} %s \\ 2 \\ 5 \end{pmatrix}$', a, c, b);
          ans := a * b + c * 2;
          correct_txt := format('$%s$', ans);
          opts := jsonb_build_array(correct_txt, format('$%s$', ans + 5), format('$%s$', a * b), format('$%s$', ans - 2));
          expl_txt := format('$%s \cdot %s + %s \cdot 2 + 0 \cdot 5 = %s$.', a, b, c, ans);
        when 3 then
          prompt_txt := 'Berechne den Betrag (Länge) des Vektors $\vec{v}$.';
          formula_txt := format('$\vec{v} = \begin{pmatrix} %s \\ %s \\ 0 \end{pmatrix}$', 3 * d, 4 * d);
          correct_txt := format('$%s$', 5 * d);
          opts := jsonb_build_array(correct_txt, format('$%s$', 7 * d), format('$%s$', 25 * d * d), format('$%s$', 5 * d + 1));
          expl_txt := format('$|\vec{v}| = \sqrt{%s + %s + 0} = \sqrt{%s} = %s$.', 9 * d * d, 16 * d * d, 25 * d * d, 5 * d);
        when 4 then
          prompt_txt := format('Bestimme den Verbindungsvektor $\overrightarrow{AB}$ für $A(1 \mid 2 \mid 0)$ und $B(%s \mid %s \mid %s)$.', a + 1, c + 2, d);
          formula_txt := '$\overrightarrow{AB} = \vec{B} - \vec{A}$';
          correct_txt := format('$(%s,\; %s,\; %s)$', a, c, d);
          opts := jsonb_build_array(correct_txt, format('$(%s,\; %s,\; %s)$', a + 2, c + 4, d), format('$(-%s,\; -%s,\; -%s)$', a, c, d), format('$(%s,\; %s,\; 0)$', a, c));
          expl_txt := format('Komponentenweise subtrahieren: $(%s - 1,\; %s - 2,\; %s - 0) = (%s,\; %s,\; %s)$.', a + 1, c + 2, d, a, c, d);
        when 5 then
          prompt_txt := 'Lies einen Normalenvektor $\vec{n}$ der Ebene $E$ ab.';
          if b = d then
            b := b + 1;
          end if;
          formula_txt := format('$E:\; %sx_1 - %sx_2 + %sx_3 = %s$', a, c, d, b);
          correct_txt := format('$(%s,\; -%s,\; %s)$', a, c, d);
          opts := jsonb_build_array(correct_txt, format('$(%s,\; %s,\; %s)$', a, c, d), format('$(%s,\; -%s,\; %s)$', a, c, b), format('$(-%s,\; %s,\; %s)$', c, d, b));
          expl_txt := format('Die Koeffizienten vor $x_1, x_2, x_3$ bilden $\vec{n} = (%s,\; -%s,\; %s)$.', a, c, d);
        when 6 then
          if d = 5 then
            d := 4;
          end if;
          prompt_txt := format('Die Wahrscheinlichkeit für Ereignis $A$ ist $P(A) = 0,%s$. Wie groß ist $P(\overline{A})$?', d);
          formula_txt := '$P(\overline{A}) = 1 - P(A)$';
          correct_txt := format('$0,%s$', 10 - d);
          opts := jsonb_build_array(correct_txt, format('$0,%s$', d), format('$1,%s$', d), format('$0,%s$', 9 - d));
          expl_txt := format('Gegenereignis: $1 - 0,%s = 0,%s$.', d, 10 - d);
        when 7 then
          prompt_txt := 'Wann stehen zwei Vektoren $\vec{a}, \vec{b} \neq \vec{0}$ senkrecht aufeinander?';
          formula_txt := '$\vec{a} \perp \vec{b}$';
          correct_txt := '$\vec{a} \cdot \vec{b} = 0$';
          opts := jsonb_build_array(correct_txt, '$\vec{a} \cdot \vec{b} = 1$', '$|\vec{a}| = |\vec{b}|$', '$\vec{a} + \vec{b} = \vec{0}$');
          expl_txt := 'Zwei Vektoren sind genau dann orthogonal, wenn ihr Skalarprodukt $\vec{a} \cdot \vec{b} = 0$ ist.';
        when 8 then
          prompt_txt := 'Zwei faire Münzen werden geworfen. Wie groß ist die Wahrscheinlichkeit für zweimal Kopf?';
          formula_txt := '$P(K, K) = \frac{1}{2} \cdot \frac{1}{2}$';
          correct_txt := '$\frac{1}{4}$';
          opts := jsonb_build_array(correct_txt, '$\frac{1}{2}$', '$\frac{1}{8}$', '$\frac{3}{4}$');
          expl_txt := 'Nach der 1. Pfadregel gilt $\frac{1}{2} \cdot \frac{1}{2} = \frac{1}{4}$.';
        when 9 then
          prompt_txt := 'Multipliziere den Vektor mit dem Skalar.';
          formula_txt := format('$%s \cdot \begin{pmatrix} %s \\ -%s \\ 1 \end{pmatrix}$', c, d, 2);
          correct_txt := format('$(%s,\; -%s,\; %s)$', c * d, 2 * c, c);
          opts := jsonb_build_array(correct_txt, format('$(%s,\; %s,\; %s)$', c * d, 2 * c, c), format('$(%s,\; -%s,\; 1)$', c * d, 2 * c), format('$(%s,\; -%s,\; %s)$', c + d, 2 + c, c + 1));
          expl_txt := format('Jede Komponente wird mit $%s$ multipliziert: $(%s,\; -%s,\; %s)$.', c, c * d, 2 * c, c);
        when 10 then
          prompt_txt := 'Ein fairer Würfel wird geworfen. Wie groß ist $P(\text{Zahl} > 4)$?';
          formula_txt := '$P(E) = \frac{|E|}{|\Omega|}$';
          correct_txt := '$\frac{1}{3}$';
          opts := jsonb_build_array(correct_txt, '$\frac{1}{6}$', '$\frac{1}{2}$', '$\frac{2}{3}$');
          expl_txt := 'Günstige Ergebnisse sind $\{5, 6\}$, also $\frac{2}{6} = \frac{1}{3}$.';
        else
          prompt_txt := 'Addiere die beiden Vektoren komponentenweise.';
          formula_txt := format('$\begin{pmatrix} %s \\ %s \\ 1 \end{pmatrix} + \begin{pmatrix} %s \\ -1 \\ %s \end{pmatrix}$', a, c, d, b);
          correct_txt := format('$(%s,\; %s,\; %s)$', a + d, c - 1, 1 + b);
          opts := jsonb_build_array(correct_txt, format('$(%s,\; %s,\; %s)$', a + d, c + 1, 1 + b), format('$(%s,\; %s,\; %s)$', a - d, c - 1, b), format('$(%s,\; %s,\; %s)$', a * d, c, b));
          expl_txt := format('$(%s + %s,\; %s - 1,\; 1 + %s) = (%s,\; %s,\; %s)$.', a, d, c, b, a + d, c - 1, 1 + b);
      end case;
    end if;

    -- Guarantee 4 strictly unique options
    opts := pg_temp.ensure_4_unique_options(opts, topic_kind, seed + lesson_num * 10 + i);

    -- Rotate options deterministically
    if (seed + lesson_num + i) % 4 = 1 then
      opts := jsonb_build_array(opts->1, opts->0, opts->2, opts->3);
    elsif (seed + lesson_num + i) % 4 = 2 then
      opts := jsonb_build_array(opts->2, opts->1, opts->0, opts->3);
    elsif (seed + lesson_num + i) % 4 = 3 then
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

-- 6. Seed the 18 lessons for ms-10-regel and regenerate ALL lessons with fixed questions & clean titles
do $$
declare
  sec_idx int;
  les_idx int;
  global_order int := 1;
  sec_titles text[] := array['Exponential- & Logarithmusfunktionen', 'Trigonometrie & Sinus', 'Raumgeometrie & Abschlussprüfung'];
  sec_kinds text[] := array['trigo_exp', 'geometrie', 'quadratik'];
  sec_tuts text[] := array['t9', 't8', 't6'];
  sec_short text[] := array['Exponentialfunktionen', 'Trigonometrie', 'Raumgeometrie'];
  les_suffixes text[] := array[
    'Einstieg & Grundlagen',
    'Regeln sicher anwenden',
    'Typische Übungen',
    'Vertiefung & Transfer',
    'Schulaufgaben-Training',
    'Abschnitts-Bonus'
  ];
  les_id text;
  seed_val int;
  rec record;
  kind text;
  les_num int;
begin
  for sec_idx in 1..3 loop
    for les_idx in 1..6 loop
      les_id := format('ms-10-regel-s%s-l%s', sec_idx, les_idx);
      seed_val := abs(hashtext(les_id)) % 89 + 1;
      insert into public.lessons (
        id, course_id, section_index, section_title, sort_order,
        unit_label, title, subtitle, duration_minutes, xp_reward,
        node_type, related_tutorial_id, curriculum_ref, questions
      )
      values (
        les_id,
        'ms-10-regel',
        sec_idx,
        sec_titles[sec_idx],
        global_order,
        case when les_idx = 6 then 'Bonus' else format('Lektion 0%s', les_idx) end,
        case
          when les_idx = 6 then format('Bonus: %s', sec_short[sec_idx])
          else format('%s · %s', sec_short[sec_idx], les_suffixes[les_idx])
        end,
        format('Abschnitt 0%s · %s', sec_idx, sec_titles[sec_idx]),
        case when les_idx = 6 then 5 else 4 end,
        case when les_idx = 6 then 90 else 55 + (sec_idx * 5) end,
        case when les_idx = 6 then 'bonus' else 'lesson' end,
        sec_tuts[sec_idx],
        format('10. Klasse · A%s.L%s', sec_idx, les_idx),
        pg_temp.make_diverse_6_questions_fixed(sec_kinds[sec_idx], les_idx, seed_val)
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

  -- Clean up truncated hyphens in existing lesson titles
  update public.lessons
  set title = replace(title, 'Exponential- · ', 'Exponentialfunktionen · ')
  where title like 'Exponential- · %';

  -- Regenerate all lessons with guaranteed unique & mathematically valid questions
  for rec in
    select l.id, l.section_title, l.sort_order
    from public.lessons l
  loop
    if rec.section_title ilike '%Integral%' or rec.section_title ilike '%Differential%' or rec.section_title ilike '%Kurvendiskussion%' then
      kind := 'analysis';
    elsif rec.section_title ilike '%Stochastik%' or rec.section_title ilike '%Vektor%' or rec.section_title ilike '%Analytische%' then
      kind := 'stochastik';
    elsif rec.section_title ilike '%Exponential%' or rec.section_title ilike '%Logarithmus%' then
      kind := 'trigo_exp';
    elsif rec.section_title ilike '%Quadrat%' or rec.section_title ilike '%Parabel%' then
      kind := 'quadratik';
    elsif rec.section_title ilike '%Geometrie%' or rec.section_title ilike '%Pythagoras%' or rec.section_title ilike '%Trigonometrie%' then
      kind := 'geometrie';
    elsif rec.section_title ilike '%Funktion%' then
      kind := 'funktionen';
    elsif rec.section_title ilike '%Terme%' then
      kind := 'terme';
    else
      kind := 'gleichungen';
    end if;

    les_num := ((rec.sort_order - 1) % 6) + 1;
    seed_val := abs(hashtext(rec.id)) % 89 + 1;

    update public.lessons
    set questions = pg_temp.make_diverse_6_questions_fixed(kind, les_num, seed_val)
    where id = rec.id;
  end loop;
end $$;

-- 7. Server-Side Security: atomic lesson completion RPC & RLS hardening
create or replace function public.complete_lesson_secure(p_lesson_id text, p_score integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_lesson public.lessons%rowtype;
  v_profile public.profiles%rowtype;
  v_existing public.user_lesson_progress%rowtype;
  v_today date := current_date;
  v_clamped_score integer := greatest(0, least(100, coalesce(p_score, 0)));
  v_streak integer := 1;
  v_cursor date := current_date;
  v_weekly_xp integer := 0;
  v_week_minutes integer := 0;
begin
  if v_uid is null then
    raise exception 'Nicht angemeldet.';
  end if;

  select * into v_lesson from public.lessons where id = p_lesson_id;
  if not found then
    raise exception 'Lektion nicht gefunden.';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'Profil nicht gefunden.';
  end if;

  select * into v_existing
  from public.user_lesson_progress
  where user_id = v_uid and lesson_id = p_lesson_id;

  if found and v_existing.status = 'completed' then
    return jsonb_build_object('already_completed', true);
  end if;

  insert into public.user_lesson_progress (user_id, lesson_id, status, score, completed_at)
  values (v_uid, p_lesson_id, 'completed', v_clamped_score, now())
  on conflict (user_id, lesson_id) do update set
    status = 'completed',
    score = excluded.score,
    completed_at = excluded.completed_at;

  insert into public.daily_activity (user_id, activity_date, minutes_learned, lessons_completed, xp_earned)
  values (v_uid, v_today, v_lesson.duration_minutes, 1, v_lesson.xp_reward)
  on conflict (user_id, activity_date) do update set
    minutes_learned = public.daily_activity.minutes_learned + excluded.minutes_learned,
    lessons_completed = public.daily_activity.lessons_completed + 1,
    xp_earned = public.daily_activity.xp_earned + excluded.xp_earned;

  -- Compute consecutive daily streak ending today
  v_streak := 0;
  loop
    exit when not exists (
      select 1 from public.daily_activity
      where user_id = v_uid
        and activity_date = v_cursor
        and (lessons_completed > 0 or minutes_learned > 0)
    );
    v_streak := v_streak + 1;
    v_cursor := v_cursor - 1;
  end loop;
  v_streak := greatest(1, v_streak);

  -- Compute rolling 7-day weekly XP & minutes
  select
    coalesce(sum(xp_earned), 0),
    coalesce(sum(minutes_learned), 0)
  into v_weekly_xp, v_week_minutes
  from public.daily_activity
  where user_id = v_uid
    and activity_date >= (v_today - 6);

  perform set_config('app.allow_stats_update', 'on', true);

  update public.profiles
  set
    weekly_xp = v_weekly_xp,
    total_xp = total_xp + v_lesson.xp_reward,
    total_minutes_week = v_week_minutes,
    streak_days = v_streak,
    best_streak_days = greatest(best_streak_days, v_streak),
    updated_at = now()
  where id = v_uid;

  insert into public.leaderboard_entries (
    id, user_id, display_name, avatar_initials, streak_days, weekly_xp,
    trend, league_tier, school_type, grade_level, updated_at
  )
  values (
    'user-' || v_uid::text,
    v_uid,
    coalesce(nullif(split_part(v_profile.full_name, ' ', 1), ''), v_profile.full_name, 'Du'),
    v_profile.avatar_initials,
    v_streak,
    v_weekly_xp,
    'up',
    4,
    v_profile.school_type,
    v_profile.grade_level,
    now()
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    avatar_initials = excluded.avatar_initials,
    streak_days = excluded.streak_days,
    weekly_xp = excluded.weekly_xp,
    trend = 'up',
    school_type = excluded.school_type,
    grade_level = excluded.grade_level,
    updated_at = now();

  return jsonb_build_object(
    'already_completed', false,
    'xp_reward', v_lesson.xp_reward,
    'streak_days', v_streak,
    'weekly_xp', v_weekly_xp
  );
end;
$$;

grant execute on function public.complete_lesson_secure(text, integer) to authenticated;

-- Trigger preventing direct client tampering with XP / streak columns on profiles
create or replace function public.protect_profile_stats()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.allow_stats_update', true) is distinct from 'on'
     and current_user in ('authenticated', 'anon') then
    new.weekly_xp := old.weekly_xp;
    new.total_xp := old.total_xp;
    new.total_minutes_week := old.total_minutes_week;
    new.streak_days := old.streak_days;
    new.best_streak_days := old.best_streak_days;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_stats on public.profiles;
create trigger trg_protect_profile_stats
  before update on public.profiles
  for each row
  execute function public.protect_profile_stats();

-- Prevent students from creating arbitrary global courses
drop policy if exists "courses_insert_authenticated" on public.courses;

-- Protect leaderboard_entries stats from direct client manipulation while allowing display_name/curriculum sync
create or replace function public.protect_leaderboard_stats()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.allow_stats_update', true) is distinct from 'on'
     and current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.weekly_xp := 0;
      new.streak_days := 1;
      new.league_tier := 4;
    else
      new.weekly_xp := old.weekly_xp;
      new.streak_days := old.streak_days;
      new.league_tier := old.league_tier;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_leaderboard_stats on public.leaderboard_entries;
create trigger trg_protect_leaderboard_stats
  before insert or update on public.leaderboard_entries
  for each row
  execute function public.protect_leaderboard_stats();
