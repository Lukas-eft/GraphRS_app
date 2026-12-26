-- ============================================================================
-- Graph.rs(a) — Curriculum v2 Generator (Grades 8–10 / Middle School)
-- Function: public._gen_v2_middle(topic_kind text, lesson_num int, seed int, lang text)
--
-- Topics (8 misconception-driven variants each, 6 questions per call, DE/EN/RU):
--   1. v2_terme_binom     — Minus-brackets, binomial traps, factoring, fractions, match_pairs
--   2. v2_lin_funktionen  — Slope/intercept swap, signs, parallel/perp, zeros, slope_triangle
--   3. v2_quadratisch     — ± root trap, vertex sign flip, discriminant, Vieta, text input
--   4. v2_pythagoras_trig — Hypotenuse/leg swap, √(a²+b²), trig ratios, circle r/d, angle_slider
--   5. v2_potenzen_log    — a⁰, a⁻ⁿ, (aᵐ)ⁿ, exp vs linear growth, logarithms, match_pairs
-- ============================================================================

create or replace function public._gen_v2_middle(
  topic_kind text,
  lesson_num int,
  seed int,
  lang text default 'de'
)
returns jsonb
language plpgsql
as $$
declare
  qs jsonb := '[]'::jsonb;
  i int;
  v_seed int := abs(coalesce(seed, 1));
  v_les int := greatest(1, abs(coalesce(lesson_num, 1)));
  variant int;

  a int;
  b int;
  c int;
  d int;
  e int;

  -- General helper vars
  k int;
  m_val int;
  n_val int;
  p_val int;
  q_val int;
  r_val int;
  s_val int;
  t_val int;
  x_val int;
  y_val int;
  ans int;
  sub_idx int;
  sgn int;
  u_str text;
  tmp1 text;
  tmp2 text;
  tmp3 text;
  log_sub text;

  -- Question assembly fields
  q_type text;
  p_txt text;
  f_txt text;
  c_txt text;
  o1 text;
  o2 text;
  o3 text;
  fb1 text;
  fb2 text;
  fb3 text;
  e_txt text;
  accepted jsonb;
  icfg jsonb;

  -- Deduplication & shuffle
  arr text[];
  cand text;
  opts jsonb;
  rot int;
  guard_k int;
