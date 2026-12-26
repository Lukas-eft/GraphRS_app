-- ============================================================================
-- Graph.rs(a) — Expanded Curriculum v2 Generator: Upper Secondary (Grades 11–13)
-- File: supabase/migration_expand_curriculum_v2_gen_upper.sql
--
-- Creates idempotent generator function public._gen_v2_upper(...) producing
-- 6 exam-level, misconception-driven questions per call across 3 languages
-- ('de', 'en', 'ru') for 5 Gymnasium / FOS / BOS topics:
--   1. 'v2_differential'   (8 variants: choice, text, match_pairs, number_line)
--   2. 'v2_integral'       (8 variants: choice, text, match_pairs, number_line)
--   3. 'v2_vektoren_geo'   (8 variants: choice, text, match_pairs, number_line)
--   4. 'v2_stochastik_abi' (8 variants: choice, text, match_pairs, number_line)
--   5. 'v2_funktionen_abi' (8 variants: choice, text, match_pairs, number_line)
-- ============================================================================

create or replace function public._gen_v2_upper(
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
  l_num int := greatest(1, coalesce(lesson_num, 1));
  s_val int := abs(coalesce(seed, 0));
  v_lang text := case when lang in ('de', 'en', 'ru') then lang else 'de' end;

  i int;
  variant int;
  sub_var int;

  -- Deterministic parameter pool (clean mental-math ranges)
  a int;
  b int;
  c int;
  d int;
  k int;
  n int;
  p int;
  m int;

  -- Working math vars
  ans int;
  coef int;
  num1 int;
  den1 int;
  num2 int;
  den2 int;
  num3 int;
  den3 int;
  num4 int;
  den4 int;
  ga int;
  gb int;
  gt int;
  ax int;
  ay int;
  az int;
  bx int;
  by_val int;
  bz int;
  dx int;
  dy int;
  dz int;
  ux int;
  uy int;
  vx int;
  vy int;
  vz int;
  sc int;
  r_cnt int;
  bl_cnt int;
  tot_cnt int;
  n_val int;
  p_pct int;
  ev int;
  vr int;
  sd int;
  l_b int;
  u_b int;
  fu int;
  fl int;
  s_sum int;
  f_cnt int;

  -- Question assembly vars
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
  tbl jsonb;
  icfg jsonb;
  acc jsonb;
  opts jsonb;
  q_obj jsonb;

  -- Deduplication & shuffle vars
  arr text[];
  cand text;
  kk int;
  rot int;

  -- Formatted fraction strings
  fr1 text;
  fr2 text;
  fr3 text;
  fr4 text;

  -- Table row helper
  pct_ab text;
  pct_ba text;
  pct_joint text;
  pct_b text;
  ab_n int;
  anb_n int;
  nab_n int;
  nanb_n int;
  tot_a int;
  tot_b int;
begin
  if topic_kind not in (
    'v2_differential',
    'v2_integral',
    'v2_vektoren_geo',
    'v2_stochastik_abi',
    'v2_funktionen_abi'
  ) then
    return '[]'::jsonb;
  end if;

  for i in 0..5 loop
    variant := ((l_num - 1) * 2 + i) % 8;
    sub_var := (s_val + l_num + i) % 6;

    a := ((s_val * 7 + l_num * 3 + i * 5) % 4) + 2;    -- 2..5
    b := ((s_val * 11 + l_num * 5 + i * 3) % 5) + 2;   -- 2..6
    c := ((s_val * 5 + l_num * 2 + i * 7) % 4) + 1;    -- 1..4
    d := ((s_val * 3 + l_num * 4 + i * 2) % 3) + 1;    -- 1..3
    k := ((s_val * 13 + l_num * 7 + i * 3) % 4) + 2;   -- 2..5
    n := ((s_val * 3 + l_num * 5 + i * 11) % 3) + 3;   -- 3..5
    p := ((s_val * 7 + l_num * 2 + i * 3) % 5) - 2;    -- -2..2
    if p = 0 then p := 3; end if;                      -- non-zero in {-2,-1,1,2,3}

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
    tbl := null;
    icfg := null;
    acc := null;

    -- ========================================================================
    -- 1. DIFFERENTIALRECHNUNG ('v2_differential')
    -- ========================================================================
    if topic_kind = 'v2_differential' then
      case variant

        -- V0 (choice): Chain rule on (ax + b)^n — trap: forgetting inner derivative a
        when 0 then
          q_type := 'choice';
          f_txt := format('$f(x) = (%sx + %s)^{%s}$', a, b, n);
          c_txt := format('$%s(%sx + %s)^{%s}$', a * n, a, b, n - 1);
          o1 := format('$%s(%sx + %s)^{%s}$', n, a, b, n - 1);
          o2 := format('$%s(%sx + %s)^{%s}$', a * n, a, b, n);
          o3 := format('$%s(%sx + %s)^{%s}$', a * (n - 1), a, b, n - 1);
          fb1 := format('$%s(%sx + %s)^{%s}$', a + n, a, b, n - 1);
          fb2 := format('$%s(%sx + %s)^{%s}$', b * n, a, b, n - 1);
          fb3 := format('$%s(%sx + %s)^{%s}$', a * n + 1, a, b, n - 1);
          if v_lang = 'de' then
            p_txt := 'Bestimme die erste Ableitung $f''(x)$ der Funktion $f$.';
            e_txt := format('Kettenregel: äußere Ableitung mal innere Ableitung. $f''(x) = %s(%sx+%s)^{%s} \cdot %s = %s(%sx+%s)^{%s}$. Falle: Der innere Faktor $%s$ wird oft vergessen.', n, a, b, n - 1, a, a * n, a, b, n - 1, a);
          elsif v_lang = 'en' then
            p_txt := 'Find the first derivative $f''(x)$ of the function $f$.';
            e_txt := format('Chain rule: outer derivative times inner derivative. $f''(x) = %s(%sx+%s)^{%s} \cdot %s = %s(%sx+%s)^{%s}$. Trap: forgetting the inner factor $%s$.', n, a, b, n - 1, a, a * n, a, b, n - 1, a);
          else
            p_txt := 'Найдите первую производную $f''(x)$ функции $f$.';
            e_txt := format('Правило цепочки: внешняя производная умножается на внутреннюю. $f''(x) = %s(%sx+%s)^{%s} \cdot %s = %s(%sx+%s)^{%s}$. Ловушка: часто забывают внутренний множитель $%s$.', n, a, b, n - 1, a, a * n, a, b, n - 1, a);
          end if;

        -- V1 (choice): Chain rule on b*e^(kx) + c*x — trap: forgetting k or treating e^(kx) as power
        when 1 then
          q_type := 'choice';
          f_txt := format('$f(x) = %s e^{%sx} + %sx$', b, k, c);
          c_txt := format('$%s e^{%sx} + %s$', b * k, k, c);
          o1 := format('$%s e^{%sx} + %s$', b, k, c);
          o2 := format('$%s e^{%sx} + %s$', b * k, k - 1, c);
          o3 := format('$%s e^{%sx}$', b * k, k);
          fb1 := format('$%s e^{%sx} + %s$', b + k, k, c);
          fb2 := format('$%s e^{%sx} + %s$', b, k - 1, c);
          fb3 := format('$%s e^{%sx} + %s$', b * k + 1, k, c);
          if v_lang = 'de' then
            p_txt := 'Leite die Funktion $f$ einmal nach $x$ ab.';
            e_txt := format('Es gilt $(e^{%sx})'' = %s e^{%sx}$ und $(%sx)'' = %s$, also $f''(x) = %s e^{%sx} + %s$. Falle: Der Exponent bleibt unverändert und der Faktor $%s$ kommt nach vorn.', k, k, k, c, c, b * k, k, c, k);
          elsif v_lang = 'en' then
            p_txt := 'Differentiate the function $f$ with respect to $x$.';
            e_txt := format('Using $(e^{%sx})'' = %s e^{%sx}$ and $(%sx)'' = %s$, we get $f''(x) = %s e^{%sx} + %s$. Trap: keep the exponent unchanged and multiply by $%s$.', k, k, k, c, c, b * k, k, c, k);
          else
            p_txt := 'Вычислите производную функции $f$ по $x$.';
            e_txt := format('Так как $(e^{%sx})'' = %s e^{%sx}$ и $(%sx)'' = %s$, получаем $f''(x) = %s e^{%sx} + %s$. Ловушка: показатель степени не уменьшается на $1$, а множитель $%s$ выносится вперёд.', k, k, k, c, c, b * k, k, c, k);
          end if;

        -- V2 (text): y-intercept of tangent line y = f'(x0)(x - x0) + f(x0)
        when 2 then
          q_type := 'text';
          -- f(x) = x^2 + c*x + d at x0 = a -> f'(a) = 2a + c, f(a) = a^2 + ca + d
          -- tangent: y = (2a+c)(x-a) + a^2 + ca + d = (2a+c)x + (d - a^2)
          ans := d - a * a;
          f_txt := format('$f(x) = x^2 + %sx + %s,\quad x_0 = %s$', c, d, a);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text, 't=' || ans::text, 't = ' || ans::text, 'y=' || ans::text, 'y = ' || ans::text);
          if v_lang = 'de' then
            p_txt := format('Berechne den $y$-Achsenabschnitt $t$ der Tangente $y = mx + t$ an den Graphen von $f$ an der Stelle $x_0 = %s$.', a);
            e_txt := format('Mit $f(%s) = %s$ und $f''(%s) = %s$ lautet die Tangente $y = %s(x - %s) + %s = %sx + (%s)$. Falle: $t$ ist nicht $f(x_0)$, sondern $f(x_0) - f''(x_0)\cdot x_0 = %s$.', a, a * a + c * a + d, a, 2 * a + c, 2 * a + c, a, a * a + c * a + d, 2 * a + c, ans, ans);
          elsif v_lang = 'en' then
            p_txt := format('Compute the $y$-intercept $t$ of the tangent line $y = mx + t$ to the graph of $f$ at $x_0 = %s$.', a);
            e_txt := format('With $f(%s) = %s$ and $f''(%s) = %s$, the tangent is $y = %s(x - %s) + %s = %sx + (%s)$. Trap: $t$ is not $f(x_0)$, it is $f(x_0) - f''(x_0)\cdot x_0 = %s$.', a, a * a + c * a + d, a, 2 * a + c, 2 * a + c, a, a * a + c * a + d, 2 * a + c, ans, ans);
          else
            p_txt := format('Вычислите свободный член $t$ уравнения касательной $y = mx + t$ к графику $f$ в точке $x_0 = %s$.', a);
            e_txt := format('При $f(%s) = %s$ и $f''(%s) = %s$ касательная задаётся формулой $y = %s(x - %s) + %s = %sx + (%s)$. Ловушка: $t$ — это не $f(x_0)$, а $f(x_0) - f''(x_0)\cdot x_0 = %s$.', a, a * a + c * a + d, a, 2 * a + c, 2 * a + c, a, a * a + c * a + d, 2 * a + c, ans, ans);
          end if;

        -- V3 (choice): f'(x0) = 0 and f''(x0) = 0 — saddle point vs. extremum trap
        when 3 then
          q_type := 'choice';
          if sub_var % 3 = 0 then
            f_txt := format('$f(x) = (x - %s)^3 + %s,\quad x_0 = %s$', c, b, c);
            if v_lang = 'de' then
              p_txt := format('An der Stelle $x_0 = %s$ gilt $f''(%s) = 0$ und $f''''(%s) = 0$. Was liegt dort vor?', c, c, c);
              c_txt := 'Sattelpunkt';
              o1 := 'Lokales Minimum';
              o2 := 'Lokales Maximum';
              o3 := 'Definitionslücke';
              e_txt := format('$f''(x) = 3(x - %s)^2 \ge 0$ hat bei $x_0 = %s$ keinen Vorzeichenwechsel ($+ \to +$). Deshalb liegt ein Sattelpunkt vor, kein Extremum.', c, c);
            elsif v_lang = 'en' then
              p_txt := format('At $x_0 = %s$, both $f''(%s) = 0$ and $f''''(%s) = 0$. What occurs at this point?', c, c, c);
              c_txt := 'Saddle point';
              o1 := 'Local minimum';
              o2 := 'Local maximum';
              o3 := 'Removable hole';
              e_txt := format('$f''(x) = 3(x - %s)^2 \ge 0$ does not change sign around $x_0 = %s$ ($+ \to +$). Thus it is a saddle point, not an extremum.', c, c);
            else
              p_txt := format('В точке $x_0 = %s$ выполняется $f''(%s) = 0$ и $f''''(%s) = 0$. Что находится в этой точке?', c, c, c);
              c_txt := 'Седловая точка (перегиб с гор. касательной)';
              o1 := 'Локальный минимум';
              o2 := 'Локальный максимум';
              o3 := 'Точка разрыва';
              e_txt := format('Производная $f''(x) = 3(x - %s)^2 \ge 0$ не меняет знак в точке $x_0 = %s$ ($+ \to +$). Значит, это седловая точка, а не экстремум.', c, c);
            end if;
          elsif sub_var % 3 = 1 then
            f_txt := format('$f(x) = (x - %s)^4 + %s,\quad x_0 = %s$', c, b, c);
            if v_lang = 'de' then
              p_txt := format('An der Stelle $x_0 = %s$ gilt $f''(%s) = 0$ und $f''''(%s) = 0$. Was liegt dort vor?', c, c, c);
              c_txt := 'Lokales Minimum';
              o1 := 'Sattelpunkt';
              o2 := 'Lokales Maximum';
              o3 := 'Definitionslücke';
              e_txt := format('$f''(x) = 4(x - %s)^3$ wechselt bei $x_0 = %s$ von $-$ nach $+$. Falle: $f''''(x_0) = 0$ erzwingt keinen Sattelpunkt — hier liegt ein Minimum vor!', c, c);
            elsif v_lang = 'en' then
              p_txt := format('At $x_0 = %s$, both $f''(%s) = 0$ and $f''''(%s) = 0$. What occurs at this point?', c, c, c);
              c_txt := 'Local minimum';
              o1 := 'Saddle point';
              o2 := 'Local maximum';
              o3 := 'Removable hole';
              e_txt := format('$f''(x) = 4(x - %s)^3$ changes sign from $-$ to $+$ at $x_0 = %s$. Trap: $f''''(x_0) = 0$ does not guarantee a saddle point — this is a minimum!', c, c);
            else
              p_txt := format('В точке $x_0 = %s$ выполняется $f''(%s) = 0$ и $f''''(%s) = 0$. Что находится в этой точке?', c, c, c);
              c_txt := 'Локальный минимум';
              o1 := 'Седловая точка (перегиб с гор. касательной)';
              o2 := 'Локальный максимум';
              o3 := 'Точка разрыва';
              e_txt := format('Производная $f''(x) = 4(x - %s)^3$ меняет знак с $-$ на $+$ в точке $x_0 = %s$. Ловушка: $f''''(x_0) = 0$ не означает перегиб — здесь минимум!', c, c);
            end if;
          else
            f_txt := format('$f(x) = -(x - %s)^4 + %s,\quad x_0 = %s$', c, b, c);
            if v_lang = 'de' then
              p_txt := format('An der Stelle $x_0 = %s$ gilt $f''(%s) = 0$ und $f''''(%s) = 0$. Was liegt dort vor?', c, c, c);
              c_txt := 'Lokales Maximum';
              o1 := 'Sattelpunkt';
              o2 := 'Lokales Minimum';
              o3 := 'Definitionslücke';
              e_txt := format('$f''(x) = -4(x - %s)^3$ wechselt bei $x_0 = %s$ von $+$ nach $-$. Falle: Trotz $f''''(x_0) = 0$ liegt ein lokales Maximum vor!', c, c);
            elsif v_lang = 'en' then
              p_txt := format('At $x_0 = %s$, both $f''(%s) = 0$ and $f''''(%s) = 0$. What occurs at this point?', c, c, c);
              c_txt := 'Local maximum';
              o1 := 'Saddle point';
              o2 := 'Local minimum';
              o3 := 'Removable hole';
              e_txt := format('$f''(x) = -4(x - %s)^3$ changes sign from $+$ to $-$ at $x_0 = %s$. Trap: even though $f''''(x_0) = 0$, this is a local maximum!', c, c);
            else
              p_txt := format('В точке $x_0 = %s$ выполняется $f''(%s) = 0$ и $f''''(%s) = 0$. Что находится в этой точке?', c, c, c);
              c_txt := 'Локальный максимум';
              o1 := 'Седловая точка (перегиб с гор. касательной)';
              o2 := 'Локальный минимум';
              o3 := 'Точка разрыва';
              e_txt := format('Производная $f''(x) = -4(x - %s)^3$ меняет знак с $+$ на $-$ в точке $x_0 = %s$. Ловушка: несмотря на $f''''(x_0) = 0$, это локальный максимум!', c, c);
            end if;
          end if;

        -- V4 (match_pairs): Match functions with their derivatives (plain Unicode for widget)
        when 4 then
          q_type := 'match_pairs';
          c_txt := 'all_matched';
          if sub_var % 2 = 0 then
            f_txt := '$(f \circ g)''(x) = f''(g(x)) \cdot g''(x)$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', '(2x + 1)³', 'right', '6(2x + 1)²'),
                jsonb_build_object('left', 'e^(3x)', 'right', '3·e^(3x)'),
                jsonb_build_object('left', 'ln(2x)', 'right', '1 / x'),
                jsonb_build_object('left', 'x · e^x', 'right', '(x + 1)·e^x')
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jeder Funktion ihre korrekte erste Ableitung zu.';
              e_txt := 'Bei $(2x+1)^3$ und $e^{3x}$ greift die Kettenregel, bei $x e^x$ die Produktregel. Falle: $(\ln(2x))'' = \frac{2}{2x} = \frac{1}{x}$ — die $2$ kürzt sich weg!';
            elsif v_lang = 'en' then
              p_txt := 'Match each function with its correct first derivative.';
              e_txt := 'Use the chain rule for $(2x+1)^3$ and $e^{3x}$, and the product rule for $x e^x$. Trap: $(\ln(2x))'' = \frac{2}{2x} = \frac{1}{x}$ — the factor $2$ cancels!';
            else
              p_txt := 'Сопоставьте каждую функцию с её первой производной.';
              e_txt := 'Для $(2x+1)^3$ и $e^{3x}$ применяется правило цепочки, для $x e^x$ — правило произведения. Ловушка: $(\ln(2x))'' = \frac{2}{2x} = \frac{1}{x}$ — двойка сокращается!';
            end if;
          else
            f_txt := '$(u \cdot v)'' = u''v + uv''$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', '(3x − 1)²', 'right', '6(3x − 1)'),
                jsonb_build_object('left', 'e^(−2x)', 'right', '−2·e^(−2x)'),
                jsonb_build_object('left', 'x² · e^x', 'right', '(x² + 2x)·e^x'),
                jsonb_build_object('left', '√x', 'right', '1 / (2√x)')
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jeder Funktion ihre korrekte erste Ableitung zu.';
              e_txt := 'Innere Ableitung bei $(3x-1)^2$ (Faktor $3$) und $e^{-2x}$ (Faktor $-2$) beachten; für $x^2 e^x$ gilt $(x^2 e^x)'' = (x^2 + 2x)e^x$.';
            elsif v_lang = 'en' then
              p_txt := 'Match each function with its correct first derivative.';
              e_txt := 'Keep the inner derivative for $(3x-1)^2$ (factor $3$) and $e^{-2x}$ (factor $-2$); for $x^2 e^x$, apply the product rule to get $(x^2 + 2x)e^x$.';
            else
              p_txt := 'Сопоставьте каждую функцию с её первой производной.';
              e_txt := 'Не забывайте внутреннюю производную для $(3x-1)^2$ (множитель $3$) и $e^{-2x}$ (множитель $-2$); для $x^2 e^x$ по правилу произведения получаем $(x^2 + 2x)e^x$.';
            end if;
          end if;

        -- V5 (choice): Product rule + chain rule trap on (x + c) * e^(kx)
        when 5 then
          q_type := 'choice';
          f_txt := format('$f(x) = (x + %s) \cdot e^{%sx}$', c, k);
          c_txt := format('$(%sx + %s)e^{%sx}$', k, k * c + 1, k);
          o1 := format('$%s e^{%sx}$', k, k);
          o2 := format('$(x + %s)e^{%sx}$', c + 1, k);
          o3 := format('$(%sx + %s)e^{%sx}$', k, k * c, k);
          fb1 := format('$(%sx + %s)e^{%sx}$', k, c + 1, k);
          fb2 := format('$(%sx + %s)e^{%sx}$', k + 1, k * c, k);
          fb3 := format('$(%sx + %s)e^{%sx}$', k, k * c - 1, k);
          if v_lang = 'de' then
            p_txt := 'Bestimme die vollständig vereinfachte Ableitung $f''(x)$.';
            e_txt := format('Produktregel: $1 \cdot e^{%sx} + (x + %s) \cdot %s e^{%sx} = (%sx + %s)e^{%sx}$. Falle: Nicht einfach $u'' \cdot v''$ bilden und den Faktor $%s$ nicht vergessen!', k, c, k, k, k, k * c + 1, k, k);
          elsif v_lang = 'en' then
            p_txt := 'Find the fully simplified derivative $f''(x)$.';
            e_txt := format('Product rule: $1 \cdot e^{%sx} + (x + %s) \cdot %s e^{%sx} = (%sx + %s)e^{%sx}$. Trap: never take $u'' \cdot v''$, and do not drop the inner factor $%s$!', k, c, k, k, k, k * c + 1, k, k);
          else
            p_txt := 'Найдите упрощённую производную $f''(x)$.';
            e_txt := format('Правило произведения: $1 \cdot e^{%sx} + (x + %s) \cdot %s e^{%sx} = (%sx + %s)e^{%sx}$. Ловушка: нельзя брать $u'' \cdot v''$, и нельзя забывать множитель $%s$!', k, c, k, k, k, k * c + 1, k, k);
          end if;

        -- V6 (number_line): Inflection point x_W where f''(x) = 0
        when 6 then
          q_type := 'number_line';
          m := ((s_val + l_num + i) % 5) - 2; -- -2..2
          if m = 0 then m := 3; end if;      -- non-zero so slider must move from 0
          if m > 0 then
            f_txt := format('$f(x) = x^3 - %sx^2 + %sx + %s$', 3 * m, b, d);
          else
            f_txt := format('$f(x) = x^3 + %sx^2 + %sx + %s$', 3 * abs(m), b, d);
          end if;
          c_txt := m::text;
          icfg := jsonb_build_object('min', -4, 'max', 4, 'step', 1, 'targetValue', m);
          if v_lang = 'de' then
            p_txt := 'Markiere die Wendestelle $x_W$ der Funktion $f$ auf dem Zahlenstrahl.';
            e_txt := format('Es gilt $f''''(x) = 6x - (%s) = 0 \iff x_W = %s$ (mit $f''''''(%s) = 6 \ne 0$). Falle: Wendestellen bestimmen sich über $f''''(x) = 0$, nicht $f''(x) = 0$.', 6 * m, m, m);
          elsif v_lang = 'en' then
            p_txt := 'Place the $x$-coordinate of the inflection point $x_W$ of $f$ on the number line.';
            e_txt := format('We have $f''''(x) = 6x - (%s) = 0 \iff x_W = %s$ (with $f''''''(%s) = 6 \ne 0$). Trap: inflection points satisfy $f''''(x) = 0$, not $f''(x) = 0$.', 6 * m, m, m);
          else
            p_txt := 'Отметьте абсциссу точки перегиба $x_W$ функции $f$ на числовой прямой.';
            e_txt := format('$f''''(x) = 6x - (%s) = 0 \iff x_W = %s$ (при $f''''''(%s) = 6 \ne 0$). Ловушка: точка перегиба ищется из $f''''(x) = 0$, а не $f''(x) = 0$.', 6 * m, m, m);
          end if;

        -- V7 (choice): Second derivative concavity sign trap
        else
          q_type := 'choice';
          if sub_var % 2 = 0 then
            -- x0 = d + c -> f''(x0) = 2c > 0 (convex / linksgekrümmt)
            f_txt := format('$f(x) = \frac{1}{3}x^3 - %sx^2 + %sx,\quad x_0 = %s$', d, b, d + c);
            if v_lang = 'de' then
              p_txt := format('Welches Krümmungsverhalten besitzt der Graph von $f$ bei $x_0 = %s$?', d + c);
              c_txt := '$f''''(x_0) > 0$: linksgekrümmt';
              o1 := '$f''''(x_0) > 0$: rechtsgekrümmt';
              o2 := '$f''''(x_0) < 0$: rechtsgekrümmt';
              o3 := '$f''''(x_0) < 0$: linksgekrümmt';
              e_txt := format('$f''''(x) = 2x - %s \implies f''''(%s) = %s > 0$. Eine positive zweite Ableitung bedeutet linksgekrümmt (konvex / Minimum-Krümmung).', 2 * d, d + c, 2 * c);
            elsif v_lang = 'en' then
              p_txt := format('What is the concavity of the graph of $f$ at $x_0 = %s$?', d + c);
              c_txt := '$f''''(x_0) > 0$: concave up';
              o1 := '$f''''(x_0) > 0$: concave down';
              o2 := '$f''''(x_0) < 0$: concave down';
              o3 := '$f''''(x_0) < 0$: concave up';
              e_txt := format('$f''''(x) = 2x - %s \implies f''''(%s) = %s > 0$. Positive second derivative means concave up (convex, like a valley).', 2 * d, d + c, 2 * c);
            else
              p_txt := format('Какова выпуклость графика функции $f$ в точке $x_0 = %s$?', d + c);
              c_txt := '$f''''(x_0) > 0$: выпукла вниз';
              o1 := '$f''''(x_0) > 0$: выпукла вверх';
              o2 := '$f''''(x_0) < 0$: выпукла вверх';
              o3 := '$f''''(x_0) < 0$: выпукла вниз';
              e_txt := format('$f''''(x) = 2x - %s \implies f''''(%s) = %s > 0$. Положительная вторая производная означает выпуклость вниз (вогнутость вверх).', 2 * d, d + c, 2 * c);
            end if;
          else
            -- x0 = d - c -> f''(x0) = -2c < 0 (concave down / rechtsgekrümmt)
            f_txt := format('$f(x) = \frac{1}{3}x^3 - %sx^2 + %sx,\quad x_0 = %s$', d, b, d - c);
            if v_lang = 'de' then
              p_txt := format('Welches Krümmungsverhalten besitzt der Graph von $f$ bei $x_0 = %s$?', d - c);
              c_txt := '$f''''(x_0) < 0$: rechtsgekrümmt';
              o1 := '$f''''(x_0) < 0$: linksgekrümmt';
              o2 := '$f''''(x_0) > 0$: linksgekrümmt';
              o3 := '$f''''(x_0) > 0$: rechtsgekrümmt';
              e_txt := format('$f''''(x) = 2x - %s \implies f''''(%s) = %s < 0$. Eine negative zweite Ableitung bedeutet rechtsgekrümmt (konkav / Maximum-Krümmung).', 2 * d, d - c, -2 * c);
            elsif v_lang = 'en' then
              p_txt := format('What is the concavity of the graph of $f$ at $x_0 = %s$?', d - c);
              c_txt := '$f''''(x_0) < 0$: concave down';
              o1 := '$f''''(x_0) < 0$: concave up';
              o2 := '$f''''(x_0) > 0$: concave up';
              o3 := '$f''''(x_0) > 0$: concave down';
              e_txt := format('$f''''(x) = 2x - %s \implies f''''(%s) = %s < 0$. Negative second derivative means concave down (like a hill).', 2 * d, d - c, -2 * c);
            else
              p_txt := format('Какова выпуклость графика функции $f$ в точке $x_0 = %s$?', d - c);
              c_txt := '$f''''(x_0) < 0$: выпукла вверх';
              o1 := '$f''''(x_0) < 0$: выпукла вниз';
              o2 := '$f''''(x_0) > 0$: выпукла вниз';
              o3 := '$f''''(x_0) > 0$: выпукла вверх';
              e_txt := format('$f''''(x) = 2x - %s \implies f''''(%s) = %s < 0$. Отрицательная вторая производная означает выпуклость вверх.', 2 * d, d - c, -2 * c);
            end if;
          end if;
      end case;

    -- ========================================================================
    -- 2. INTEGRALRECHNUNG ('v2_integral')
    -- ========================================================================
    elsif topic_kind = 'v2_integral' then
      case variant

        -- V0 (choice): Power antiderivative factor trap (divide by n+1, not multiply!)
        when 0 then
          q_type := 'choice';
          coef := d * (n + 1);
          f_txt := format('$\int %s x^{%s}\,dx$', coef, n);
          c_txt := format('$%s x^{%s} + C$', d, n + 1);
          o1 := format('$%s x^{%s} + C$', coef * (n + 1), n + 1);
          o2 := format('$%s x^{%s} + C$', coef, n + 1);
          o3 := format('$%s x^{%s} + C$', coef * n, n - 1);
          fb1 := format('$%s x^{%s} + C$', d + 1, n + 1);
          fb2 := format('$%s x^{%s} + C$', d * n, n + 1);
          fb3 := format('$%s x^{%s} + C$', d, n);
          if v_lang = 'de' then
            p_txt := 'Bestimme die allgemeine Stammfunktion.';
            e_txt := format('Potenzregel beim Integrieren: $\frac{%s}{%s}x^{%s+1} + C = %s x^{%s} + C$. Falle: Durch $n+1 = %s$ teilen, nicht multiplizieren oder ableiten!', coef, n + 1, n, d, n + 1, n + 1);
          elsif v_lang = 'en' then
            p_txt := 'Find the general antiderivative.';
            e_txt := format('Power rule for integration: $\frac{%s}{%s}x^{%s+1} + C = %s x^{%s} + C$. Trap: divide by $n+1 = %s$, do not multiply or differentiate!', coef, n + 1, n, d, n + 1, n + 1);
          else
            p_txt := 'Найдите общий вид первообразной.';
            e_txt := format('Правило интегрирования степени: $\frac{%s}{%s}x^{%s+1} + C = %s x^{%s} + C$. Ловушка: нужно делить на $n+1 = %s$, а не умножать и не дифференцировать!', coef, n + 1, n, d, n + 1, n + 1);
          end if;

        -- V1 (choice): Fundamental Theorem limit-order trap F(u) - F(l)
        when 1 then
          q_type := 'choice';
          l_b := 1;
          u_b := c + 2; -- 3..6
          fu := u_b * u_b + b * u_b;
          fl := l_b * l_b + b * l_b;
          ans := fu - fl;
          f_txt := format('$\int_{%s}^{%s} (2x + %s)\,dx$', l_b, u_b, b);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', -ans);
          o2 := format('$%s$', fu);
          o3 := format('$%s$', 2 * (u_b - l_b));
          fb1 := format('$%s$', fu + fl);
          fb2 := format('$%s$', ans + 2);
          fb3 := format('$%s$', ans - 2);
          if v_lang = 'de' then
            p_txt := 'Berechne den Wert des bestimmten Integrals.';
            e_txt := format('Mit $F(x) = x^2 + %sx$ gilt $F(%s) - F(%s) = %s - %s = %s$. Falle: Obere minus untere Grenze, und $F(%s) = %s \ne 0$ darf nicht weggelassen werden.', b, u_b, l_b, fu, fl, ans, l_b, fl);
          elsif v_lang = 'en' then
            p_txt := 'Evaluate the definite integral.';
            e_txt := format('With $F(x) = x^2 + %sx$, compute $F(%s) - F(%s) = %s - %s = %s$. Trap: upper minus lower limit, and do not forget $F(%s) = %s \ne 0$.', b, u_b, l_b, fu, fl, ans, l_b, fl);
          else
            p_txt := 'Вычислите значение определённого интеграла.';
            e_txt := format('Для $F(x) = x^2 + %sx$ получаем $F(%s) - F(%s) = %s - %s = %s$. Ловушка: верхний предел минус нижний, и $F(%s) = %s \ne 0$ нельзя отбрасывать.', b, u_b, l_b, fu, fl, ans, l_b, fl);
          end if;

        -- V2 (text): Definite integral with exact integer result
        when 2 then
          q_type := 'text';
          -- \int_0^b (3x^2 + 2d x) dx = [x^3 + d x^2]_0^b = b^3 + d b^2
          ans := b * b * b + d * b * b;
          f_txt := format('$\int_{0}^{%s} (3x^2 + %sx)\,dx$', b, 2 * d);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text);
          if v_lang = 'de' then
            p_txt := 'Berechne den exakten Wert des Integrals (nur die Zahl eingeben).';
            e_txt := format('Stammfunktion: $F(x) = x^3 + %sx^2$. Damit ist $F(%s) - F(0) = %s^3 + %s \cdot %s^2 = %s$.', d, b, b, d, b, ans);
          elsif v_lang = 'en' then
            p_txt := 'Evaluate the exact value of the integral (enter the number only).';
            e_txt := format('Antiderivative: $F(x) = x^3 + %sx^2$. Thus $F(%s) - F(0) = %s^3 + %s \cdot %s^2 = %s$.', d, b, b, d, b, ans);
          else
            p_txt := 'Вычислите точное значение интеграла (введите только число).';
            e_txt := format('Первообразная: $F(x) = x^3 + %sx^2$. Тогда $F(%s) - F(0) = %s^3 + %s \cdot %s^2 = %s$.', d, b, b, d, b, ans);
          end if;

        -- V3 (choice): Signed integral vs geometric area across zero crossing
        when 3 then
          q_type := 'choice';
          -- f(x) = 2x on [-d, d+1]: signed = 2d+1, geometric area = d^2 + (d+1)^2 = 2d^2 + 2d + 1
          ans := 2 * d * d + 2 * d + 1;
          f_txt := format('$f(x) = 2x,\quad I = [%s;\, %s]$', -d, d + 1);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 2 * d + 1);
          o2 := format('$%s$', (d + 1) * (d + 1));
          o3 := format('$%s$', 2 * (d + 1) * (d + 1));
          fb1 := format('$%s$', ans + 2);
          fb2 := format('$%s$', ans - 2);
          fb3 := format('$%s$', d * d);
          if v_lang = 'de' then
            p_txt := format('Berechne den geometrischen Flächeninhalt zwischen dem Graphen von $f(x) = 2x$ und der $x$-Achse auf $[%s;\, %s]$.', -d, d + 1);
            e_txt := format('Nullstelle bei $x = 0$: $\left|\int_{%s}^{0} 2x\,dx\right| + \int_{0}^{%s} 2x\,dx = %s + %s = %s$. Falle: Das direkte Integral ergibt nur die Flächenbilanz $%s$!', -d, d + 1, d * d, (d + 1) * (d + 1), ans, 2 * d + 1);
          elsif v_lang = 'en' then
            p_txt := format('Find the total geometric area between the graph of $f(x) = 2x$ and the $x$-axis on $[%s,\, %s]$.', -d, d + 1);
            e_txt := format('Zero at $x = 0$: $\left|\int_{%s}^{0} 2x\,dx\right| + \int_{0}^{%s} 2x\,dx = %s + %s = %s$. Trap: the single definite integral only gives the signed value $%s$!', -d, d + 1, d * d, (d + 1) * (d + 1), ans, 2 * d + 1);
          else
            p_txt := format('Найдите геометрическую площадь фигуры между графиком $f(x) = 2x$ и осью $Ox$ на отрезке $[%s;\, %s]$.', -d, d + 1);
            e_txt := format('Нуль в точке $x = 0$: $\left|\int_{%s}^{0} 2x\,dx\right| + \int_{0}^{%s} 2x\,dx = %s + %s = %s$. Ловушка: один интеграл даст лишь знаковую сумму $%s$!', -d, d + 1, d * d, (d + 1) * (d + 1), ans, 2 * d + 1);
          end if;

        -- V4 (match_pairs): Match integrands with antiderivatives (Unicode math)
        when 4 then
          q_type := 'match_pairs';
          c_txt := 'all_matched';
          if sub_var % 2 = 0 then
            f_txt := '$\int f(x)\,dx = F(x) + C$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', 'e^(2x)', 'right', '½·e^(2x) + C'),
                jsonb_build_object('left', 'e^(−3x)', 'right', '−⅓·e^(−3x) + C'),
                jsonb_build_object('left', '1 / x', 'right', 'ln|x| + C'),
                jsonb_build_object('left', '3x²', 'right', 'x³ + C')
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jedem Integranden die passende Stammfunktion zu.';
              e_txt := 'Bei $\int e^{kx}\,dx$ wird durch $k$ geteilt ($\frac{1}{k}e^{kx}$). Für $\frac{1}{x}$ gilt die Stammfunktion $\ln|x| + C$.';
            elsif v_lang = 'en' then
              p_txt := 'Match each integrand with its antiderivative.';
              e_txt := 'For $\int e^{kx}\,dx$, divide by $k$ ($\frac{1}{k}e^{kx}$). The antiderivative of $\frac{1}{x}$ is $\ln|x| + C$.';
            else
              p_txt := 'Сопоставьте каждую функцию с её первообразной.';
              e_txt := 'При интегрировании $e^{kx}$ делим на $k$ ($\frac{1}{k}e^{kx}$). Первообразная для $\frac{1}{x}$ равна $\ln|x| + C$.';
            end if;
          else
            f_txt := '$F''(x) = f(x)$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', 'e^(4x)', 'right', '¼·e^(4x) + C'),
                jsonb_build_object('left', 'cos(x)', 'right', 'sin(x) + C'),
                jsonb_build_object('left', 'sin(x)', 'right', '−cos(x) + C'),
                jsonb_build_object('left', '4x³', 'right', 'x⁴ + C')
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jedem Integranden die passende Stammfunktion zu.';
              e_txt := 'Vorzeichenfalle bei Trigonometrie: $(\cos x)'' = -\sin x$, daher ist $\int \sin x\,dx = -\cos x + C$!';
            elsif v_lang = 'en' then
              p_txt := 'Match each integrand with its antiderivative.';
              e_txt := 'Sign trap for trig: $(\cos x)'' = -\sin x$, so $\int \sin x\,dx = -\cos x + C$!';
            else
              p_txt := 'Сопоставьте каждую функцию с её первообразной.';
              e_txt := 'Ловушка со знаком: $(\cos x)'' = -\sin x$, поэтому $\int \sin x\,dx = -\cos x + C$!';
            end if;
          end if;

        -- V5 (choice): Exponential antiderivative factor trap: \int e^(±kx) dx
        when 5 then
          q_type := 'choice';
          if sub_var % 2 = 0 then
            f_txt := format('$\int e^{%sx}\,dx$', k);
            c_txt := format('$\frac{1}{%s}e^{%sx} + C$', k, k);
            o1 := format('$%s e^{%sx} + C$', k, k);
            o2 := format('$e^{%sx} + C$', k);
            o3 := format('$-\frac{1}{%s}e^{%sx} + C$', k, k);
            fb1 := format('$\frac{1}{%s}e^{%sx} + C$', k + 1, k);
            fb2 := format('$%s e^{%sx} + C$', k + 1, k);
            fb3 := format('$\frac{1}{%s}e^{%sx} + C$', k, k + 1);
            if v_lang = 'de' then
              p_txt := 'Bestimme eine allgemeine Stammfunktion der Exponentialfunktion.';
              e_txt := format('Lineare Substitution: $\int e^{%sx}\,dx = \frac{1}{%s}e^{%sx} + C$. Falle: Beim Integrieren wird durch die innere Ableitung $%s$ geteilt, nicht multipliziert.', k, k, k, k);
            elsif v_lang = 'en' then
              p_txt := 'Find the general antiderivative of the exponential function.';
              e_txt := format('Linear substitution: $\int e^{%sx}\,dx = \frac{1}{%s}e^{%sx} + C$. Trap: when integrating, divide by the inner derivative $%s$ instead of multiplying.', k, k, k, k);
            else
              p_txt := 'Найдите общий вид первообразной показательной функции.';
              e_txt := format('Линейная замена: $\int e^{%sx}\,dx = \frac{1}{%s}e^{%sx} + C$. Ловушка: при интегрировании делим на внутренний коэффициент $%s$, а не умножаем.', k, k, k, k);
            end if;
          else
            f_txt := format('$\int e^{-%sx}\,dx$', k);
            c_txt := format('$-\frac{1}{%s}e^{-%sx} + C$', k, k);
            o1 := format('$\frac{1}{%s}e^{-%sx} + C$', k, k);
            o2 := format('$-%s e^{-%sx} + C$', k, k);
            o3 := format('$e^{-%sx} + C$', k);
            fb1 := format('$-\frac{1}{%s}e^{-%sx} + C$', k + 1, k);
            fb2 := format('$%s e^{-%sx} + C$', k, k);
            fb3 := format('$-e^{-%sx} + C$', k);
            if v_lang = 'de' then
              p_txt := 'Bestimme eine allgemeine Stammfunktion der Exponentialfunktion.';
              e_txt := format('Mit der inneren Ableitung $-%s$ erhält man $\int e^{-%sx}\,dx = -\frac{1}{%s}e^{-%sx} + C$. Vorzeichen und Kehrwert beachten!', k, k, k, k);
            elsif v_lang = 'en' then
              p_txt := 'Find the general antiderivative of the exponential function.';
              e_txt := format('With inner derivative $-%s$, $\int e^{-%sx}\,dx = -\frac{1}{%s}e^{-%sx} + C$. Watch both the minus sign and the reciprocal!', k, k, k, k);
            else
              p_txt := 'Найдите общий вид первообразной показательной функции.';
              e_txt := format('Так как внутренняя производная равна $-%s$, получаем $\int e^{-%sx}\,dx = -\frac{1}{%s}e^{-%sx} + C$. Следите и за знаком, и за обратным коэффициентом!', k, k, k, k);
            end if;
          end if;

        -- V6 (number_line): Solve for upper limit u > 0 with \int_0^u 2x dx = m^2
        when 6 then
          q_type := 'number_line';
          m := ((s_val + l_num + i) % 4) + 1; -- 1..4 (never 2.5 initial value)
          f_txt := format('$\int_{0}^{u} 2x\,dx = %s,\quad u > 0$', m * m);
          c_txt := m::text;
          icfg := jsonb_build_object('min', 0, 'max', 5, 'step', 0.5, 'targetValue', m);
          if v_lang = 'de' then
            p_txt := format('Stelle die obere Grenze $u > 0$ so ein, dass das Integral genau $%s$ ergibt.', m * m);
            e_txt := format('$\int_0^u 2x\,dx = [x^2]_0^u = u^2 = %s \implies u = %s$ (da $u > 0$).', m * m, m);
          elsif v_lang = 'en' then
            p_txt := format('Set the upper limit $u > 0$ so that the integral equals $%s$.', m * m);
            e_txt := format('$\int_0^u 2x\,dx = [x^2]_0^u = u^2 = %s \implies u = %s$ (since $u > 0$).', m * m, m);
          else
            p_txt := format('Установите верхний предел $u > 0$ так, чтобы интеграл был равен $%s$.', m * m);
            e_txt := format('$\int_0^u 2x\,dx = [x^2]_0^u = u^2 = %s \implies u = %s$ (так как $u > 0$).', m * m, m);
          end if;

        -- V7 (choice): Area enclosed between f(x) = 3x^2 and g(x) = 3mx (m = 2d)
        else
          q_type := 'choice';
          m := 2 * d; -- 2, 4, 6
          ans := 4 * d * d * d; -- \int_0^{2d} (6dx - 3x^2) dx = 12d^3 - 8d^3 = 4d^3
          f_txt := format('$f(x) = 3x^2,\quad g(x) = %sx$', 3 * m);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', -ans);
          o2 := format('$%s$', 12 * d * d * d);
          o3 := format('$%s$', 8 * d * d * d);
          fb1 := format('$%s$', 6 * d * d * d);
          fb2 := format('$%s$', 2 * d * d * d);
          fb3 := format('$%s$', 16 * d * d * d);
          if v_lang = 'de' then
            p_txt := 'Berechne den Flächeninhalt der Fläche, die von den Graphen von $f$ und $g$ vollständig eingeschlossen wird.';
            e_txt := format('Schnittstellen: $3x^2 = %sx \implies x_1 = 0, x_2 = %s$. Auf $[0;%s]$ gilt $g(x) \ge f(x)$: $\int_0^{%s} (%sx - 3x^2)\,dx = %s - %s = %s$. Falle: Obere minus untere Funktion, sonst wird das Ergebnis negativ ($%s$).', 3 * m, m, m, m, 3 * m, 12 * d * d * d, 8 * d * d * d, ans, -ans);
          elsif v_lang = 'en' then
            p_txt := 'Find the area of the region completely enclosed between the graphs of $f$ and $g$.';
            e_txt := format('Intersections: $3x^2 = %sx \implies x_1 = 0, x_2 = %s$. On $[0,%s]$, $g(x) \ge f(x)$: $\int_0^{%s} (%sx - 3x^2)\,dx = %s - %s = %s$. Trap: subtract upper minus lower curve, or you get $-%s$.', 3 * m, m, m, m, 3 * m, 12 * d * d * d, 8 * d * d * d, ans, ans);
          else
            p_txt := 'Найдите площадь области, полностью ограниченной графиками функций $f$ и $g$.';
            e_txt := format('Точки пересечения: $3x^2 = %sx \implies x_1 = 0, x_2 = %s$. На $[0;%s]$ имеем $g(x) \ge f(x)$: $\int_0^{%s} (%sx - 3x^2)\,dx = %s - %s = %s$. Ловушка: вычитайте нижнюю функцию из верхней, иначе выйдет $%s$.', 3 * m, m, m, m, 3 * m, 12 * d * d * d, 8 * d * d * d, ans, -ans);
          end if;
      end case;

    -- ========================================================================
    -- 3. ANALYTISCHE GEOMETRIE / VEKTOREN ('v2_vektoren_geo')
    -- ========================================================================
    elsif topic_kind = 'v2_vektoren_geo' then
      case variant

        -- V0 (choice): Direction vector AB = B - A (trap: A - B or A + B)
        when 0 then
          q_type := 'choice';
          dx := d + 1;
          dy := -c;
          dz := k;
          ax := p;
          ay := a;
          az := b;
          bx := ax + dx;
          if bx = 0 then
            ax := ax + 1;
            bx := ax + dx;
          end if;
          by_val := ay + dy;
          bz := az + dz;
          f_txt := format('$A(%s \mid %s \mid %s),\quad B(%s \mid %s \mid %s)$', ax, ay, az, bx, by_val, bz);
          c_txt := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', dx, dy, dz);
          o1 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', -dx, -dy, -dz);
          o2 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', ax + bx, ay + by_val, az + bz);
          o3 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', dx, -dy, dz);
          fb1 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', -dx, dy, dz);
          fb2 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', dx, dy, -dz);
          fb3 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', bx - ax + 1, dy, dz);
          if v_lang = 'de' then
            p_txt := 'Bestimme den Verbindungsvektor $\overrightarrow{AB}$.';
            e_txt := format('Spitze minus Schaft: $\overrightarrow{AB} = B - A = \begin{pmatrix} %s - (%s) \\ %s - %s \\ %s - %s \end{pmatrix} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$. Falle: Nicht $A - B$ (falsche Richtung) und nicht $A + B$!', bx, ax, by_val, ay, bz, az, dx, dy, dz);
          elsif v_lang = 'en' then
            p_txt := 'Find the direction vector $\overrightarrow{AB}$.';
            e_txt := format('Terminal minus initial: $\overrightarrow{AB} = B - A = \begin{pmatrix} %s - (%s) \\ %s - %s \\ %s - %s \end{pmatrix} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$. Trap: do not compute $A - B$ (opposite direction) or $A + B$!', bx, ax, by_val, ay, bz, az, dx, dy, dz);
          else
            p_txt := 'Найдите координаты вектора $\overrightarrow{AB}$.';
            e_txt := format('Конец минус начало: $\overrightarrow{AB} = B - A = \begin{pmatrix} %s - (%s) \\ %s - %s \\ %s - %s \end{pmatrix} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$. Ловушка: не путайте с $A - B$ и не складывайте $A + B$!', bx, ax, by_val, ay, bz, az, dx, dy, dz);
          end if;

        -- V1 (choice): Orthogonality dot product u · v = 0
        when 1 then
          q_type := 'choice';
          ux := a;
          uy := b + 1;
          vx := c;
          vy := -1;
          vz := 1;
          ans := uy - ux * vx; -- ux*vx - uy + t = 0 -> t = uy - ux*vx
          if ans = 0 then
            uy := uy + 1;
            ans := uy - ux * vx;
          end if;
          f_txt := format('$\vec{u} = \begin{pmatrix} %s \\ %s \\ t \end{pmatrix},\quad \vec{v} = \begin{pmatrix} %s \\ -1 \\ 1 \end{pmatrix}$', ux, uy, vx);
          c_txt := format('$t = %s$', ans);
          o1 := format('$t = %s$', -ans);
          o2 := format('$t = %s$', ux * vx + uy);
          o3 := format('$t = %s$', -(ux * vx + uy));
          fb1 := format('$t = %s$', ans + 1);
          fb2 := format('$t = %s$', ans - 1);
          fb3 := format('$t = %s$', ans + 2);
          if v_lang = 'de' then
            p_txt := 'Für welchen Wert von $t$ stehen $\vec{u}$ und $\vec{v}$ senkrecht aufeinander?';
            e_txt := format('Orthogonalität: $\vec{u} \cdot \vec{v} = %s \cdot %s + %s \cdot (-1) + t = %s + t = 0 \implies t = %s$. Falle: Vorzeichen beim Umstellen auf die andere Seite nicht vergessen!', ux, vx, uy, ux * vx - uy, ans);
          elsif v_lang = 'en' then
            p_txt := 'For which value of $t$ are $\vec{u}$ and $\vec{v}$ orthogonal?';
            e_txt := format('Orthogonality: $\vec{u} \cdot \vec{v} = %s \cdot %s + %s \cdot (-1) + t = %s + t = 0 \implies t = %s$. Trap: watch the sign when isolating $t$!', ux, vx, uy, ux * vx - uy, ans);
          else
            p_txt := 'При каком значении $t$ векторы $\vec{u}$ и $\vec{v}$ перпендикулярны?';
            e_txt := format('Условие ортогональности: $\vec{u} \cdot \vec{v} = %s \cdot %s + %s \cdot (-1) + t = %s + t = 0 \implies t = %s$. Ловушка: следите за знаком при переносе слагаемого!', ux, vx, uy, ux * vx - uy, ans);
          end if;

        -- V2 (text): Vector length with exact Pythagorean triple and negative entries
        when 2 then
          q_type := 'text';
          case sub_var % 4
            when 0 then ux := -2; uy := 3; vz := -6; ans := 7;
            when 1 then ux := 1; uy := -4; vz := -8; ans := 9;
            when 2 then ux := -3; uy := -4; vz := 12; ans := 13;
            else ux := -2; uy := -1; vz := 2; ans := 3;
          end case;
          f_txt := format('$\vec{v} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', ux, uy, vz);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text);
          if v_lang = 'de' then
            p_txt := 'Berechne den Betrag (die Länge) $|\vec{v}|$ des Vektors.';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + (%s)^2 + (%s)^2} = \sqrt{%s + %s + %s} = \sqrt{%s} = %s$. Falle: Negative Quadrate sind positiv, und die Wurzel darf nicht vergessen werden!', ux, uy, vz, ux * ux, uy * uy, vz * vz, ans * ans, ans);
          elsif v_lang = 'en' then
            p_txt := 'Compute the magnitude (length) $|\vec{v}|$ of the vector.';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + (%s)^2 + (%s)^2} = \sqrt{%s + %s + %s} = \sqrt{%s} = %s$. Trap: squares of negative numbers are positive, and do not forget the square root!', ux, uy, vz, ux * ux, uy * uy, vz * vz, ans * ans, ans);
          else
            p_txt := 'Вычислите длину (модуль) $|\vec{v}|$ вектора.';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + (%s)^2 + (%s)^2} = \sqrt{%s + %s + %s} = \sqrt{%s} = %s$. Ловушка: квадраты отрицательных чисел положительны, и не забывайте извлечь корень!', ux, uy, vz, ux * ux, uy * uy, vz * vz, ans * ans, ans);
          end if;

        -- V3 (choice): Vector length trap (forgetting sqrt vs (-x)^2 = -x^2 vs Manhattan norm)
        when 3 then
          q_type := 'choice';
          case sub_var % 3
            when 0 then ux := -2; uy := -3; vz := 6; ans := 7;
            when 1 then ux := -1; uy := -4; vz := 8; ans := 9;
            else ux := -3; uy := -4; vz := 12; ans := 13;
          end case;
          f_txt := format('$\vec{v} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', ux, uy, vz);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', ans * ans);
          o2 := format('$%s$', abs(ux) + abs(uy) + abs(vz));
          o3 := format('$\sqrt{%s}$', vz * vz - ux * ux - uy * uy);
          fb1 := format('$%s$', ans + 2);
          fb2 := format('$%s$', ans - 1);
          fb3 := format('$%s$', vz * vz - ux * ux - uy * uy);
          if v_lang = 'de' then
            p_txt := 'Welche Länge besitzt der Vektor $\vec{v}$?';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + (%s)^2 + %s^2} = \sqrt{%s} = %s$. Häufige Fehler: Wurzel vergessen ($%s$), Beträge nur addiert ($%s$) oder $(-a)^2 = -a^2$ gerechnet.', ux, uy, vz, ans * ans, ans, ans * ans, abs(ux) + abs(uy) + abs(vz));
          elsif v_lang = 'en' then
            p_txt := 'What is the length of the vector $\vec{v}$?';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + (%s)^2 + %s^2} = \sqrt{%s} = %s$. Common traps: forgetting the root ($%s$), summing absolute values ($%s$), or writing $(-a)^2 = -a^2$.', ux, uy, vz, ans * ans, ans, ans * ans, abs(ux) + abs(uy) + abs(vz));
          else
            p_txt := 'Чему равна длина вектора $\vec{v}$?';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + (%s)^2 + %s^2} = \sqrt{%s} = %s$. Частые ошибки: забыть корень ($%s$), сложить модули ($%s$) или написать $(-a)^2 = -a^2$.', ux, uy, vz, ans * ans, ans, ans * ans, abs(ux) + abs(uy) + abs(vz));
          end if;

        -- V4 (match_pairs): Match 3D vector concepts with formulas / results
        when 4 then
          q_type := 'match_pairs';
          c_txt := 'all_matched';
          if sub_var % 2 = 0 then
            f_txt := '$\vec{a}, \vec{b} \in \mathbb{R}^3$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', 'Vektor AB', 'right', 'B − A'),
                jsonb_build_object('left', 'a ⊥ b', 'right', 'a · b = 0'),
                jsonb_build_object('left', '|a|', 'right', '√(a₁² + a₂² + a₃²)'),
                jsonb_build_object(
                  'left',
                  case when v_lang = 'de' then 'Mittelpunkt M' when v_lang = 'en' then 'Midpoint M' else 'Середина M' end,
                  'right',
                  '½·(A + B)'
                )
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jedem Begriff der Vektorrechnung die passende Formel zu.';
              e_txt := 'Merke: Verbindungsvektor = Spitze minus Schaft ($B - A$), Mittelpunkt = Mittelwert ($\frac{1}{2}(A+B)$), Orthogonalität $\iff \vec{a}\cdot\vec{b}=0$.';
            elsif v_lang = 'en' then
              p_txt := 'Match each 3D vector concept with its formula.';
              e_txt := 'Remember: direction vector = terminal minus initial ($B - A$), midpoint = average ($\frac{1}{2}(A+B)$), orthogonality $\iff \vec{a}\cdot\vec{b}=0$.';
            else
              p_txt := 'Сопоставьте каждое понятие векторной геометрии с его формулой.';
              e_txt := 'Запомните: вектор $\overrightarrow{AB} = B - A$, середина отрезка $= \frac{1}{2}(A+B)$, перпендикулярность $\iff \vec{a}\cdot\vec{b}=0$.';
            end if;
          else
            f_txt := '$\mathbb{R}^3$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', '|(−1, 2, −2)|', 'right', '3'),
                jsonb_build_object('left', '(1,2,0)·(−2,1,5)', 'right', '0'),
                jsonb_build_object('left', 'Vektor BA', 'right', 'A − B'),
                jsonb_build_object('left', 'M(0,0,0; 2,−4,6)', 'right', '(1, −2, 3)')
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jedem Vektorausdruck das richtige Ergebnis zu.';
              e_txt := '$|(-1,2,-2)| = \sqrt{1+4+4}=3$, das Skalarprodukt ist $-2+2+0=0$, und $\overrightarrow{BA} = A - B$.';
            elsif v_lang = 'en' then
              p_txt := 'Match each vector expression with its correct result.';
              e_txt := '$|(-1,2,-2)| = \sqrt{1+4+4}=3$, the dot product is $-2+2+0=0$, and $\overrightarrow{BA} = A - B$.';
            else
              p_txt := 'Сопоставьте каждое векторное выражение с верным результатом.';
              e_txt := '$|(-1,2,-2)| = \sqrt{1+4+4}=3$, скалярное произведение равно $-2+2+0=0$, а $\overrightarrow{BA} = A - B$.';
            end if;
          end if;

        -- V5 (choice): Collinearity parameter t (u = s * v)
        when 5 then
          q_type := 'choice';
          sc := case when sub_var % 2 = 0 then d + 1 else -(d + 1) end; -- ±2, ±3, ±4
          ans := sc * (-c);
          f_txt := format('$\vec{u} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix},\quad \vec{v} = \begin{pmatrix} %s \\ t \\ %s \end{pmatrix}$', d, -c, a, sc * d, sc * a);
          c_txt := format('$t = %s$', ans);
          o1 := format('$t = %s$', -ans);
          o2 := format('$t = %s$', -c + sc);
          o3 := format('$t = %s$', -c);
          fb1 := format('$t = %s$', ans + 1);
          fb2 := format('$t = %s$', ans - 1);
          fb3 := format('$t = %s$', sc * c + 1);
          if v_lang = 'de' then
            p_txt := 'Für welchen Wert von $t$ sind $\vec{u}$ und $\vec{v}$ kollinear (parallel)?';
            e_txt := format('Aus der ersten Zeile folgt der Streckfaktor $r = \frac{%s}{%s} = %s$. Damit muss $t = %s \cdot (%s) = %s$ gelten. Falle: Multiplizieren (nicht addieren) und Vorzeichen mitnehmen!', sc * d, d, sc, sc, -c, ans);
          elsif v_lang = 'en' then
            p_txt := 'For which value of $t$ are $\vec{u}$ and $\vec{v}$ collinear (parallel)?';
            e_txt := format('From the first component, the scalar factor is $r = \frac{%s}{%s} = %s$. Therefore $t = %s \cdot (%s) = %s$. Trap: multiply (do not add) and keep the sign!', sc * d, d, sc, sc, -c, ans);
          else
            p_txt := 'При каком значении $t$ векторы $\vec{u}$ и $\vec{v}$ коллинеарны (параллельны)?';
            e_txt := format('Из первой координаты находим коэффициент $r = \frac{%s}{%s} = %s$. Значит, $t = %s \cdot (%s) = %s$. Ловушка: нужно умножать, а не прибавлять, и сохранять знак!', sc * d, d, sc, sc, -c, ans);
          end if;

        -- V6 (number_line): x-coordinate of midpoint M
        when 6 then
          q_type := 'number_line';
          m := ((s_val + l_num + i) % 5) - 2; -- -2..2
          if m = 0 then m := 3; end if;      -- non-zero so slider must move
          ax := m - d;
          bx := m + d;
          f_txt := format('$A(%s \mid %s \mid %s),\quad B(%s \mid %s \mid %s)$', ax, a, b, bx, a + 2, b - 2);
          c_txt := m::text;
          icfg := jsonb_build_object('min', -5, 'max', 5, 'step', 1, 'targetValue', m);
          if v_lang = 'de' then
            p_txt := 'Markiere die $x$-Koordinate des Mittelpunktes $M$ der Strecke $AB$ auf dem Zahlenstrahl.';
            e_txt := format('$x_M = \frac{x_A + x_B}{2} = \frac{%s + %s}{2} = %s$. Falle: Nicht subtrahieren ($\frac{x_B - x_A}{2} = %s$)!', ax, bx, m, d);
          elsif v_lang = 'en' then
            p_txt := 'Place the $x$-coordinate of the midpoint $M$ of segment $AB$ on the number line.';
            e_txt := format('$x_M = \frac{x_A + x_B}{2} = \frac{%s + %s}{2} = %s$. Trap: do not subtract ($\frac{x_B - x_A}{2} = %s$)!', ax, bx, m, d);
          else
            p_txt := 'Отметьте $x$-координату середины $M$ отрезка $AB$ на числовой прямой.';
            e_txt := format('$x_M = \frac{x_A + x_B}{2} = \frac{%s + %s}{2} = %s$. Ловушка: не вычитайте ($\frac{x_B - x_A}{2} = %s$)!', ax, bx, m, d);
          end if;

        -- V7 (choice): Full 3D midpoint trap (A+B vs (B-A)/2 vs B-A vs (A+B)/2)
        else
          q_type := 'choice';
          ax := 2 * d;
          ay := -2;
          az := 2 * c;
          bx := ax + 2 * a;
          by_val := ay + 4;
          bz := az - 2;
          f_txt := format('$A(%s \mid %s \mid %s),\quad B(%s \mid %s \mid %s)$', ax, ay, az, bx, by_val, bz);
          c_txt := format('$M(%s \mid %s \mid %s)$', (ax + bx) / 2, (ay + by_val) / 2, (az + bz) / 2);
          o1 := format('$M(%s \mid %s \mid %s)$', ax + bx, ay + by_val, az + bz);
          o2 := format('$M(%s \mid %s \mid %s)$', (bx - ax) / 2, (by_val - ay) / 2, (bz - az) / 2);
          o3 := format('$M(%s \mid %s \mid %s)$', bx - ax, by_val - ay, bz - az);
          fb1 := format('$M(%s \mid %s \mid %s)$', (ax + bx) / 2 + 1, (ay + by_val) / 2, (az + bz) / 2);
          fb2 := format('$M(%s \mid %s \mid %s)$', (ax + bx) / 2 - 1, (ay + by_val) / 2, (az + bz) / 2);
          fb3 := format('$M(%s \mid %s \mid %s)$', (ax + bx) / 2, (ay + by_val) / 2 + 1, (az + bz) / 2);
          if v_lang = 'de' then
            p_txt := 'Bestimme den Mittelpunkt $M$ der Strecke $AB$.';
            e_txt := format('Mittelpunktformel: $M = \frac{1}{2}(A + B) = (%s \mid %s \mid %s)$. Falle: Nicht durch $2$ teilen ergibt $A+B$, subtrahieren ergibt den Richtungsvektor $B - A$ bzw. die halbe Differenz.', (ax + bx) / 2, (ay + by_val) / 2, (az + bz) / 2);
          elsif v_lang = 'en' then
            p_txt := 'Find the midpoint $M$ of the segment $AB$.';
            e_txt := format('Midpoint formula: $M = \frac{1}{2}(A + B) = (%s \mid %s \mid %s)$. Trap: forgetting to divide by $2$ gives $A+B$; subtracting gives $B - A$ or half the difference.', (ax + bx) / 2, (ay + by_val) / 2, (az + bz) / 2);
          else
            p_txt := 'Найдите координаты середины $M$ отрезка $AB$.';
            e_txt := format('Формула середины: $M = \frac{1}{2}(A + B) = (%s \mid %s \mid %s)$. Ловушка: без деления на $2$ выйдет $A+B$, а при вычитании — вектор $B - A$.', (ax + bx) / 2, (ay + by_val) / 2, (az + bz) / 2);
          end if;
      end case;

    -- ========================================================================
    -- 4. STOCHASTIK & BINOMIALVERTEILUNG ('v2_stochastik_abi')
    -- ========================================================================
    elsif topic_kind = 'v2_stochastik_abi' then
      case variant

        -- V0 (choice): Conditional probability P_A(B) vs P_B(A) inversion trap (dependent events!)
        when 0 then
          q_type := 'choice';
          case sub_var % 4
            when 0 then
              ab_n := 15; anb_n := 10; nab_n := 35; nanb_n := 40;
              tot_a := 25; tot_b := 50;
              pct_ab := '60'; pct_ba := '30'; pct_joint := '15'; pct_b := '50';
            when 1 then
              ab_n := 18; anb_n := 12; nab_n := 30; nanb_n := 40;
              tot_a := 30; tot_b := 48;
              pct_ab := '60'; pct_ba := '37.5'; pct_joint := '18'; pct_b := '48';
            when 2 then
              ab_n := 14; anb_n := 26; nab_n := 6; nanb_n := 54;
              tot_a := 40; tot_b := 20;
              pct_ab := '35'; pct_ba := '70'; pct_joint := '14'; pct_b := '20';
            else
              ab_n := 24; anb_n := 26; nab_n := 16; nanb_n := 34;
              tot_a := 50; tot_b := 40;
              pct_ab := '48'; pct_ba := '60'; pct_joint := '24'; pct_b := '40';
          end case;
          f_txt := format('$|A \cap B| = %s,\; |A| = %s,\; |B| = %s,\; |\Omega| = 100$', ab_n, tot_a, tot_b);
          c_txt := format('$%s\,\%%$', pct_ab);
          o1 := format('$%s\,\%%$', pct_ba);
          o2 := format('$%s\,\%%$', pct_joint);
          o3 := format('$%s\,\%%$', pct_b);
          if v_lang = 'de' then
            p_txt := 'Berechne die bedingte Wahrscheinlichkeit $P_A(B)$ (d. h. $B$ unter der Bedingung $A$).';
            e_txt := format('$P_A(B) = \frac{P(A \cap B)}{P(A)} = \frac{%s}{%s} = %s\,\%%$. Falle: $%s\,\%%$ ist die umgekehrte Bedingung $P_B(A) = \frac{%s}{%s}$, und $%s\,\%%$ ist nur die Schnittmenge $P(A \cap B)$!', ab_n, tot_a, pct_ab, pct_ba, ab_n, tot_b, pct_joint);
          elsif v_lang = 'en' then
            p_txt := 'Compute the conditional probability $P(B \mid A)$ (i.e., $B$ given $A$).';
            e_txt := format('$P(B \mid A) = \frac{P(A \cap B)}{P(A)} = \frac{%s}{%s} = %s\,\%%$. Trap: $%s\,\%%$ is the inverted probability $P(A \mid B) = \frac{%s}{%s}$, and $%s\,\%%$ is just $P(A \cap B)$!', ab_n, tot_a, pct_ab, pct_ba, ab_n, tot_b, pct_joint);
          else
            p_txt := 'Вычислите условную вероятность $P(B \mid A)$ (вероятность $B$ при условии $A$).';
            e_txt := format('$P(B \mid A) = \frac{P(A \cap B)}{P(A)} = \frac{%s}{%s} = %s\,\%%$. Ловушка: $%s\,\%%$ — это обратная вероятность $P(A \mid B) = \frac{%s}{%s}$, а $%s\,\%%$ — лишь $P(A \cap B)$!', ab_n, tot_a, pct_ab, pct_ba, ab_n, tot_b, pct_joint);
          end if;

        -- V1 (choice): "At least one" complement trap: 1 - (1 - p)^n
        when 1 then
          q_type := 'choice';
          case sub_var % 4
            when 0 then
              n_val := 3; p_pct := 20;
              c_txt := '$48.8\,\%$'; o1 := '$60\,\%$'; o2 := '$99.2\,\%$'; o3 := '$51.2\,\%$';
              pct_joint := '0.8^3 = 0.512';
            when 1 then
              n_val := 2; p_pct := 30;
              c_txt := '$51\,\%$'; o1 := '$60\,\%$'; o2 := '$91\,\%$'; o3 := '$49\,\%$';
              pct_joint := '0.7^2 = 0.49';
            when 2 then
              n_val := 2; p_pct := 40;
              c_txt := '$64\,\%$'; o1 := '$80\,\%$'; o2 := '$84\,\%$'; o3 := '$36\,\%$';
              pct_joint := '0.6^2 = 0.36';
            else
              n_val := 3; p_pct := 30;
              c_txt := '$65.7\,\%$'; o1 := '$90\,\%$'; o2 := '$97.3\,\%$'; o3 := '$34.3\,\%$';
              pct_joint := '0.7^3 = 0.343';
          end case;
          f_txt := format('$n = %s,\quad p = %s\,\%%$', n_val, p_pct);
          if v_lang = 'de' then
            p_txt := format('Bei einem Versuch mit Trefferwahrscheinlichkeit $%s\,\%%$ wird $%s$-mal unabhängig wiederholt. Wie groß ist die Wahrscheinlichkeit für mindestens einen Treffer?', p_pct, n_val);
            e_txt := format('Gegenereignis: $P(X \ge 1) = 1 - P(X = 0) = 1 - %s \implies %s$. Falle: Nicht $n \cdot p$ (%s), nicht $1 - p^n$ (%s) und die $1 -$ nicht vergessen (%s)!', pct_joint, c_txt, o1, o2, o3);
          elsif v_lang = 'en' then
            p_txt := format('An independent trial with success probability $%s\,\%%$ is repeated $%s$ times. What is the probability of at least one success?', p_pct, n_val);
            e_txt := format('Complement rule: $P(X \ge 1) = 1 - P(X = 0) = 1 - %s \implies %s$. Trap: not $n \cdot p$ (%s), not $1 - p^n$ (%s), and do not forget $1 -$ (%s)!', pct_joint, c_txt, o1, o2, o3);
          else
            p_txt := format('Независимое испытание с вероятностью успеха $%s\,\%%$ повторяют $%s$ раз(а). Какова вероятность хотя бы одного успеха?', p_pct, n_val);
            e_txt := format('Через противоположное событие: $P(X \ge 1) = 1 - P(X = 0) = 1 - %s \implies %s$. Ловушка: не $n \cdot p$ (%s), не $1 - p^n$ (%s) и не забывайте вычесть из $1$ (%s)!', pct_joint, c_txt, o1, o2, o3);
          end if;

        -- V2 (text): Binomial expected value E(X) = n * p
        when 2 then
          q_type := 'text';
          case sub_var % 4
            when 0 then n_val := 40; p_pct := 25; ev := 10;
            when 1 then n_val := 60; p_pct := 20; ev := 12;
            when 2 then n_val := 50; p_pct := 30; ev := 15;
            else n_val := 80; p_pct := 25; ev := 20;
          end case;
          f_txt := format('$X \sim B(%s;\, 0.%s)$', n_val, p_pct);
          c_txt := ev::text;
          acc := jsonb_build_array(ev::text);
          if v_lang = 'de' then
            p_txt := format('Eine Zufallsvariable $X$ ist binomialverteilt mit $n = %s$ und $p = %s\,\%%$. Berechne den Erwartungswert $E(X)$.', n_val, p_pct);
            e_txt := format('Für die Binomialverteilung gilt $E(X) = n \cdot p = %s \cdot 0.%s = %s$.', n_val, p_pct, ev);
          elsif v_lang = 'en' then
            p_txt := format('A random variable $X$ follows a binomial distribution with $n = %s$ and $p = %s\,\%%$. Compute the expected value $E(X)$.', n_val, p_pct);
            e_txt := format('For a binomial distribution, $E(X) = n \cdot p = %s \cdot 0.%s = %s$.', n_val, p_pct, ev);
          else
            p_txt := format('Случайная величина $X$ имеет биномиальное распределение с $n = %s$ и $p = %s\,\%%$. Вычислите математическое ожидание $E(X)$.', n_val, p_pct);
            e_txt := format('Для биномиального распределения $E(X) = n \cdot p = %s \cdot 0.%s = %s$.', n_val, p_pct, ev);
          end if;

        -- V3 (choice): Variance Var(X) = np(1-p) vs sigma vs E(X) trap
        when 3 then
          q_type := 'choice';
          case sub_var % 4
            when 0 then n_val := 100; p_pct := 20; ev := 20; vr := 16; sd := 4;
            when 1 then n_val := 25;  p_pct := 20; ev := 5;  vr := 4;  sd := 2;
            when 2 then n_val := 100; p_pct := 10; ev := 10; vr := 9;  sd := 3;
            else        n_val := 25;  p_pct := 80; ev := 20; vr := 4;  sd := 2;
          end case;
          f_txt := format('$X \sim B(%s;\, 0.%s)$', n_val, p_pct);
          c_txt := format('$%s$', vr);
          o1 := format('$%s$', sd);
          o2 := format('$%s$', ev);
          o3 := format('$%s$', n_val - ev);
          fb1 := format('$%s$', vr + 1);
          fb2 := format('$%s$', vr + 2);
          fb3 := format('$%s$', vr * 2);
          if v_lang = 'de' then
            p_txt := 'Berechne die Varianz $\mathrm{Var}(X)$ der binomialverteilten Zufallsgröße $X$.';
            e_txt := format('$\mathrm{Var}(X) = n \cdot p \cdot (1 - p) = %s \cdot \frac{%s}{100} \cdot \frac{%s}{100} = %s$. Falle: $%s$ ist nur die Standardabweichung $\sigma = \sqrt{\mathrm{Var}(X)}$, und $%s$ ist $E(X)$.', n_val, p_pct, 100 - p_pct, vr, sd, ev);
          elsif v_lang = 'en' then
            p_txt := 'Compute the variance $\mathrm{Var}(X)$ of the binomial random variable $X$.';
            e_txt := format('$\mathrm{Var}(X) = n \cdot p \cdot (1 - p) = %s \cdot \frac{%s}{100} \cdot \frac{%s}{100} = %s$. Trap: $%s$ is the standard deviation $\sigma = \sqrt{\mathrm{Var}(X)}$, and $%s$ is $E(X)$.', n_val, p_pct, 100 - p_pct, vr, sd, ev);
          else
            p_txt := 'Вычислите дисперсию $\mathrm{Var}(X)$ биномиальной случайной величины $X$.';
            e_txt := format('$\mathrm{Var}(X) = n \cdot p \cdot (1 - p) = %s \cdot \frac{%s}{100} \cdot \frac{%s}{100} = %s$. Ловушка: $%s$ — это стандартное отклонение $\sigma$, а $%s$ — это $E(X)$.', n_val, p_pct, 100 - p_pct, vr, sd, ev);
          end if;

        -- V4 (match_pairs): Match stochastics formulas & rules
        when 4 then
          q_type := 'match_pairs';
          c_txt := 'all_matched';
          if sub_var % 2 = 0 then
            f_txt := '$X \sim B(n;\, p)$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', 'E(X)', 'right', 'n · p'),
                jsonb_build_object('left', 'Var(X)', 'right', 'n · p · (1 − p)'),
                jsonb_build_object('left', 'P(X ≥ 1)', 'right', '1 − P(X = 0)'),
                jsonb_build_object('left', 'P_A(B)', 'right', 'P(A∩B) / P(A)')
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jeder stochastischen Größe die richtige Formel zu.';
              e_txt := 'Grundformeln für das Abitur: $E(X) = np$, $\mathrm{Var}(X) = np(1-p)$, $P(X \ge 1) = 1 - P(X=0)$ und $P_A(B) = \frac{P(A\cap B)}{P(A)}$.';
            elsif v_lang = 'en' then
              p_txt := 'Match each probability concept with its formula.';
              e_txt := 'Core formulas: $E(X) = np$, $\mathrm{Var}(X) = np(1-p)$, $P(X \ge 1) = 1 - P(X=0)$, and $P(B \mid A) = \frac{P(A\cap B)}{P(A)}$.';
            else
              p_txt := 'Сопоставьте каждую величину теории вероятностей с её формулой.';
              e_txt := 'Базовые формулы: $E(X) = np$, $\mathrm{Var}(X) = np(1-p)$, $P(X \ge 1) = 1 - P(X=0)$ и $P(B \mid A) = \frac{P(A\cap B)}{P(A)}$.';
            end if;
          else
            f_txt := '$P(A \cap B)$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', 'σ (Binomial)', 'right', '√(n·p·(1−p))'),
                jsonb_build_object(
                  'left',
                  case when v_lang = 'de' then '1. Pfadregel' when v_lang = 'en' then 'Product rule' else 'Правило умножения' end,
                  'right',
                  case when v_lang = 'de' then 'Entlang: ×' when v_lang = 'en' then 'Along path: ×' else 'Вдоль ветви: ×' end
                ),
                jsonb_build_object(
                  'left',
                  case when v_lang = 'de' then '2. Pfadregel' when v_lang = 'en' then 'Sum rule' else 'Правило сложения' end,
                  'right',
                  case when v_lang = 'de' then 'Pfade addieren: +' when v_lang = 'en' then 'Add paths: +' else 'Сложить ветви: +' end
                ),
                jsonb_build_object(
                  'left',
                  case when v_lang = 'de' then 'Unabhängig' when v_lang = 'en' then 'Independent' else 'Независимые' end,
                  'right',
                  'P(A∩B)=P(A)·P(B)'
                )
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jeder Regel der Stochastik die richtige Bedeutung zu.';
              e_txt := 'Entlang eines Pfades wird multipliziert (1. Pfadregel), verschiedene günstige Pfade werden addiert (2. Pfadregel).';
            elsif v_lang = 'en' then
              p_txt := 'Match each probability rule with its meaning.';
              e_txt := 'Multiply probabilities along a branch (product rule) and add separate favorable branches (sum rule).';
            else
              p_txt := 'Сопоставьте каждое правило с его смыслом.';
              e_txt := 'Вероятности вдоль одной ветви дерева перемножаются, а вероятности разных подходящих ветвей складываются.';
            end if;
          end if;

        -- V5 (choice): Tree diagram without replacement (1st + 2nd path rule trap)
        when 5 then
          q_type := 'choice';
          r_cnt := d + 2;   -- 3..5
          bl_cnt := c + 1;  -- 2..5
          tot_cnt := r_cnt + bl_cnt;

          -- Correct: 2*r*bl / (tot*(tot-1))
          num1 := 2 * r_cnt * bl_cnt; den1 := tot_cnt * (tot_cnt - 1);
          ga := abs(num1); gb := abs(den1);
          while gb <> 0 loop gt := ga % gb; ga := gb; gb := gt; end loop;
          if ga > 0 then num1 := num1 / ga; den1 := den1 / ga; end if;
          fr1 := case when den1 = 1 then format('$%s$', num1) else format('$\frac{%s}{%s}$', num1, den1) end;

          -- Trap 1 (only 1 order R->B, forgot 2nd path rule!)
          num2 := r_cnt * bl_cnt; den2 := tot_cnt * (tot_cnt - 1);
          ga := abs(num2); gb := abs(den2);
          while gb <> 0 loop gt := ga % gb; ga := gb; gb := gt; end loop;
          if ga > 0 then num2 := num2 / ga; den2 := den2 / ga; end if;
          fr2 := case when den2 = 1 then format('$%s$', num2) else format('$\frac{%s}{%s}$', num2, den2) end;

          -- Trap 2 (with replacement!)
          num3 := 2 * r_cnt * bl_cnt; den3 := tot_cnt * tot_cnt;
          ga := abs(num3); gb := abs(den3);
          while gb <> 0 loop gt := ga % gb; ga := gb; gb := gt; end loop;
          if ga > 0 then num3 := num3 / ga; den3 := den3 / ga; end if;
          fr3 := case when den3 = 1 then format('$%s$', num3) else format('$\frac{%s}{%s}$', num3, den3) end;

          -- Trap 3 (complement: same color!)
          num4 := r_cnt * (r_cnt - 1) + bl_cnt * (bl_cnt - 1); den4 := tot_cnt * (tot_cnt - 1);
          ga := abs(num4); gb := abs(den4);
          while gb <> 0 loop gt := ga % gb; ga := gb; gb := gt; end loop;
          if ga > 0 then num4 := num4 / ga; den4 := den4 / ga; end if;
          fr4 := case when den4 = 1 then format('$%s$', num4) else format('$\frac{%s}{%s}$', num4, den4) end;

          f_txt := format('$R = %s,\quad B = %s,\quad n = 2$', r_cnt, bl_cnt);
          c_txt := fr1; o1 := fr2; o2 := fr3; o3 := fr4;
          fb1 := format('$\frac{%s}{%s}$', r_cnt + bl_cnt, tot_cnt * (tot_cnt - 1));
          fb2 := format('$\frac{%s}{%s}$', r_cnt, tot_cnt);
          fb3 := format('$\frac{%s}{%s}$', bl_cnt, tot_cnt);
          if v_lang = 'de' then
            p_txt := format('In einer Urne liegen %s rote und %s blaue Kugeln. Es werden 2 Kugeln ohne Zurücklegen gezogen. Wie groß ist die Wahrscheinlichkeit für zwei verschiedene Farben?', r_cnt, bl_cnt);
            e_txt := format('Zwei günstige Pfade ($R \to B$ und $B \to R$): $\frac{%s}{%s}\cdot\frac{%s}{%s} + \frac{%s}{%s}\cdot\frac{%s}{%s} = %s$. Falle: %s vergisst den zweiten Pfad, %s rechnet mit Zurücklegen!', r_cnt, tot_cnt, bl_cnt, tot_cnt - 1, bl_cnt, tot_cnt, r_cnt, tot_cnt - 1, fr1, fr2, fr3);
          elsif v_lang = 'en' then
            p_txt := format('An urn holds %s red and %s blue balls. Two balls are drawn without replacement. What is the probability of drawing two different colors?', r_cnt, bl_cnt);
            e_txt := format('Two favorable paths ($R \to B$ and $B \to R$): $\frac{%s}{%s}\cdot\frac{%s}{%s} + \frac{%s}{%s}\cdot\frac{%s}{%s} = %s$. Trap: %s drops the second path, and %s assumes replacement!', r_cnt, tot_cnt, bl_cnt, tot_cnt - 1, bl_cnt, tot_cnt, r_cnt, tot_cnt - 1, fr1, fr2, fr3);
          else
            p_txt := format('В урне %s красных и %s синих шаров. Без возвращения вытягивают 2 шара. Какова вероятность вытянуть шары разных цветов?', r_cnt, bl_cnt);
            e_txt := format('Две подходящие ветви ($R \to B$ и $B \to R$): $\frac{%s}{%s}\cdot\frac{%s}{%s} + \frac{%s}{%s}\cdot\frac{%s}{%s} = %s$. Ловушка: %s забывает вторую ветвь, а %s считает с возвращением!', r_cnt, tot_cnt, bl_cnt, tot_cnt - 1, bl_cnt, tot_cnt, r_cnt, tot_cnt - 1, fr1, fr2, fr3);
          end if;

        -- V6 (number_line): Expected value E(X) on number line
        when 6 then
          q_type := 'number_line';
          case sub_var % 5
            when 0 then n_val := 10; p_pct := 20; ev := 2;
            when 1 then n_val := 10; p_pct := 30; ev := 3;
            when 2 then n_val := 10; p_pct := 40; ev := 4;
            when 3 then n_val := 10; p_pct := 10; ev := 1;
            else        n_val := 20; p_pct := 30; ev := 6;
          end case;
          f_txt := format('$X \sim B(%s;\, 0.%s)$', n_val, p_pct);
          c_txt := ev::text;
          icfg := jsonb_build_object('min', 0, 'max', 10, 'step', 1, 'targetValue', ev);
          if v_lang = 'de' then
            p_txt := 'Markiere den Erwartungswert $E(X)$ der Binomialverteilung auf dem Zahlenstrahl.';
            e_txt := format('$E(X) = n \cdot p = %s \cdot 0.%s = %s$.', n_val, p_pct, ev);
          elsif v_lang = 'en' then
            p_txt := 'Place the expected value $E(X)$ of the binomial distribution on the number line.';
            e_txt := format('$E(X) = n \cdot p = %s \cdot 0.%s = %s$.', n_val, p_pct, ev);
          else
            p_txt := 'Отметьте математическое ожидание $E(X)$ биномиального распределения на числовой прямой.';
            e_txt := format('$E(X) = n \cdot p = %s \cdot 0.%s = %s$.', n_val, p_pct, ev);
          end if;

        -- V7 (choice): Laplace trap — sum of two fair dice (36 ordered outcomes, NOT 11 sums!)
        else
          q_type := 'choice';
          case sub_var % 5
            when 0 then s_sum := 7; f_cnt := 6; c_txt := '$\frac{1}{6}$'; o1 := '$\frac{1}{11}$'; o2 := '$\frac{1}{12}$'; o3 := '$\frac{7}{36}$';
            when 1 then s_sum := 6; f_cnt := 5; c_txt := '$\frac{5}{36}$'; o1 := '$\frac{1}{11}$'; o2 := '$\frac{1}{12}$'; o3 := '$\frac{1}{6}$';
            when 2 then s_sum := 8; f_cnt := 5; c_txt := '$\frac{5}{36}$'; o1 := '$\frac{1}{11}$'; o2 := '$\frac{1}{12}$'; o3 := '$\frac{1}{6}$';
            when 3 then s_sum := 5; f_cnt := 4; c_txt := '$\frac{1}{9}$'; o1 := '$\frac{1}{11}$'; o2 := '$\frac{1}{18}$'; o3 := '$\frac{1}{6}$';
            else        s_sum := 9; f_cnt := 4; c_txt := '$\frac{1}{9}$'; o1 := '$\frac{1}{11}$'; o2 := '$\frac{1}{18}$'; o3 := '$\frac{1}{6}$';
          end case;
          f_txt := format('$S = X_1 + X_2 = %s,\quad |\Omega| = 36$', s_sum);
          if v_lang = 'de' then
            p_txt := format('Zwei faire Spielwürfel werden gleichzeitig geworfen. Wie groß ist die Wahrscheinlichkeit, dass die Augensumme genau %s beträgt?', s_sum);
            e_txt := format('Es gibt $6 \cdot 6 = 36$ gleichwahrscheinliche Paare und %s günstige Paare: $P = \frac{%s}{36} =$ %s. Falle: Die 11 Summen ($2..12$) sind NICHT gleichwahrscheinlich!', f_cnt, f_cnt, c_txt);
          elsif v_lang = 'en' then
            p_txt := format('Two fair six-sided dice are rolled. What is the probability that the sum is exactly %s?', s_sum);
            e_txt := format('There are $6 \cdot 6 = 36$ equally likely ordered pairs and %s favorable pairs: $P = \frac{%s}{36} =$ %s. Trap: the 11 sums ($2..12$) are NOT equally likely!', f_cnt, f_cnt, c_txt);
          else
            p_txt := format('Бросают два честных шестигранных кубика. Какова вероятность, что сумма выпавших очков равна %s?', s_sum);
            e_txt := format('Всего $6 \cdot 6 = 36$ равновозможных упорядоченных пар и %s подходящих: $P = \frac{%s}{36} =$ %s. Ловушка: 11 различных сумм ($2..12$) НЕ равновероятны!', f_cnt, f_cnt, c_txt);
          end if;
      end case;

    -- ========================================================================
    -- 5. FUNKTIONEN, e/ln, ASYMPTOTEN & SYMMETRIE ('v2_funktionen_abi')
    -- ========================================================================
    elsif topic_kind = 'v2_funktionen_abi' then
      case variant

        -- V0 (choice): Domain of ln(x - d) or ln(d - x) — trap: x >= d vs x > d
        when 0 then
          q_type := 'choice';
          if sub_var % 2 = 0 then
            f_txt := format('$f(x) = \ln(x - %s)$', d);
            c_txt := format('$D = \{x \in \mathbb{R} \mid x > %s\}$', d);
            o1 := format('$D = \{x \in \mathbb{R} \mid x \ge %s\}$', d);
            o2 := format('$D = \{x \in \mathbb{R} \mid x > -%s\}$', d);
            o3 := format('$D = \mathbb{R} \setminus \{%s\}$', d);
            if v_lang = 'de' then
              p_txt := 'Bestimme den maximalen Definitionsbereich $D$ der Funktion $f$.';
              e_txt := format('Der Logarithmus ist nur für echt positive Argumente definiert: $x - %s > 0 \iff x > %s$. Falle: $x = %s$ liefert $\ln(0)$ und ist NICHT erlaubt (anders als bei $\sqrt{x-%s}$)!', d, d, d, d);
            elsif v_lang = 'en' then
              p_txt := 'Determine the maximal real domain $D$ of the function $f$.';
              e_txt := format('The logarithm requires a strictly positive argument: $x - %s > 0 \iff x > %s$. Trap: $x = %s$ gives $\ln(0)$, which is undefined (unlike $\sqrt{x-%s}$)!', d, d, d, d);
            else
              p_txt := 'Найдите максимальную область определения $D$ функции $f$.';
              e_txt := format('Аргумент логарифма должен быть строго положителен: $x - %s > 0 \iff x > %s$. Ловушка: $x = %s$ даёт $\ln(0)$ и недопустимо (в отличие от $\sqrt{x-%s}$)!', d, d, d, d);
            end if;
          else
            f_txt := format('$f(x) = \ln(%s - x)$', d);
            c_txt := format('$D = \{x \in \mathbb{R} \mid x < %s\}$', d);
            o1 := format('$D = \{x \in \mathbb{R} \mid x > %s\}$', d);
            o2 := format('$D = \{x \in \mathbb{R} \mid x \le %s\}$', d);
            o3 := format('$D = \mathbb{R} \setminus \{%s\}$', d);
            if v_lang = 'de' then
              p_txt := 'Bestimme den maximalen Definitionsbereich $D$ der Funktion $f$.';
              e_txt := format('Bedingung: $%s - x > 0 \iff %s > x \iff x < %s$. Falle: Vorzeichenumkehr beachten und Randwert $x = %s$ ausschließen!', d, d, d, d);
            elsif v_lang = 'en' then
              p_txt := 'Determine the maximal real domain $D$ of the function $f$.';
              e_txt := format('Condition: $%s - x > 0 \iff %s > x \iff x < %s$. Trap: flip the inequality sign and strictly exclude $x = %s$!', d, d, d, d);
            else
              p_txt := 'Найдите максимальную область определения $D$ функции $f$.';
              e_txt := format('Условие: $%s - x > 0 \iff %s > x \iff x < %s$. Ловушка: не забудьте поменять знак неравенства и строго исключить $x = %s$!', d, d, d, d);
            end if;
          end if;

        -- V1 (choice): e^(c * ln(b)) = b^c (trap: c * b or b or b + c)
        when 1 then
          q_type := 'choice';
          if sub_var % 2 = 0 then
            coef := 2;
            m := ((s_val + l_num + i) % 3) + 3; -- 3, 4, 5 (avoids 2^2 = 2*2)
            ans := m * m;
          else
            coef := 3;
            m := 2;
            ans := 8;
          end if;
          f_txt := format('$e^{%s \cdot \ln(%s)}$', coef, m);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', coef * m);
          o2 := format('$%s$', m);
          o3 := format('$%s$', m + coef);
          fb1 := format('$%s$', ans + 2);
          fb2 := format('$%s$', ans - 2);
          fb3 := format('$%s$', ans + 4);
          if v_lang = 'de' then
            p_txt := 'Vereinfache den Ausdruck ohne Taschenrechner.';
            e_txt := format('Logarithmengesetz + Umkehrfunktion: $e^{%s \ln(%s)} = e^{\ln(%s^{%s})} = %s^{%s} = %s$. Falle: Nicht $%s \cdot %s = %s$ rechnen!', coef, m, m, coef, m, coef, ans, coef, m, coef * m);
          elsif v_lang = 'en' then
            p_txt := 'Simplify the expression without a calculator.';
            e_txt := format('Log rule + inverse property: $e^{%s \ln(%s)} = e^{\ln(%s^{%s})} = %s^{%s} = %s$. Trap: do not multiply $%s \cdot %s = %s$!', coef, m, m, coef, m, coef, ans, coef, m, coef * m);
          else
            p_txt := 'Упростите выражение без калькулятора.';
            e_txt := format('Свойство логарифма и обратная функция: $e^{%s \ln(%s)} = e^{\ln(%s^{%s})} = %s^{%s} = %s$. Ловушка: не умножайте $%s \cdot %s = %s$!', coef, m, m, coef, m, coef, ans, coef, m, coef * m);
          end if;

        -- V2 (text): Solve ln(x - a) = 0 or e^(2x - 2a) = 1
        when 2 then
          q_type := 'text';
          if sub_var % 2 = 0 then
            ans := a + 1;
            f_txt := format('$\ln(x - %s) = 0$', a);
            c_txt := ans::text;
            acc := jsonb_build_array(ans::text, 'x=' || ans::text, 'x = ' || ans::text);
            if v_lang = 'de' then
              p_txt := 'Löse die Gleichung nach $x$ auf.';
              e_txt := format('Beide Seiten potenzieren ($e^{\cdots}$): $x - %s = e^0 = 1 \implies x = %s$. Falle: $\ln(u) = 0$ bedeutet $u = 1$, nicht $u = 0$!', a, ans);
            elsif v_lang = 'en' then
              p_txt := 'Solve the equation for $x$.';
              e_txt := format('Exponentiate both sides: $x - %s = e^0 = 1 \implies x = %s$. Trap: $\ln(u) = 0$ means $u = 1$, not $u = 0$!', a, ans);
            else
              p_txt := 'Решите уравнение относительно $x$.';
              e_txt := format('Потенцируем обе части: $x - %s = e^0 = 1 \implies x = %s$. Ловушка: $\ln(u) = 0$ означает $u = 1$, а не $u = 0$!', a, ans);
            end if;
          else
            ans := a;
            f_txt := format('$e^{2x - %s} = 1$', 2 * a);
            c_txt := ans::text;
            acc := jsonb_build_array(ans::text, 'x=' || ans::text, 'x = ' || ans::text);
            if v_lang = 'de' then
              p_txt := 'Löse die Gleichung nach $x$ auf.';
              e_txt := format('Logarithmieren: $2x - %s = \ln(1) = 0 \implies x = %s$. Falle: $e^u = 1$ gilt für $u = 0$, nicht für $u = 1$!', 2 * a, ans);
            elsif v_lang = 'en' then
              p_txt := 'Solve the equation for $x$.';
              e_txt := format('Take the natural log: $2x - %s = \ln(1) = 0 \implies x = %s$. Trap: $e^u = 1$ occurs at $u = 0$, not $u = 1$!', 2 * a, ans);
            else
              p_txt := 'Решите уравнение относительно $x$.';
              e_txt := format('Берём натуральный логарифм: $2x - %s = \ln(1) = 0 \implies x = %s$. Ловушка: $e^u = 1$ при $u = 0$, а не при $u = 1$!', 2 * a, ans);
            end if;
          end if;

        -- V3 (choice): Vertical vs horizontal asymptote of (ax + b)/(x - d)
        when 3 then
          q_type := 'choice';
          if a = d then a := a + 1; end if;
          f_txt := format('$f(x) = \frac{%sx + %s}{x - %s}$', a, b, d);
          if sub_var % 2 = 0 then
            c_txt := format('$x = %s$', d);
            o1 := format('$y = %s$', d);
            o2 := format('$x = -%s$', d);
            o3 := format('$y = %s$', a);
            if v_lang = 'de' then
              p_txt := 'Wie lautet die Gleichung der senkrechten Asymptote (Polstelle) von $f$?';
              e_txt := format('Nenner null setzen: $x - %s = 0 \implies x = %s$ (Zähler ist dort $%s \ne 0$). Falle: $y = %s$ ist die waagerechte Asymptote, und senkrechte Geraden heißen $x = \text{const}$!', d, d, a * d + b, a);
            elsif v_lang = 'en' then
              p_txt := 'What is the equation of the vertical asymptote of $f$?';
              e_txt := format('Set the denominator to zero: $x - %s = 0 \implies x = %s$ (numerator is $%s \ne 0$). Trap: $y = %s$ is the horizontal asymptote, and vertical lines have the form $x = \text{const}$!', d, d, a * d + b, a);
            else
              p_txt := 'Каково уравнение вертикальной асимптоты функции $f$?';
              e_txt := format('Приравниваем знаменатель к нулю: $x - %s = 0 \implies x = %s$ (числитель равен $%s \ne 0$). Ловушка: $y = %s$ — горизонтальная асимптота, а вертикальная имеет вид $x = \text{const}$!', d, d, a * d + b, a);
            end if;
          else
            c_txt := format('$y = %s$', a);
            o1 := format('$x = %s$', a);
            o2 := format('$y = %s$', d);
            o3 := '$y = 0$';
            if v_lang = 'de' then
              p_txt := 'Wie lautet die Gleichung der waagerechten Asymptote von $f$ für $x \to \pm\infty$?';
              e_txt := format('Gleicher Zähler- und Nennergrad: Quotient der Leitkoeffizienten $\frac{%s}{1} = %s \implies y = %s$. Falle: Nicht $y = 0$ (das gilt nur bei Nennergrad $>$ Zählergrad)!', a, a, a);
            elsif v_lang = 'en' then
              p_txt := 'What is the equation of the horizontal asymptote of $f$ as $x \to \pm\infty$?';
              e_txt := format('Equal degrees in numerator and denominator: ratio of leading coefficients $\frac{%s}{1} = %s \implies y = %s$. Trap: not $y = 0$ (that only happens when denominator degree is higher)!', a, a, a);
            else
              p_txt := 'Каково уравнение горизонтальной асимптоты функции $f$ при $x \to \pm\infty$?';
              e_txt := format('Степени числителя и знаменателя равны: отношение старших коэффициентов $\frac{%s}{1} = %s \implies y = %s$. Ловушка: не $y = 0$!', a, a, a);
            end if;
          end if;

        -- V4 (match_pairs): Match functions with symmetry / domain / asymptote
        when 4 then
          q_type := 'match_pairs';
          c_txt := 'all_matched';
          if sub_var % 2 = 0 then
            f_txt := '$f(-x) = \pm f(x)$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object(
                  'left', 'f(x) = x⁴ − 3x²',
                  'right', case when v_lang = 'de' then 'Achsensymmetrie' when v_lang = 'en' then 'Even (y-axis)' else 'Чётная (ось Oy)' end
                ),
                jsonb_build_object(
                  'left', 'f(x) = x³ − 2x',
                  'right', case when v_lang = 'de' then 'Punktsymmetrie' when v_lang = 'en' then 'Odd (origin)' else 'Нечётная (начало)' end
                ),
                jsonb_build_object(
                  'left', 'f(x) = ln(x − 2)',
                  'right', case when v_lang = 'de' then 'D: x > 2' when v_lang = 'en' then 'Domain: x > 2' else 'ОДЗ: x > 2' end
                ),
                jsonb_build_object(
                  'left', '(2x+1) / (x−3)',
                  'right', case when v_lang = 'de' then 'Waagerecht: y = 2' when v_lang = 'en' then 'H. asymp.: y = 2' else 'Гор. ас.: y = 2' end
                )
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jeder Funktion ihre zutreffende Eigenschaft zu.';
              e_txt := 'Nur gerade Exponenten $\implies$ Achsensymmetrie, nur ungerade Exponenten $\implies$ Punktsymmetrie zum Ursprung, $\ln(x-2)$ fordert $x > 2$, und Leitkoeffizienten-Quotient ergibt $y = 2$.';
            elsif v_lang = 'en' then
              p_txt := 'Match each function with its key property.';
              e_txt := 'Only even powers $\implies$ even ($y$-axis), only odd powers $\implies$ odd (origin), $\ln(x-2)$ requires $x > 2$, and the ratio of leading coefficients gives $y = 2$.';
            else
              p_txt := 'Сопоставьте каждую функцию с её ключевым свойством.';
              e_txt := 'Только чётные степени $\implies$ чётная, только нечётные $\implies$ нечётная, $\ln(x-2)$ требует $x > 2$, а отношение старших коэффициентов даёт $y = 2$.';
            end if;
          else
            f_txt := '$e^{\ln(x)} = x$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', 'e^(ln 5)', 'right', '5'),
                jsonb_build_object('left', 'ln(e³)', 'right', '3'),
                jsonb_build_object(
                  'left', 'f(x) = 1/(x+4)',
                  'right', case when v_lang = 'de' then 'Polstelle x = −4' when v_lang = 'en' then 'V. asymp. x = −4' else 'Верт. ас. x = −4' end
                ),
                jsonb_build_object(
                  'left', 'f(x) = x³ + 1',
                  'right', case when v_lang = 'de' then 'Keine Standardsym.' when v_lang = 'en' then 'Neither even/odd' else 'Ни чёт., ни нечёт.' end
                )
              )
            );
            if v_lang = 'de' then
              p_txt := 'Ordne jedem Ausdruck bzw. jeder Funktion die richtige Aussage zu.';
              e_txt := '$e^x$ und $\ln(x)$ heben sich gegenseitig auf. Achtung bei $x^3 + 1$: Das absolute Glied $+1 = 1\cdot x^0$ ist gerade, daher besteht keine Ursprungs-Punktsymmetrie!';
            elsif v_lang = 'en' then
              p_txt := 'Match each expression or function with its correct statement.';
              e_txt := '$e^x$ and $\ln(x)$ are inverses. Watch $x^3 + 1$: the constant $+1 = 1\cdot x^0$ is an even power, so the function is neither even nor odd!';
            else
              p_txt := 'Сопоставьте каждое выражение или функцию с верным утверждением.';
              e_txt := '$e^x$ и $\ln(x)$ — взаимно обратные функции. Осторожно с $x^3 + 1$: свободный член $+1 = 1\cdot x^0$ чётный, поэтому функция ни чётная, ни нечётная!';
            end if;
          end if;

        -- V5 (choice): Symmetry trap f(-x) = ±f(x) (mixing odd + constant!)
        when 5 then
          q_type := 'choice';
          if sub_var % 3 = 0 then
            f_txt := format('$f(x) = x^3 - %sx + %s$', b, d);
            if v_lang = 'de' then
              p_txt := 'Welche Symmetrie besitzt der Graph von $f$?';
              c_txt := 'Weder achsen- noch punktsymmetrisch zum Ursprung';
              o1 := 'Punktsymmetrisch zum Ursprung';
              o2 := 'Achsensymmetrisch zur $y$-Achse';
              o3 := 'Achsensymmetrisch zur $x$-Achse';
              e_txt := format('$f(-x) = -x^3 + %sx + %s$ ist weder $f(x)$ noch $-f(x)$. Falle: Die Konstante $+%s = %s x^0$ zerstört die Punktsymmetrie zum Ursprung!', b, d, d, d);
            elsif v_lang = 'en' then
              p_txt := 'What symmetry does the graph of $f$ have?';
              c_txt := 'Neither even nor odd (no standard symmetry)';
              o1 := 'Odd (symmetric about the origin)';
              o2 := 'Even (symmetric about the $y$-axis)';
              o3 := 'Symmetric about the $x$-axis';
              e_txt := format('$f(-x) = -x^3 + %sx + %s$ equals neither $f(x)$ nor $-f(x)$. Trap: the constant term $+%s = %s x^0$ breaks origin symmetry!', b, d, d, d);
            else
              p_txt := 'Какой симметрией обладает график функции $f$?';
              c_txt := 'Ни чётная, ни нечётная';
              o1 := 'Нечётная (симметрия относительно начала координат)';
              o2 := 'Чётная (симметрия относительно оси $Oy$)';
              o3 := 'Симметрична относительно оси $Ox$';
              e_txt := format('$f(-x) = -x^3 + %sx + %s$ не равно ни $f(x)$, ни $-f(x)$. Ловушка: свободный член $+%s = %s x^0$ нарушает нечётность!', b, d, d, d);
            end if;
          elsif sub_var % 3 = 1 then
            f_txt := format('$f(x) = %sx^4 - %sx^2 + %s$', a, b, d);
            if v_lang = 'de' then
              p_txt := 'Welche Symmetrie besitzt der Graph von $f$?';
              c_txt := 'Achsensymmetrisch zur $y$-Achse';
              o1 := 'Punktsymmetrisch zum Ursprung';
              o2 := 'Weder achsen- noch punktsymmetrisch zum Ursprung';
              o3 := 'Achsensymmetrisch zur $x$-Achse';
              e_txt := 'Alle Exponenten ($4, 2, 0$) sind gerade, daher gilt $f(-x) = f(x)$: Achsensymmetrie zur $y$-Achse.';
            elsif v_lang = 'en' then
              p_txt := 'What symmetry does the graph of $f$ have?';
              c_txt := 'Even (symmetric about the $y$-axis)';
              o1 := 'Odd (symmetric about the origin)';
              o2 := 'Neither even nor odd (no standard symmetry)';
              o3 := 'Symmetric about the $x$-axis';
              e_txt := 'All exponents ($4, 2, 0$) are even, so $f(-x) = f(x)$: symmetry about the $y$-axis.';
            else
              p_txt := 'Какой симметрией обладает график функции $f$?';
              c_txt := 'Чётная (симметрия относительно оси $Oy$)';
              o1 := 'Нечётная (симметрия относительно начала координат)';
              o2 := 'Ни чётная, ни нечётная';
              o3 := 'Симметрична относительно оси $Ox$';
              e_txt := 'Все показатели ($4, 2, 0$) чётные, значит $f(-x) = f(x)$ — симметрия относительно оси $Oy$.';
            end if;
          else
            f_txt := format('$f(x) = %sx^3 - %sx$', a, b);
            if v_lang = 'de' then
              p_txt := 'Welche Symmetrie besitzt der Graph von $f$?';
              c_txt := 'Punktsymmetrisch zum Ursprung';
              o1 := 'Achsensymmetrisch zur $y$-Achse';
              o2 := 'Weder achsen- noch punktsymmetrisch zum Ursprung';
              o3 := 'Achsensymmetrisch zur $x$-Achse';
              e_txt := 'Alle Exponenten ($3, 1$) sind ungerade, daher gilt $f(-x) = -f(x)$: Punktsymmetrie zum Ursprung.';
            elsif v_lang = 'en' then
              p_txt := 'What symmetry does the graph of $f$ have?';
              c_txt := 'Odd (symmetric about the origin)';
              o1 := 'Even (symmetric about the $y$-axis)';
              o2 := 'Neither even nor odd (no standard symmetry)';
              o3 := 'Symmetric about the $x$-axis';
              e_txt := 'All exponents ($3, 1$) are odd, so $f(-x) = -f(x)$: point symmetry about the origin.';
            else
              p_txt := 'Какой симметрией обладает график функции $f$?';
              c_txt := 'Нечётная (симметрия относительно начала координат)';
              o1 := 'Чётная (симметрия относительно оси $Oy$)';
              o2 := 'Ни чётная, ни нечётная';
              o3 := 'Симметрична относительно оси $Ox$';
              e_txt := 'Все показатели ($3, 1$) нечётные, значит $f(-x) = -f(x)$ — симметрия относительно начала координат.';
            end if;
          end if;

        -- V6 (number_line): Vertical asymptote boundary of ln(x - m)
        when 6 then
          q_type := 'number_line';
          m := ((s_val + l_num + i) % 5) - 2; -- -2..2
          if m = 0 then m := -3; end if;     -- non-zero so slider must move
          if m > 0 then
            f_txt := format('$f(x) = \ln(x - %s)$', m);
          else
            f_txt := format('$f(x) = \ln(x + %s)$', abs(m));
          end if;
          c_txt := m::text;
          icfg := jsonb_build_object('min', -4, 'max', 4, 'step', 1, 'targetValue', m);
          if v_lang = 'de' then
            p_txt := 'Markiere die Stelle der senkrechten Asymptote von $f$ auf dem Zahlenstrahl.';
            e_txt := format('Das Argument wird bei $x - (%s) = 0 \iff x = %s$ gleich null — dort liegt die senkrechte Asymptote. Falle: Nicht das falsche Vorzeichen $%s$ wählen!', m, m, -m);
          elsif v_lang = 'en' then
            p_txt := 'Place the location of the vertical asymptote of $f$ on the number line.';
            e_txt := format('The argument equals zero at $x - (%s) = 0 \iff x = %s$, giving the vertical asymptote. Trap: do not pick the opposite sign $%s$!', m, m, -m);
          else
            p_txt := 'Отметьте положение вертикальной асимптоты функции $f$ на числовой прямой.';
            e_txt := format('Аргумент обращается в нуль при $x - (%s) = 0 \iff x = %s$ — здесь проходит вертикальная асимптота. Ловушка: не перепутайте знак с $%s$!', m, m, -m);
          end if;

        -- V7 (choice): Removable discontinuity (hole) vs. vertical asymptote vs. zero
        else
          q_type := 'choice';
          f_txt := format('$f(x) = \frac{x^2 - %s}{x - %s}$', d * d, d);
          if v_lang = 'de' then
            p_txt := format('Welche Besonderheit besitzt der Graph von $f$ an der Stelle $x = %s$?', d);
            c_txt := format('Hebbare Definitionslücke (Grenzwert $%s$)', 2 * d);
            o1 := format('Polstelle (senkrechte Asymptote) bei $x = %s$', d);
            o2 := format('Nullstelle bei $x = %s$', d);
            o3 := 'Keine Lücke, da man kürzen darf';
            e_txt := format('Für $x \ne %s$ gilt $\frac{(x-%s)(x+%s)}{x-%s} = x + %s$, also ist $x = %s$ eine hebbare Lücke mit Grenzwert $%s$. Falle: Erst kürzen, aber die ursprüngliche Lücke $x \ne %s$ bleibt bestehen!', d, d, d, d, d, d, 2 * d, d);
          elsif v_lang = 'en' then
            p_txt := format('What special feature does the graph of $f$ have at $x = %s$?', d);
            c_txt := format('Removable hole (limit $%s$)', 2 * d);
            o1 := format('Vertical asymptote at $x = %s$', d);
            o2 := format('Zero ($x$-intercept) at $x = %s$', d);
            o3 := 'No gap after canceling the factor';
            e_txt := format('For $x \ne %s$, $\frac{(x-%s)(x+%s)}{x-%s} = x + %s$, so $x = %s$ is a removable hole with limit $%s$. Trap: canceling simplifies the formula, but $x = %s$ stays excluded from the domain!', d, d, d, d, d, d, 2 * d, d);
          else
            p_txt := format('Какая особенность есть у графика функции $f$ в точке $x = %s$?', d);
            c_txt := format('Устранимый разрыв (предел $%s$)', 2 * d);
            o1 := format('Вертикальная асимптота при $x = %s$', d);
            o2 := format('Нуль функции при $x = %s$', d);
            o3 := 'Разрыва нет, так как дробь сокращается';
            e_txt := format('При $x \ne %s$ дробь $\frac{(x-%s)(x+%s)}{x-%s} = x + %s$, значит при $x = %s$ устранимый разрыв с пределом $%s$. Ловушка: сокращение не возвращает точку $x = %s$ в область определения!', d, d, d, d, d, d, 2 * d, d);
          end if;
      end case;
    end if;

    -- ========================================================================
    -- Build final JSONB question object safely
    -- ========================================================================
    if q_type = 'choice' then
      -- Deduplicate strictly and guarantee EXACTLY 4 distinct options containing c_txt
      arr := array[c_txt];
      foreach cand in array array[o1, o2, o3, fb1, fb2, fb3] loop
        if cand is not null and btrim(cand) <> '' and not (cand = any(arr)) then
          arr := array_append(arr, cand);
        end if;
        exit when array_length(arr, 1) = 4;
      end loop;
      kk := 1;
      while coalesce(array_length(arr, 1), 0) < 4 loop
        cand := format('$%s$', kk + 100);
        if not (cand = any(arr)) then
          arr := array_append(arr, cand);
        end if;
        kk := kk + 1;
      end loop;

      rot := (s_val + l_num + i) % 4;
      if rot = 0 then
        opts := jsonb_build_array(arr[1], arr[2], arr[3], arr[4]);
      elsif rot = 1 then
        opts := jsonb_build_array(arr[2], arr[1], arr[3], arr[4]);
      elsif rot = 2 then
        opts := jsonb_build_array(arr[3], arr[2], arr[1], arr[4]);
      else
        opts := jsonb_build_array(arr[4], arr[2], arr[3], arr[1]);
      end if;

      q_obj := jsonb_build_object(
        'inputType', 'choice',
        'prompt', p_txt,
        'formula', f_txt,
        'options', opts,
        'correctAnswer', c_txt,
        'explanation', e_txt
      );
      if tbl is not null then
        q_obj := q_obj || jsonb_build_object('tableData', tbl);
      end if;

    elsif q_type = 'text' then
      q_obj := jsonb_build_object(
        'inputType', 'text',
        'prompt', p_txt,
        'formula', f_txt,
        'options', '[]'::jsonb,
        'correctAnswer', c_txt,
        'acceptedAnswers', coalesce(acc, jsonb_build_array(c_txt)),
        'explanation', e_txt
      );

    else
      -- Interactive: 'match_pairs' or 'number_line'
      q_obj := jsonb_build_object(
        'inputType', q_type,
        'prompt', p_txt,
        'formula', f_txt,
        'correctAnswer', c_txt,
        'interactiveConfig', icfg,
        'explanation', e_txt
      );
    end if;

    qs := qs || jsonb_build_array(q_obj);
  end loop;

  return qs;
end;
$$;
