-- ============================================================================
-- Graph.rs(a) — Curriculum v2 Lower (Grades 5–7) Misconception-Driven Generator
-- Function: public._gen_v2_lower(topic_kind, lesson_num, seed, lang)
-- Topics:
--   1. v2_rechenfallen        (order of operations, brackets, chains, 0 & powers)
--   2. v2_bruch_fallen        (denominator trap, reciprocal, mixed, simplify, number line)
--   3. v2_neg_zahlen          (minus-before-paren, (-a)^2 vs -a^2, signs, number line)
--   4. v2_prozent_zuordnung   (base-value trap, direct vs inverse, area/length units)
--   5. v2_geo_winkel_flaechen (perimeter vs area, 1/2 gh, angles, angle_slider)
-- ============================================================================

create or replace function public._gen_v2_lower(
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
  lg text := case when lower(coalesce(lang, 'de')) in ('en', 'ru') then lower(lang) else 'de' end;
  s int := abs(coalesce(seed, 1));
  l int := greatest(1, coalesce(lesson_num, 1));
  i int;
  variant int;
  k int;
  -- numeric helpers
  a int;
  b int;
  c int;
  d int;
  g int;
  h int;
  n int;
  p int;
  q int;
  r int;
  t int;
  w int;
  ans int;
  pct1 int;
  pct2 int;
  base_val int;
  -- question fields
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
  acc jsonb;
  icfg jsonb;
  tbl jsonb;
  req_simp boolean;
  -- dedup & shuffle
  cands text[];
  uniq text[];
  cand text;
  off int;
  opts jsonb;
  perm int;
  q_obj jsonb;
begin
  for i in 0..5 loop
    variant := ((l - 1) * 2 + i) % 8;
    q_type := 'choice';
    p_txt := '';
    f_txt := '';
    c_txt := '';
    o1 := '';
    o2 := '';
    o3 := '';
    fb1 := '';
    fb2 := '';
    fb3 := '';
    e_txt := '';
    acc := null;
    icfg := null;
    tbl := null;
    req_simp := false;
    ans := 0;

    -- ========================================================================
    -- 1. v2_rechenfallen — Order of Operations, Chains, Brackets, 0 & Powers
    -- ========================================================================
    if topic_kind = 'v2_rechenfallen' then
      case variant
        when 0 then
          -- Classic multiplication before addition trap: a + b * c
          a := ((s * 7 + l * 3 + i * 5) % 8) + 4;   -- 4..11
          b := ((s * 5 + l * 2 + i * 3) % 5) + 2;   -- 2..6
          c := ((s * 3 + l * 7 + i * 4) % 6) + 3;   -- 3..8
          ans := a + b * c;
          p_txt := case lg
            when 'en' then 'Evaluate the expression:'
            when 'ru' then 'Вычислите значение выражения:'
            else 'Berechne den Wert des Terms:'
          end;
          f_txt := format('$%s + %s \cdot %s$', a, b, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', (a + b) * c);
          o2 := format('$%s$', a * b + c);
          o3 := format('$%s$', a + b + c);
          e_txt := case lg
            when 'en' then format('$%s \cdot %s = %s$, then $%s + %s = %s$. Trap: $%s$ comes from adding $%s + %s$ before multiplying.', b, c, b * c, a, b * c, ans, (a + b) * c, a, b)
            when 'ru' then format('Сначала $%s \cdot %s = %s$, затем $%s + %s = %s$. Ловушка: $%s$ получается, если сложить $%s + %s$ раньше умножения.', b, c, b * c, a, b * c, ans, (a + b) * c, a, b)
            else format('Zuerst $%s \cdot %s = %s$, dann $%s + %s = %s$. Falle: $%s$ entsteht, wenn man $%s + %s$ vor dem Multiplizieren rechnet.', b, c, b * c, a, b * c, ans, (a + b) * c, a, b)
          end;

        when 1 then
          -- Left-to-right equal precedence trap: N : p * q
          p := case (s + l + i) % 3 when 0 then 2 when 1 then 3 else 4 end;
          q := case (s * 2 + l + i) % 3 when 0 then 2 when 1 then 3 else 5 end;
          k := ((s * 3 + l + i * 2) % 4) + 2;       -- 2..5
          n := k * p * q;
          ans := (n / p) * q;
          p_txt := case lg
            when 'en' then 'Calculate the value:'
            when 'ru' then 'Найдите значение выражения:'
            else 'Berechne den Term:'
          end;
          f_txt := format('$%s : %s \cdot %s$', n, p, q);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', k);
          o2 := format('$%s$', n / p);
          o3 := format('$%s$', n);
          e_txt := case lg
            when 'en' then format('Division and multiplication go left to right: $(%s : %s) \cdot %s = %s \cdot %s = %s$. Trap: $%s$ comes from computing $%s \cdot %s$ first.', n, p, q, n / p, q, ans, k, p, q)
            when 'ru' then format('Деление и умножение выполняются слева направо: $(%s : %s) \cdot %s = %s \cdot %s = %s$. Ловушка: $%s$ выходит, если сначала умножить $%s \cdot %s$.', n, p, q, n / p, q, ans, k, p, q)
            else format('Division und Multiplikation von links nach rechts: $(%s : %s) \cdot %s = %s \cdot %s = %s$. Falle: $%s$ ergibt sich, wenn man zuerst $%s \cdot %s$ rechnet.', n, p, q, n / p, q, ans, k, p, q)
          end;

        when 2 then
          -- Text: subtraction chain left-to-right trap: A - b - c + d
          q_type := 'text';
          b := ((s * 3 + l + i * 2) % 6) + 6;       -- 6..11
          c := ((s * 5 + l * 2 + i) % 5) + 4;       -- 4..8
          d := ((s + l * 3 + i * 2) % 5) + 2;       -- 2..6
          a := b + c + ((s * 7 + l + i) % 12) + 8;  -- ensures positive
          ans := a - b - c + d;
          p_txt := case lg
            when 'en' then 'Compute the exact result:'
            when 'ru' then 'Вычислите точное значение:'
            else 'Berechne das genaue Ergebnis:'
          end;
          f_txt := format('$%s - %s - %s + %s$', a, b, c, d);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text);
          e_txt := case lg
            when 'en' then format('Go left to right: $%s - %s = %s$, $%s - %s = %s$, $%s + %s = %s$. Trap: $%s$ happens if you wrongly group $-(%s - %s)$.', a, b, a - b, a - b, c, a - b - c, a - b - c, d, ans, a - (b - c) + d, b, c)
            when 'ru' then format('Идём слева направо: $%s - %s = %s$, $%s - %s = %s$, $%s + %s = %s$. Ловушка: $%s$ получается, если ошибочно сгруппировать $-(%s - %s)$.', a, b, a - b, a - b, c, a - b - c, a - b - c, d, ans, a - (b - c) + d, b, c)
            else format('Von links nach rechts: $%s - %s = %s$, $%s - %s = %s$, $%s + %s = %s$. Falle: $%s$ entsteht, wenn man fälschlich $-(%s - %s)$ klammert.', a, b, a - b, a - b, c, a - b - c, a - b - c, d, ans, a - (b - c) + d, b, c)
          end;

        when 3 then
          -- Nested brackets with minus before inner parenthesis: A - p * [r - (q + m)]
          p := ((s + l + i) % 3) + 2;               -- 2..4
          q := ((s * 3 + l + i * 2) % 4) + 2;       -- 2..5
          d := ((s * 5 + l * 2 + i) % 3) + 2;       -- 2..4 (m)
          t := ((s * 2 + l + i * 3) % 4) + 2;       -- 2..5 (r - (q + d))
          r := q + d + t;
          a := p * t + ((s * 7 + l + i * 4) % 10) + 12;
          ans := a - p * t;
          p_txt := case lg
            when 'en' then 'Simplify and calculate:'
            when 'ru' then 'Упростите и вычислите:'
            else 'Berechne den Term:'
          end;
          f_txt := format('$%s - %s \cdot \left[%s - (%s + %s)\right]$', a, p, r, q, d);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', a - p * (r - q + d));
          o2 := format('$%s$', (a - p) * t);
          o3 := format('$%s$', a + p * t);
          e_txt := case lg
            when 'en' then format('Inside out: $(%s + %s) = %s$, $[%s - %s] = %s$, then $%s - %s \cdot %s = %s$. Trap: $%s$ ignores the minus before $(%s + %s)$.', q, d, q + d, r, q + d, t, a, p, t, ans, a - p * (r - q + d), q, d)
            when 'ru' then format('Изнутри наружу: $(%s + %s) = %s$, $[%s - %s] = %s$, затем $%s - %s \cdot %s = %s$. Ловушка: $%s$ возникает, если забыть минус перед $(%s + %s)$.', q, d, q + d, r, q + d, t, a, p, t, ans, a - p * (r - q + d), q, d)
            else format('Von innen nach außen: $(%s + %s) = %s$, $[%s - %s] = %s$, dann $%s - %s \cdot %s = %s$. Falle: $%s$ entsteht ohne Minus-Beachtung vor $(%s + %s)$.', q, d, q + d, r, q + d, t, a, p, t, ans, a - p * (r - q + d), q, d)
          end;

        when 4 then
          -- Power before multiplication trap: a * b^2 + c
          a := ((s * 3 + l + i) % 3) + 2;           -- 2..4
          b := ((s * 5 + l * 2 + i) % 3) + 3;       -- 3..5 (avoids b^2 = 2b)
          c := ((s * 2 + l + i * 3) % 5) + 1;       -- 1..5
          ans := a * b * b + c;
          p_txt := case lg
            when 'en' then 'Evaluate the expression:'
            when 'ru' then 'Вычислите значение выражения:'
            else 'Welchen Wert hat der Term?'
          end;
          f_txt := format('$%s \cdot %s^2 + %s$', a, b, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', (a * b) * (a * b) + c);
          o2 := format('$%s$', a * (2 * b) + c);
          o3 := format('$%s$', a * (b * b + c));
          e_txt := case lg
            when 'en' then format('Power first: $%s^2 = %s$, then $%s \cdot %s + %s = %s$. Traps: $%s$ squares $(%s \cdot %s)$ and $%s$ misreads $%s^2$ as $2 \cdot %s$.', b, b * b, a, b * b, c, ans, (a * b) * (a * b) + c, a, b, a * (2 * b) + c, b, b)
            when 'ru' then format('Сначала степень: $%s^2 = %s$, затем $%s \cdot %s + %s = %s$. Ловушки: $%s$ возводит в квадрат $(%s \cdot %s)$, а $%s$ считает $%s^2$ как $2 \cdot %s$.', b, b * b, a, b * b, c, ans, (a * b) * (a * b) + c, a, b, a * (2 * b) + c, b, b)
            else format('Zuerst potenzieren: $%s^2 = %s$, dann $%s \cdot %s + %s = %s$. Fallen: $%s$ quadriert $(%s \cdot %s)$ und $%s$ verwechselt $%s^2$ mit $2 \cdot %s$.', b, b * b, a, b * b, c, ans, (a * b) * (a * b) + c, a, b, a * (2 * b) + c, b, b)
          end;

        when 5 then
          -- Text: zero & exponent zero trap: a^0 + b * 0 + c^1
          q_type := 'text';
          a := ((s * 3 + l + i * 2) % 7) + 3;       -- 3..9
          b := ((s * 5 + l + i * 3) % 8) + 4;       -- 4..11
          c := ((s * 2 + l * 3 + i) % 6) + 2;       -- 2..7
          ans := 1 + c;
          p_txt := case lg
            when 'en' then 'Find the value of the expression:'
            when 'ru' then 'Найдите значение выражения:'
            else 'Bestimme den Wert des Terms:'
          end;
          f_txt := format('$%s^0 + %s \cdot 0 + %s^1$', a, b, c);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text);
          e_txt := case lg
            when 'en' then format('$%s^0 = 1$, $%s \cdot 0 = 0$, $%s^1 = %s$, so $1 + 0 + %s = %s$. Traps: treating $%s^0$ as $0$ gives $%s$, or $%s \cdot 0$ as $%s$.', a, b, c, c, c, ans, a, c, b, b)
            when 'ru' then format('$%s^0 = 1$, $%s \cdot 0 = 0$, $%s^1 = %s$, итого $1 + 0 + %s = %s$. Ловушки: считать $%s^0 = 0$ (даёт $%s$) или $%s \cdot 0 = %s$.', a, b, c, c, c, ans, a, c, b, b)
            else format('$%s^0 = 1$, $%s \cdot 0 = 0$, $%s^1 = %s$, also $1 + 0 + %s = %s$. Fallen: $%s^0 = 0$ ergäbe $%s$, oder $%s \cdot 0 = %s$.', a, b, c, c, c, ans, a, c, b, b)
          end;

        when 6 then
          -- Division before subtraction trap with clean integer decoy: A - B : c
          c := ((s + l + i) % 4) + 2;               -- 2..5
          q := ((s * 3 + l * 2 + i) % 5) + 3;       -- 3..7
          r := ((s * 5 + l + i * 2) % 4) + 2;       -- 2..5
          b := c * q;
          a := b + c * r;
          ans := a - q;
          p_txt := case lg
            when 'en' then 'Calculate:'
            when 'ru' then 'Вычислите:'
            else 'Berechne:'
          end;
          f_txt := format('$%s - %s : %s$', a, b, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', r);
          o2 := format('$%s$', a + q);
          o3 := format('$%s$', a - b);
          e_txt := case lg
            when 'en' then format('First $%s : %s = %s$, then $%s - %s = %s$. Trap: $%s$ comes from subtracting $(%s - %s)$ before dividing by $%s$.', b, c, q, a, q, ans, r, a, b, c)
            when 'ru' then format('Сначала $%s : %s = %s$, затем $%s - %s = %s$. Ловушка: $%s$ выходит, если вычесть $(%s - %s)$ до деления на $%s$.', b, c, q, a, q, ans, r, a, b, c)
            else format('Zuerst $%s : %s = %s$, dann $%s - %s = %s$. Falle: $%s$ entsteht, wenn man zuerst $(%s - %s)$ rechnet und dann durch $%s$ teilt.', b, c, q, a, q, ans, r, a, b, c)
          end;

        else
          -- match_pairs: plain text (MatchPairsWidget does NOT render KaTeX!)
          q_type := 'match_pairs';
          p_txt := case lg
            when 'en' then 'Match each expression with its true value.'
            when 'ru' then 'Сопоставьте каждое выражение с его верным значением.'
            else 'Ordne jeden Term seinem richtigen Wert zu.'
          end;
          if (s + l) % 2 = 0 then
            f_txt := '$a + b \cdot c \ne (a + b) \cdot c$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', '2 + 3 · 4', 'right', '14'),
                jsonb_build_object('left', '(2 + 3) · 4', 'right', '20'),
                jsonb_build_object('left', '16 : 4 · 2', 'right', '8'),
                jsonb_build_object('left', '2 · 3²', 'right', '18')
              )
            );
            e_txt := case lg
              when 'en' then 'Multiplication and powers come before addition; $16 : 4 \cdot 2$ is evaluated left to right ($4 \cdot 2 = 8$, not $16 : 8 = 2$).'
              when 'ru' then 'Степени и умножение важнее сложения; $16 : 4 \cdot 2$ считается слева направо ($4 \cdot 2 = 8$, а не $16 : 8 = 2$).'
              else 'Potenzen und Multiplikation gehen vor Addition; $16 : 4 \cdot 2$ wird von links nach rechts gerechnet ($4 \cdot 2 = 8$, nicht $16 : 8 = 2$).'
            end;
          else
            f_txt := '$a^0 = 1, \quad a : b \cdot c = (a : b) \cdot c$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', '5 + 2 · 3', 'right', '11'),
                jsonb_build_object('left', '24 : 6 · 2', 'right', '8'),
                jsonb_build_object('left', '3 · 2²', 'right', '12'),
                jsonb_build_object('left', '7⁰ + 4 · 0', 'right', '1')
              )
            );
            e_txt := case lg
              when 'en' then 'Watch out for $7^0 = 1$ (not $0$), $3 \cdot 2^2 = 3 \cdot 4 = 12$ (not $6^2$), and left-to-right for $24 : 6 \cdot 2 = 8$.'
              when 'ru' then 'Помните: $7^0 = 1$ (не $0$), $3 \cdot 2^2 = 3 \cdot 4 = 12$ (не $6^2$), и $24 : 6 \cdot 2 = 8$ слева направо.'
              else 'Achtung: $7^0 = 1$ (nicht $0$), $3 \cdot 2^2 = 3 \cdot 4 = 12$ (nicht $6^2$) und $24 : 6 \cdot 2 = 8$ von links nach rechts.'
            end;
          end if;
          c_txt := 'all_matched';
      end case;

    -- ========================================================================
    -- 2. v2_bruch_fallen — Fraction Addition, Reciprocal, Mixed, Simplify, NL
    -- ========================================================================
    elsif topic_kind = 'v2_bruch_fallen' then
      case variant
        when 0 then
          -- Classic denominator-addition trap: a/b + c/d != (a+c)/(b+d)
          p_txt := case lg
            when 'en' then 'Calculate and express in lowest terms:'
            when 'ru' then 'Вычислите и приведите к несократимой дроби:'
            else 'Berechne und gib vollständig gekürzt an:'
          end;
          case (s + l + i) % 6
            when 0 then
              f_txt := '$\frac{1}{2} + \frac{1}{3}$';
              c_txt := '$\frac{5}{6}$';
              o1 := '$\frac{2}{5}$'; o2 := '$\frac{1}{6}$'; o3 := '$\frac{2}{3}$';
              e_txt := case lg
                when 'en' then 'Common denominator $6$: $\frac{3}{6} + \frac{2}{6} = \frac{5}{6}$. Trap: $\frac{2}{5}$ wrongly adds numerators and denominators.'
                when 'ru' then 'Общий знаменатель $6$: $\frac{3}{6} + \frac{2}{6} = \frac{5}{6}$. Ловушка: $\frac{2}{5}$ получается при сложении знаменателей.'
                else 'Hauptnenner $6$: $\frac{3}{6} + \frac{2}{6} = \frac{5}{6}$. Falle: $\frac{2}{5}$ addiert fälschlich Zähler und Nenner.'
              end;
            when 1 then
              f_txt := '$\frac{1}{3} + \frac{1}{4}$';
              c_txt := '$\frac{7}{12}$';
              o1 := '$\frac{2}{7}$'; o2 := '$\frac{1}{12}$'; o3 := '$\frac{5}{12}$';
              e_txt := case lg
                when 'en' then 'Common denominator $12$: $\frac{4}{12} + \frac{3}{12} = \frac{7}{12}$. Trap: $\frac{2}{7}$ wrongly adds denominators.'
                when 'ru' then 'Общий знаменатель $12$: $\frac{4}{12} + \frac{3}{12} = \frac{7}{12}$. Ловушка: $\frac{2}{7}$ складывает знаменатели.'
                else 'Hauptnenner $12$: $\frac{4}{12} + \frac{3}{12} = \frac{7}{12}$. Falle: $\frac{2}{7}$ addiert fälschlich die Nenner.'
              end;
            when 2 then
              f_txt := '$\frac{2}{3} + \frac{1}{5}$';
              c_txt := '$\frac{13}{15}$';
              o1 := '$\frac{3}{8}$'; o2 := '$\frac{2}{15}$'; o3 := '$\frac{7}{15}$';
              e_txt := case lg
                when 'en' then 'Common denominator $15$: $\frac{10}{15} + \frac{3}{15} = \frac{13}{15}$. Trap: $\frac{3}{8}$ adds top and bottom directly.'
                when 'ru' then 'Общий знаменатель $15$: $\frac{10}{15} + \frac{3}{15} = \frac{13}{15}$. Ловушка: $\frac{3}{8}$ напрямую складывает числители и знаменатели.'
                else 'Hauptnenner $15$: $\frac{10}{15} + \frac{3}{15} = \frac{13}{15}$. Falle: $\frac{3}{8}$ addiert direkt Zähler und Nenner.'
              end;
            when 3 then
              f_txt := '$\frac{1}{2} + \frac{2}{5}$';
              c_txt := '$\frac{9}{10}$';
              o1 := '$\frac{3}{7}$'; o2 := '$\frac{1}{5}$'; o3 := '$\frac{7}{10}$';
              e_txt := case lg
                when 'en' then 'Common denominator $10$: $\frac{5}{10} + \frac{4}{10} = \frac{9}{10}$. Trap: $\frac{3}{7}$ adds denominators; $\frac{1}{5}$ multiplies instead.'
                when 'ru' then 'Общий знаменатель $10$: $\frac{5}{10} + \frac{4}{10} = \frac{9}{10}$. Ловушка: $\frac{3}{7}$ складывает знаменатели; $\frac{1}{5}$ умножает.'
                else 'Hauptnenner $10$: $\frac{5}{10} + \frac{4}{10} = \frac{9}{10}$. Falle: $\frac{3}{7}$ addiert die Nenner; $\frac{1}{5}$ multipliziert stattdessen.'
              end;
            when 4 then
              f_txt := '$\frac{3}{4} + \frac{1}{6}$';
              c_txt := '$\frac{11}{12}$';
              o1 := '$\frac{2}{5}$'; o2 := '$\frac{1}{3}$'; o3 := '$\frac{1}{8}$';
              e_txt := case lg
                when 'en' then 'Common denominator $12$: $\frac{9}{12} + \frac{2}{12} = \frac{11}{12}$. Trap: $\frac{2}{5} = \frac{4}{10}$ adds top and bottom.'
                when 'ru' then 'Общий знаменатель $12$: $\frac{9}{12} + \frac{2}{12} = \frac{11}{12}$. Ловушка: $\frac{2}{5} = \frac{4}{10}$ складывает числители и знаменатели.'
                else 'Hauptnenner $12$: $\frac{9}{12} + \frac{2}{12} = \frac{11}{12}$. Falle: $\frac{2}{5} = \frac{4}{10}$ addiert Zähler und Nenner.'
              end;
            else
              f_txt := '$\frac{2}{5} + \frac{1}{3}$';
              c_txt := '$\frac{11}{15}$';
              o1 := '$\frac{3}{8}$'; o2 := '$\frac{2}{15}$'; o3 := '$\frac{7}{15}$';
              e_txt := case lg
                when 'en' then 'Common denominator $15$: $\frac{6}{15} + \frac{5}{15} = \frac{11}{15}$. Trap: $\frac{3}{8}$ adds denominators; $\frac{7}{15}$ only expands one fraction.'
                when 'ru' then 'Общий знаменатель $15$: $\frac{6}{15} + \frac{5}{15} = \frac{11}{15}$. Ловушка: $\frac{3}{8}$ складывает знаменатели; $\frac{7}{15}$ расширяет лишь одну дробь.'
                else 'Hauptnenner $15$: $\frac{6}{15} + \frac{5}{15} = \frac{11}{15}$. Falle: $\frac{3}{8}$ addiert Nenner; $\frac{7}{15}$ erweitert nur einen Bruch.'
              end;
          end case;

        when 1 then
          -- Dividing by a fraction: forgetting reciprocal or flipping first fraction
          p_txt := case lg
            when 'en' then 'Divide and simplify:'
            when 'ru' then 'Выполните деление и сократите:'
            else 'Berechne und kürze vollständig:'
          end;
          case (s * 2 + l + i) % 6
            when 0 then
              f_txt := '$\frac{2}{3} : \frac{4}{5}$';
              c_txt := '$\frac{5}{6}$';
              o1 := '$\frac{8}{15}$'; o2 := '$\frac{6}{5}$'; o3 := '$\frac{15}{8}$';
              e_txt := case lg
                when 'en' then 'Multiply by the reciprocal of the divisor: $\frac{2}{3} \cdot \frac{5}{4} = \frac{10}{12} = \frac{5}{6}$. Traps: $\frac{8}{15}$ forgets the reciprocal; $\frac{6}{5}$ flips the first fraction.'
                when 'ru' then 'Умножаем на обратную дробь делителя: $\frac{2}{3} \cdot \frac{5}{4} = \frac{10}{12} = \frac{5}{6}$. Ловушки: $\frac{8}{15}$ забывает перевернуть; $\frac{6}{5}$ переворачивает первую дробь.'
                else 'Mit dem Kehrwert des Divisors multiplizieren: $\frac{2}{3} \cdot \frac{5}{4} = \frac{10}{12} = \frac{5}{6}$. Fallen: $\frac{8}{15}$ ohne Kehrwert; $\frac{6}{5}$ dreht den ersten Bruch um.'
              end;
            when 1 then
              f_txt := '$\frac{3}{4} : \frac{2}{3}$';
              c_txt := '$\frac{9}{8}$';
              o1 := '$\frac{1}{2}$'; o2 := '$\frac{8}{9}$'; o3 := '$\frac{2}{3}$';
              e_txt := case lg
                when 'en' then '$\frac{3}{4} \cdot \frac{3}{2} = \frac{9}{8}$. Traps: $\frac{1}{2} = \frac{6}{12}$ multiplies directly; $\frac{8}{9}$ flips the first fraction.'
                when 'ru' then '$\frac{3}{4} \cdot \frac{3}{2} = \frac{9}{8}$. Ловушки: $\frac{1}{2} = \frac{6}{12}$ умножает напрямую; $\frac{8}{9}$ переворачивает первую дробь.'
                else '$\frac{3}{4} \cdot \frac{3}{2} = \frac{9}{8}$. Fallen: $\frac{1}{2} = \frac{6}{12}$ multipliziert direkt; $\frac{8}{9}$ dreht den ersten Bruch um.'
              end;
            when 2 then
              f_txt := '$\frac{3}{5} : \frac{1}{2}$';
              c_txt := '$\frac{6}{5}$';
              o1 := '$\frac{3}{10}$'; o2 := '$\frac{5}{6}$'; o3 := '$\frac{3}{2}$';
              e_txt := case lg
                when 'en' then '$\frac{3}{5} \cdot \frac{2}{1} = \frac{6}{5}$. Traps: $\frac{3}{10}$ multiplies instead of dividing; $\frac{5}{6}$ flips the wrong fraction.'
                when 'ru' then '$\frac{3}{5} \cdot \frac{2}{1} = \frac{6}{5}$. Ловушки: $\frac{3}{10}$ просто умножает; $\frac{5}{6}$ переворачивает не ту дробь.'
                else '$\frac{3}{5} \cdot \frac{2}{1} = \frac{6}{5}$. Fallen: $\frac{3}{10}$ multipliziert ohne Kehrwert; $\frac{5}{6}$ dreht den falschen Bruch um.'
              end;
            when 3 then
              f_txt := '$\frac{2}{7} : \frac{3}{4}$';
              c_txt := '$\frac{8}{21}$';
              o1 := '$\frac{3}{14}$'; o2 := '$\frac{21}{8}$'; o3 := '$\frac{7}{6}$';
              e_txt := case lg
                when 'en' then '$\frac{2}{7} \cdot \frac{4}{3} = \frac{8}{21}$. Traps: $\frac{3}{14} = \frac{6}{28}$ omits the reciprocal; $\frac{21}{8}$ flips the first fraction.'
                when 'ru' then '$\frac{2}{7} \cdot \frac{4}{3} = \frac{8}{21}$. Ловушки: $\frac{3}{14} = \frac{6}{28}$ без обратной дроби; $\frac{21}{8}$ переворачивает первую дробь.'
                else '$\frac{2}{7} \cdot \frac{4}{3} = \frac{8}{21}$. Fallen: $\frac{3}{14} = \frac{6}{28}$ ohne Kehrwert; $\frac{21}{8}$ dreht den ersten Bruch um.'
              end;
            when 4 then
              f_txt := '$\frac{5}{6} : \frac{2}{3}$';
              c_txt := '$\frac{5}{4}$';
              o1 := '$\frac{5}{9}$'; o2 := '$\frac{4}{5}$'; o3 := '$\frac{10}{9}$';
              e_txt := case lg
                when 'en' then '$\frac{5}{6} \cdot \frac{3}{2} = \frac{15}{12} = \frac{5}{4}$. Traps: $\frac{5}{9}$ skips the reciprocal; $\frac{4}{5}$ flips the first fraction.'
                when 'ru' then '$\frac{5}{6} \cdot \frac{3}{2} = \frac{15}{12} = \frac{5}{4}$. Ловушки: $\frac{5}{9}$ забывает обратную дробь; $\frac{4}{5}$ переворачивает первую.'
                else '$\frac{5}{6} \cdot \frac{3}{2} = \frac{15}{12} = \frac{5}{4}$. Fallen: $\frac{5}{9}$ vergisst den Kehrwert; $\frac{4}{5}$ dreht den ersten Bruch um.'
              end;
            else
              f_txt := '$\frac{4}{5} : \frac{2}{7}$';
              c_txt := '$\frac{14}{5}$';
              o1 := '$\frac{8}{35}$'; o2 := '$\frac{5}{14}$'; o3 := '$\frac{2}{5}$';
              e_txt := case lg
                when 'en' then '$\frac{4}{5} \cdot \frac{7}{2} = \frac{28}{10} = \frac{14}{5}$. Traps: $\frac{8}{35}$ forgets the reciprocal; $\frac{5}{14}$ flips the wrong fraction.'
                when 'ru' then '$\frac{4}{5} \cdot \frac{7}{2} = \frac{28}{10} = \frac{14}{5}$. Ловушки: $\frac{8}{35}$ без обратной дроби; $\frac{5}{14}$ переворачивает первую дробь.'
                else '$\frac{4}{5} \cdot \frac{7}{2} = \frac{28}{10} = \frac{14}{5}$. Fallen: $\frac{8}{35}$ ohne Kehrwert; $\frac{5}{14}$ dreht den falschen Bruch um.'
              end;
          end case;

        when 2 then
          -- Text: unsimplified fraction trap (must simplify completely!)
          q_type := 'text';
          req_simp := true;
          p_txt := case lg
            when 'en' then 'Enter the result as a fraction in lowest terms (e.g. a/b):'
            when 'ru' then 'Введите ответ в виде несократимой дроби (например, a/b):'
            else 'Gib das Ergebnis als vollständig gekürzten Bruch ein (z. B. a/b):'
          end;
          case (s + l * 2 + i) % 6
            when 0 then
              f_txt := '$\frac{3}{8} + \frac{1}{8}$';
              c_txt := '1/2';
              e_txt := case lg
                when 'en' then '$\frac{3}{8} + \frac{1}{8} = \frac{4}{8} = \frac{1}{2}$. Trap: leaving $\frac{4}{8}$ unsimplified (divide top and bottom by $4$).'
                when 'ru' then '$\frac{3}{8} + \frac{1}{8} = \frac{4}{8} = \frac{1}{2}$. Ловушка: оставить $\frac{4}{8}$ без сокращения на $4$.'
                else '$\frac{3}{8} + \frac{1}{8} = \frac{4}{8} = \frac{1}{2}$. Falle: $\frac{4}{8}$ ist noch nicht durch $4$ gekürzt.'
              end;
            when 1 then
              f_txt := '$\frac{5}{12} + \frac{3}{12}$';
              c_txt := '2/3';
              e_txt := case lg
                when 'en' then '$\frac{5}{12} + \frac{3}{12} = \frac{8}{12} = \frac{2}{3}$. Trap: $\frac{8}{12}$ and $\frac{4}{6}$ are not fully reduced.'
                when 'ru' then '$\frac{5}{12} + \frac{3}{12} = \frac{8}{12} = \frac{2}{3}$. Ловушка: $\frac{8}{12}$ и $\frac{4}{6}$ сокращены не до конца.'
                else '$\frac{5}{12} + \frac{3}{12} = \frac{8}{12} = \frac{2}{3}$. Falle: $\frac{8}{12}$ und $\frac{4}{6}$ sind noch weiter kürzbar.'
              end;
            when 2 then
              f_txt := '$\frac{7}{10} - \frac{3}{10}$';
              c_txt := '2/5';
              e_txt := case lg
                when 'en' then '$\frac{7}{10} - \frac{3}{10} = \frac{4}{10} = \frac{2}{5}$. Trap: forgetting to divide numerator and denominator by $2$.'
                when 'ru' then '$\frac{7}{10} - \frac{3}{10} = \frac{4}{10} = \frac{2}{5}$. Ловушка: не сократить $\frac{4}{10}$ на $2$.'
                else '$\frac{7}{10} - \frac{3}{10} = \frac{4}{10} = \frac{2}{5}$. Falle: $\frac{4}{10}$ muss noch mit $2$ gekürzt werden.'
              end;
            when 3 then
              f_txt := '$\frac{5}{8} + \frac{1}{8}$';
              c_txt := '3/4';
              e_txt := case lg
                when 'en' then '$\frac{5}{8} + \frac{1}{8} = \frac{6}{8} = \frac{3}{4}$. Trap: leaving $\frac{6}{8}$ unreduced (divide by $2$).'
                when 'ru' then '$\frac{5}{8} + \frac{1}{8} = \frac{6}{8} = \frac{3}{4}$. Ловушка: оставить $\frac{6}{8}$ без сокращения на $2$.'
                else '$\frac{5}{8} + \frac{1}{8} = \frac{6}{8} = \frac{3}{4}$. Falle: $\frac{6}{8}$ ist noch nicht durch $2$ gekürzt.'
              end;
            when 4 then
              f_txt := '$\frac{11}{15} - \frac{2}{15}$';
              c_txt := '3/5';
              e_txt := case lg
                when 'en' then '$\frac{11}{15} - \frac{2}{15} = \frac{9}{15} = \frac{3}{5}$. Trap: forgetting to divide by $3$.'
                when 'ru' then '$\frac{11}{15} - \frac{2}{15} = \frac{9}{15} = \frac{3}{5}$. Ловушка: забыть сократить $\frac{9}{15}$ на $3$.'
                else '$\frac{11}{15} - \frac{2}{15} = \frac{9}{15} = \frac{3}{5}$. Falle: $\frac{9}{15}$ lässt sich noch durch $3$ kürzen.'
              end;
            else
              f_txt := '$\frac{11}{12} - \frac{1}{12}$';
              c_txt := '5/6';
              e_txt := case lg
                when 'en' then '$\frac{11}{12} - \frac{1}{12} = \frac{10}{12} = \frac{5}{6}$. Trap: stopping at $\frac{10}{12}$ without dividing by $2$.'
                when 'ru' then '$\frac{11}{12} - \frac{1}{12} = \frac{10}{12} = \frac{5}{6}$. Ловушка: остановиться на $\frac{10}{12}$, не сократив на $2$.'
                else '$\frac{11}{12} - \frac{1}{12} = \frac{10}{12} = \frac{5}{6}$. Falle: $\frac{10}{12}$ muss noch mit $2$ gekürzt werden.'
              end;
          end case;
          acc := jsonb_build_array(c_txt);

        when 3 then
          -- Mixed number multiplication trap (whole*whole + frac*frac != true product)
          p_txt := case lg
            when 'en' then 'Evaluate the product:'
            when 'ru' then 'Найдите произведение:'
            else 'Berechne das Produkt:'
          end;
          case (s + l + i) % 4
            when 0 then
              f_txt := '$2\frac{1}{2} \cdot 1\frac{1}{2}$';
              c_txt := '$3\frac{3}{4}$';
              o1 := '$2\frac{1}{4}$'; o2 := '$3\frac{1}{4}$'; o3 := '$4\frac{1}{4}$';
              e_txt := case lg
                when 'en' then 'Convert to improper fractions: $\frac{5}{2} \cdot \frac{3}{2} = \frac{15}{4} = 3\frac{3}{4}$. Trap: $2\frac{1}{4}$ multiplies whole and fraction parts separately.'
                when 'ru' then 'Переведём в неправильные дроби: $\frac{5}{2} \cdot \frac{3}{2} = \frac{15}{4} = 3\frac{3}{4}$. Ловушка: $2\frac{1}{4}$ умножает целые и дробные части отдельно.'
                else 'In unechte Brüche umwandeln: $\frac{5}{2} \cdot \frac{3}{2} = \frac{15}{4} = 3\frac{3}{4}$. Falle: $2\frac{1}{4}$ multipliziert Ganze und Brüche getrennt.'
              end;
            when 1 then
              f_txt := '$1\frac{1}{2} \cdot 1\frac{1}{2}$';
              c_txt := '$2\frac{1}{4}$';
              o1 := '$1\frac{1}{4}$'; o2 := '$2\frac{1}{2}$'; o3 := '$3$';
              e_txt := case lg
                when 'en' then '$\frac{3}{2} \cdot \frac{3}{2} = \frac{9}{4} = 2\frac{1}{4}$. Trap: $1\frac{1}{4}$ skips the cross-terms by multiplying parts separately.'
                when 'ru' then '$\frac{3}{2} \cdot \frac{3}{2} = \frac{9}{4} = 2\frac{1}{4}$. Ловушка: $1\frac{1}{4}$ теряет перекрёстные произведения.'
                else '$\frac{3}{2} \cdot \frac{3}{2} = \frac{9}{4} = 2\frac{1}{4}$. Falle: $1\frac{1}{4}$ vergisst die gemischten Produkte.'
              end;
            when 2 then
              f_txt := '$2\frac{1}{3} \cdot 1\frac{1}{2}$';
              c_txt := '$3\frac{1}{2}$';
              o1 := '$2\frac{1}{6}$'; o2 := '$3\frac{1}{6}$'; o3 := '$4\frac{1}{6}$';
              e_txt := case lg
                when 'en' then '$\frac{7}{3} \cdot \frac{3}{2} = \frac{7}{2} = 3\frac{1}{2}$. Trap: $2\frac{1}{6}$ wrongly computes $2\cdot 1$ and $\frac{1}{3}\cdot\frac{1}{2}$ separately.'
                when 'ru' then '$\frac{7}{3} \cdot \frac{3}{2} = \frac{7}{2} = 3\frac{1}{2}$. Ловушка: $2\frac{1}{6}$ ошибочно считает $2\cdot 1$ и $\frac{1}{3}\cdot\frac{1}{2}$ отдельно.'
                else '$\frac{7}{3} \cdot \frac{3}{2} = \frac{7}{2} = 3\frac{1}{2}$. Falle: $2\frac{1}{6}$ rechnet $2\cdot 1$ und $\frac{1}{3}\cdot\frac{1}{2}$ getrennt.'
              end;
            else
              f_txt := '$3\frac{1}{2} \cdot 1\frac{1}{3}$';
              c_txt := '$4\frac{2}{3}$';
              o1 := '$3\frac{1}{6}$'; o2 := '$4\frac{1}{6}$'; o3 := '$5\frac{1}{3}$';
              e_txt := case lg
                when 'en' then '$\frac{7}{2} \cdot \frac{4}{3} = \frac{14}{3} = 4\frac{2}{3}$. Trap: $3\frac{1}{6}$ multiplies whole and fractional parts separately.'
                when 'ru' then '$\frac{7}{2} \cdot \frac{4}{3} = \frac{14}{3} = 4\frac{2}{3}$. Ловушка: $3\frac{1}{6}$ умножает целые и дробные части отдельно.'
                else '$\frac{7}{2} \cdot \frac{4}{3} = \frac{14}{3} = 4\frac{2}{3}$. Falle: $3\frac{1}{6}$ multipliziert Ganze und Brüche getrennt.'
              end;
          end case;

        when 4 then
          -- number_line: placing fractions / fraction sums on [0, 2]
          q_type := 'number_line';
          case (s + l + i) % 5
            when 0 then
              f_txt := '$\frac{5}{4}$';
              c_txt := '1.25';
              icfg := jsonb_build_object('min', 0, 'max', 2, 'step', 0.25, 'targetValue', 1.25);
              e_txt := case lg
                when 'en' then '$\frac{5}{4} = 1 + \frac{1}{4} = 1.25$, one quarter past $1$. Trap: placing it at $1.4$ misreads the fraction as a decimal.'
                when 'ru' then '$\frac{5}{4} = 1 + \frac{1}{4} = 1{,}25$ — на одну четверть правее $1$. Ловушка: $1{,}4$ путает дробь с десятичной записью.'
                else '$\frac{5}{4} = 1 + \frac{1}{4} = 1{,}25$, ein Viertel rechts von $1$. Falle: $1{,}4$ verwechselt Bruchstrich mit Komma.'
              end;
            when 1 then
              f_txt := '$\frac{7}{4}$';
              c_txt := '1.75';
              icfg := jsonb_build_object('min', 0, 'max', 2, 'step', 0.25, 'targetValue', 1.75);
              e_txt := case lg
                when 'en' then '$\frac{7}{4} = 1\frac{3}{4} = 1.75$, one quarter left of $2$. Trap: confusing it with $1.7$ or $\frac{4}{7}$.'
                when 'ru' then '$\frac{7}{4} = 1\frac{3}{4} = 1{,}75$ — на четверть левее $2$. Ловушка: перепутать с $1{,}7$ или $\frac{4}{7}$.'
                else '$\frac{7}{4} = 1\frac{3}{4} = 1{,}75$, ein Viertel links von $2$. Falle: nicht mit $1{,}7$ oder $\frac{4}{7}$ verwechseln.'
              end;
            when 2 then
              f_txt := '$\frac{1}{2} + \frac{1}{4}$';
              c_txt := '0.75';
              icfg := jsonb_build_object('min', 0, 'max', 2, 'step', 0.25, 'targetValue', 0.75);
              e_txt := case lg
                when 'en' then '$\frac{2}{4} + \frac{1}{4} = \frac{3}{4} = 0.75$. Trap: $\frac{2}{6} \approx 0.33$ comes from adding denominators.'
                when 'ru' then '$\frac{2}{4} + \frac{1}{4} = \frac{3}{4} = 0{,}75$. Ловушка: $\frac{2}{6} \approx 0{,}33$ выходит при сложении знаменателей.'
                else '$\frac{2}{4} + \frac{1}{4} = \frac{3}{4} = 0{,}75$. Falle: $\frac{2}{6} \approx 0{,}33$ entsteht beim Addieren der Nenner.'
              end;
            when 3 then
              f_txt := '$\frac{3}{4} + \frac{1}{2}$';
              c_txt := '1.25';
              icfg := jsonb_build_object('min', 0, 'max', 2, 'step', 0.25, 'targetValue', 1.25);
              e_txt := case lg
                when 'en' then '$\frac{3}{4} + \frac{2}{4} = \frac{5}{4} = 1.25$. Trap: adding top and bottom gives $\frac{4}{6} \approx 0.67$.'
                when 'ru' then '$\frac{3}{4} + \frac{2}{4} = \frac{5}{4} = 1{,}25$. Ловушка: сложение знаменателей даёт $\frac{4}{6} \approx 0{,}67$.'
                else '$\frac{3}{4} + \frac{2}{4} = \frac{5}{4} = 1{,}25$. Falle: Nenner-Addition ergäbe $\frac{4}{6} \approx 0{,}67$.'
              end;
            else
              f_txt := '$\frac{1}{2} - \frac{1}{4}$';
              c_txt := '0.25';
              icfg := jsonb_build_object('min', 0, 'max', 2, 'step', 0.25, 'targetValue', 0.25);
              e_txt := case lg
                when 'en' then '$\frac{2}{4} - \frac{1}{4} = \frac{1}{4} = 0.25$. Trap: subtracting denominators would falsely give $0$.'
                when 'ru' then '$\frac{2}{4} - \frac{1}{4} = \frac{1}{4} = 0{,}25$. Ловушка: вычитание знаменателей дало бы ошибочный $0$.'
                else '$\frac{2}{4} - \frac{1}{4} = \frac{1}{4} = 0{,}25$. Falle: Subtrahieren der Nenner ergäbe fälschlich $0$.'
              end;
          end case;
          p_txt := case lg
            when 'en' then 'Mark the value on the number line:'
            when 'ru' then 'Отметьте значение на числовой прямой:'
            else 'Markiere den Wert auf dem Zahlenstrahl:'
          end;

        when 5 then
          -- Integer times fraction trap: a * (b/c) != (ab)/(ac) and != b/(ac)
          a := case (s + l + i) % 2 when 0 then 3 else 4 end;
          b := case (s * 3 + l + i) % 2 when 0 then 2 else 3 end;
          c := case (s + l * 2 + i) % 3 when 0 then 5 when 1 then 7 else 11 end;
          if a * b = c then
            c := 11;
          end if;
          p_txt := case lg
            when 'en' then 'Calculate the product:'
            when 'ru' then 'Вычислите произведение:'
            else 'Berechne das Produkt:'
          end;
          f_txt := format('$%s \cdot \frac{%s}{%s}$', a, b, c);
          c_txt := format('$\frac{%s}{%s}$', a * b, c);
          o1 := format('$\frac{%s}{%s}$', b, c);
          o2 := format('$\frac{%s}{%s}$', b, a * c);
          o3 := format('$\frac{%s}{%s}$', a + b, c);
          e_txt := case lg
            when 'en' then format('Only multiply the numerator: $\frac{%s \cdot %s}{%s} = \frac{%s}{%s}$. Traps: $\frac{%s}{%s}$ expands top and bottom (value unchanged!); $\frac{%s}{%s}$ divides by $%s$.', a, b, c, a * b, c, b, c, b, a * c, a)
            when 'ru' then format('Умножаем только числитель: $\frac{%s \cdot %s}{%s} = \frac{%s}{%s}$. Ловушки: $\frac{%s}{%s}$ расширяет дробь (значение не меняется!); $\frac{%s}{%s}$ делит на $%s$.', a, b, c, a * b, c, b, c, b, a * c, a)
            else format('Nur der Zähler wird multipliziert: $\frac{%s \cdot %s}{%s} = \frac{%s}{%s}$. Fallen: $\frac{%s}{%s}$ erweitert (Wert unverändert!); $\frac{%s}{%s}$ teilt durch $%s$.', a, b, c, a * b, c, b, c, b, a * c, a)
          end;

        when 6 then
          -- Text: whole number minus fraction trap: w - a/b
          q_type := 'text';
          w := ((s + l + i) % 3) + 2;               -- 2..4
          p_txt := case lg
            when 'en' then 'Calculate (enter as fraction a/b or decimal):'
            when 'ru' then 'Вычислите (ответ в виде дроби a/b или десятичного числа):'
            else 'Berechne (als Bruch a/b oder Dezimalzahl):'
          end;
          case (s * 3 + l + i) % 4
            when 0 then
              f_txt := format('$%s - \frac{1}{4}$', w);
              c_txt := format('%s/4', 4 * w - 1);
              acc := jsonb_build_array(format('%s/4', 4 * w - 1), format('%s.75', w - 1), format('%s,75', w - 1));
              e_txt := case lg
                when 'en' then format('$%s - \frac{1}{4} = %s\frac{3}{4} = \frac{%s}{4} = %s.75$. Trap: $%s\frac{1}{4}$ forgets to borrow $1$.', w, w - 1, 4 * w - 1, w - 1, w - 1)
                when 'ru' then format('$%s - \frac{1}{4} = %s\frac{3}{4} = \frac{%s}{4} = %s{,}75$. Ловушка: $%s\frac{1}{4}$ оставляет $\frac{1}{4}$ вместо $1 - \frac{1}{4}$.', w, w - 1, 4 * w - 1, w - 1, w - 1)
                else format('$%s - \frac{1}{4} = %s\frac{3}{4} = \frac{%s}{4} = %s{,}75$. Falle: $%s\frac{1}{4}$ vergisst, von $1$ zu subtrahieren.', w, w - 1, 4 * w - 1, w - 1, w - 1)
              end;
            when 1 then
              f_txt := format('$%s - \frac{3}{4}$', w);
              c_txt := format('%s/4', 4 * w - 3);
              acc := jsonb_build_array(format('%s/4', 4 * w - 3), format('%s.25', w - 1), format('%s,25', w - 1));
              e_txt := case lg
                when 'en' then format('$%s - \frac{3}{4} = %s\frac{1}{4} = \frac{%s}{4} = %s.25$. Trap: writing $%s\frac{3}{4}$ instead of taking the complement to $1$.', w, w - 1, 4 * w - 3, w - 1, w - 1)
                when 'ru' then format('$%s - \frac{3}{4} = %s\frac{1}{4} = \frac{%s}{4} = %s{,}25$. Ловушка: написать $%s\frac{3}{4}$ вместо дополнения до $1$.', w, w - 1, 4 * w - 3, w - 1, w - 1)
                else format('$%s - \frac{3}{4} = %s\frac{1}{4} = \frac{%s}{4} = %s{,}25$. Falle: nicht $%s\frac{3}{4}$, sondern $1 - \frac{3}{4} = \frac{1}{4}$.', w, w - 1, 4 * w - 3, w - 1, w - 1)
              end;
            when 2 then
              f_txt := format('$%s - \frac{2}{5}$', w);
              c_txt := format('%s/5', 5 * w - 2);
              acc := jsonb_build_array(format('%s/5', 5 * w - 2), format('%s.6', w - 1), format('%s,6', w - 1));
              e_txt := case lg
                when 'en' then format('$%s - \frac{2}{5} = %s\frac{3}{5} = \frac{%s}{5} = %s.6$. Trap: $%s\frac{2}{5}$ forgets $1 - \frac{2}{5} = \frac{3}{5}$.', w, w - 1, 5 * w - 2, w - 1, w - 1)
                when 'ru' then format('$%s - \frac{2}{5} = %s\frac{3}{5} = \frac{%s}{5} = %s{,}6$. Ловушка: $%s\frac{2}{5}$ забывает $1 - \frac{2}{5} = \frac{3}{5}$.', w, w - 1, 5 * w - 2, w - 1, w - 1)
                else format('$%s - \frac{2}{5} = %s\frac{3}{5} = \frac{%s}{5} = %s{,}6$. Falle: $%s\frac{2}{5}$ vergisst $1 - \frac{2}{5} = \frac{3}{5}$.', w, w - 1, 5 * w - 2, w - 1, w - 1)
              end;
            else
              f_txt := format('$%s - \frac{3}{5}$', w);
              c_txt := format('%s/5', 5 * w - 3);
              acc := jsonb_build_array(format('%s/5', 5 * w - 3), format('%s.4', w - 1), format('%s,4', w - 1));
              e_txt := case lg
                when 'en' then format('$%s - \frac{3}{5} = %s\frac{2}{5} = \frac{%s}{5} = %s.4$. Trap: writing $%s\frac{3}{5}$ instead of borrowing $1$.', w, w - 1, 5 * w - 3, w - 1, w - 1)
                when 'ru' then format('$%s - \frac{3}{5} = %s\frac{2}{5} = \frac{%s}{5} = %s{,}4$. Ловушка: написать $%s\frac{3}{5}$ вместо вычитания из единицы.', w, w - 1, 5 * w - 3, w - 1, w - 1)
                else format('$%s - \frac{3}{5} = %s\frac{2}{5} = \frac{%s}{5} = %s{,}4$. Falle: nicht $%s\frac{3}{5}$, sondern $1 - \frac{3}{5} = \frac{2}{5}$.', w, w - 1, 5 * w - 3, w - 1, w - 1)
              end;
          end case;

        else
          -- Comparing fractions trap: bigger numerator/denominator != bigger fraction
          p_txt := case lg
            when 'en' then 'Which fraction is the largest?'
            when 'ru' then 'Какая дробь является наибольшей?'
            else 'Welcher Bruch ist am größten?'
          end;
          case (s + l + i) % 4
            when 0 then
              f_txt := '$\frac{3}{5}, \quad \frac{5}{9}, \quad \frac{4}{7}, \quad \frac{1}{2}$';
              c_txt := '$\frac{3}{5}$';
              o1 := '$\frac{5}{9}$'; o2 := '$\frac{4}{7}$'; o3 := '$\frac{1}{2}$';
              e_txt := case lg
                when 'en' then '$\frac{3}{5} = 0.60 > \frac{4}{7} \approx 0.571 > \frac{5}{9} \approx 0.556 > \frac{1}{2} = 0.50$. Trap: $\frac{5}{9}$ has larger numbers but is smaller.'
                when 'ru' then '$\frac{3}{5} = 0{,}60 > \frac{4}{7} \approx 0{,}571 > \frac{5}{9} \approx 0{,}556 > \frac{1}{2} = 0{,}50$. Ловушка: у $\frac{5}{9}$ числа больше, но сама дробь меньше.'
                else '$\frac{3}{5} = 0{,}60 > \frac{4}{7} \approx 0{,}571 > \frac{5}{9} \approx 0{,}556 > \frac{1}{2} = 0{,}50$. Falle: $\frac{5}{9}$ hat größere Zahlen, ist aber kleiner.'
              end;
            when 1 then
              f_txt := '$\frac{2}{3}, \quad \frac{5}{8}, \quad \frac{7}{12}, \quad \frac{3}{5}$';
              c_txt := '$\frac{2}{3}$';
              o1 := '$\frac{5}{8}$'; o2 := '$\frac{7}{12}$'; o3 := '$\frac{3}{5}$';
              e_txt := case lg
                when 'en' then '$\frac{2}{3} \approx 0.667 > \frac{5}{8} = 0.625 > \frac{3}{5} = 0.60 > \frac{7}{12} \approx 0.583$. Trap: $\frac{7}{12}$ has the biggest denominator, yet it is the smallest!'
                when 'ru' then '$\frac{2}{3} \approx 0{,}667 > \frac{5}{8} = 0{,}625 > \frac{3}{5} = 0{,}60 > \frac{7}{12} \approx 0{,}583$. Ловушка: у $\frac{7}{12}$ самый большой знаменатель, но она наименьшая!'
                else '$\frac{2}{3} \approx 0{,}667 > \frac{5}{8} = 0{,}625 > \frac{3}{5} = 0{,}60 > \frac{7}{12} \approx 0{,}583$. Falle: $\frac{7}{12}$ hat den größten Nenner, ist aber am kleinsten!'
              end;
            when 2 then
              f_txt := '$\frac{3}{4}, \quad \frac{7}{10}, \quad \frac{5}{7}, \quad \frac{8}{11}$';
              c_txt := '$\frac{3}{4}$';
              o1 := '$\frac{8}{11}$'; o2 := '$\frac{5}{7}$'; o3 := '$\frac{7}{10}$';
              e_txt := case lg
                when 'en' then '$\frac{3}{4} = 0.75 > \frac{8}{11} \approx 0.727 > \frac{5}{7} \approx 0.714 > \frac{7}{10} = 0.70$. Trap: bigger numerator/denominator ($\frac{8}{11}$) does not beat $\frac{3}{4}$.'
                when 'ru' then '$\frac{3}{4} = 0{,}75 > \frac{8}{11} \approx 0{,}727 > \frac{5}{7} \approx 0{,}714 > \frac{7}{10} = 0{,}70$. Ловушка: большие числа в $\frac{8}{11}$ не делают её больше $\frac{3}{4}$.'
                else '$\frac{3}{4} = 0{,}75 > \frac{8}{11} \approx 0{,}727 > \frac{5}{7} \approx 0{,}714 > \frac{7}{10} = 0{,}70$. Falle: größere Zahlen bei $\frac{8}{11}$ schlagen $\frac{3}{4}$ nicht.'
              end;
            else
              f_txt := '$\frac{5}{6}, \quad \frac{7}{9}, \quad \frac{4}{5}, \quad \frac{11}{14}$';
              c_txt := '$\frac{5}{6}$';
              o1 := '$\frac{11}{14}$'; o2 := '$\frac{4}{5}$'; o3 := '$\frac{7}{9}$';
              e_txt := case lg
                when 'en' then '$\frac{5}{6} \approx 0.833 > \frac{4}{5} = 0.80 > \frac{11}{14} \approx 0.786 > \frac{7}{9} \approx 0.778$. Trap: $\frac{11}{14}$ looks bigger because of $11$ and $14$.'
                when 'ru' then '$\frac{5}{6} \approx 0{,}833 > \frac{4}{5} = 0{,}80 > \frac{11}{14} \approx 0{,}786 > \frac{7}{9} \approx 0{,}778$. Ловушка: $\frac{11}{14}$ кажется больше из-за чисел $11$ и $14$.'
                else '$\frac{5}{6} \approx 0{,}833 > \frac{4}{5} = 0{,}80 > \frac{11}{14} \approx 0{,}786 > \frac{7}{9} \approx 0{,}778$. Falle: $\frac{11}{14}$ wirkt wegen $11$ und $14$ größer.'
              end;
          end case;
      end case;

    -- ========================================================================
    -- 3. v2_neg_zahlen — Negative Numbers, Minus-before-Paren, (-a)^2 vs -a^2
    -- ========================================================================
    elsif topic_kind = 'v2_neg_zahlen' then
      case variant
        when 0 then
          -- Classic (-a)^2 vs -a^2 trap (a >= 3 avoids a^2 = 2a)
          a := ((s * 3 + l + i * 2) % 7) + 3;       -- 3..9
          p_txt := case lg
            when 'en' then 'Evaluate the expression:'
            when 'ru' then 'Вычислите значение выражения:'
            else 'Berechne den Wert des Terms:'
          end;
          if (s + l) % 2 = 0 then
            ans := -(a * a);
            f_txt := format('$-%s^2$', a);
            c_txt := format('$%s$', ans);
            o1 := format('$%s$', a * a);
            o2 := format('$%s$', -(2 * a));
            o3 := format('$%s$', 2 * a);
            e_txt := case lg
              when 'en' then format('Without parentheses the square only applies to $%s$: $-(%s^2) = -%s$. Trap: $%s$ is $(- %s)^2$.', a, a, a * a, a * a, a)
              when 'ru' then format('Без скобок квадрат относится только к $%s$: $-(%s^2) = -%s$. Ловушка: $%s$ — это $(-%s)^2$.', a, a, a * a, a * a, a)
              else format('Ohne Klammer gehört das Quadrat nur zu $%s$: $-(%s^2) = -%s$. Falle: $%s$ wäre $(-%s)^2$.', a, a, a * a, a * a, a)
            end;
          else
            ans := a * a;
            f_txt := format('$(-%s)^2$', a);
            c_txt := format('$%s$', ans);
            o1 := format('$%s$', -(a * a));
            o2 := format('$%s$', -(2 * a));
            o3 := format('$%s$', 2 * a);
            e_txt := case lg
              when 'en' then format('With parentheses the minus is squared too: $(-%s)\cdot(-%s) = %s$. Trap: $-%s$ equals $-%s^2$ without parentheses.', a, a, a * a, a * a, a)
              when 'ru' then format('Со скобками минус тоже возводится в квадрат: $(-%s)\cdot(-%s) = %s$. Ловушка: $-%s$ — это $-%s^2$ без скобок.', a, a, a * a, a * a, a)
              else format('Mit Klammer wird das Minus mitquadriert: $(-%s)\cdot(-%s) = %s$. Falle: $-%s$ wäre $-%s^2$ ohne Klammer.', a, a, a * a, a * a, a)
            end;
          end if;

        when 1 then
          -- Minus before parenthesis: a - (b - c)
          a := ((s * 5 + l + i * 3) % 7) + 4;       -- 4..10
          b := ((s * 3 + l * 2 + i) % 6) + 5;       -- 5..10
          c := ((s * 2 + l + i * 4) % 5) + 2;       -- 2..6
          ans := a - b + c;
          p_txt := case lg
            when 'en' then 'Calculate:'
            when 'ru' then 'Вычислите:'
            else 'Berechne:'
          end;
          f_txt := format('$%s - (%s - %s)$', a, b, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', a - b - c);
          o2 := format('$%s$', a + b - c);
          o3 := format('$%s$', -(a - b + c));
          e_txt := case lg
            when 'en' then format('Removing the minus parenthesis flips both signs: $%s - %s + %s = %s$. Trap: $%s$ forgets to flip $-%s$ to $+%s$.', a, b, c, ans, a - b - c, c, c)
            when 'ru' then format('Минус перед скобками меняет все знаки внутри: $%s - %s + %s = %s$. Ловушка: $%s$ не меняет знак у $-%s$.', a, b, c, ans, a - b - c, c)
            else format('Minus vor der Klammer dreht alle Vorzeichen um: $%s - %s + %s = %s$. Falle: $%s$ vergisst das Umdrehen von $-%s$ zu $+%s$.', a, b, c, ans, a - b - c, c, c)
          end;

        when 2 then
          -- Text: double negative subtraction: -a - (-b)
          q_type := 'text';
          a := ((s * 3 + l + i * 2) % 10) + 4;      -- 4..13
          b := ((s * 5 + l * 2 + i) % 9) + 3;       -- 3..11
          if a = b then b := b + 2; end if;
          ans := -a + b;
          p_txt := case lg
            when 'en' then 'Compute the exact value:'
            when 'ru' then 'Вычислите точное значение:'
            else 'Berechne das genaue Ergebnis:'
          end;
          f_txt := format('$-%s - (-%s)$', a, b);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text);
          e_txt := case lg
            when 'en' then format('$-(-%s) = +%s$, so $-%s + %s = %s$. Traps: $-%s$ subtracts $%s$ instead; $%s$ flips the leading minus too.', b, b, a, b, ans, a + b, b, a + b)
            when 'ru' then format('$-(-%s) = +%s$, поэтому $-%s + %s = %s$. Ловушки: $-%s$ вычитает $%s$; $%s$ теряет первый минус.', b, b, a, b, ans, a + b, b, a + b)
            else format('$-(-%s) = +%s$, also $-%s + %s = %s$. Fallen: $-%s$ subtrahiert $%s$ stattdessen; $%s$ verliert das erste Minus.', b, b, a, b, ans, a + b, b, a + b)
          end;

        when 3 then
          -- Three negative factors: (-a)*(-b)*(-c)
          a := ((s + l + i) % 3) + 2;               -- 2..4
          b := ((s * 3 + l + i * 2) % 3) + 2;       -- 2..4
          c := ((s * 5 + l * 2 + i) % 3) + 2;       -- 2..4
          ans := -(a * b * c);
          p_txt := case lg
            when 'en' then 'Evaluate the product:'
            when 'ru' then 'Найдите произведение:'
            else 'Berechne das Produkt:'
          end;
          f_txt := format('$(-%s) \cdot (-%s) \cdot (-%s)$', a, b, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', a * b * c);
          o2 := format('$%s$', -(a + b + c));
          o3 := format('$%s$', a * b - c);
          e_txt := case lg
            when 'en' then format('First $(-%s)\cdot(-%s) = +%s$, then $%s \cdot (-%s) = %s$. Trap: $%s$ assumes all minus signs cancel (three negatives stay negative!).', a, b, a * b, a * b, c, ans, a * b * c)
            when 'ru' then format('Сначала $(-%s)\cdot(-%s) = +%s$, затем $%s \cdot (-%s) = %s$. Ловушка: $%s$ — три минуса дают минус, а не плюс!', a, b, a * b, a * b, c, ans, a * b * c)
            else format('Erst $(-%s)\cdot(-%s) = +%s$, dann $%s \cdot (-%s) = %s$. Falle: $%s$ — eine ungerade Anzahl (3) Minuszeichen bleibt negativ!', a, b, a * b, a * b, c, ans, a * b * c)
          end;

        when 4 then
          -- number_line: negative arithmetic on [-8, 6] (midpoint -1 avoided)
          q_type := 'number_line';
          p_txt := case lg
            when 'en' then 'Mark the result on the number line:'
            when 'ru' then 'Отметьте результат на числовой прямой:'
            else 'Markiere das Ergebnis auf dem Zahlenstrahl:'
          end;
          case (s + l + i) % 6
            when 0 then
              f_txt := '$-3 - 4$'; c_txt := '-7';
              icfg := jsonb_build_object('min', -8, 'max', 6, 'step', 1, 'targetValue', -7);
              e_txt := case lg
                when 'en' then 'Start at $-3$ and move $4$ units left to $-7$. Trap: $-1$ or $1$ moves the wrong way.'
                when 'ru' then 'От $-3$ двигаемся на $4$ влево и попадаем в $-7$. Ловушка: $-1$ или $1$ идут не в ту сторону.'
                else 'Von $-3$ aus $4$ Schritte nach links ergibt $-7$. Falle: $-1$ oder $1$ gehen in die falsche Richtung.'
              end;
            when 1 then
              f_txt := '$-5 + 8$'; c_txt := '3';
              icfg := jsonb_build_object('min', -8, 'max', 6, 'step', 1, 'targetValue', 3);
              e_txt := case lg
                when 'en' then '$-5 + 8 = 3$ (move $8$ right from $-5$). Trap: $-13$ adds the magnitudes; $-3$ swaps the sign.'
                when 'ru' then '$-5 + 8 = 3$ (на $8$ вправо от $-5$). Ловушка: $-13$ складывает модули; $-3$ путает знак.'
                else '$-5 + 8 = 3$ ($8$ nach rechts von $-5$). Falle: $-13$ addiert die Beträge; $-3$ verwechselt das Vorzeichen.'
              end;
            when 2 then
              f_txt := '$-1 - (-5)$'; c_txt := '4';
              icfg := jsonb_build_object('min', -8, 'max', 6, 'step', 1, 'targetValue', 4);
              e_txt := case lg
                when 'en' then '$-1 - (-5) = -1 + 5 = 4$. Trap: $-6$ treats $-(-5)$ as $-5$.'
                when 'ru' then '$-1 - (-5) = -1 + 5 = 4$. Ловушка: $-6$ считает $-(-5)$ как $-5$.'
                else '$-1 - (-5) = -1 + 5 = 4$. Falle: $-6$ rechnet $-(-5)$ fälschlich als $-5$.'
              end;
            when 3 then
              f_txt := '$2 - 7$'; c_txt := '-5';
              icfg := jsonb_build_object('min', -8, 'max', 6, 'step', 1, 'targetValue', -5);
              e_txt := case lg
                when 'en' then '$2 - 7 = -5$. Trap: reversing subtraction to $7 - 2 = 5$ loses the minus sign.'
                when 'ru' then '$2 - 7 = -5$. Ловушка: переставить в $7 - 2 = 5$ и потерять минус.'
                else '$2 - 7 = -5$. Falle: Vertauschen zu $7 - 2 = 5$ verliert das Minuszeichen.'
              end;
            when 4 then
              f_txt := '$-6 + 2$'; c_txt := '-4';
              icfg := jsonb_build_object('min', -8, 'max', 6, 'step', 1, 'targetValue', -4);
              e_txt := case lg
                when 'en' then 'Start at $-6$, move $2$ right to $-4$. Trap: $-8$ moves left instead of right.'
                when 'ru' then 'От $-6$ на $2$ вправо — это $-4$. Ловушка: $-8$ двигается влево вместо вправо.'
                else 'Von $-6$ zwei nach rechts führt zu $-4$. Falle: $-8$ geht nach links statt nach rechts.'
              end;
            else
              f_txt := '$-2 - (-7)$'; c_txt := '5';
              icfg := jsonb_build_object('min', -8, 'max', 6, 'step', 1, 'targetValue', 5);
              e_txt := case lg
                when 'en' then '$-2 - (-7) = -2 + 7 = 5$. Trap: $-9$ forgets that subtracting a negative adds.'
                when 'ru' then '$-2 - (-7) = -2 + 7 = 5$. Ловушка: $-9$ забывает, что минус на минус даёт плюс.'
                else '$-2 - (-7) = -2 + 7 = 5$. Falle: $-9$ vergisst, dass $-(-7) = +7$ ist.'
              end;
          end case;

        when 5 then
          -- Text: contrast -a^2 + (-b)^2
          q_type := 'text';
          a := ((s * 3 + l + i) % 4) + 2;           -- 2..5
          b := ((s * 5 + l * 2 + i) % 4) + 3;       -- 3..6
          if a = b then b := b + 1; end if;
          ans := -(a * a) + b * b;
          p_txt := case lg
            when 'en' then 'Compute the exact result:'
            when 'ru' then 'Вычислите точное значение:'
            else 'Berechne das genaue Ergebnis:'
          end;
          f_txt := format('$-%s^2 + (-%s)^2$', a, b);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text);
          e_txt := case lg
            when 'en' then format('$-%s^2 = -%s$, while $(-%s)^2 = +%s$, so $-%s + %s = %s$. Trap: $%s$ wrongly squares the first minus.', a, a * a, b, b * b, a * a, b * b, ans, a * a + b * b)
            when 'ru' then format('$-%s^2 = -%s$, а $(-%s)^2 = +%s$, итого $-%s + %s = %s$. Ловушка: $%s$ ошибочно делает первый квадрат положительным.', a, a * a, b, b * b, a * a, b * b, ans, a * a + b * b)
            else format('$-%s^2 = -%s$, aber $(-%s)^2 = +%s$, also $-%s + %s = %s$. Falle: $%s$ quadriert fälschlich das erste Minus mit.', a, a * a, b, b * b, a * a, b * b, ans, a * a + b * b)
          end;

        when 6 then
          -- Ordering negative numbers & absolute value trap
          a := ((s + l + i) % 5) + 2;               -- 2..6
          p_txt := case lg
            when 'en' then 'Which number is the smallest?'
            when 'ru' then 'Какое число наименьшее?'
            else 'Welche Zahl ist am kleinsten?'
          end;
          f_txt := format('$-%s, \quad -%s, \quad -%s, \quad |-%s|$', a + 5, a + 1, a, a + 7);
          c_txt := format('$-%s$', a + 5);
          o1 := format('$-%s$', a);
          o2 := format('$-%s$', a + 1);
          o3 := format('$|-%s|$', a + 7);
          e_txt := case lg
            when 'en' then format('Further left on the number line is smaller: $-%s < -%s < -%s < |-%s| = %s$. Trap: $|-%s|$ is positive, and $-%s$ is larger than $-%s$.', a + 5, a + 1, a, a + 7, a + 7, a + 7, a, a + 5)
            when 'ru' then format('Левее на числовой прямой — меньше: $-%s < -%s < -%s < |-%s| = %s$. Ловушка: $|-%s|$ положительно, а $-%s > -%s$.', a + 5, a + 1, a, a + 7, a + 7, a + 7, a, a + 5)
            else format('Weiter links auf dem Zahlenstrahl ist kleiner: $-%s < -%s < -%s < |-%s| = %s$. Falle: $|-%s|$ ist positiv, und $-%s$ ist größer als $-%s$.', a + 5, a + 1, a, a + 7, a + 7, a + 7, a, a + 5)
          end;

        else
          -- match_pairs: plain text sign traps
          q_type := 'match_pairs';
          p_txt := case lg
            when 'en' then 'Match each expression with its correct result.'
            when 'ru' then 'Сопоставьте каждое выражение с правильным ответом.'
            else 'Ordne jeden Term dem richtigen Ergebnis zu.'
          end;
          if (s + l) % 2 = 0 then
            f_txt := '$(-a)^2 \ne -a^2$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', '(-4)²', 'right', '16'),
                jsonb_build_object('left', '-4²', 'right', '-16'),
                jsonb_build_object('left', '-3 - (-5)', 'right', '2'),
                jsonb_build_object('left', '-3 - 5', 'right', '-8')
              )
            );
            e_txt := case lg
              when 'en' then 'Parentheses include the minus in the square: $(-4)^2 = 16$ vs $-4^2 = -16$. Also $-3 - (-5) = -3 + 5 = 2$.'
              when 'ru' then 'Скобки включают минус в квадрат: $(-4)^2 = 16$ против $-4^2 = -16$. Также $-3 - (-5) = -3 + 5 = 2$.'
              else 'Mit Klammer wird das Minus mitquadriert: $(-4)^2 = 16$ vs. $-4^2 = -16$. Außerdem gilt $-3 - (-5) = -3 + 5 = 2$.'
            end;
          else
            f_txt := '$-(-a) = +a$';
            icfg := jsonb_build_object(
              'pairs', jsonb_build_array(
                jsonb_build_object('left', '(-5)²', 'right', '25'),
                jsonb_build_object('left', '-5²', 'right', '-25'),
                jsonb_build_object('left', '-2 - (-6)', 'right', '4'),
                jsonb_build_object('left', '(-2) · (-3) · (-1)', 'right', '-6')
              )
            );
            e_txt := case lg
              when 'en' then 'Three negative factors stay negative ($-6$), $(-5)^2 = 25$ vs $-5^2 = -25$, and $-2 - (-6) = 4$.'
              when 'ru' then 'Три отрицательных множителя дают минус ($-6$), $(-5)^2 = 25$ против $-5^2 = -25$, и $-2 - (-6) = 4$.'
              else 'Drei negative Faktoren bleiben negativ ($-6$), $(-5)^2 = 25$ vs. $-5^2 = -25$, und $-2 - (-6) = 4$.'
            end;
          end if;
          c_txt := 'all_matched';
      end case;

    -- ========================================================================
    -- 4. v2_prozent_zuordnung — % Base-Value Trap, Proportion, Area Units
    -- ========================================================================
    elsif topic_kind = 'v2_prozent_zuordnung' then
      case variant
        when 0 then
          -- Classic +p% then -p% base-value trap
          pct1 := case (s + l + i) % 4 when 0 then 10 when 1 then 20 when 2 then 30 else 50 end;
          base_val := case (s * 2 + l + i) % 2 when 0 then 100 else 200 end;
          ans := base_val - (base_val * pct1 * pct1) / 10000;
          p_txt := case lg
            when 'en' then format('A price of %s € increases by %s%% and then drops by %s%%. What is the final price?', base_val, pct1, pct1)
            when 'ru' then format('Цена %s € сначала выросла на %s%%, а затем снизилась на %s%%. Какова итоговая цена?', base_val, pct1, pct1)
            else format('Ein Preis von %s € steigt um %s%% und sinkt danach um %s%%. Wie hoch ist der Endpreis?', base_val, pct1, pct1)
          end;
          f_txt := format('$%s\,\text{€} \;\xrightarrow{+%s\%%}\; \square \;\xrightarrow{-%s\%%}\; ?$', base_val, pct1, pct1);
          c_txt := format('$%s\,\text{€}$', ans);
          o1 := format('$%s\,\text{€}$', base_val);
          o2 := format('$%s\,\text{€}$', base_val + (base_val * pct1 * pct1) / 10000);
          o3 := format('$%s\,\text{€}$', base_val - (base_val * pct1) / 100);
          e_txt := case lg
            when 'en' then format('$%s \cdot %s = %s$, then $%s \cdot %s = %s\,\text{€}$. Trap: %s € ignores that the %s%% drop applies to the higher price!', base_val, rtrim(rtrim(round((100 + pct1)::numeric / 100, 2)::text, '0'), '.'), (base_val * (100 + pct1)) / 100, (base_val * (100 + pct1)) / 100, rtrim(rtrim(round((100 - pct1)::numeric / 100, 2)::text, '0'), '.'), ans, base_val, pct1)
            when 'ru' then format('$%s \cdot %s = %s$, затем $%s \cdot %s = %s\,\text{€}$. Ловушка: %s € забывает, что снижение на %s%% берётся уже от новой цены!', base_val, rtrim(rtrim(round((100 + pct1)::numeric / 100, 2)::text, '0'), '.'), (base_val * (100 + pct1)) / 100, (base_val * (100 + pct1)) / 100, rtrim(rtrim(round((100 - pct1)::numeric / 100, 2)::text, '0'), '.'), ans, base_val, pct1)
            else format('$%s \cdot %s = %s$, dann $%s \cdot %s = %s\,\text{€}$. Falle: %s € übersieht, dass die %s%% Senkung vom höheren Preis berechnet wird!', base_val, rtrim(rtrim(round((100 + pct1)::numeric / 100, 2)::text, '0'), '.'), (base_val * (100 + pct1)) / 100, (base_val * (100 + pct1)) / 100, rtrim(rtrim(round((100 - pct1)::numeric / 100, 2)::text, '0'), '.'), ans, base_val, pct1)
          end;

        when 1 then
          -- Reversing a percentage increase (original value before +p%)
          case (s + l * 2 + i) % 6
            when 0 then a := 80; pct1 := 25; b := 100; d := 75;
            when 1 then a := 50; pct1 := 20; b := 60; d := 48;
            when 2 then a := 100; pct1 := 20; b := 120; d := 96;
            when 3 then a := 40; pct1 := 50; b := 60; d := 30;
            when 4 then a := 200; pct1 := 10; b := 220; d := 198;
            else a := 80; pct1 := 50; b := 120; d := 60;
          end case;
          p_txt := case lg
            when 'en' then format('After a %s%% increase, an item costs %s €. What was its original price?', pct1, b)
            when 'ru' then format('После повышения на %s%% товар стоит %s €. Сколько он стоил раньше?', pct1, b)
            else format('Nach einer Preiserhöhung um %s%% kostet ein Artikel %s €. Was kostete er vorher?', pct1, b)
          end;
          f_txt := format('$G \cdot %s = %s\,\text{€}$', rtrim(rtrim(round((100 + pct1)::numeric / 100, 2)::text, '0'), '.'), b);
          c_txt := format('$%s\,\text{€}$', a);
          o1 := format('$%s\,\text{€}$', d);
          o2 := format('$%s\,\text{€}$', b - pct1);
          o3 := format('$%s\,\text{€}$', (b * (100 + pct1)) / 100);
          e_txt := case lg
            when 'en' then format('Divide by the growth factor: $%s : %s = %s\,\text{€}$. Trap: %s € wrongly subtracts %s%% from the new price.', b, rtrim(rtrim(round((100 + pct1)::numeric / 100, 2)::text, '0'), '.'), a, d, pct1)
            when 'ru' then format('Делим на коэффициент роста: $%s : %s = %s\,\text{€}$. Ловушка: %s € ошибочно вычитает %s%% из новой цены.', b, rtrim(rtrim(round((100 + pct1)::numeric / 100, 2)::text, '0'), '.'), a, d, pct1)
            else format('Durch den Wachstumsfaktor teilen: $%s : %s = %s\,\text{€}$. Falle: %s € zieht fälschlich %s%% vom neuen Preis ab.', b, rtrim(rtrim(round((100 + pct1)::numeric / 100, 2)::text, '0'), '.'), a, d, pct1)
          end;

        when 2 then
          -- Inverse proportion trap (more workers -> fewer days, NOT more!)
          case (s + l + i) % 4
            when 0 then
              p_txt := case lg
                when 'en' then '3 workers finish a job in 8 days. At the same rate, how many days do 6 workers need?'
                when 'ru' then '3 рабочих выполняют работу за 8 дней. За сколько дней с тем же темпом справятся 6 рабочих?'
                else '3 Arbeiter erledigen eine Aufgabe in 8 Tagen. Wie viele Tage brauchen 6 Arbeiter?'
              end;
              f_txt := '$3 \cdot 8 = 6 \cdot x$';
              c_txt := '4'; o1 := '16'; o2 := '5'; o3 := '11';
              e_txt := case lg
                when 'en' then 'Inverse proportion (double workers = half time): $x = 24 : 6 = 4$ days. Trap: $16$ assumes direct proportion.'
                when 'ru' then 'Обратная пропорциональность (вдвое больше людей = вдвое быстрее): $x = 24 : 6 = 4$ дня. Ловушка: $16$ считает пропорцию прямой.'
                else 'Antiproportional (doppelt so viele = halbe Zeit): $x = 24 : 6 = 4$ Tage. Falle: $16$ rechnet fälschlich proportional.'
              end;
            when 1 then
              p_txt := case lg
                when 'en' then '4 identical pumps empty a pool in 6 hours. How many hours do 3 pumps need?'
                when 'ru' then '4 одинаковых насоса осушают бассейн за 6 часов. За сколько часов справятся 3 насоса?'
                else '4 gleiche Pumpen leeren ein Becken in 6 Stunden. Wie lange brauchen 3 Pumpen?'
              end;
              f_txt := '$4 \cdot 6 = 3 \cdot x$';
              c_txt := '8'; o1 := '4.5'; o2 := '5'; o3 := '7';
              e_txt := case lg
                when 'en' then 'Inverse proportion (constant product $4 \cdot 6 = 24$): $x = 24 : 3 = 8$ h. Trap: $4.5$ assumes direct proportion; $7$ adds $1$ hour.'
                when 'ru' then 'Обратная пропорция ($4 \cdot 6 = 24$): $x = 24 : 3 = 8$ ч. Ловушка: $4{,}5$ — прямая пропорция; $7$ просто прибавляет $1$ час.'
                else 'Antiproportional ($4 \cdot 6 = 24$): $x = 24 : 3 = 8$ h. Falle: $4{,}5$ rechnet proportional; $7$ addiert nur $1$ Stunde.'
              end;
            when 2 then
              p_txt := case lg
                when 'en' then '2 painters paint a hall in 12 days. How many days do 6 painters need?'
                when 'ru' then '2 маляра красят зал за 12 дней. За сколько дней его покрасят 6 маляров?'
                else '2 Maler streichen eine Halle in 12 Tagen. Wie viele Tage brauchen 6 Maler?'
              end;
              f_txt := '$2 \cdot 12 = 6 \cdot x$';
              c_txt := '4'; o1 := '36'; o2 := '8'; o3 := '6';
              e_txt := case lg
                when 'en' then 'Inverse proportion (triple painters = one-third time): $x = 24 : 6 = 4$ days. Trap: $36$ multiplies by $3$ instead of dividing.'
                when 'ru' then 'Обратная пропорция (втрое больше маляров = втрое меньше дней): $x = 24 : 6 = 4$ дня. Ловушка: $36$ умножает на $3$.'
                else 'Antiproportional (dreimal so viele = ein Drittel Zeit): $x = 24 : 6 = 4$ Tage. Falle: $36$ multipliziert mit $3$ statt zu teilen.'
              end;
            else
              p_txt := case lg
                when 'en' then '5 machines produce a batch in 12 hours. How many hours do 4 machines need?'
                when 'ru' then '5 станков изготавливают партию за 12 часов. За сколько часов справятся 4 станка?'
                else '5 Maschinen fertigen einen Auftrag in 12 Stunden. Wie lange brauchen 4 Maschinen?'
              end;
              f_txt := '$5 \cdot 12 = 4 \cdot x$';
              c_txt := '15'; o1 := '9.6'; o2 := '11'; o3 := '13';
              e_txt := case lg
                when 'en' then 'Inverse proportion ($5 \cdot 12 = 60$): $x = 60 : 4 = 15$ h. Trap: $9.6$ uses direct proportion; $13$ just adds $1$.'
                when 'ru' then 'Обратная пропорция ($5 \cdot 12 = 60$): $x = 60 : 4 = 15$ ч. Ловушка: $9{,}6$ — прямая пропорция; $13$ просто прибавляет $1$.'
                else 'Antiproportional ($5 \cdot 12 = 60$): $x = 60 : 4 = 15$ h. Falle: $9{,}6$ rechnet proportional; $13$ addiert nur $1$.'
              end;
          end case;

        when 3 then
          -- Area unit conversion trap: 1 m^2 = 10,000 cm^2 (NOT 100!)
          k := ((s + l + i) % 4) + 2;               -- 2..5
          p_txt := case lg
            when 'en' then format('Convert %s m² into cm²:', k)
            when 'ru' then format('Переведите %s м² в см²:', k)
            else format('Rechne %s m² in cm² um:', k)
          end;
          f_txt := format('$%s\,\text{m}^2 = \;?\,\text{cm}^2$', k);
          c_txt := format('$%s\,\text{cm}^2$', k * 10000);
          o1 := format('$%s\,\text{cm}^2$', k * 100);
          o2 := format('$%s\,\text{cm}^2$', k * 1000);
          o3 := format('$%s\,\text{cm}^2$', k * 1000000);
          e_txt := case lg
            when 'en' then format('$1\,\text{m} = 100\,\text{cm}$, so $1\,\text{m}^2 = 100^2 = 10000\,\text{cm}^2 \Rightarrow %s\,\text{cm}^2$. Trap: %s cm² forgets to square $100$.', k * 10000, k * 100)
            when 'ru' then format('$1\,\text{м} = 100\,\text{см}$, значит $1\,\text{м}^2 = 100^2 = 10000\,\text{см}^2 \Rightarrow %s\,\text{см}^2$. Ловушка: %s см² забывает возвести $100$ в квадрат.', k * 10000, k * 100)
            else format('$1\,\text{m} = 100\,\text{cm}$, also $1\,\text{m}^2 = 100^2 = 10000\,\text{cm}^2 \Rightarrow %s\,\text{cm}^2$. Falle: %s cm² quadriert $100$ nicht.', k * 10000, k * 100)
          end;

        when 4 then
          -- Text: combined area unit trap (m^2 + dm^2 -> dm^2)
          q_type := 'text';
          a := ((s + l + i) % 4) + 2;               -- 2..5
          b := (((s * 3 + l + i * 2) % 5) + 1) * 10; -- 10..50
          ans := a * 100 + b;
          p_txt := case lg
            when 'en' then 'Convert and add (enter the number in dm²):'
            when 'ru' then 'Переведите и сложите (введите число в дм²):'
            else 'Rechne um und addiere (gib die Zahl in dm² ein):'
          end;
          f_txt := format('$%s\,\text{m}^2 + %s\,\text{dm}^2 = \;?\,\text{dm}^2$', a, b);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text, format('%s dm²', ans), format('%sdm²', ans), format('%s дм²', ans));
          e_txt := case lg
            when 'en' then format('$1\,\text{m}^2 = 100\,\text{dm}^2$ (not $10$!). So $%s + %s = %s\,\text{dm}^2$. Trap: %s uses length factor $10$.', a * 100, b, ans, a * 10 + b)
            when 'ru' then format('$1\,\text{м}^2 = 100\,\text{дм}^2$ (не $10$!). Итого $%s + %s = %s\,\text{дм}^2$. Ловушка: %s берёт линейный множитель $10$.', a * 100, b, ans, a * 10 + b)
            else format('$1\,\text{m}^2 = 100\,\text{dm}^2$ (nicht $10$!). Also $%s + %s = %s\,\text{dm}^2$. Falle: %s nutzt fälschlich den Längenfaktor $10$.', a * 100, b, ans, a * 10 + b)
          end;

        when 5 then
          -- Direct vs Inverse proportion tableData trap
          if (s + l) % 2 = 0 then
            tbl := jsonb_build_object(
              'x', jsonb_build_array(1, 2, 3, 4, 6),
              'fx', jsonb_build_array(24, 12, 8, 6, '?')
            );
            p_txt := case lg
              when 'en' then 'Find the missing value in the table:'
              when 'ru' then 'Найдите пропущенное значение в таблице:'
              else 'Bestimme den fehlenden Wert in der Tabelle:'
            end;
            f_txt := '$x \cdot y = \text{const}$';
            c_txt := '$4$'; o1 := '$3$'; o2 := '$2$'; o3 := '$36$';
            e_txt := case lg
              when 'en' then 'Each pair has product $24$ (inverse proportion): $6 \cdot y = 24 \Rightarrow y = 4$. Trap: $3$ steps down by $1$ instead of dividing; $36$ assumes direct.'
              when 'ru' then 'Произведение каждой пары равно $24$ (обратная пропорция): $6 \cdot y = 24 \Rightarrow y = 4$. Ловушка: $3$ вычитает; $36$ считает прямой.'
              else 'Das Produkt ist immer $24$ (antiproportional): $6 \cdot y = 24 \Rightarrow y = 4$. Falle: $3$ zählt nur abwärts; $36$ rechnet proportional.'
            end;
          else
            tbl := jsonb_build_object(
              'x', jsonb_build_array(2, 4, 5, 8),
              'fx', jsonb_build_array(10, 20, 25, '?')
            );
            p_txt := case lg
              when 'en' then 'Find the missing value in the table:'
              when 'ru' then 'Найдите пропущенное значение в таблице:'
              else 'Bestimme den fehlenden Wert in der Tabelle:'
            end;
            f_txt := '$\frac{y}{x} = \text{const}$';
            c_txt := '$40$'; o1 := '$28$'; o2 := '$35$'; o3 := '$16$';
            e_txt := case lg
              when 'en' then 'Constant ratio $y/x = 5$ (direct proportion): $8 \cdot 5 = 40$. Trap: $28$ only adds $3$ instead of multiplying by $5$.'
              when 'ru' then 'Постоянное отношение $y/x = 5$ (прямая пропорция): $8 \cdot 5 = 40$. Ловушка: $28$ просто прибавляет $3$.'
              else 'Konstanter Quotient $y/x = 5$ (proportional): $8 \cdot 5 = 40$. Falle: $28$ addiert nur $3$ statt mit $5$ zu multiplizieren.'
            end;
          end if;

        when 6 then
          -- Text: two successive discounts trap (cannot just add percentages!)
          q_type := 'text';
          case (s + l + i) % 6
            when 0 then base_val := 100; pct1 := 20; pct2 := 20; ans := 64;
            when 1 then base_val := 100; pct1 := 10; pct2 := 20; ans := 72;
            when 2 then base_val := 200; pct1 := 20; pct2 := 10; ans := 144;
            when 3 then base_val := 100; pct1 := 50; pct2 := 20; ans := 40;
            when 4 then base_val := 200; pct1 := 10; pct2 := 10; ans := 162;
            else base_val := 100; pct1 := 30; pct2 := 10; ans := 63;
          end case;
          p_txt := case lg
            when 'en' then format('A %s € jacket is reduced by %s%%, then by another %s%%. What is the final price (in €)?', base_val, pct1, pct2)
            when 'ru' then format('Куртку за %s € сначала уценили на %s%%, потом ещё на %s%%. Какова итоговая цена (в €)?', base_val, pct1, pct2)
            else format('Eine Jacke für %s € wird um %s%% und dann noch einmal um %s%% reduziert. Endpreis (in €)?', base_val, pct1, pct2)
          end;
          f_txt := format('$%s \cdot %s \cdot %s$', base_val, rtrim(rtrim(round((100 - pct1)::numeric / 100, 2)::text, '0'), '.'), rtrim(rtrim(round((100 - pct2)::numeric / 100, 2)::text, '0'), '.'));
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text, format('%s €', ans), format('%s€', ans));
          e_txt := case lg
            when 'en' then format('Apply sequentially: $%s \cdot %s \cdot %s = %s\,\text{€}$. Trap: %s € wrongly adds the discounts to $-%s%%$.', base_val, rtrim(rtrim(round((100 - pct1)::numeric / 100, 2)::text, '0'), '.'), rtrim(rtrim(round((100 - pct2)::numeric / 100, 2)::text, '0'), '.'), ans, (base_val * (100 - pct1 - pct2)) / 100, pct1 + pct2)
            when 'ru' then format('Считаем последовательно: $%s \cdot %s \cdot %s = %s\,\text{€}$. Ловушка: %s € ошибочно складывает скидки в $-%s%%$.', base_val, rtrim(rtrim(round((100 - pct1)::numeric / 100, 2)::text, '0'), '.'), rtrim(rtrim(round((100 - pct2)::numeric / 100, 2)::text, '0'), '.'), ans, (base_val * (100 - pct1 - pct2)) / 100, pct1 + pct2)
            else format('Nacheinander rechnen: $%s \cdot %s \cdot %s = %s\,\text{€}$. Falle: %s € addiert fälschlich die Rabatte zu $-%s%%$.', base_val, rtrim(rtrim(round((100 - pct1)::numeric / 100, 2)::text, '0'), '.'), rtrim(rtrim(round((100 - pct2)::numeric / 100, 2)::text, '0'), '.'), ans, (base_val * (100 - pct1 - pct2)) / 100, pct1 + pct2)
          end;

        else
          -- Area scaling trap: multiplying side length of square by k multiplies area by k^2!
          k := ((s + l + i) % 3) + 2;               -- 2, 3, 4
          p_txt := case lg
            when 'en' then format('Every side length of a square is multiplied by %s. By what factor does its area grow?', k)
            when 'ru' then format('Сторону квадрата увеличили в %s раза. Во сколько раз увеличилась его площадь?', k)
            else format('Die Seitenlänge eines Quadrats wird %s. Mit welchem Faktor vergrößert sich der Flächeninhalt?', case k when 2 then 'verdoppelt' when 3 then 'verdreifacht' else 'vervierfacht' end)
          end;
          f_txt := format('$A_{\text{new}} = (%s \cdot a)^2$', k);
          c_txt := format('$%s\times$', k * k);
          o1 := format('$%s\times$', k);
          o2 := format('$%s\times$', k * k * k);
          o3 := case when k = 2 then '$1\times$' else format('$%s\times$', 2 * k) end;
          e_txt := case lg
            when 'en' then format('$(%sa)^2 = %sa^2$: area scales by $%s^2 = %s$. Traps: $%s\times$ treats area like length; $%s\times$ confuses it with volume.', k, k * k, k, k * k, k, k * k * k)
            when 'ru' then format('$(%sa)^2 = %sa^2$: площадь растёт в $%s^2 = %s$ раз. Ловушки: $%s\times$ путает площадь с длиной; $%s\times$ — с объёмом.', k, k * k, k, k * k, k, k * k * k)
            else format('$(%sa)^2 = %sa^2$: die Fläche wächst um $%s^2 = %s$. Fallen: $%s\times$ verwechselt Fläche mit Länge; $%s\times$ mit Volumen.', k, k * k, k, k * k, k, k * k * k)
          end;
      end case;

    -- ========================================================================
    -- 5. v2_geo_winkel_flaechen — Perimeter vs Area, 1/2 gh, Angles, Slider
    -- ========================================================================
    elsif topic_kind = 'v2_geo_winkel_flaechen' then
      case variant
        when 0 then
          -- Triangle area 1/2 * g * h (forgetting 1/2 & slant-side trap!)
          g := (((s + l + i) % 4) + 3) * 2;         -- 6, 8, 10, 12
          h := ((s * 3 + l + i * 2) % 4) + 4;       -- 4, 5, 6, 7
          d := h + 2;                               -- slant side s > h
          ans := (g * h) / 2;
          p_txt := case lg
            when 'en' then format('A triangle has base %s cm, slant side %s cm, and height %s cm perpendicular to the base. What is its area?', g, d, h)
            when 'ru' then format('У треугольника основание %s см, боковая сторона %s см и высота %s см к основанию. Найдите площадь.', g, d, h)
            else format('Ein Dreieck hat Grundseite %s cm, Seitenlänge %s cm und die zugehörige Höhe %s cm. Wie groß ist der Flächeninhalt?', g, d, h)
          end;
          f_txt := format('$g = %s\,\text{cm}, \quad h = %s\,\text{cm}, \quad s = %s\,\text{cm}$', g, h, d);
          c_txt := format('$%s\,\text{cm}^2$', ans);
          o1 := format('$%s\,\text{cm}^2$', g * h);
          o2 := format('$%s\,\text{cm}^2$', (g * d) / 2);
          o3 := format('$%s\,\text{cm}^2$', g + h + d);
          e_txt := case lg
            when 'en' then format('$A = \frac{1}{2}\cdot %s \cdot %s = %s\,\text{cm}^2$. Traps: %s cm² forgets $\frac{1}{2}$; %s cm² uses the slant side instead of the height.', g, h, ans, g * h, (g * d) / 2)
            when 'ru' then format('$S = \frac{1}{2}\cdot %s \cdot %s = %s\,\text{см}^2$. Ловушки: %s см² забывает $\frac{1}{2}$; %s см² берёт боковую сторону вместо высоты.', g, h, ans, g * h, (g * d) / 2)
            else format('$A = \frac{1}{2}\cdot %s \cdot %s = %s\,\text{cm}^2$. Fallen: %s cm² vergisst $\frac{1}{2}$; %s cm² nutzt die Seitenlänge statt der Höhe.', g, h, ans, g * h, (g * d) / 2)
          end;

        when 1 then
          -- angle_slider: supplementary angles (sum 180 deg)
          q_type := 'angle_slider';
          a := case (s + l + i) % 8
            when 0 then 35 when 1 then 42 when 2 then 48 when 3 then 55
            when 4 then 65 when 5 then 72 when 6 then 110 else 130
          end;
          ans := 180 - a;
          p_txt := case lg
            when 'en' then format('Two supplementary angles lie on a straight line. One measures %s°. Set the other angle.', a)
            when 'ru' then format('Два смежных угла образуют прямую. Один равен %s°. Установите второй угол.', a)
            else format('Zwei Nebenwinkel liegen an einer Geraden. Einer misst %s°. Stelle den anderen Winkel ein.', a)
          end;
          f_txt := format('$%s^\circ + \beta = 180^\circ$', a);
          c_txt := format('%s°', ans);
          icfg := jsonb_build_object('targetAngle', ans, 'givenAngle', a, 'angleMode', 'supplementary');
          e_txt := case lg
            when 'en' then format('Supplementary angles sum to $180^\circ$: $\beta = 180^\circ - %s^\circ = %s^\circ$ (not $90^\circ - %s^\circ$!).', a, ans, a)
            when 'ru' then format('Сумма смежных углов равна $180^\circ$: $\beta = 180^\circ - %s^\circ = %s^\circ$ (не $90^\circ - %s^\circ$!).', a, ans, a)
            else format('Nebenwinkel ergeben zusammen $180^\circ$: $\beta = 180^\circ - %s^\circ = %s^\circ$ (nicht $90^\circ - %s^\circ$!).', a, ans, a)
          end;

        when 2 then
          -- Perimeter vs Area confusion (rectangle; a in 7..11, b in 4..7 avoids 2(a+b)=ab)
          a := ((s * 3 + l + i) % 5) + 7;           -- 7..11
          b := ((s * 5 + l + i * 2) % 4) + 4;       -- 4..7
          if (s + l) % 2 = 0 then
            ans := 2 * (a + b);
            p_txt := case lg
              when 'en' then format('What is the perimeter of a rectangle with sides %s cm and %s cm?', a, b)
              when 'ru' then format('Чему равен периметр прямоугольника со сторонами %s см и %s см?', a, b)
              else format('Wie groß ist der Umfang eines Rechtecks mit den Seiten %s cm und %s cm?', a, b)
            end;
            f_txt := format('$a = %s\,\text{cm}, \quad b = %s\,\text{cm}$', a, b);
            c_txt := format('$%s\,\text{cm}$', ans);
            o1 := format('$%s\,\text{cm}$', a * b);
            o2 := format('$%s\,\text{cm}$', a + b);
            o3 := format('$%s\,\text{cm}$', 2 * a + b);
            e_txt := case lg
              when 'en' then format('Perimeter $U = 2(%s + %s) = %s\,\text{cm}$. Traps: %s is the area; %s only adds two sides.', a, b, ans, a * b, a + b)
              when 'ru' then format('Периметр $P = 2(%s + %s) = %s\,\text{см}$. Ловушки: %s — это площадь; %s — только полупериметр.', a, b, ans, a * b, a + b)
              else format('Umfang $U = 2(%s + %s) = %s\,\text{cm}$. Fallen: %s ist der Flächeninhalt; %s addiert nur zwei Seiten.', a, b, ans, a * b, a + b)
            end;
          else
            ans := a * b;
            p_txt := case lg
              when 'en' then format('What is the area of a rectangle with sides %s cm and %s cm?', a, b)
              when 'ru' then format('Чему равна площадь прямоугольника со сторонами %s см и %s см?', a, b)
              else format('Wie groß ist der Flächeninhalt eines Rechtecks mit den Seiten %s cm und %s cm?', a, b)
            end;
            f_txt := format('$a = %s\,\text{cm}, \quad b = %s\,\text{cm}$', a, b);
            c_txt := format('$%s\,\text{cm}^2$', ans);
            o1 := format('$%s\,\text{cm}^2$', 2 * (a + b));
            o2 := format('$%s\,\text{cm}^2$', a + b);
            o3 := format('$%s\,\text{cm}^2$', 2 * a * b);
            e_txt := case lg
              when 'en' then format('Area $A = %s \cdot %s = %s\,\text{cm}^2$. Trap: %s is the perimeter ($2(a+b)$).', a, b, ans, 2 * (a + b))
              when 'ru' then format('Площадь $S = %s \cdot %s = %s\,\text{см}^2$. Ловушка: %s — это периметр ($2(a+b)$).', a, b, ans, 2 * (a + b))
              else format('Flächeninhalt $A = %s \cdot %s = %s\,\text{cm}^2$. Falle: %s ist der Umfang ($2(a+b)$).', a, b, ans, 2 * (a + b))
            end;
          end if;

        when 3 then
          -- angle_slider: complementary angles (sum 90 deg)
          q_type := 'angle_slider';
          a := case (s + l * 2 + i) % 8
            when 0 then 20 when 1 then 25 when 2 then 38 when 3 then 42
            when 4 then 50 when 5 then 55 when 6 then 62 else 68
          end;
          ans := 90 - a;
          p_txt := case lg
            when 'en' then format('Two complementary angles form a right angle. One measures %s°. Set the other angle.', a)
            when 'ru' then format('Два угла в сумме образуют прямой угол. Один равен %s°. Установите второй угол.', a)
            else format('Zwei Winkel ergänzen sich zu einem rechten Winkel. Einer misst %s°. Stelle den anderen Winkel ein.', a)
          end;
          f_txt := format('$%s^\circ + \beta = 90^\circ$', a);
          c_txt := format('%s°', ans);
          icfg := jsonb_build_object('targetAngle', ans, 'givenAngle', a, 'angleMode', 'complementary');
          e_txt := case lg
            when 'en' then format('A right angle is $90^\circ$: $\beta = 90^\circ - %s^\circ = %s^\circ$. Trap: subtracting from $180^\circ$ gives the supplementary angle.', a, ans)
            when 'ru' then format('Прямой угол равен $90^\circ$: $\beta = 90^\circ - %s^\circ = %s^\circ$. Ловушка: вычитание из $180^\circ$ даёт смежный угол.', a, ans)
            else format('Ein rechter Winkel misst $90^\circ$: $\beta = 90^\circ - %s^\circ = %s^\circ$. Falle: $180^\circ - %s^\circ$ wäre der Nebenwinkel.', a, ans, a)
          end;

        when 4 then
          -- Text: missing triangle interior angle
          q_type := 'text';
          a := ((s * 3 + l + i * 2) % 5) * 5 + 35;  -- 35..55
          b := ((s * 5 + l * 2 + i) % 5) * 5 + 50;  -- 50..70
          ans := 180 - a - b;
          p_txt := case lg
            when 'en' then format('A triangle has angles %s° and %s°. Enter the third angle (in °):', a, b)
            when 'ru' then format('В треугольнике два угла равны %s° и %s°. Введите третий угол (в °):', a, b)
            else format('Ein Dreieck hat die Winkel %s° und %s°. Gib den dritten Winkel ein (in °):', a, b)
          end;
          f_txt := format('$%s^\circ + %s^\circ + \gamma = 180^\circ$', a, b);
          c_txt := ans::text;
          acc := jsonb_build_array(ans::text, format('%s°', ans), format('%s °', ans));
          e_txt := case lg
            when 'en' then format('Interior angles of a triangle sum to $180^\circ$: $\gamma = 180^\circ - (%s^\circ + %s^\circ) = %s^\circ$. Trap: using $360^\circ$ (quadrilateral sum!) gives %s°.', a, b, ans, 360 - a - b)
            when 'ru' then format('Сумма углов треугольника равна $180^\circ$: $\gamma = 180^\circ - (%s^\circ + %s^\circ) = %s^\circ$. Ловушка: $360^\circ$ — это сумма углов четырёхугольника!', a, b, ans)
            else format('Winkelsumme im Dreieck ist $180^\circ$: $\gamma = 180^\circ - (%s^\circ + %s^\circ) = %s^\circ$. Falle: $360^\circ$ gilt nur fürs Viereck (%s°).', a, b, ans, 360 - a - b)
          end;

        when 5 then
          -- angle_slider: triangle interior angle (angleMode: 'triangle')
          q_type := 'angle_slider';
          case (s + l + i) % 6
            when 0 then a := 45; b := 55; ans := 80;
            when 1 then a := 35; b := 70; ans := 75;
            when 2 then a := 50; b := 85; ans := 45;
            when 3 then a := 40; b := 65; ans := 75;
            when 4 then a := 65; b := 70; ans := 45;
            else a := 30; b := 40; ans := 110;
          end case;
          p_txt := case lg
            when 'en' then format('In a triangle, α = %s° and β = %s°. Set the third angle γ.', a, b)
            when 'ru' then format('В треугольнике α = %s° и β = %s°. Установите третий угол γ.', a, b)
            else format('Im Dreieck gilt α = %s° und β = %s°. Stelle den dritten Winkel γ ein.', a, b)
          end;
          f_txt := format('$%s^\circ + %s^\circ + \gamma = 180^\circ$', a, b);
          c_txt := format('%s°', ans);
          icfg := jsonb_build_object('targetAngle', ans, 'givenAngle', a, 'angleMode', 'triangle');
          e_txt := case lg
            when 'en' then format('$\gamma = 180^\circ - %s^\circ - %s^\circ = %s^\circ$. Trap: subtracting only one angle leaves $%s^\circ$.', a, b, ans, 180 - a)
            when 'ru' then format('$\gamma = 180^\circ - %s^\circ - %s^\circ = %s^\circ$. Ловушка: вычесть только один угол даёт $%s^\circ$.', a, b, ans, 180 - a)
            else format('$\gamma = 180^\circ - %s^\circ - %s^\circ = %s^\circ$. Falle: Nur einen Winkel abzuziehen ergäbe $%s^\circ$.', a, b, ans, 180 - a)
          end;

        when 6 then
          -- Parallelogram area trap: g * h (NOT g * s and NOT 1/2 * g * h!)
          g := (((s + l + i) % 4) + 3) * 2;         -- 6, 8, 10, 12
          h := ((s * 3 + l + i * 2) % 4) + 3;       -- 3, 4, 5, 6
          d := h + 3;                               -- slant side s > h
          ans := g * h;
          p_txt := case lg
            when 'en' then format('A parallelogram has base %s cm, slant side %s cm, and height %s cm. What is its area?', g, d, h)
            when 'ru' then format('У параллелограмма основание %s см, боковая сторона %s см и высота %s см. Найдите площадь.', g, d, h)
            else format('Ein Parallelogramm hat Grundseite %s cm, schräge Seite %s cm und Höhe %s cm. Wie groß ist der Flächeninhalt?', g, d, h)
          end;
          f_txt := format('$g = %s\,\text{cm}, \quad h = %s\,\text{cm}, \quad s = %s\,\text{cm}$', g, h, d);
          c_txt := format('$%s\,\text{cm}^2$', ans);
          o1 := format('$%s\,\text{cm}^2$', g * d);
          o2 := format('$%s\,\text{cm}^2$', (g * h) / 2);
          o3 := format('$%s\,\text{cm}^2$', 2 * (g + d));
          e_txt := case lg
            when 'en' then format('$A = g \cdot h = %s \cdot %s = %s\,\text{cm}^2$. Traps: %s cm² uses the slant side; %s cm² uses the triangle formula $\frac{1}{2}gh$.', g, h, ans, g * d, (g * h) / 2)
            when 'ru' then format('$S = g \cdot h = %s \cdot %s = %s\,\text{см}^2$. Ловушки: %s см² умножает на боковую сторону; %s см² берёт формулу треугольника $\frac{1}{2}gh$.', g, h, ans, g * d, (g * h) / 2)
            else format('$A = g \cdot h = %s \cdot %s = %s\,\text{cm}^2$. Fallen: %s cm² nutzt die schräge Seite; %s cm² nutzt die Dreiecksformel $\frac{1}{2}gh$.', g, h, ans, g * d, (g * h) / 2)
          end;

        else
          -- Isosceles triangle base angle trap (forgetting to divide by 2!)
          a := case (s + l + i) % 6
            when 0 then 40 when 1 then 50 when 2 then 70
            when 3 then 80 when 4 then 100 else 110
          end;
          ans := (180 - a) / 2;
          p_txt := case lg
            when 'en' then format('In an isosceles triangle, the apex angle measures %s°. How large is each base angle?', a)
            when 'ru' then format('В равнобедренном треугольнике угол при вершине равен %s°. Чему равен каждый угол при основании?', a)
            else format('In einem gleichschenkligen Dreieck misst der Winkel an der Spitze %s°. Wie groß ist jeder Basiswinkel?', a)
          end;
          f_txt := format('$%s^\circ + 2\alpha = 180^\circ$', a);
          c_txt := format('$%s^\circ$', ans);
          o1 := format('$%s^\circ$', 180 - a);
          o2 := format('$%s^\circ$', a);
          o3 := format('$%s^\circ$', a / 2);
          e_txt := case lg
            when 'en' then format('The two base angles are equal: $\alpha = \frac{180^\circ - %s^\circ}{2} = %s^\circ$. Trap: %s° forgets to divide by $2$.', a, ans, 180 - a)
            when 'ru' then format('Два угла при основании равны: $\alpha = \frac{180^\circ - %s^\circ}{2} = %s^\circ$. Ловушка: %s° забывает разделить на $2$.', a, ans, 180 - a)
            else format('Die beiden Basiswinkel sind gleich groß: $\alpha = \frac{180^\circ - %s^\circ}{2} = %s^\circ$. Falle: %s° vergisst, durch $2$ zu teilen.', a, ans, 180 - a)
          end;
      end case;

    else
      -- Unknown topic_kind: return empty array safely
      return '[]'::jsonb;
    end if;

    -- ========================================================================
    -- Build JSONB object with safe deduplication & deterministic shuffle
    -- ========================================================================
    if q_type = 'choice' then
      fb1 := format('$%s$', ans + 1);
      fb2 := format('$%s$', ans - 2);
      fb3 := format('$%s$', ans + 3);
      cands := array[c_txt, o1, o2, o3, fb1, fb2, fb3];
      uniq := array[]::text[];

      foreach cand in array cands loop
        if cand is not null and btrim(cand) <> '' and not (cand = any(uniq)) then
          uniq := array_append(uniq, cand);
          exit when array_length(uniq, 1) = 4;
        end if;
      end loop;

      off := 4;
      while coalesce(array_length(uniq, 1), 0) < 4 loop
        cand := format('$%s$', ans + off);
        if not (cand = any(uniq)) then
          uniq := array_append(uniq, cand);
        end if;
        off := off + 1;
      end loop;

      perm := (s * 7 + l * 3 + i * 5) % 8;
      opts := case perm
        when 0 then jsonb_build_array(uniq[1], uniq[2], uniq[3], uniq[4])
        when 1 then jsonb_build_array(uniq[2], uniq[1], uniq[4], uniq[3])
        when 2 then jsonb_build_array(uniq[3], uniq[4], uniq[1], uniq[2])
        when 3 then jsonb_build_array(uniq[4], uniq[3], uniq[2], uniq[1])
        when 4 then jsonb_build_array(uniq[2], uniq[3], uniq[1], uniq[4])
        when 5 then jsonb_build_array(uniq[3], uniq[1], uniq[4], uniq[2])
        when 6 then jsonb_build_array(uniq[4], uniq[2], uniq[3], uniq[1])
        else        jsonb_build_array(uniq[1], uniq[4], uniq[2], uniq[3])
      end;

      q_obj := jsonb_build_object(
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
      if req_simp then
        q_obj := q_obj || jsonb_build_object('requireSimplifiedFraction', true);
      end if;

    else
      -- Interactive: number_line | angle_slider | match_pairs
      q_obj := jsonb_build_object(
        'inputType', q_type,
        'prompt', p_txt,
        'formula', f_txt,
        'options', '[]'::jsonb,
        'correctAnswer', c_txt,
        'explanation', e_txt,
        'interactiveConfig', icfg
      );
    end if;

    qs := qs || jsonb_build_array(q_obj);
  end loop;

  return qs;
end;
$$;