begin
  for i in 0..5 loop
    variant := ((v_les - 1) * 2 + i) % 8;

    -- Compact, classroom-friendly positive parameters
    a := ((v_seed * 7 + v_les * 3 + i * 5) % 5) + 2;    -- 2..6
    b := ((v_seed * 11 + v_les * 5 + i * 3) % 4) + 2;   -- 2..5
    c := ((v_seed * 5 + v_les * 2 + i * 7) % 5) + 2;    -- 2..6
    d := ((v_seed * 3 + v_les * 4 + i * 2) % 4) + 1;    -- 1..4
    e := ((v_seed * 13 + v_les * 7 + i * 3) % 5) + 1;   -- 1..5

    q_type := 'choice';
    p_txt := '';
    f_txt := '';
    c_txt := '';
    o1 := '';
    o2 := '';
    o3 := '';
    fb1 := null;
    fb2 := null;
    fb3 := null;
    e_txt := '';
    accepted := null;
    icfg := null;

    -- ========================================================================
    -- 1) v2_terme_binom
    -- ========================================================================
    if topic_kind = 'v2_terme_binom' then
      case variant
        when 0 then
          -- Minus-before-brackets trap: k - b(x - c) where k = a + b
          k := a + b;
          p_val := k + b * c;
          q_val := k - b * c;
          r_val := k + c;
          tmp1 := case
            when q_val > 0 then format(' + %s', q_val)
            when q_val < 0 then format(' - %s', abs(q_val))
            else ''
          end;
          p_txt := case lang
            when 'en' then 'Simplify the expression:'
            when 'ru' then 'Упрости выражение:'
            else 'Vereinfache den Term:'
          end;
          f_txt := format('$%s - %s(x - %s)$', k, b, c);
          c_txt := format('$-%sx + %s$', b, p_val);
          o1 := format('$-%sx%s$', b, tmp1);
          o2 := format('$-%sx + %s$', b, r_val);
          o3 := format('$%sx - %s$', a, a * c);
          fb1 := format('$%sx + %s$', b, p_val);
          fb2 := format('$-%sx - %s$', b, p_val);
          e_txt := case lang
            when 'en' then format('Distribute $-%s$ to both terms inside the bracket: $%s - %sx + %s = -%sx + %s$. Trap: $-%s \cdot (-%s)$ is positive ($+%s$), not negative, and you must multiply $-%s$ before subtracting from $%s$.', b, k, b, b * c, b, p_val, b, c, b * c, b, k)
            when 'ru' then format('Раскрой скобки, умножая на $-%s$: $%s - %sx + %s = -%sx + %s$. Ловушка: $-%s \cdot (-%s)$ даёт $+%s$, а не минус, и нельзя вычитать $%s - %s$ до умножения.', b, k, b, b * c, b, p_val, b, c, b * c, k, b)
            else format('Multipliziere $-%s$ in die Klammer: $%s - %sx + %s = -%sx + %s$. Falle: Minus mal Minus ergibt $+%s$ (nicht $-%s$), und Punkt-vor-Strich verbietet $%s - %s$ vor dem Ausmultiplizieren.', b, k, b, b * c, b, p_val, b * c, b * c, k, b)
          end;

        when 1 then
          -- Freshman's Dream: (x + p)^2 != x^2 + p^2
          p_val := a + 1; -- 3..7 so p^2 != 2p
          p_txt := case lang
            when 'en' then 'Expand the expression:'
            when 'ru' then 'Раскрой скобки:'
            else 'Löse die Klammer auf:'
          end;
          f_txt := format('$(x + %s)^2$', p_val);
          c_txt := format('$x^2 + %sx + %s$', 2 * p_val, p_val * p_val);
          o1 := format('$x^2 + %s$', p_val * p_val);
          o2 := format('$x^2 + %sx + %s$', p_val, p_val * p_val);
          o3 := format('$x^2 + %sx + %s$', 2 * p_val, 2 * p_val);
          e_txt := case lang
            when 'en' then format('$(x + %s)^2 = (x + %s)(x + %s) = x^2 + %sx + %s$. Trap: $(x + a)^2$ is never just $x^2 + a^2$ — the middle term $2ax$ must not be skipped.', p_val, p_val, p_val, 2 * p_val, p_val * p_val)
            when 'ru' then format('$(x + %s)^2 = (x + %s)(x + %s) = x^2 + %sx + %s$. Ловушка: нельзя просто возвести каждое слагаемое в квадрат и потерять удвоенное произведение $2ax$.', p_val, p_val, p_val, 2 * p_val, p_val * p_val)
            else format('1. binomische Formel: $(x + %s)^2 = x^2 + 2 \cdot %s \cdot x + %s^2 = x^2 + %sx + %s$. Falle: $(x + a)^2 \ne x^2 + a^2$ — der Mittelterm $2ax$ fehlt sonst.', p_val, p_val, p_val, 2 * p_val, p_val * p_val)
          end;

        when 2 then
          -- (x - p)^2 sign trap
          p_val := a + 1; -- 3..7
          p_txt := case lang
            when 'en' then 'Expand completely:'
            when 'ru' then 'Раскрой скобки и упрости:'
            else 'Multipliziere vollständig aus:'
          end;
          f_txt := format('$(x - %s)^2$', p_val);
          c_txt := format('$x^2 - %sx + %s$', 2 * p_val, p_val * p_val);
          o1 := format('$x^2 - %sx - %s$', 2 * p_val, p_val * p_val);
          o2 := format('$x^2 - %s$', p_val * p_val);
          o3 := format('$x^2 + %sx + %s$', 2 * p_val, p_val * p_val);
          e_txt := case lang
            when 'en' then format('$(x - %s)^2 = x^2 - 2 \cdot %s \cdot x + (-%s)^2 = x^2 - %sx + %s$. Trap: squaring $-%s$ gives $+%s$, never $-%s$, and the middle term is missing in $x^2 - %s$.', p_val, p_val, p_val, 2 * p_val, p_val * p_val, p_val, p_val * p_val, p_val * p_val, p_val * p_val)
            when 'ru' then format('$(x - %s)^2 = x^2 - %sx + (-%s)^2 = x^2 - %sx + %s$. Ловушка: $(-%s)^2 = +%s$, а не минус; также нельзя забывать средний член $-%sx$.', p_val, 2 * p_val, p_val, 2 * p_val, p_val * p_val, p_val, p_val * p_val, 2 * p_val)
            else format('2. binomische Formel: $(x - %s)^2 = x^2 - %sx + (-%s)^2 = x^2 - %sx + %s$. Falle: Der letzte Term ist stets positiv ($+%s$), und es ist nicht $x^2 - %s$.', p_val, 2 * p_val, p_val, 2 * p_val, p_val * p_val, p_val * p_val, p_val * p_val)
          end;

        when 3 then
          -- Factoring difference of squares: b^2 x^2 - q^2
          p_val := (b % 3) + 2; -- 2..4
          q_val := c + 1;       -- 3..7
          p_txt := case lang
            when 'en' then 'Factor the expression completely:'
            when 'ru' then 'Разложи выражение на множители:'
            else 'Faktorisiere den Term vollständig:'
          end;
          f_txt := format('$%sx^2 - %s$', p_val * p_val, q_val * q_val);
          c_txt := format('$(%sx + %s)(%sx - %s)$', p_val, q_val, p_val, q_val);
          o1 := format('$(%sx - %s)^2$', p_val, q_val);
          o2 := format('$(%sx + %s)(%sx - %s)$', p_val * p_val, q_val, p_val * p_val, q_val);
          o3 := format('$(%sx + %s)^2$', p_val, q_val);
          e_txt := case lang
            when 'en' then format('Difference of squares: $u^2 - v^2 = (u + v)(u - v)$ with $u = %sx$ and $v = %s$, so $(%sx + %s)(%sx - %s)$. Trap: take the square root of $%s$ too, and do not confuse it with $(%sx - %s)^2$.', p_val, q_val, p_val, q_val, p_val, q_val, p_val * p_val, p_val, q_val)
            when 'ru' then format('Разность квадратов: $u^2 - v^2 = (u + v)(u - v)$ при $u = %sx$ и $v = %s$, поэтому $(%sx + %s)(%sx - %s)$. Ловушка: нужно извлечь корень из $%s$, и это не квадрат разности.', p_val, q_val, p_val, q_val, p_val, q_val, p_val * p_val)
            else format('3. binomische Formel rückwärts: $%sx^2 - %s = (%sx)^2 - %s^2 = (%sx + %s)(%sx - %s)$. Falle: Ziehe die Wurzel auch aus $%s$, und verwechsle es nicht mit $(%sx - %s)^2$.', p_val * p_val, q_val * q_val, p_val, q_val, p_val, q_val, p_val, q_val, p_val * p_val, p_val, q_val)
          end;

        when 4 then
          -- Fractional equation trap: x/p + x/q = (p+q)*a
          sub_idx := d % 3;
          if sub_idx = 0 then
            p_val := 2; q_val := 3;
          elsif sub_idx = 1 then
            p_val := 3; q_val := 4;
          else
            p_val := 2; q_val := 5;
          end if;
          r_val := p_val + q_val;
          k := p_val * q_val; -- LCD
          ans := k * a;
          p_txt := case lang
            when 'en' then 'Solve the equation for $x$:'
            when 'ru' then 'Реши уравнение относительно $x$:'
            else 'Löse die Gleichung nach $x$ auf:'
          end;
          f_txt := format('$\frac{x}{%s} + \frac{x}{%s} = %s$', p_val, q_val, r_val * a);
          c_txt := format('$x = %s$', ans);
          o1 := format('$x = %s$', r_val * r_val * a);
          o2 := format('$x = %s$', a);
          o3 := format('$x = %s$', k * r_val * a);
          e_txt := case lang
            when 'en' then format('Multiply every term by the common denominator $%s$: $%sx + %sx = %s \Rightarrow %sx = %s \Rightarrow x = %s$. Trap: never add denominators ($\frac{x}{%s}$) and never forget to multiply the right-hand side by $%s$.', k, q_val, p_val, k * r_val * a, r_val, k * r_val * a, ans, r_val, k)
            when 'ru' then format('Умножь обе части на общий знаменатель $%s$: $%sx + %sx = %s \Rightarrow %sx = %s \Rightarrow x = %s$. Ловушка: нельзя складывать знаменатели и забывать умножить правую часть на $%s$.', k, q_val, p_val, k * r_val * a, r_val, k * r_val * a, ans, k)
            else format('Multipliziere alle Terme mit dem Hauptnenner $%s$: $%sx + %sx = %s \Rightarrow %sx = %s \Rightarrow x = %s$. Falle: Nenner darf man nicht addieren, und auch die rechte Seite muss mit $%s$ multipliziert werden.', k, q_val, p_val, k * r_val * a, r_val, k * r_val * a, ans, k)
          end;

        when 5 then
          -- Text input: evaluate a - b(x - c_val) where x - c_val is NEGATIVE
          q_type := 'text';
          p_val := c + 2;           -- 4..8
          x_val := p_val - (d % 3 + 1); -- x - p_val in {-3,-2,-1}
          ans := a - b * (x_val - p_val);
          p_txt := case lang
            when 'en' then format('Evaluate the expression for $x = %s$:', x_val)
            when 'ru' then format('Найди значение выражения при $x = %s$:', x_val)
            else format('Berechne den Wert des Terms für $x = %s$:', x_val)
          end;
          f_txt := format('$%s - %s(x - %s)$', a, b, p_val);
          c_txt := format('%s', ans);
          accepted := jsonb_build_array(format('%s', ans));
          e_txt := case lang
            when 'en' then format('Substitute $x = %s$: $%s - %s(%s - %s) = %s - %s(%s) = %s + %s = %s$. Trap: $-%s \cdot (%s)$ is positive, not negative.', x_val, a, b, x_val, p_val, a, b, x_val - p_val, a, ans - a, ans, b, x_val - p_val)
            when 'ru' then format('Подставь $x = %s$: $%s - %s(%s - %s) = %s - %s(%s) = %s + %s = %s$. Ловушка: $-%s \cdot (%s)$ даёт плюс, а не минус.', x_val, a, b, x_val, p_val, a, b, x_val - p_val, a, ans - a, ans, b, x_val - p_val)
            else format('Einsetzen von $x = %s$: $%s - %s(%s - %s) = %s - %s(%s) = %s + %s = %s$. Falle: $-%s \cdot (%s)$ ergibt eine positive Zahl.', x_val, a, b, x_val, p_val, a, b, x_val - p_val, a, ans - a, ans, b, x_val - p_val)
          end;

        when 6 then
          -- Subtracting parentheses: (a*x - b) - (p*x - q) where p = a + e, q = b + d
          p_val := a + e;
          q_val := b + d;
          p_txt := case lang
            when 'en' then 'Simplify the expression:'
            when 'ru' then 'Упрости выражение:'
            else 'Fasse den Term zusammen:'
          end;
          f_txt := format('$(%sx - %s) - (%sx - %s)$', a, b, p_val, q_val);
          c_txt := format('$-%sx + %s$', e, d);
          o1 := format('$-%sx - %s$', e, b + q_val);
          o2 := format('$%sx + %s$', a + p_val, d);
          o3 := format('$%sx + %s$', e, d);
          fb1 := format('$-%sx - %s$', e, d);
          fb2 := format('$%sx - %s$', e, b + q_val);
          e_txt := case lang
            when 'en' then format('Drop the brackets: $%sx - %s - %sx + %s = (%s - %s)x + (-%s + %s) = -%sx + %s$. Trap: the minus before the second bracket flips the sign of $-%s$ to $+%s$.', a, b, p_val, q_val, a, p_val, b, q_val, e, d, q_val, q_val)
            when 'ru' then format('Раскрой скобки: $%sx - %s - %sx + %s = -%sx + %s$. Ловушка: минус перед второй скобкой меняет знак перед $%s$ на плюс.', a, b, p_val, q_val, e, d, q_val)
            else format('Klammern auflösen: $%sx - %s - %sx + %s = -%sx + %s$. Falle: Das Minus vor der zweiten Klammer dreht das Zeichen von $-%s$ zu $+%s$ um.', a, b, p_val, q_val, e, d, q_val, q_val)
          end;

        else
          -- match_pairs (Unicode text — rendered without KaTeX)
          q_type := 'match_pairs';
          p_val := (a % 4) + 2; -- 2..5
          q_val := p_val + 1;   -- 3..6
          p_txt := case lang
            when 'en' then 'Match each expression with its equivalent expanded form.'
            when 'ru' then 'Сопоставь каждое выражение с его эквивалентным видом.'
            else 'Ordne jeden Term seiner äquivalenten umgeformten Darstellung zu.'
          end;
          f_txt := '';
          c_txt := 'all_matched';
          icfg := jsonb_build_object(
            'pairs', jsonb_build_array(
              jsonb_build_object('left', format('(x + %s)²', p_val), 'right', format('x² + %sx + %s', 2 * p_val, p_val * p_val)),
              jsonb_build_object('left', format('(x - %s)²', p_val), 'right', format('x² - %sx + %s', 2 * p_val, p_val * p_val)),
              jsonb_build_object('left', format('(x + %s)(x - %s)', p_val, p_val), 'right', format('x² - %s', p_val * p_val)),
              jsonb_build_object('left', format('%s - 2(x - %s)', q_val, p_val), 'right', format('-2x + %s', q_val + 2 * p_val))
            )
          );
          e_txt := case lang
            when 'en' then format('Check the signs carefully: $(x - %s)^2$ ends with $+%s$, $(x+%s)(x-%s)$ has no middle term, and $-2(x-%s) = -2x + %s$.', p_val, p_val * p_val, p_val, p_val, p_val, 2 * p_val)
            when 'ru' then format('Следи за знаками: $(x - %s)^2$ оканчивается на $+%s$, в $(x+%s)(x-%s)$ нет среднего члена, а $-2(x-%s) = -2x + %s$.', p_val, p_val * p_val, p_val, p_val, p_val, 2 * p_val)
            else format('Achte genau auf die Vorzeichen: $(x - %s)^2$ endet auf $+%s$, bei $(x+%s)(x-%s)$ fällt der Mittelterm weg, und $-2(x-%s) = -2x + %s$.', p_val, p_val * p_val, p_val, p_val, p_val, 2 * p_val)
          end;
      end case;

    -- ========================================================================
    -- 2) v2_lin_funktionen
    -- ========================================================================
    elsif topic_kind = 'v2_lin_funktionen' then
      case variant
        when 0 then
          -- Swapping slope m and y-intercept t (written in reversed order: t + mx)
          sgn := case when d % 2 = 0 then -1 else 1 end;
          m_val := sgn * a;     -- |m| in 2..6
          t_val := b + 2;       -- 4..7
          if abs(m_val) = abs(t_val) then
            t_val := t_val + 1;
          end if;
          tmp1 := case when lang = 'de' then 't' else 'b' end;
          p_txt := case lang
            when 'en' then 'Determine the slope $m$ and y-intercept $b$ of the line:'
            when 'ru' then 'Определи угловой коэффициент $m$ и свободный член $b$ прямой:'
            else 'Bestimme Steigung $m$ und y-Achsenabschnitt $t$ der Geraden:'
          end;
          f_txt := case
            when m_val > 0 then format('$f(x) = %s + %sx$', t_val, m_val)
            else format('$f(x) = %s - %sx$', t_val, abs(m_val))
          end;
          c_txt := format('$m = %s,\; %s = %s$', m_val, tmp1, t_val);
          o1 := format('$m = %s,\; %s = %s$', t_val, tmp1, m_val);
          o2 := format('$m = %s,\; %s = %s$', -m_val, tmp1, t_val);
          o3 := format('$m = %s,\; %s = %s$', -t_val, tmp1, -m_val);
          fb1 := format('$m = %s,\; %s = %s$', m_val, tmp1, -t_val);
          e_txt := case lang
            when 'en' then format('Rewrite in standard form $f(x) = %sx + %s$: the coefficient of $x$ is always the slope ($m = %s$), and the constant is the y-intercept ($b = %s$). Trap: do not pick the first number as $m$ or drop the sign.', m_val, t_val, m_val, t_val)
            when 'ru' then format('Перепиши в виде $f(x) = %sx + %s$: коэффициент при $x$ — это наклон ($m = %s$), а свободное число — пересечение с осью $y$ ($b = %s$). Ловушка: не бери первое число как $m$ и не теряй минус.', m_val, t_val, m_val, t_val)
            else format('Ordne nach $f(x) = %sx + %s$: Der Faktor vor $x$ ist immer die Steigung ($m = %s$), die Konstante ist der y-Achsenabschnitt ($t = %s$). Falle: Nicht einfach die erste Zahl als $m$ ablesen oder das Minus weglassen.', m_val, t_val, m_val, t_val)
          end;

        when 1 then
          -- Sign of slope from two points
          x_val := d;           -- 1..4
          p_val := b;           -- dx in 2..5
          sgn := case when a % 2 = 0 then -1 else 1 end;
          m_val := sgn * ((e % 3) + 2); -- ±2, ±3, ±4
          y_val := c;           -- 2..6
          t_val := y_val + m_val * p_val; -- y2
          p_txt := case lang
            when 'en' then 'Calculate the slope $m$ of the line passing through these two points:'
            when 'ru' then 'Вычисли угловой коэффициент $m$ прямой, проходящей через точки:'
            else 'Berechne die Steigung $m$ der Geraden durch die beiden Punkte:'
          end;
          f_txt := format('$A(%s,\, %s),\quad B(%s,\, %s)$', x_val, y_val, x_val + p_val, t_val);
          c_txt := format('$%s$', m_val);
          o1 := format('$%s$', -m_val);
          o2 := case
            when m_val > 0 then format('$\frac{1}{%s}$', m_val)
            else format('$-\frac{1}{%s}$', abs(m_val))
          end;
          o3 := format('$%s$', m_val * p_val);
          e_txt := case lang
            when 'en' then format('$m = \frac{y_2 - y_1}{x_2 - x_1} = \frac{%s - %s}{%s - %s} = \frac{%s}{%s} = %s$. Trap: keep the order of subtraction consistent in numerator and denominator, and do not flip the fraction to $\frac{\Delta x}{\Delta y}$.', t_val, y_val, x_val + p_val, x_val, m_val * p_val, p_val, m_val)
            when 'ru' then format('$m = \frac{y_2 - y_1}{x_2 - x_1} = \frac{%s - %s}{%s - %s} = \frac{%s}{%s} = %s$. Ловушка: сохраняй порядок вычитания в числителе и знаменателе и не переворачивай дробь.', t_val, y_val, x_val + p_val, x_val, m_val * p_val, p_val, m_val)
            else format('$m = \frac{y_2 - y_1}{x_2 - x_1} = \frac{%s - %s}{%s - %s} = \frac{%s}{%s} = %s$. Falle: Reihenfolge im Zähler und Nenner nicht vertauschen und keinen Kehrwert $\frac{\Delta x}{\Delta y}$ bilden.', t_val, y_val, x_val + p_val, x_val, m_val * p_val, p_val, m_val)
          end;

        when 2 then
          -- Zero of a line: x = -t/m vs t/m
          sgn := case when d % 2 = 0 then -1 else 1 end;
          m_val := sgn * b;     -- |m| in 2..5
          x_val := (case when c % 2 = 0 then -1 else 1 end) * a; -- ±2..±6
          t_val := -m_val * x_val;
          tmp1 := case
            when t_val > 0 then format(' + %s', t_val)
            else format(' - %s', abs(t_val))
          end;
          p_txt := case lang
            when 'en' then 'Find the zero ($x$-intercept) of the linear function:'
            when 'ru' then 'Найди нуль функции (точку пересечения с осью $x$):'
            else 'Berechne die Nullstelle der linearen Funktion:'
          end;
          f_txt := format('$f(x) = %sx%s$', m_val, tmp1);
          c_txt := format('$x = %s$', x_val);
          o1 := format('$x = %s$', -x_val);
          o2 := format('$x = %s$', t_val);
          o3 := format('$x = %s$', -t_val);
          e_txt := case lang
            when 'en' then format('Set $f(x) = 0$: $%sx%s = 0 \Rightarrow %sx = %s \Rightarrow x = %s$. Trap: $x = -\frac{b}{m}$, not $+\frac{b}{m}$, and $%s$ is the $y$-intercept, not the zero.', m_val, tmp1, m_val, -t_val, x_val, t_val)
            when 'ru' then format('Приравняй $f(x) = 0$: $%sx%s = 0 \Rightarrow %sx = %s \Rightarrow x = %s$. Ловушка: $x = -\frac{b}{m}$, а не $+\frac{b}{m}$, и $%s$ — это точка на оси $y$.', m_val, tmp1, m_val, -t_val, x_val, t_val)
            else format('Setze $f(x) = 0$: $%sx%s = 0 \Rightarrow %sx = %s \Rightarrow x = %s$. Falle: Es gilt $x = -\frac{t}{m}$ (nicht $+\frac{t}{m}$), und $%s$ ist der y-Achsenabschnitt.', m_val, tmp1, m_val, -t_val, x_val, t_val)
          end;

        when 3 then
          -- Parallel line slope from un-isolated equation k*y = (k*m)*x - k*e
          k := b;               -- 2..5
          sgn := case when d % 2 = 0 then -1 else 1 end;
          m_val := sgn * ((a % 4) + 2); -- ±2..±5
          p_txt := case lang
            when 'en' then 'What is the slope of any line parallel to $g$?'
            when 'ru' then 'Чему равен угловой коэффициент любой прямой, параллельной $g$?'
            else 'Welche Steigung hat eine Gerade, die parallel zu $g$ verläuft?'
          end;
          f_txt := format('$g:\; %sy = %sx - %s$', k, k * m_val, k * e);
          c_txt := format('$%s$', m_val);
          o1 := format('$%s$', k * m_val);
          o2 := case
            when m_val > 0 then format('$-\frac{1}{%s}$', m_val)
            else format('$\frac{1}{%s}$', abs(m_val))
          end;
          o3 := format('$%s$', -m_val);
          e_txt := case lang
            when 'en' then format('First solve for $y$ by dividing by $%s$: $y = %sx - %s$. Parallel lines share the same slope $m = %s$. Trap: do not read $%s$ before dividing by $%s$, and do not take the negative reciprocal.', k, m_val, e, m_val, k * m_val, k)
            when 'ru' then format('Сначала вырази $y$, разделив на $%s$: $y = %sx - %s$. Параллельные прямые имеют одинаковый наклон $m = %s$. Ловушка: нельзя брать $%s$ до деления на $%s$.', k, m_val, e, m_val, k * m_val, k)
            else format('Löse zuerst nach $y$ auf (durch $%s$ teilen): $y = %sx - %s$. Parallele Geraden haben dieselbe Steigung $m = %s$. Falle: Nicht $%s$ ablesen, bevor nach $y$ umgestellt wurde.', k, m_val, e, m_val, k * m_val)
          end;

        when 4 then
          -- Perpendicular slope trap: m2 = -1/m1
          sgn := case when d % 2 = 0 then -1 else 1 end;
          m_val := sgn * ((a % 4) + 2); -- ±2..±5
          tmp1 := case
            when m_val > 0 then format('$-\frac{1}{%s}$', m_val)
            else format('$\frac{1}{%s}$', abs(m_val))
          end;
          tmp2 := case
            when m_val > 0 then format('$\frac{1}{%s}$', m_val)
            else format('$-\frac{1}{%s}$', abs(m_val))
          end;
          p_txt := case lang
            when 'en' then 'What slope $m_2$ must a line have to be perpendicular to $g$?'
            when 'ru' then 'Какой угловой коэффициент $m_2$ имеет прямая, перпендикулярная $g$?'
            else 'Welche Steigung $m_2$ hat eine Gerade, die senkrecht (orthogonal) zu $g$ steht?'
          end;
          f_txt := format('$g(x) = %sx + %s$', m_val, e);
          c_txt := tmp1;
          o1 := format('$%s$', -m_val);
          o2 := tmp2;
          o3 := format('$%s$', m_val);
          e_txt := case lang
            when 'en' then format('Perpendicular slopes satisfy $m_1 \cdot m_2 = -1$, so $m_2 = -\frac{1}{%s}$. Trap: you need BOTH the reciprocal AND the opposite sign.', m_val)
            when 'ru' then format('Условие перпендикулярности: $m_1 \cdot m_2 = -1$, поэтому $m_2 = -\frac{1}{%s}$. Ловушка: нужно взять И обратную дробь, И противоположный знак.', m_val)
            else format('Für senkrechte Geraden gilt $m_1 \cdot m_2 = -1$, also $m_2 = -\frac{1}{%s}$. Falle: Du brauchst den Kehrwert UND das umgekehrte Vorzeichen.', m_val)
          end;

        when 5 then
          -- Text input: compute zero of a line
          q_type := 'text';
          sgn := case when a % 2 = 0 then -1 else 1 end;
          m_val := sgn * b;
          x_val := (case when c % 2 = 0 then 1 else -1 end) * (d + 1); -- ±2..±5
          t_val := -m_val * x_val;
          tmp1 := case
            when t_val > 0 then format(' + %s', t_val)
            else format(' - %s', abs(t_val))
          end;
          p_txt := case lang
            when 'en' then 'Enter the zero ($x$-value) of the linear function:'
            when 'ru' then 'Введи нуль функции (значение $x$):'
            else 'Gib die Nullstelle ($x$-Wert) der linearen Funktion ein:'
          end;
          f_txt := format('$f(x) = %sx%s$', m_val, tmp1);
          c_txt := format('%s', x_val);
          accepted := jsonb_build_array(format('%s', x_val), format('x=%s', x_val));
          e_txt := case lang
            when 'en' then format('Solve $%sx%s = 0 \Rightarrow %sx = %s \Rightarrow x = %s$. Trap: watch the sign in $x = -\frac{b}{m}$.', m_val, tmp1, m_val, -t_val, x_val)
            when 'ru' then format('Реши $%sx%s = 0 \Rightarrow %sx = %s \Rightarrow x = %s$. Ловушка: не потеряй знак в $x = -\frac{b}{m}$.', m_val, tmp1, m_val, -t_val, x_val)
            else format('Löse $%sx%s = 0 \Rightarrow %sx = %s \Rightarrow x = %s$. Falle: Vorzeichen bei $x = -\frac{t}{m}$ nicht umdrehen.', m_val, tmp1, m_val, -t_val, x_val)
          end;

        when 6 then
          -- Interactive slope_triangle
          q_type := 'slope_triangle';
          sub_idx := (v_seed + v_les + i) % 6;
          if sub_idx = 0 then
            icfg := jsonb_build_object('slope', 2, 'intercept', -1, 'targetDx', 1, 'targetDy', 2);
            f_txt := '$f(x) = 2x - 1$';
            c_txt := 'm = 2';
            tmp1 := '2'; tmp2 := '1'; tmp3 := '2';
          elsif sub_idx = 1 then
            icfg := jsonb_build_object('slope', -2, 'intercept', 2, 'targetDx', 1, 'targetDy', -2);
            f_txt := '$f(x) = 2 - 2x$';
            c_txt := 'm = -2';
            tmp1 := '-2'; tmp2 := '1'; tmp3 := '-2';
          elsif sub_idx = 2 then
            icfg := jsonb_build_object('slope', 0.5, 'intercept', -1, 'targetDx', 2, 'targetDy', 1);
            f_txt := '$f(x) = \frac{1}{2}x - 1$';
            c_txt := 'm = 0.5';
            tmp1 := '\frac{1}{2}'; tmp2 := '2'; tmp3 := '1';
          elsif sub_idx = 3 then
            icfg := jsonb_build_object('slope', -1.5, 'intercept', 1, 'targetDx', 2, 'targetDy', -3);
            f_txt := '$f(x) = -\frac{3}{2}x + 1$';
            c_txt := 'm = -1.5';
            tmp1 := '-\frac{3}{2}'; tmp2 := '2'; tmp3 := '-3';
          elsif sub_idx = 4 then
            icfg := jsonb_build_object('slope', 1.5, 'intercept', -2, 'targetDx', 2, 'targetDy', 3);
            f_txt := '$f(x) = -2 + \frac{3}{2}x$';
            c_txt := 'm = 1.5';
            tmp1 := '\frac{3}{2}'; tmp2 := '2'; tmp3 := '3';
          else
            icfg := jsonb_build_object('slope', -0.5, 'intercept', 2, 'targetDx', 2, 'targetDy', -1);
            f_txt := '$f(x) = -\frac{1}{2}x + 2$';
            c_txt := 'm = -0.5';
            tmp1 := '-\frac{1}{2}'; tmp2 := '2'; tmp3 := '-1';
          end if;
          p_txt := case lang
            when 'en' then 'Set the slope triangle so that it matches the line:'
            when 'ru' then 'Настрой треугольник наклона так, чтобы он соответствовал прямой:'
            else 'Stelle das Steigungsdreieck passend zur Geraden ein:'
          end;
          e_txt := case lang
            when 'en' then format('The slope is $m = %s = \frac{\Delta y}{\Delta x} = \frac{%s}{%s}$. Trap: horizontal step is $\Delta x$ (denominator) and vertical step is $\Delta y$ (numerator).', tmp1, tmp3, tmp2)
            when 'ru' then format('Наклон равен $m = %s = \frac{\Delta y}{\Delta x} = \frac{%s}{%s}$. Ловушка: не путай $\Delta x$ (знаменатель) и $\Delta y$ (числитель), а также не бери свободный член вместо $m$.', tmp1, tmp3, tmp2)
            else format('Die Steigung ist $m = %s = \frac{\Delta y}{\Delta x} = \frac{%s}{%s}$. Falle: $\Delta x$ steht im Nenner und $\Delta y$ im Zähler — und bei vertauschter Reihenfolge gehört $m$ stets zu $x$.', tmp1, tmp3, tmp2)
          end;

        else
          -- Finding y-intercept from slope and point P(x0, y0)
          sgn := case when d % 2 = 0 then -1 else 1 end;
          m_val := sgn * ((a % 3) + 2); -- ±2..±4
          x_val := (c % 3) + 2;         -- 2..4
          t_val := (case when b % 2 = 0 then -1 else 1 end) * e; -- ±1..±5
          y_val := m_val * x_val + t_val;
          tmp1 := case when lang = 'de' then 't' else 'b' end;
          p_txt := case lang
            when 'en' then format('A line has slope $m = %s$ and passes through $P(%s,\, %s)$. Find its $y$-intercept $b$.', m_val, x_val, y_val)
            when 'ru' then format('Прямая с наклоном $m = %s$ проходит через точку $P(%s,\, %s)$. Найди свободный член $b$.', m_val, x_val, y_val)
            else format('Eine Gerade hat die Steigung $m = %s$ und verläuft durch $P(%s,\, %s)$. Berechne den y-Achsenabschnitt $t$.', m_val, x_val, y_val)
          end;
          f_txt := format('$m = %s,\quad P(%s,\, %s)$', m_val, x_val, y_val);
          c_txt := format('$%s = %s$', tmp1, t_val);
          o1 := format('$%s = %s$', tmp1, y_val + m_val * x_val);
          o2 := format('$%s = %s$', tmp1, y_val);
          o3 := format('$%s = %s$', tmp1, t_val - m_val * x_val);
          e_txt := case lang
            when 'en' then format('Substitute into $y = mx + b$: $%s = %s \cdot %s + b \Rightarrow b = %s - (%s) = %s$. Trap: $%s$ is only the $y$-value at $x = %s$, not at $x = 0$.', y_val, m_val, x_val, y_val, m_val * x_val, t_val, y_val, x_val)
            when 'ru' then format('Подставь в $y = mx + b$: $%s = %s \cdot %s + b \Rightarrow b = %s - (%s) = %s$. Ловушка: $%s$ — это значение при $x = %s$, а не при $x = 0$.', y_val, m_val, x_val, y_val, m_val * x_val, t_val, y_val, x_val)
            else format('In $y = mx + t$ einsetzen: $%s = %s \cdot %s + t \Rightarrow t = %s - (%s) = %s$. Falle: $%s$ ist der y-Wert bei $x = %s$, nicht bei $x = 0$.', y_val, m_val, x_val, y_val, m_val * x_val, t_val, y_val, x_val)
          end;
      end case;

    -- ========================================================================
    -- 3) v2_quadratisch
    -- ========================================================================
    elsif topic_kind = 'v2_quadratisch' then
      case variant
        when 0 then
          -- Forgetting ± in x^2 = k^2
          k := a + 1; -- 3..7
          p_txt := case lang
            when 'en' then 'Find all real solutions of the equation:'
            when 'ru' then 'Найди все действительные решения уравнения:'
            else 'Bestimme alle reellen Lösungen der Gleichung:'
          end;
          f_txt := format('$x^2 = %s$', k * k);
          c_txt := format('$x = \pm %s$', k);
          o1 := format('$x = %s$', k);
          o2 := format('$x = -%s$', k);
          o3 := format('$x = \pm %s$', k * k);
          e_txt := case lang
            when 'en' then format('Taking the square root gives BOTH solutions: $x_1 = %s$ and $x_2 = -%s$, because $(-%s)^2 = %s$ too. Trap: forgetting the minus solution loses half the answer.', k, k, k, k * k)
            when 'ru' then format('Извлекая корень, получаем ОБА решения: $x_1 = %s$ и $x_2 = -%s$, так как $(-%s)^2 = %s$. Ловушка: потеря отрицательного корня.', k, k, k, k * k)
            else format('Beim Wurzelziehen entstehen ZWEI Lösungen: $x_1 = %s$ und $x_2 = -%s$, da auch $(-%s)^2 = %s$ ist. Falle: Die negative Lösung nicht vergessen!', k, k, k, k * k)
          end;

        when 1 then
          -- Vertex form sign flip: y = ±(x - d)^2 + e -> vertex (+d, e)
          p_val := a; -- 2..6
          q_val := (case when b % 2 = 0 then -1 else 1 end) * c;
          if abs(q_val) = p_val then q_val := q_val + (case when q_val > 0 then 1 else -1 end); end if;
          tmp1 := case when d % 2 = 0 then '-' else '' end;
          tmp2 := case when q_val > 0 then format(' + %s', q_val) else format(' - %s', abs(q_val)) end;
          p_txt := case lang
            when 'en' then 'What are the coordinates of the vertex of the parabola?'
            when 'ru' then 'Укажи координаты вершины параболы:'
            else 'Gib die Koordinaten des Scheitelpunkts der Parabel an:'
          end;
          f_txt := format('$f(x) = %s(x - %s)^2%s$', tmp1, p_val, tmp2);
          c_txt := format('$(%s,\, %s)$', p_val, q_val);
          o1 := format('$(-%s,\, %s)$', p_val, q_val);
          o2 := format('$(-%s,\, %s)$', p_val, -q_val);
          o3 := format('$(%s,\, %s)$', p_val, -q_val);
          e_txt := case lang
            when 'en' then format('In vertex form $f(x) = a(x - d)^2 + e$, the vertex is $(d,\, e) = (%s,\, %s)$. Trap: the $x$-shift flips sign ($x - %s = 0 \Rightarrow x = +%s$), while $e = %s$ keeps its sign.', p_val, q_val, p_val, p_val, q_val)
            when 'ru' then format('В виде $f(x) = a(x - d)^2 + e$ вершина равна $(d,\, e) = (%s,\, %s)$. Ловушка: координата $x$ меняет знак ($x - %s = 0 \Rightarrow x = +%s$), а $e = %s$ знак сохраняет.', p_val, q_val, p_val, p_val, q_val)
            else format('Scheitelpunktform $f(x) = a(x - d)^2 + e$: Der Scheitelpunkt ist $S(%s \mid %s)$. Falle: In der Klammer wird das Vorzeichen umgekehrt ($x - %s = 0 \Rightarrow x_S = +%s$), nicht aber bei $e = %s$.', p_val, q_val, p_val, p_val, q_val)
          end;

        when 2 then
          -- Vertex form with (x + d)^2 - e -> vertex (-d, -e)
          p_val := b + 1; -- 3..6
          q_val := c;     -- 2..6
          p_txt := case lang
            when 'en' then 'Determine the vertex of the parabola:'
            when 'ru' then 'Определи вершину параболы:'
            else 'Bestimme den Scheitelpunkt der Parabel:'
          end;
          f_txt := format('$f(x) = (x + %s)^2 - %s$', p_val, q_val);
          c_txt := format('$(-%s,\, -%s)$', p_val, q_val);
          o1 := format('$(%s,\, -%s)$', p_val, q_val);
          o2 := format('$(-%s,\, %s)$', p_val, q_val);
          o3 := format('$(%s,\, %s)$', p_val, q_val);
          e_txt := case lang
            when 'en' then format('Rewrite $(x + %s)^2 - %s = (x - (-%s))^2 + (-%s)$, so the vertex is $(-%s,\, -%s)$. Trap: the value inside the bracket shifts LEFT to $-%s$, not $+%s$.', p_val, q_val, p_val, q_val, p_val, q_val, p_val, p_val)
            when 'ru' then format('Запиши $(x + %s)^2 - %s = (x - (-%s))^2 + (-%s)$, значит вершина $(-%s,\, -%s)$. Ловушка: скобка $(x + %s)$ сдвигает график влево на $x = -%s$.', p_val, q_val, p_val, q_val, p_val, q_val, p_val, p_val)
            else format('Umschreiben als $(x - (-%s))^2 + (-%s)$ liefert den Scheitelpunkt $S(-%s \mid -%s)$. Falle: $(x + %s)$ verschiebt die Parabel nach links zu $x_S = -%s$.', p_val, q_val, p_val, q_val, p_val, p_val)
          end;

        when 3 then
          -- Discriminant sign trap: number of real solutions
          sub_idx := (v_seed + v_les + i) % 3;
          if sub_idx = 0 then
            -- D > 0: (x - 1)(x - a) = 0
            p_val := -(a + 1);
            q_val := a;
            ans := 2;
            tmp3 := format('D = (%s)^2 - 4 \cdot %s = %s > 0', p_val, q_val, p_val * p_val - 4 * q_val);
          elsif sub_idx = 1 then
            -- D = 0: (x + b)^2 = 0
            p_val := 2 * b;
            q_val := b * b;
            ans := 1;
            tmp3 := format('D = %s^2 - 4 \cdot %s = 0', p_val, q_val);
          else
            -- D < 0: (x + d)^2 + c = 0
            p_val := 2 * d;
            q_val := d * d + c;
            ans := 0;
            tmp3 := format('D = %s^2 - 4 \cdot %s = %s < 0', p_val, q_val, p_val * p_val - 4 * q_val);
          end if;
          tmp1 := case
            when p_val > 0 then format(' + %sx', p_val)
            else format(' - %sx', abs(p_val))
          end;
          p_txt := case lang
            when 'en' then 'How many real solutions does the equation have?'
            when 'ru' then 'Сколько действительных решений имеет уравнение?'
            else 'Wie viele reelle Lösungen besitzt die Gleichung?'
          end;
          f_txt := format('$x^2%s + %s = 0$', tmp1, q_val);
          if ans = 0 then
            c_txt := case lang when 'en' then '0 real solutions' when 'ru' then '0 решений' else '0 reelle Lösungen' end;
            o1 := case lang when 'en' then '1 real solution' when 'ru' then '1 решение' else '1 reelle Lösung' end;
            o2 := case lang when 'en' then '2 real solutions' when 'ru' then '2 решения' else '2 reelle Lösungen' end;
          elsif ans = 1 then
            c_txt := case lang when 'en' then '1 real solution' when 'ru' then '1 решение' else '1 reelle Lösung' end;
            o1 := case lang when 'en' then '0 real solutions' when 'ru' then '0 решений' else '0 reelle Lösungen' end;
            o2 := case lang when 'en' then '2 real solutions' when 'ru' then '2 решения' else '2 reelle Lösungen' end;
          else
            c_txt := case lang when 'en' then '2 real solutions' when 'ru' then '2 решения' else '2 reelle Lösungen' end;
            o1 := case lang when 'en' then '0 real solutions' when 'ru' then '0 решений' else '0 reelle Lösungen' end;
            o2 := case lang when 'en' then '1 real solution' when 'ru' then '1 решение' else '1 reelle Lösung' end;
          end if;
          o3 := case lang when 'en' then 'infinitely many solutions' when 'ru' then 'бесконечно много' else 'unendlich viele Lösungen' end;
          e_txt := case lang
            when 'en' then format('Discriminant: $%s$, so there are %s. Trap: $D < 0$ means NO real solutions (never take $\sqrt{\text{negative}}$ in $\mathbb{R}$), and $D = 0$ gives exactly 1 double root.', tmp3, ans)
            when 'ru' then format('Дискриминант: $%s$, значит действительных решений: %s. Ловушка: при $D < 0$ решений в $\mathbb{R}$ нет, а при $D = 0$ — ровно одно.', tmp3, ans)
            else format('Diskriminante: $%s$, also gibt es %s reelle Lösung(en). Falle: Bei $D < 0$ gibt es KEINE reelle Lösung (keine Wurzel aus einer negativen Zahl), bei $D = 0$ genau eine.', tmp3, ans)
          end;

        when 4 then
          -- Vieta's formulas sign trap: sum = -p, NOT p
          r_val := a + 2; -- 4..8
          s_val := -d;    -- -4..-1
          if r_val + s_val = 0 then s_val := s_val - 1; end if;
          p_val := -(r_val + s_val);
          q_val := r_val * s_val;
          tmp1 := case
            when p_val > 0 then format(' + %sx', p_val)
            else format(' - %sx', abs(p_val))
          end;
          tmp2 := case
            when q_val > 0 then format(' + %s', q_val)
            else format(' - %s', abs(q_val))
          end;
          p_txt := case lang
            when 'en' then 'What is the sum $x_1 + x_2$ of the two solutions of the equation?'
            when 'ru' then 'Чему равна сумма $x_1 + x_2$ двух корней уравнения?'
            else 'Wie groß ist die Summe $x_1 + x_2$ der beiden Lösungen?'
          end;
          f_txt := format('$x^2%s%s = 0$', tmp1, tmp2);
          c_txt := format('$%s$', -p_val);
          o1 := format('$%s$', p_val);
          o2 := format('$%s$', q_val);
          o3 := format('$%s$', -q_val);
          fb1 := format('$%s$', -p_val + 1);
          fb2 := format('$%s$', p_val - 2);
          e_txt := case lang
            when 'en' then format('By Vieta''s formulas for $x^2 + px + q = 0$: $x_1 + x_2 = -p = %s$ (and $x_1 \cdot x_2 = q = %s$). Trap: do not confuse the sum with $+p$ or with the product $q$.', -p_val, q_val)
            when 'ru' then format('По теореме Виета для $x^2 + px + q = 0$: $x_1 + x_2 = -p = %s$ (а $x_1 \cdot x_2 = q = %s$). Ловушка: сумма равна $-p$, а не $+p$ и не $q$.', -p_val, q_val)
            else format('Satz von Vieta für $x^2 + px + q = 0$: $x_1 + x_2 = -p = %s$ (und $x_1 \cdot x_2 = q = %s$). Falle: Das Minuszeichen vor $p$ nicht vergessen und Summe nicht mit Produkt $q$ verwechseln.', -p_val, q_val)
          end;

        when 5 then
          -- Text input: vertex x-coordinate x_S
          q_type := 'text';
          p_val := (case when c % 2 = 0 then 1 else -1 end) * (b + 1); -- ±3..±6
          q_val := e;
          tmp1 := case
            when p_val > 0 then format('(x - %s)^2', p_val)
            else format('(x + %s)^2', abs(p_val))
          end;
          p_txt := case lang
            when 'en' then 'Enter the $x$-coordinate of the vertex of the parabola:'
            when 'ru' then 'Введи $x$-координату вершины параболы:'
            else 'Gib die $x$-Koordinate $x_S$ des Scheitelpunkts ein:'
          end;
          f_txt := format('$f(x) = %s%s + %s$', a, tmp1, q_val);
          c_txt := format('%s', p_val);
          accepted := jsonb_build_array(format('%s', p_val), format('x=%s', p_val));
          e_txt := case lang
            when 'en' then format('Set the expression inside the square to zero: $x_S = %s$ (vertex is $(%s,\, %s)$). Trap: do not copy the sign inside the bracket without flipping it.', p_val, p_val, q_val)
            when 'ru' then format('Приравняй скобку к нулю: $x_S = %s$ (вершина $(%s,\, %s)$). Ловушка: знак внутри скобки меняется на противоположный.', p_val, p_val, q_val)
            else format('Setze den Inhalt der Klammer gleich null: $x_S = %s$ (Scheitelpunkt $S(%s \mid %s)$). Falle: Das Vorzeichen in der Klammer kehrt sich um.', p_val, p_val, q_val)
          end;

        when 6 then
          -- Text input: discriminant D = b^2 - 4ac (with negative linear coefficient)
          q_type := 'text';
          p_val := d + 1;     -- a_q in 2..5
          q_val := -(c + 2);  -- b_q in -8..-4
          r_val := b;         -- c_q in 2..5
          ans := q_val * q_val - 4 * p_val * r_val;
          p_txt := case lang
            when 'en' then 'Calculate the discriminant $D = b^2 - 4ac$ of the equation:'
            when 'ru' then 'Вычисли дискриминант $D = b^2 - 4ac$ уравнения:'
            else 'Berechne die Diskriminante $D = b^2 - 4ac$ der Gleichung:'
          end;
          f_txt := format('$%sx^2 - %sx + %s = 0$', p_val, abs(q_val), r_val);
          c_txt := format('%s', ans);
          accepted := jsonb_build_array(format('%s', ans), format('D=%s', ans));
          e_txt := case lang
            when 'en' then format('$D = (%s)^2 - 4 \cdot %s \cdot %s = %s - %s = %s$. Trap: $(%s)^2 = +%s$, never $-%s$.', q_val, p_val, r_val, q_val * q_val, 4 * p_val * r_val, ans, q_val, q_val * q_val, q_val * q_val)
            when 'ru' then format('$D = (%s)^2 - 4 \cdot %s \cdot %s = %s - %s = %s$. Ловушка: $(%s)^2 = +%s$, а не $-%s$.', q_val, p_val, r_val, q_val * q_val, 4 * p_val * r_val, ans, q_val, q_val * q_val, q_val * q_val)
            else format('$D = (%s)^2 - 4 \cdot %s \cdot %s = %s - %s = %s$. Falle: $(%s)^2 = +%s$, niemals $-%s$.', q_val, p_val, r_val, q_val * q_val, 4 * p_val * r_val, ans, q_val, q_val * q_val, q_val * q_val)
          end;

        else
          -- Factoring trap: forgetting x = 0 in p*x^2 + q*x = 0
          p_val := b; -- 2..5
          r_val := (case when d % 2 = 0 then -1 else 1 end) * c; -- ±2..±6
          q_val := -p_val * r_val;
          tmp1 := case
            when q_val > 0 then format(' + %sx', q_val)
            else format(' - %sx', abs(q_val))
          end;
          p_txt := case lang
            when 'en' then 'Find the full solution set of the equation:'
            when 'ru' then 'Найди все корни уравнения:'
            else 'Bestimme die vollständige Lösungsmenge:'
          end;
          f_txt := format('$%sx^2%s = 0$', p_val, tmp1);
          c_txt := format('$x_1 = 0,\; x_2 = %s$', r_val);
          o1 := format('$x = %s$', r_val);
          o2 := format('$x_1 = 0,\; x_2 = %s$', -r_val);
          o3 := format('$x_1 = 0,\; x_2 = %s$', p_val * r_val);
          e_txt := case lang
            when 'en' then format('Factor out $x$: $x(%sx %s %s) = 0 \Rightarrow x_1 = 0$ or $x_2 = %s$. Trap: never divide the equation by $x$, or you lose the solution $x = 0$.', p_val, case when q_val > 0 then '+' else '-' end, abs(q_val), r_val)
            when 'ru' then format('Вынеси $x$ за скобки: $x(%sx %s %s) = 0 \Rightarrow x_1 = 0$ или $x_2 = %s$. Ловушка: нельзя делить уравнение на $x$, иначе потеряется корень $x = 0$.', p_val, case when q_val > 0 then '+' else '-' end, abs(q_val), r_val)
            else format('Klammere $x$ aus: $x(%sx %s %s) = 0 \Rightarrow x_1 = 0$ oder $x_2 = %s$. Falle: Nicht durch $x$ teilen, sonst geht die Lösung $x = 0$ verloren!', p_val, case when q_val > 0 then '+' else '-' end, abs(q_val), r_val)
          end;
      end case;

    -- ========================================================================
    -- 4) v2_pythagoras_trig
    -- ========================================================================
    elsif topic_kind = 'v2_pythagoras_trig' then
      case variant
        when 0 then
          -- Hypotenuse vs leg swap: given hypotenuse c and leg p, find leg q
          k := d; -- 1..4
          sub_idx := a % 3;
          if sub_idx = 0 then
            p_val := 3 * k; q_val := 4 * k; r_val := 5 * k;
          elsif sub_idx = 1 then
            p_val := 5 * k; q_val := 12 * k; r_val := 13 * k;
          else
            p_val := 8 * k; q_val := 15 * k; r_val := 17 * k;
          end if;
          u_str := case when lang = 'ru' then '\text{см}' else '\text{cm}' end;
          p_txt := case lang
            when 'en' then format('A right triangle has hypotenuse $c = %s\,\text{cm}$ and leg $a = %s\,\text{cm}$. Find the other leg $b$.', r_val, p_val)
            when 'ru' then format('В прямоугольном треугольнике гипотенуза $c = %s\,\text{см}$, катет $a = %s\,\text{см}$. Найди второй катет $b$.', r_val, p_val)
            else format('In einem rechtwinkligen Dreieck sind die Hypotenuse $c = %s\,\text{cm}$ und die Kathete $a = %s\,\text{cm}$ gegeben. Berechne die Kathete $b$.', r_val, p_val)
          end;
          f_txt := format('$c = %s\,%s,\quad a = %s\,%s$', r_val, u_str, p_val, u_str);
          c_txt := format('$%s\,%s$', q_val, u_str);
          o1 := format('$\sqrt{%s}\,%s$', r_val * r_val + p_val * p_val, u_str);
          o2 := format('$%s\,%s$', q_val * q_val, u_str);
          o3 := format('$%s\,%s$', r_val - p_val, u_str);
          e_txt := case lang
            when 'en' then format('Rearrange $a^2 + b^2 = c^2$: $b = \sqrt{c^2 - a^2} = \sqrt{%s - %s} = \sqrt{%s} = %s\,\text{cm}$. Trap: subtract when finding a leg, do not add $c^2 + a^2$, and remember the square root.', r_val * r_val, p_val * p_val, q_val * q_val, q_val)
            when 'ru' then format('Из $a^2 + b^2 = c^2$: $b = \sqrt{c^2 - a^2} = \sqrt{%s - %s} = \sqrt{%s} = %s\,\text{см}$. Ловушка: для катета нужно вычитать из $c^2$, а не складывать.', r_val * r_val, p_val * p_val, q_val * q_val, q_val)
            else format('Umgestellt nach der Kathete: $b = \sqrt{c^2 - a^2} = \sqrt{%s - %s} = \sqrt{%s} = %s\,\text{cm}$. Falle: Bei einer gesuchten Kathete subtrahieren (nicht addieren) und das Wurzelziehen nicht vergessen.', r_val * r_val, p_val * p_val, q_val * q_val, q_val)
          end;

        when 1 then
          -- √(p² + q²) != p + q trap
          k := d; -- 1..4
          p_val := 3 * k; q_val := 4 * k; r_val := 5 * k;
          p_txt := case lang
            when 'en' then 'Evaluate the expression:'
            when 'ru' then 'Вычисли значение выражения:'
            else 'Berechne den Wert des Ausdrucks:'
          end;
          f_txt := format('$\sqrt{%s^2 + %s^2}$', p_val, q_val);
          c_txt := format('$%s$', r_val);
          o1 := format('$%s$', p_val + q_val);
          o2 := format('$%s$', r_val * r_val);
          o3 := format('$%s$', q_val - p_val);
          e_txt := case lang
            when 'en' then format('Compute under the root first: $\sqrt{%s + %s} = \sqrt{%s} = %s$. Trap: $\sqrt{a^2 + b^2} \ne a + b$ — you cannot take the root of a sum term by term!', p_val * p_val, q_val * q_val, r_val * r_val, r_val)
            when 'ru' then format('Сначала вычисли сумму под корнем: $\sqrt{%s + %s} = \sqrt{%s} = %s$. Ловушка: $\sqrt{a^2 + b^2} \ne a + b$!', p_val * p_val, q_val * q_val, r_val * r_val, r_val)
            else format('Erst unter der Wurzel rechnen: $\sqrt{%s + %s} = \sqrt{%s} = %s$. Falle: $\sqrt{a^2 + b^2} \ne a + b$ — Wurzeln darf man nicht gliedweise aus einer Summe ziehen!', p_val * p_val, q_val * q_val, r_val * r_val, r_val)
          end;

        when 2 then
          -- sin / cos / tan ratio swap
          sub_idx := i % 3;
          if sub_idx = 0 then
            p_val := 3; q_val := 4; r_val := 5;
          elsif sub_idx = 1 then
            p_val := 5; q_val := 12; r_val := 13;
          else
            p_val := 8; q_val := 15; r_val := 17;
          end if;
          k := d % 3; -- 0=sin, 1=cos, 2=tan
          if k = 0 then
            tmp1 := '\sin(\alpha)';
            tmp3 := format('\frac{%s}{%s}', p_val, r_val);
            c_txt := format('$%s$', tmp3);
            o1 := format('$\frac{%s}{%s}$', q_val, r_val);
            o2 := format('$\frac{%s}{%s}$', p_val, q_val);
            o3 := format('$\frac{%s}{%s}$', r_val, p_val);
            tmp2 := case lang when 'en' then 'opposite / hypotenuse' when 'ru' then 'противолежащий / гипотенуза' else 'Gegenkathete / Hypotenuse' end;
          elsif k = 1 then
            tmp1 := '\cos(\alpha)';
            tmp3 := format('\frac{%s}{%s}', q_val, r_val);
            c_txt := format('$%s$', tmp3);
            o1 := format('$\frac{%s}{%s}$', p_val, r_val);
            o2 := format('$\frac{%s}{%s}$', q_val, p_val);
            o3 := format('$\frac{%s}{%s}$', r_val, q_val);
            tmp2 := case lang when 'en' then 'adjacent / hypotenuse' when 'ru' then 'прилежащий / гипотенуза' else 'Ankathete / Hypotenuse' end;
          else
            tmp1 := '\tan(\alpha)';
            tmp3 := format('\frac{%s}{%s}', p_val, q_val);
            c_txt := format('$%s$', tmp3);
            o1 := format('$\frac{%s}{%s}$', q_val, p_val);
            o2 := format('$\frac{%s}{%s}$', p_val, r_val);
            o3 := format('$\frac{%s}{%s}$', q_val, r_val);
            tmp2 := case lang when 'en' then 'opposite / adjacent' when 'ru' then 'противолежащий / прилежащий' else 'Gegenkathete / Ankathete' end;
          end if;
          p_txt := case lang
            when 'en' then format('In a right triangle, opposite side $= %s$, adjacent side $= %s$, hypotenuse $= %s$. Find $%s$.', p_val, q_val, r_val, tmp1)
            when 'ru' then format('В прямоугольном треугольнике противолежащий катет $= %s$, прилежащий $= %s$, гипотенуза $= %s$. Найди $%s$.', p_val, q_val, r_val, tmp1)
            else format('Im rechtwinkligen Dreieck gilt: Gegenkathete $= %s$, Ankathete $= %s$, Hypotenuse $= %s$. Bestimme $%s$.', p_val, q_val, r_val, tmp1)
          end;
          f_txt := format('$%s = \;?$', tmp1);
          e_txt := case lang
            when 'en' then format('Definition: $%s = \text{%s} = %s$. Trap: watch out for swapping sine, cosine, and tangent ratios or inverting the fraction.', tmp1, tmp2, tmp3)
            when 'ru' then format('Определение: $%s = \text{%s} = %s$. Ловушка: не перепутай синус, косинус и тангенс или числитель со знаменателем.', tmp1, tmp2, tmp3)
            else format('Definition: $%s = \text{%s} = %s$. Falle: Sinus, Kosinus und Tangens nicht verwechseln und Bruch nicht umdrehen.', tmp1, tmp2, tmp3)
          end;

        when 3 then
          -- Circle radius vs diameter trap (area)
          r_val := a + 1; -- 3..7
          p_val := 2 * r_val; -- diameter
          u_str := case when lang = 'ru' then '\text{см}' else '\text{cm}' end;
          p_txt := case lang
            when 'en' then format('A circle has diameter $d = %s\,\text{cm}$. Find its exact area in terms of $\pi$.', p_val)
            when 'ru' then format('Диаметр круга равен $d = %s\,\text{см}$. Найди точную площадь круга через $\pi$.', p_val)
            else format('Ein Kreis hat den Durchmesser $d = %s\,\text{cm}$. Gib den exakten Flächeninhalt mit $\pi$ an.', p_val)
          end;
          f_txt := format('$d = %s\,%s$', p_val, u_str);
          c_txt := format('$%s\pi\,%s^2$', r_val * r_val, u_str);
          o1 := format('$%s\pi\,%s^2$', p_val * p_val, u_str);
          o2 := format('$%s\pi\,%s^2$', 2 * r_val, u_str);
          o3 := format('$%s\pi\,%s^2$', r_val, u_str);
          e_txt := case lang
            when 'en' then format('Halve the diameter first: $r = \frac{%s}{2} = %s\,\text{cm}$. Then $A = \pi r^2 = %s\pi\,\text{cm}^2$. Trap: plugging in $d = %s$ directly gives $%s\pi$, four times too large!', p_val, r_val, r_val * r_val, p_val, p_val * p_val)
            when 'ru' then format('Сначала найди радиус: $r = \frac{%s}{2} = %s\,\text{см}$. Тогда $S = \pi r^2 = %s\pi\,\text{см}^2$. Ловушка: подстановка диаметра $d = %s$ даёт ответ в $4$ раза больше.', p_val, r_val, r_val * r_val, p_val)
            else format('Erst halbieren: $r = \frac{d}{2} = %s\,\text{cm}$. Dann $A = \pi r^2 = %s\pi\,\text{cm}^2$. Falle: Wer $d = %s$ direkt einsetzt, erhält $%s\pi$ (viermal zu groß!).', r_val, r_val * r_val, p_val, p_val * p_val)
          end;

        when 4 then
          -- Circle radius vs diameter trap (circumference)
          r_val := b + 2; -- 4..7
          u_str := case when lang = 'ru' then '\text{см}' else '\text{cm}' end;
          p_txt := case lang
            when 'en' then format('A circle has radius $r = %s\,\text{cm}$. Find its exact circumference in terms of $\pi$.', r_val)
            when 'ru' then format('Радиус окружности равен $r = %s\,\text{см}$. Найди точную длину окружности через $\pi$.', r_val)
            else format('Ein Kreis hat den Radius $r = %s\,\text{cm}$. Gib den exakten Umfang mit $\pi$ an.', r_val)
          end;
          f_txt := format('$r = %s\,%s$', r_val, u_str);
          c_txt := format('$%s\pi\,%s$', 2 * r_val, u_str);
          o1 := format('$%s\pi\,%s$', r_val, u_str);
          o2 := format('$%s\pi\,%s$', r_val * r_val, u_str);
          o3 := format('$%s\pi\,%s$', 2 * r_val * r_val, u_str);
          e_txt := case lang
            when 'en' then format('Circumference: $C = 2\pi r = 2 \cdot \pi \cdot %s = %s\pi\,\text{cm}$. Trap: do not forget the factor $2$ (that treats $r$ as $d$) and do not confuse circumference with area $\pi r^2$.', r_val, 2 * r_val)
            when 'ru' then format('Длина окружности: $C = 2\pi r = %s\pi\,\text{см}$. Ловушка: не забывай множитель $2$ и не путай с площадью $\pi r^2$.', 2 * r_val)
            else format('Kreisumfang: $U = 2\pi r = %s\pi\,\text{cm}$. Falle: Den Faktor $2$ nicht vergessen und Umfang nicht mit dem Flächeninhalt $\pi r^2$ verwechseln.', 2 * r_val)
          end;

        when 5 then
          -- Text input: compute hypotenuse of Pythagorean triple
          q_type := 'text';
          if b % 2 = 0 then
            k := a; -- 2..6
            p_val := 3 * k; q_val := 4 * k; r_val := 5 * k;
          else
            k := d; -- 1..4
            p_val := 5 * k; q_val := 12 * k; r_val := 13 * k;
          end if;
          p_txt := case lang
            when 'en' then format('A right triangle has legs $a = %s\,\text{cm}$ and $b = %s\,\text{cm}$. Enter the hypotenuse $c$ in cm.', p_val, q_val)
            when 'ru' then format('Катеты прямоугольного треугольника равны $a = %s\,\text{см}$ и $b = %s\,\text{см}$. Введи гипотенузу $c$ (в см).', p_val, q_val)
            else format('Die Katheten eines rechtwinkligen Dreiecks betragen $a = %s\,\text{cm}$ und $b = %s\,\text{cm}$. Gib die Hypotenuse $c$ in cm ein.', p_val, q_val)
          end;
          f_txt := format('$c = \sqrt{%s^2 + %s^2}$', p_val, q_val);
          c_txt := format('%s', r_val);
          accepted := jsonb_build_array(format('%s', r_val), format('%scm', r_val), format('%s cm', r_val));
          e_txt := case lang
            when 'en' then format('$c = \sqrt{%s + %s} = \sqrt{%s} = %s\,\text{cm}$. Trap: $c$ is not $a + b = %s\,\text{cm}$.', p_val * p_val, q_val * q_val, r_val * r_val, r_val, p_val + q_val)
            when 'ru' then format('$c = \sqrt{%s + %s} = \sqrt{%s} = %s\,\text{см}$. Ловушка: гипотенуза не равна $a + b = %s\,\text{см}$.', p_val * p_val, q_val * q_val, r_val * r_val, r_val, p_val + q_val)
            else format('$c = \sqrt{%s + %s} = \sqrt{%s} = %s\,\text{cm}$. Falle: $c \ne a + b = %s\,\text{cm}$.', p_val * p_val, q_val * q_val, r_val * r_val, r_val, p_val + q_val)
          end;

        when 6 then
          -- Interactive angle_slider (all targetAngles well clear of initial 60°)
          q_type := 'angle_slider';
          sub_idx := (v_seed + v_les + i) % 5;
          if sub_idx = 0 then
            icfg := jsonb_build_object('targetAngle', 50, 'givenAngle', 40, 'angleMode', 'complementary');
            f_txt := '$\alpha = 40^\circ,\; \gamma = 90^\circ$';
            c_txt := '50°';
            p_txt := case lang
              when 'en' then 'A right triangle has an acute angle $\alpha = 40^\circ$. Set the other acute angle $\beta$.'
              when 'ru' then 'В прямоугольном треугольнике острый угол $\alpha = 40^\circ$. Установи второй острый угол $\beta$.'
              else 'Ein rechtwinkliges Dreieck hat den Winkel $\alpha = 40^\circ$. Stelle den anderen spitzen Winkel $\beta$ ein.'
            end;
            e_txt := case lang
              when 'en' then 'The two acute angles sum to $90^\circ$: $\beta = 180^\circ - 90^\circ - 40^\circ = 50^\circ$. Trap: do not subtract only $40^\circ$ from $180^\circ$ ($140^\circ$).'
              when 'ru' then 'Сумма острых углов равна $90^\circ$: $\beta = 90^\circ - 40^\circ = 50^\circ$. Ловушка: не вычитай $40^\circ$ из $180^\circ$.'
              else 'Die spitzen Winkel ergänzen sich zu $90^\circ$: $\beta = 180^\circ - 90^\circ - 40^\circ = 50^\circ$. Falle: Nicht $180^\circ - 40^\circ = 140^\circ$ rechnen.'
            end;
          elsif sub_idx = 1 then
            icfg := jsonb_build_object('targetAngle', 72, 'givenAngle', 18, 'angleMode', 'complementary');
            f_txt := '$\alpha = 18^\circ,\; \gamma = 90^\circ$';
            c_txt := '72°';
            p_txt := case lang
              when 'en' then 'In a right triangle, one acute angle is $\alpha = 18^\circ$. Set the remaining angle $\beta$.'
              when 'ru' then 'В прямоугольном треугольнике один острый угол $\alpha = 18^\circ$. Установи второй острый угол $\beta$.'
              else 'Im rechtwinkligen Dreieck misst ein Winkel $\alpha = 18^\circ$. Stelle den zweiten spitzen Winkel $\beta$ ein.'
            end;
            e_txt := case lang
              when 'en' then '$\beta = 90^\circ - 18^\circ = 72^\circ$. Trap: subtracting from $180^\circ$ ignores the right angle.'
              when 'ru' then '$\beta = 90^\circ - 18^\circ = 72^\circ$. Ловушка: нельзя забывать про прямой угол $90^\circ$.'
              else '$\beta = 90^\circ - 18^\circ = 72^\circ$. Falle: Den rechten Winkel ($90^\circ$) nicht vergessen.'
            end;
          elsif sub_idx = 2 then
            icfg := jsonb_build_object('targetAngle', 128, 'givenAngle', 52, 'angleMode', 'supplementary');
            f_txt := '$\alpha + \beta = 180^\circ,\; \alpha = 52^\circ$';
            c_txt := '128°';
            p_txt := case lang
              when 'en' then 'Two supplementary angles lie on a straight line. One is $\alpha = 52^\circ$. Set $\beta$.'
              when 'ru' then 'Два смежных угла образуют прямую линию. Один угол $\alpha = 52^\circ$. Установи $\beta$.'
              else 'Zwei Nebenwinkel liegen auf einer Geraden. Ein Winkel ist $\alpha = 52^\circ$. Stelle $\beta$ ein.'
            end;
            e_txt := case lang
              when 'en' then 'Supplementary angles add to $180^\circ$: $\beta = 180^\circ - 52^\circ = 128^\circ$. Trap: do not confuse them with complementary angles ($90^\circ$).'
              when 'ru' then 'Сумма смежных углов равна $180^\circ$: $\beta = 180^\circ - 52^\circ = 128^\circ$. Ловушка: не путай с дополнением до $90^\circ$.'
              else 'Nebenwinkel ergeben $180^\circ$: $\beta = 180^\circ - 52^\circ = 128^\circ$. Falle: Nicht mit dem rechten Winkel ($90^\circ - 52^\circ = 38^\circ$) verwechseln.'
            end;
          elsif sub_idx = 3 then
            icfg := jsonb_build_object('targetAngle', 40, 'givenAngle', 70, 'angleMode', 'triangle');
            f_txt := '$\alpha = \beta = 70^\circ$';
            c_txt := '40°';
            p_txt := case lang
              when 'en' then 'An isosceles triangle has two equal base angles of $70^\circ$ each. Set the apex angle $\gamma$.'
              when 'ru' then 'У равнобедренного треугольника два угла при основании по $70^\circ$. Установи угол при вершине $\gamma$.'
              else 'Ein gleichschenkliges Dreieck hat zwei Basiswinkel von je $70^\circ$. Stelle den Spitzenwinkel $\gamma$ ein.'
            end;
            e_txt := case lang
              when 'en' then 'Triangle angle sum: $\gamma = 180^\circ - 70^\circ - 70^\circ = 40^\circ$. Trap: subtract BOTH base angles, not just one.'
              when 'ru' then 'Сумма углов треугольника: $\gamma = 180^\circ - 2 \cdot 70^\circ = 40^\circ$. Ловушка: нужно вычесть ОБА угла при основании.'
              else 'Winkelsumme im Dreieck: $\gamma = 180^\circ - 2 \cdot 70^\circ = 40^\circ$. Falle: Beide Basiswinkel abziehen, nicht nur einen ($110^\circ$).'
            end;
          else
            icfg := jsonb_build_object('targetAngle', 42, 'givenAngle', 138, 'angleMode', 'supplementary');
            f_txt := '$\alpha + \beta = 180^\circ,\; \alpha = 138^\circ$';
            c_txt := '42°';
            p_txt := case lang
              when 'en' then 'An exterior angle of a straight line measures $\alpha = 138^\circ$. Set its supplementary angle $\beta$.'
              when 'ru' then 'Один из смежных углов равен $\alpha = 138^\circ$. Установи величину второго угла $\beta$.'
              else 'Ein Winkel an einer Geraden beträgt $\alpha = 138^\circ$. Stelle den Nebenwinkel $\beta$ ein.'
            end;
            e_txt := case lang
              when 'en' then '$\beta = 180^\circ - 138^\circ = 42^\circ$. Trap: watch the borrow when subtracting ($180 - 138 = 42$, not $52$).'
              when 'ru' then '$\beta = 180^\circ - 138^\circ = 42^\circ$. Ловушка: следи за вычитанием ($42$, а не $52$).'
              else '$\beta = 180^\circ - 138^\circ = 42^\circ$. Falle: Beim Übertrag aufpassen ($180 - 138 = 42$, nicht $52$).'
            end;
          end if;

        else
          -- Trig formula selection: opposite side from hypotenuse and angle
          r_val := (a + 1) * 2; -- 6..14
          k := case (b % 4) when 0 then 25 when 1 then 30 when 2 then 35 else 40 end;
          u_str := case when lang = 'ru' then '\text{м}' else '\text{m}' end;
          p_txt := case lang
            when 'en' then format('A right triangle has hypotenuse $c = %s\,\text{m}$ and acute angle $\alpha = %s^\circ$. Which expression gives the opposite side?', r_val, k)
            when 'ru' then format('В прямоугольном треугольнике гипотенуза $c = %s\,\text{м}$ и острый угол $\alpha = %s^\circ$. Какое выражение задаёт противолежащий катет?', r_val, k)
            else format('Ein rechtwinkliges Dreieck hat Hypotenuse $c = %s\,\text{m}$ und Winkel $\alpha = %s^\circ$. Welcher Ausdruck liefert die Gegenkathete?', r_val, k)
          end;
          f_txt := format('$c = %s\,%s,\quad \alpha = %s^\circ$', r_val, u_str, k);
          c_txt := format('$%s \cdot \sin(%s^\circ)$', r_val, k);
          o1 := format('$%s \cdot \cos(%s^\circ)$', r_val, k);
          o2 := format('$\frac{%s}{\sin(%s^\circ)}$', r_val, k);
          o3 := format('$%s \cdot \tan(%s^\circ)$', r_val, k);
          e_txt := case lang
            when 'en' then format('$\sin(\alpha) = \frac{\text{opp}}{c} \Rightarrow \text{opp} = c \cdot \sin(\alpha) = %s \cdot \sin(%s^\circ)$. Trap: multiply by $\sin$, do not divide by it or use $\cos$.', r_val, k)
            when 'ru' then format('$\sin(\alpha) = \frac{\text{прот.}}{c} \Rightarrow \text{прот.} = %s \cdot \sin(%s^\circ)$. Ловушка: нужно умножать на $\sin$, а не делить и не брать $\cos$.', r_val, k)
            else format('$\sin(\alpha) = \frac{\text{Gegenkathete}}{c} \Rightarrow \text{Gegenkathete} = %s \cdot \sin(%s^\circ)$. Falle: Mit $\sin$ multiplizieren, nicht dividieren und nicht $\cos$ nutzen.', r_val, k)
          end;
      end case;

    -- ========================================================================
    -- 5) v2_potenzen_log
    -- ========================================================================
    elsif topic_kind = 'v2_potenzen_log' then
      case variant
        when 0 then
          -- Zero exponent trap: (-p)^0 = 1 vs -p^0 = -1 (trap: 0)
          p_val := a + 1; -- 3..7
          p_txt := case lang
            when 'en' then 'Evaluate the expression:'
            when 'ru' then 'Вычисли значение выражения:'
            else 'Berechne den Wert des Ausdrucks:'
          end;
          if d % 2 = 0 then
            f_txt := format('$(-%s)^0$', p_val);
            c_txt := '$1$';
            o1 := '$0$';
            o2 := '$-1$';
            o3 := format('$-%s$', p_val);
            e_txt := case lang
              when 'en' then format('Any non-zero base raised to the power $0$ equals $1$: $(-%s)^0 = 1$. Trap: $a^0$ is $1$, never $0$, and the parentheses include the minus sign.', p_val)
              when 'ru' then format('Любое ненулевое число в нулевой степени равно $1$: $(-%s)^0 = 1$. Ловушка: $a^0 = 1$, а не $0$, и скобки включают минус.', p_val)
              else format('Jede Zahl ungleich $0$ hoch $0$ ergibt $1$: $(-%s)^0 = 1$. Falle: $a^0$ ist $1$ (nicht $0$), und die Klammer schließt das Minus mit ein.', p_val)
            end;
          else
            f_txt := format('$-%s^0$', p_val);
            c_txt := '$-1$';
            o1 := '$1$';
            o2 := '$0$';
            o3 := format('$-%s$', p_val);
            e_txt := case lang
              when 'en' then format('Powers bind tighter than a leading minus: $-%s^0 = -(%s^0) = -1$. Trap: without parentheses, only $%s$ is raised to $0$ — and $%s^0$ is $1$, never $0$.', p_val, p_val, p_val, p_val)
              when 'ru' then format('Степень выполняется раньше минуса: $-%s^0 = -(%s^0) = -1$. Ловушка: без скобок в степень возводится только $%s$, и $%s^0 = 1$, а не $0$.', p_val, p_val, p_val, p_val)
              else format('Potenz vor Minuszeichen: $-%s^0 = -(%s^0) = -1$. Falle: Ohne Klammer gehört das Minus nicht zur Basis — und $%s^0 = 1$, niemals $0$.', p_val, p_val, p_val)
            end;
          end if;

        when 1 then
          -- Negative exponent trap: p^(-n) = 1/p^n (trap: -p^n)
          p_val := case (a % 3) when 0 then 2 when 1 then 3 else 5 end;
          n_val := case when p_val = 2 then (b % 2) + 3 else 2 end; -- 2^3=8, 2^4=16, 3^2=9, 5^2=25
          r_val := power(p_val, n_val)::int;
          p_txt := case lang
            when 'en' then 'Rewrite as a fraction or integer without negative exponents:'
            when 'ru' then 'Запиши значение без отрицательного показателя степени:'
            else 'Berechne den Wert ohne negativen Exponenten:'
          end;
          f_txt := format('$%s^{-%s}$', p_val, n_val);
          c_txt := format('$\frac{1}{%s}$', r_val);
          o1 := format('$-%s$', r_val);
          o2 := format('$-\frac{1}{%s}$', r_val);
          o3 := format('$\frac{1}{%s}$', p_val * n_val);
          e_txt := case lang
            when 'en' then format('$a^{-n} = \frac{1}{a^n}$, so $%s^{-%s} = \frac{1}{%s^{%s}} = \frac{1}{%s}$. Trap: a negative exponent means reciprocal, NOT a negative number, and $%s^{%s} \ne %s \cdot %s$.', p_val, n_val, p_val, n_val, r_val, p_val, n_val, p_val, n_val)
            when 'ru' then format('$a^{-n} = \frac{1}{a^n}$, поэтому $%s^{-%s} = \frac{1}{%s^{%s}} = \frac{1}{%s}$. Ловушка: отрицательный показатель означает дробь, а НЕ отрицательное число.', p_val, n_val, p_val, n_val, r_val)
            else format('$a^{-n} = \frac{1}{a^n}$, also $%s^{-%s} = \frac{1}{%s^{%s}} = \frac{1}{%s}$. Falle: Ein negativer Exponent erzeugt den Kehrwert, KEIN negatives Vorzeichen!', p_val, n_val, p_val, n_val, r_val)
          end;

        when 2 then
          -- Power of a power: (x^m)^n = x^(m*n) vs x^(m+n)
          m_val := (a % 3) + 2; -- 2..4
          n_val := (b % 3) + 3; -- 3..5
          p_txt := case lang
            when 'en' then 'Simplify the expression:'
            when 'ru' then 'Упрости выражение:'
            else 'Vereinfache den Potenzausdruck:'
          end;
          f_txt := format('$(x^{%s})^{%s}$', m_val, n_val);
          c_txt := format('$x^{%s}$', m_val * n_val);
          o1 := format('$x^{%s}$', m_val + n_val);
          o2 := format('$x^{%s}$', power(m_val, n_val)::int);
          o3 := format('$%sx^{%s}$', m_val, n_val);
          e_txt := case lang
            when 'en' then format('$(x^m)^n = x^{m \cdot n} = x^{%s \cdot %s} = x^{%s}$. Trap: when raising a power to a power, MULTIPLY exponents — do not add them ($x^{%s}$).', m_val, n_val, m_val * n_val, m_val + n_val)
            when 'ru' then format('$(x^m)^n = x^{m \cdot n} = x^{%s \cdot %s} = x^{%s}$. Ловушка: при возведении степени в степень показатели ПЕРЕМНОЖАЮТ, а не складывают.', m_val, n_val, m_val * n_val)
            else format('$(x^m)^n = x^{m \cdot n} = x^{%s \cdot %s} = x^{%s}$. Falle: Exponenten werden hier MULTIPLIZIERT, nicht addiert ($x^{%s}$).', m_val, n_val, m_val * n_val, m_val + n_val)
          end;

        when 3 then
          -- Multiplying same bases: x^m * x^n = x^(m+n) vs x^(m*n)
          m_val := (a % 3) + 2; -- 2..4
          n_val := (b % 3) + 3; -- 3..5
          p_txt := case lang
            when 'en' then 'Simplify the product:'
            when 'ru' then 'Упрости произведение:'
            else 'Fasse das Produkt zusammen:'
          end;
          f_txt := format('$x^{%s} \cdot x^{%s}$', m_val, n_val);
          c_txt := format('$x^{%s}$', m_val + n_val);
          o1 := format('$x^{%s}$', m_val * n_val);
          o2 := format('$2x^{%s}$', m_val + n_val);
          o3 := format('$2x^{%s}$', m_val * n_val);
          e_txt := case lang
            when 'en' then format('$x^m \cdot x^n = x^{m + n} = x^{%s + %s} = x^{%s}$. Trap: keep the base $x$ unchanged (not $2x$) and ADD exponents instead of multiplying them.', m_val, n_val, m_val + n_val)
            when 'ru' then format('$x^m \cdot x^n = x^{m + n} = x^{%s + %s} = x^{%s}$. Ловушка: основание $x$ остаётся прежним (не $2x$), а показатели СКЛАДЫВАЮТ.', m_val, n_val, m_val + n_val)
            else format('$x^m \cdot x^n = x^{m + n} = x^{%s + %s} = x^{%s}$. Falle: Die Basis bleibt $x$ (nicht $2x$), und die Exponenten werden ADDIERT, nicht multipliziert.', m_val, n_val, m_val + n_val)
          end;

        when 4 then
          -- Exponential vs linear growth trap
          p_val := d * 50; -- 50, 100, 150, 200
          n_val := case when a % 2 = 0 then 3 else 5 end; -- 3 or 5 (2^n != 2*n and 2^(n+1) distinct)
          p_txt := case lang
            when 'en' then format('A culture starts with $%s$ bacteria and doubles every hour. How many bacteria are there after $%s$ hours?', p_val, n_val)
            when 'ru' then format('Культура начинается с $%s$ бактерий и удваивается каждый час. Сколько бактерий будет через $%s$ ч?', p_val, n_val)
            else format('Eine Bakterienkultur startet mit $%s$ Zellen und verdoppelt sich jede Stunde. Wie viele Zellen sind es nach $%s$ Stunden?', p_val, n_val)
          end;
          f_txt := format('$N_0 = %s,\quad \times 2 \text{ / h},\quad t = %s$', p_val, n_val);
          c_txt := format('$%s$', p_val * power(2, n_val)::int);
          o1 := format('$%s$', p_val * 2 * n_val);
          o2 := format('$%s$', p_val * power(2, n_val + 1)::int);
          o3 := format('$%s$', p_val + 2 * n_val);
          e_txt := case lang
            when 'en' then format('Exponential growth: $N = %s \cdot 2^{%s} = %s \cdot %s = %s$. Trap: doubling %s times is multiplying by $2^{%s}$, NOT by $2 \cdot %s = %s$ (that would be linear growth!).', p_val, n_val, p_val, power(2, n_val)::int, p_val * power(2, n_val)::int, n_val, n_val, n_val, 2 * n_val)
            when 'ru' then format('Экспоненциальный рост: $N = %s \cdot 2^{%s} = %s \cdot %s = %s$. Ловушка: удвоение %s раз — это умножение на $2^{%s}$, а НЕ на $2 \cdot %s$.', p_val, n_val, p_val, power(2, n_val)::int, p_val * power(2, n_val)::int, n_val, n_val, n_val)
            else format('Exponentielles Wachstum: $N = %s \cdot 2^{%s} = %s \cdot %s = %s$. Falle: %s-mal verdoppeln heißt mal $2^{%s}$, NICHT mal $2 \cdot %s = %s$ (lineares Wachstum!).', p_val, n_val, p_val, power(2, n_val)::int, p_val * power(2, n_val)::int, n_val, n_val, n_val, 2 * n_val)
          end;

        when 5 then
          -- Basic logarithm: log_b(b^k) = k
          sub_idx := a % 3;
          if sub_idx = 0 then
            p_val := 2; n_val := (b % 3) + 3; -- 3,4,5
          elsif sub_idx = 1 then
            p_val := 3; n_val := case when b % 2 = 0 then 2 else 4 end; -- 2,4
          else
            p_val := 5; n_val := (b % 2) + 2; -- 2,3
          end if;
          r_val := power(p_val, n_val)::int;
          p_txt := case lang
            when 'en' then 'Evaluate the logarithm:'
            when 'ru' then 'Вычисли логарифм:'
            else 'Berechne den Logarithmus:'
          end;
          f_txt := format('$\log_{%s}(%s)$', p_val, r_val);
          c_txt := format('$%s$', n_val);
          o1 := format('$%s$', r_val / p_val);
          o2 := format('$%s$', r_val - p_val);
          o3 := format('$%s$', n_val * n_val);
          e_txt := case lang
            when 'en' then format('Ask: "%s to what power equals %s?" Since $%s^{%s} = %s$, $\log_{%s}(%s) = %s$. Trap: a logarithm finds the exponent — it is NOT division ($%s / %s = %s$).', p_val, r_val, p_val, n_val, r_val, p_val, r_val, n_val, r_val, p_val, r_val / p_val)
            when 'ru' then format('Вопрос: «в какую степень возвести %s, чтобы получить %s?» Так как $%s^{%s} = %s$, ответ $%s$. Ловушка: логарифм — это показатель степени, а НЕ деление.', p_val, r_val, p_val, n_val, r_val, n_val)
            else format('Frage: „%s hoch wie viel ergibt %s?“ Da $%s^{%s} = %s$, gilt $\log_{%s}(%s) = %s$. Falle: Der Logarithmus sucht den Exponenten — er ist KEINE Division ($%s : %s = %s$).', p_val, r_val, p_val, n_val, r_val, p_val, r_val, n_val, r_val, p_val, r_val / p_val)
          end;

        when 6 then
          -- Text input: solve b^x = b^k or b^x = 1/b^k
          q_type := 'text';
          p_val := case (a % 3) when 0 then 2 when 1 then 3 else 5 end;
          n_val := case when p_val = 2 then (b % 3) + 2 else (b % 2) + 2 end;
          r_val := power(p_val, n_val)::int;
          if d % 2 = 0 then
            ans := -n_val;
            f_txt := format('$%s^x = \frac{1}{%s}$', p_val, r_val);
            e_txt := case lang
              when 'en' then format('Since $%s^{%s} = %s$, taking the reciprocal gives $%s^{-%s} = \frac{1}{%s}$, so $x = -%s$. Trap: do not forget the minus sign!', p_val, n_val, r_val, p_val, n_val, r_val, n_val)
              when 'ru' then format('Так как $%s^{%s} = %s$, обратная дробь соответствует отрицательной степени: $x = -%s$. Ловушка: не потеряй минус!', p_val, n_val, r_val, n_val)
              else format('Da $%s^{%s} = %s$ ist, liefert der Kehrwert $%s^{-%s} = \frac{1}{%s}$, also $x = -%s$. Falle: Das Minuszeichen nicht vergessen!', p_val, n_val, r_val, p_val, n_val, r_val, n_val)
            end;
          else
            ans := n_val;
            f_txt := format('$%s^x = %s$', p_val, r_val);
            e_txt := case lang
              when 'en' then format('Check powers of $%s$: $%s^{%s} = %s$, so $x = %s$. Trap: do not divide $%s / %s$.', p_val, p_val, n_val, r_val, n_val, r_val, p_val)
              when 'ru' then format('Проверь степени числа $%s$: $%s^{%s} = %s$, поэтому $x = %s$. Ловушка: не дели $%s$ на $%s$.', p_val, p_val, n_val, r_val, n_val, r_val, p_val)
              else format('Prüfe die Potenzen von $%s$: $%s^{%s} = %s$, also $x = %s$. Falle: Nicht einfach $%s : %s$ teilen.', p_val, p_val, n_val, r_val, n_val, r_val, p_val)
            end;
          end if;
          p_txt := case lang
            when 'en' then 'Solve for $x$:'
            when 'ru' then 'Реши уравнение относительно $x$:'
            else 'Bestimme $x$:'
          end;
          c_txt := format('%s', ans);
          accepted := jsonb_build_array(format('%s', ans), format('x=%s', ans));

        else
          -- match_pairs (Unicode text — rendered without KaTeX)
          q_type := 'match_pairs';
          sub_idx := a % 3;
          if sub_idx = 0 then
            p_val := 2; log_sub := '₂';
          elsif sub_idx = 1 then
            p_val := 3; log_sub := '₃';
          else
            p_val := 4; log_sub := '₄';
          end if;
          p_txt := case lang
            when 'en' then 'Match each power or logarithm with its exact value.'
            when 'ru' then 'Сопоставь каждую степень или логарифм с точным значением.'
            else 'Ordne jede Potenz bzw. jeden Logarithmus dem passenden Wert zu.'
          end;
          f_txt := '';
          c_txt := 'all_matched';
          icfg := jsonb_build_object(
            'pairs', jsonb_build_array(
              jsonb_build_object('left', format('%s⁰', p_val), 'right', '1'),
              jsonb_build_object('left', format('%s⁻¹', p_val), 'right', format('1/%s', p_val)),
              jsonb_build_object('left', format('(%s²)³', p_val), 'right', format('%s⁶', p_val)),
              jsonb_build_object('left', format('log%s(%s)', log_sub, p_val * p_val), 'right', '2')
            )
          );
          e_txt := case lang
            when 'en' then format('$%s^0 = 1$ (not $0$), $%s^{-1} = \frac{1}{%s}$ (not $-%s$), $(%s^2)^3 = %s^6$ (multiply exponents), and $\log_{%s}(%s) = 2$.', p_val, p_val, p_val, p_val, p_val, p_val, p_val, p_val * p_val)
            when 'ru' then format('$%s^0 = 1$ (не $0$), $%s^{-1} = \frac{1}{%s}$ (не $-%s$), $(%s^2)^3 = %s^6$ (перемножаем показатели), а $\log_{%s}(%s) = 2$.', p_val, p_val, p_val, p_val, p_val, p_val, p_val, p_val * p_val)
            else format('$%s^0 = 1$ (nicht $0$), $%s^{-1} = \frac{1}{%s}$ (nicht $-%s$), $(%s^2)^3 = %s^6$ (Exponenten multiplizieren) und $\log_{%s}(%s) = 2$.', p_val, p_val, p_val, p_val, p_val, p_val, p_val, p_val * p_val)
          end;
      end case;

    else
      raise exception 'Unknown topic_kind for _gen_v2_middle: %', topic_kind;
    end if;

    -- ========================================================================
    -- Assemble JSONB Question Object (guarantee 4 distinct options for choice)
    -- ========================================================================
    if q_type = 'choice' then
      arr := array[c_txt];
      for cand in
        select unnest(array[o1, o2, o3, fb1, fb2, fb3])
      loop
        exit when coalesce(array_length(arr, 1), 0) >= 4;
        if cand is not null and btrim(cand) <> '' and not (cand = any(arr)) then
          arr := array_append(arr, cand);
        end if;
      end loop;

      guard_k := 1;
      while coalesce(array_length(arr, 1), 0) < 4 loop
        cand := format('$%s$', guard_k * 11 + a + b);
        if not (cand = any(arr)) then
          arr := array_append(arr, cand);
        end if;
        guard_k := guard_k + 1;
      end loop;

      rot := (v_seed * 3 + v_les * 5 + i * 7) % 4;
      if rot = 0 then
        opts := jsonb_build_array(arr[1], arr[2], arr[3], arr[4]);
      elsif rot = 1 then
        opts := jsonb_build_array(arr[2], arr[1], arr[4], arr[3]);
      elsif rot = 2 then
        opts := jsonb_build_array(arr[3], arr[4], arr[1], arr[2]);
      else
        opts := jsonb_build_array(arr[4], arr[3], arr[2], arr[1]);
      end if;

      qs := qs || jsonb_build_array(
        jsonb_build_object(
          'prompt', p_txt,
          'formula', f_txt,
          'options', opts,
          'correctAnswer', c_txt,
          'explanation', e_txt
        )
      );

    elsif q_type = 'text' then
      qs := qs || jsonb_build_array(
        jsonb_build_object(
          'inputType', 'text',
          'prompt', p_txt,
          'formula', f_txt,
          'options', '[]'::jsonb,
          'correctAnswer', c_txt,
          'acceptedAnswers', accepted,
          'explanation', e_txt
        )
      );

    else
      qs := qs || jsonb_build_array(
        jsonb_build_object(
          'inputType', q_type,
          'prompt', p_txt,
          'formula', f_txt,
          'options', '[]'::jsonb,
          'correctAnswer', c_txt,
          'interactiveConfig', icfg,
          'explanation', e_txt
        )
      );
    end if;
  end loop;

  return qs;
end;
$$;
