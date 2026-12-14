-- ============================================================================
-- Graph.rs(a) — Multilingual Curriculum Part 3: Topic Generators (Group B: funktionen, quadratik, geometrie, trigo_exp, analysis, stochastik)
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
-- ============================================================================

create or replace function public._gen_questions_group_b(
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
  variant int;
  a int;
  b int;
  c int;
  d int;
  x int;
  y int;
  ans int;
  g int;
  p_txt text;
  f_txt text;
  c_txt text;
  o1 text;
  o2 text;
  o3 text;
  e_txt text;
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
    p_txt := '';
    f_txt := '';
    c_txt := '';
    o1 := '';
    o2 := '';
    o3 := '';
    e_txt := '';

    if topic_kind = 'funktionen' then
      case variant
        when 0 then
          ans := a * c + b;
          f_txt := format('$f(x) = %sx + %s$', a, b);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', a * c - b);
          o2 := format('$%s$', a * c);
          o3 := format('$%s$', (a + b) * c);
          if lang = 'de' then
            p_txt := format('Gegeben ist die lineare Funktion $f(x) = %sx + %s$. Berechne den Funktionswert $f(%s)$.', a, b, c);
            e_txt := format('Setze $x = %s$ in die Funktionsgleichung ein: $f(%s) = %s \cdot %s + %s = %s + %s = %s$.', c, c, a, c, b, a * c, b, ans);
          elsif lang = 'en' then
            p_txt := format('Given the linear function $f(x) = %sx + %s$, calculate the function value $f(%s)$.', a, b, c);
            e_txt := format('Substitute $x = %s$ into the function equation: $f(%s) = %s \cdot %s + %s = %s + %s = %s$.', c, c, a, c, b, a * c, b, ans);
          else
            p_txt := format('Дана линейная функция $f(x) = %sx + %s$. Вычислите значение $f(%s)$.', a, b, c);
            e_txt := format('Подставьте $x = %s$ в формулу функции: $f(%s) = %s \cdot %s + %s = %s + %s = %s$.', c, c, a, c, b, a * c, b, ans);
          end if;

        when 1 then
          ans := a * c - d;
          tbl := jsonb_build_object(
            'x', jsonb_build_array(0, 1, c, c + 1),
            'fx', jsonb_build_array(to_jsonb(-d), to_jsonb(a - d), to_jsonb('?'::text), to_jsonb(a * (c + 1) - d))
          );
          f_txt := format('$f(x) = %sx - %s$', a, d);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', a * (c - 1) - d);
          o2 := format('$%s$', a * c);
          o3 := format('$%s$', a * c + d);
          if lang = 'de' then
            p_txt := format('Vervollständige die Wertetabelle der linearen Funktion $f(x) = %sx - %s$. Welcher Wert gehört an die Stelle $x = %s$?', a, d, c);
            e_txt := format('Die Steigung beträgt $m = %s$ und der $y$-Achsenabschnitt ist $%s$. Damit gilt $f(%s) = %s \cdot %s - %s = %s$.', a, -d, c, a, c, d, ans);
          elsif lang = 'en' then
            p_txt := format('Complete the value table for the linear function $f(x) = %sx - %s$. Which value belongs at $x = %s$?', a, d, c);
            e_txt := format('The slope is $m = %s$ and the $y$-intercept is $%s$. Therefore, $f(%s) = %s \cdot %s - %s = %s$.', a, -d, c, a, c, d, ans);
          else
            p_txt := format('Заполните таблицу значений линейной функции $f(x) = %sx - %s$. Какое значение соответствует $x = %s$?', a, d, c);
            e_txt := format('Угловой коэффициент равен $k = %s$, а свободный член равен $%s$. Тогда $f(%s) = %s \cdot %s - %s = %s$.', a, -d, c, a, c, d, ans);
          end if;

        when 2 then
          f_txt := format('$P(%s;\, %s), \quad Q(%s;\, %s)$', x, y, x + d, y + a * d);
          c_txt := format('$%s$', a);
          o1 := format('$%s$', -a);
          o2 := format('$\frac{1}{%s}$', a);
          o3 := format('$%s$', a + 1);
          if lang = 'de' then
            p_txt := format('Bestimme die Steigung $m$ der Geraden durch die Punkte $P(%s;\, %s)$ und $Q(%s;\, %s)$.', x, y, x + d, y + a * d);
            e_txt := format('Mit dem Steigungsdreieck gilt $m = \frac{y_Q - y_P}{x_Q - x_P} = \frac{%s - %s}{%s - %s} = \frac{%s}{%s} = %s$.', y + a * d, y, x + d, x, a * d, d, a);
          elsif lang = 'en' then
            p_txt := format('Find the slope $m$ of the line passing through the points $P(%s;\, %s)$ and $Q(%s;\, %s)$.', x, y, x + d, y + a * d);
            e_txt := format('Using the slope formula, $m = \frac{y_Q - y_P}{x_Q - x_P} = \frac{%s - %s}{%s - %s} = \frac{%s}{%s} = %s$.', y + a * d, y, x + d, x, a * d, d, a);
          else
            p_txt := format('Найдите угловой коэффициент $k$ прямой, проходящей через точки $P(%s;\, %s)$ и $Q(%s;\, %s)$.', x, y, x + d, y + a * d);
            e_txt := format('По формуле углового коэффициента $k = \frac{y_Q - y_P}{x_Q - x_P} = \frac{%s - %s}{%s - %s} = \frac{%s}{%s} = %s$.', y + a * d, y, x + d, x, a * d, d, a);
          end if;

        when 3 then
          ans := a * d + y;
          f_txt := format('$f(x) = %s(x - %s) + %s$', a, d, ans);
          c_txt := format('$%s$', y);
          o1 := format('$%s$', -y);
          o2 := format('$%s$', ans);
          o3 := format('$%s$', 2 * a * d + y);
          if lang = 'de' then
            p_txt := format('Berechne den $y$-Achsenabschnitt $f(0)$ der Geraden $f(x) = %s(x - %s) + %s$.', a, d, ans);
            e_txt := format('Für den $y$-Achsenabschnitt setzt man $x = 0$ ein: $f(0) = %s(0 - %s) + %s = -%s + %s = %s$.', a, d, ans, a * d, ans, y);
          elsif lang = 'en' then
            p_txt := format('Find the $y$-intercept $f(0)$ of the line $f(x) = %s(x - %s) + %s$.', a, d, ans);
            e_txt := format('For the $y$-intercept, substitute $x = 0$: $f(0) = %s(0 - %s) + %s = -%s + %s = %s$.', a, d, ans, a * d, ans, y);
          else
            p_txt := format('Найдите ординату точки пересечения с осью $y$, то есть значение $f(0)$, для прямой $f(x) = %s(x - %s) + %s$.', a, d, ans);
            e_txt := format('Подставьте $x = 0$: $f(0) = %s(0 - %s) + %s = -%s + %s = %s$.', a, d, ans, a * d, ans, y);
          end if;

        when 4 then
          ans := a * c;
          f_txt := format('$f(x) = %sx - %s = 0$', a, ans);
          c_txt := format('$x = %s$', c);
          o1 := format('$x = %s$', -c);
          o2 := format('$x = %s$', ans);
          o3 := format('$x = %s$', -ans);
          if lang = 'de' then
            p_txt := format('Bestimme die Nullstelle der linearen Funktion $f(x) = %sx - %s$.', a, ans);
            e_txt := format('Setze $f(x) = 0$: $%sx - %s = 0 \implies %sx = %s \implies x = \frac{%s}{%s} = %s$.', a, ans, a, ans, ans, a, c);
          elsif lang = 'en' then
            p_txt := format('Find the zero (root) of the linear function $f(x) = %sx - %s$.', a, ans);
            e_txt := format('Set $f(x) = 0$: $%sx - %s = 0 \implies %sx = %s \implies x = \frac{%s}{%s} = %s$.', a, ans, a, ans, ans, a, c);
          else
            p_txt := format('Найдите нуль линейной функции $f(x) = %sx - %s$.', a, ans);
            e_txt := format('Приравняйте $f(x) = 0$: $%sx - %s = 0 \implies %sx = %s \implies x = \frac{%s}{%s} = %s$.', a, ans, a, ans, ans, a, c);
          end if;

        when 5 then
          ans := a * x + b;
          f_txt := format('$f(x) = %sx + %s$', a, b);
          c_txt := format('$(%s;\, %s)$', x, ans);
          o1 := format('$(%s;\, %s)$', x, a * x - b);
          o2 := format('$(%s;\, %s)$', x, a * x - b - 1);
          o3 := format('$(%s;\, %s)$', x, ans + d);
          if lang = 'de' then
            p_txt := format('Welcher der folgenden Punkte liegt auf dem Graphen der Funktion $f(x) = %sx + %s$?', a, b);
            e_txt := format('Ein Punkt $(x;\, y)$ liegt auf dem Graphen, wenn $f(x) = y$ gilt. Für $x = %s$ ergibt sich $f(%s) = %s \cdot %s + %s = %s$.', x, x, a, x, b, ans);
          elsif lang = 'en' then
            p_txt := format('Which of the following points lies on the graph of the function $f(x) = %sx + %s$?', a, b);
            e_txt := format('A point $(x;\, y)$ lies on the graph if $f(x) = y$. For $x = %s$, we get $f(%s) = %s \cdot %s + %s = %s$.', x, x, a, x, b, ans);
          else
            p_txt := format('Какая из следующих точек принадлежит графику функции $f(x) = %sx + %s$?', a, b);
            e_txt := format('Точка $(x;\, y)$ лежит на графике, если $f(x) = y$. При $x = %s$ получаем $f(%s) = %s \cdot %s + %s = %s$.', x, x, a, x, b, ans);
          end if;

        when 6 then
          f_txt := format('$g: y = %sx + %s$', a, b);
          c_txt := format('$y = %sx - %s$', a, c);
          o1 := format('$y = -%sx + %s$', a, b);
          o2 := format('$y = -\frac{1}{%s}x + %s$', a, b);
          o3 := format('$y = %sx + %s$', a + 1, b);
          if lang = 'de' then
            p_txt := format('Welche Gerade verläuft parallel (und echt verschieden) zur Geraden $g: y = %sx + %s$?', a, b);
            e_txt := format('Parallele Geraden besitzen dieselbe Steigung $m = %s$, aber einen anderen $y$-Achsenabschnitt als $%s$. Daher ist $y = %sx - %s$ parallel zu $g$.', a, b, a, c);
          elsif lang = 'en' then
            p_txt := format('Which line is parallel (and distinct) to the line $g: y = %sx + %s$?', a, b);
            e_txt := format('Parallel lines have the exact same slope $m = %s$ and a different $y$-intercept from $%s$. Thus $y = %sx - %s$ is parallel to $g$.', a, b, a, c);
          else
            p_txt := format('Какая прямая параллельна (и не совпадает с) прямой $g: y = %sx + %s$?', a, b);
            e_txt := format('Параллельные прямые имеют одинаковый угловой коэффициент $k = %s$, но разные свободные члены ($-%s \neq %s$). Поэтому подходит $y = %sx - %s$.', a, c, b, a, c);
          end if;

        when 7 then
          f_txt := format('$g: y = %sx + %s, \quad m_1 \cdot m_2 = -1$', a, b);
          c_txt := format('$-\frac{1}{%s}$', a);
          o1 := format('$\frac{1}{%s}$', a);
          o2 := format('$-%s$', a);
          o3 := format('$%s$', a);
          if lang = 'de' then
            p_txt := format('Welche Steigung $m_\perp$ hat eine Gerade, die senkrecht (orthogonal) zur Geraden $g: y = %sx + %s$ steht?', a, b);
            e_txt := format('Für senkrechte Geraden gilt $m_1 \cdot m_\perp = -1$. Mit $m_1 = %s$ folgt $m_\perp = -\frac{1}{%s}$.', a, a);
          elsif lang = 'en' then
            p_txt := format('What is the slope $m_\perp$ of a line perpendicular to the line $g: y = %sx + %s$?', a, b);
            e_txt := format('Perpendicular lines satisfy $m_1 \cdot m_\perp = -1$. With $m_1 = %s$, we obtain $m_\perp = -\frac{1}{%s}$.', a, a);
          else
            p_txt := format('Чему равен угловой коэффициент $k_\perp$ прямой, перпендикулярной прямой $g: y = %sx + %s$?', a, b);
            e_txt := format('Для перпендикулярных прямых выполняется условие $k_1 \cdot k_\perp = -1$. При $k_1 = %s$ получаем $k_\perp = -\frac{1}{%s}$.', a, a);
          end if;

        when 8 then
          ans := b + a * c;
          f_txt := format('$f(x) = %sx + %s, \quad g(x) = x + %s$', a + 1, b, ans);
          c_txt := format('$(%s;\, %s)$', c, c + ans);
          o1 := format('$(%s;\, %s)$', c, ans);
          o2 := format('$(%s;\, %s)$', -c, ans - c);
          o3 := format('$(%s;\, %s)$', c + 1, c + ans + 1);
          if lang = 'de' then
            p_txt := format('Berechne den Schnittpunkt $S$ der beiden Geraden $f(x) = %sx + %s$ und $g(x) = x + %s$.', a + 1, b, ans);
            e_txt := format('Gleichsetzen liefert $%sx + %s = x + %s \implies %sx = %s \implies x = %s$. Einsetzen in $g$ ergibt $y = %s + %s = %s$, also $S(%s;\, %s)$.', a + 1, b, ans, a, a * c, c, c, ans, c + ans, c, c + ans);
          elsif lang = 'en' then
            p_txt := format('Find the intersection point $S$ of the two lines $f(x) = %sx + %s$ and $g(x) = x + %s$.', a + 1, b, ans);
            e_txt := format('Setting $f(x) = g(x)$ gives $%sx + %s = x + %s \implies %sx = %s \implies x = %s$. Substituting into $g$ gives $y = %s + %s = %s$, so $S(%s;\, %s)$.', a + 1, b, ans, a, a * c, c, c, ans, c + ans, c, c + ans);
          else
            p_txt := format('Найдите точку пересечения $S$ двух прямых $f(x) = %sx + %s$ и $g(x) = x + %s$.', a + 1, b, ans);
            e_txt := format('Приравняв уравнения, получим $%sx + %s = x + %s \implies %sx = %s \implies x = %s$. Подставив в $g$, найдём $y = %s + %s = %s$, то есть $S(%s;\, %s)$.', a + 1, b, ans, a, a * c, c, c, ans, c + ans, c, c + ans);
          end if;

        when 9 then
          ans := a * (c + d);
          f_txt := format('$y = k \cdot x, \quad x_1 = %s \mapsto y_1 = %s$', c, a * c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', a * c - d);
          o2 := format('$%s$', a * c + d);
          o3 := format('$%s$', ans + a);
          if lang = 'de' then
            p_txt := format('Die Größen $x$ und $y$ sind direkt proportional ($y = k \cdot x$). Für $x = %s$ gilt $y = %s$. Welchen Wert hat $y$ für $x = %s$?', c, a * c, c + d);
            e_txt := format('Der Proportionalitätsfaktor beträgt $k = \frac{%s}{%s} = %s$. Somit ist $y = %s \cdot %s = %s$.', a * c, c, a, a, c + d, ans);
          elsif lang = 'en' then
            p_txt := format('The quantities $x$ and $y$ are directly proportional ($y = k \cdot x$). When $x = %s$, $y = %s$. What is $y$ when $x = %s$?', c, a * c, c + d);
            e_txt := format('The constant of proportionality is $k = \frac{%s}{%s} = %s$. Thus, $y = %s \cdot %s = %s$.', a * c, c, a, a, c + d, ans);
          else
            p_txt := format('Величины $x$ и $y$ прямо пропорциональны ($y = k \cdot x$). При $x = %s$ имеем $y = %s$. Найдите $y$ при $x = %s$.', c, a * c, c + d);
            e_txt := format('Коэффициент пропорциональности равен $k = \frac{%s}{%s} = %s$. Тогда $y = %s \cdot %s = %s$.', a * c, c, a, a, c + d, ans);
          end if;

        when 10 then
          ans := a * c;
          g := a * (c + d);
          f_txt := format('$y = \frac{k}{x}, \quad x_1 = %s \mapsto y_1 = %s$', c, g);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', ans - 1);
          o2 := format('$%s$', g);
          o3 := format('$%s$', g + d);
          if lang = 'de' then
            p_txt := format('Die Größen $x$ und $y$ sind indirekt (umgekehrt) proportional ($x \cdot y = k$). Für $x = %s$ ist $y = %s$. Berechne $y$ für $x = %s$.', c, g, c + d);
            e_txt := format('Das Produkt bleibt konstant: $k = %s \cdot %s = %s$. Für $x = %s$ erhält man $y = \frac{%s}{%s} = %s$.', c, g, c * g, c + d, c * g, c + d, ans);
          elsif lang = 'en' then
            p_txt := format('The quantities $x$ and $y$ are inversely proportional ($x \cdot y = k$). When $x = %s$, $y = %s$. Find $y$ when $x = %s$.', c, g, c + d);
            e_txt := format('The product stays constant: $k = %s \cdot %s = %s$. For $x = %s$, we obtain $y = \frac{%s}{%s} = %s$.', c, g, c * g, c + d, c * g, c + d, ans);
          else
            p_txt := format('Величины $x$ и $y$ обратно пропорциональны ($x \cdot y = k$). При $x = %s$ значение $y = %s$. Найдите $y$ при $x = %s$.', c, g, c + d);
            e_txt := format('Произведение постоянно: $k = %s \cdot %s = %s$. При $x = %s$ получаем $y = \frac{%s}{%s} = %s$.', c, g, c * g, c + d, c * g, c + d, ans);
          end if;

        else
          ans := c + 1;
          f_txt := format('$p(x) = %sx^2 - %sx^{%s} + %sx - 1$', b, a, ans, d);
          c_txt := format('$%s$', ans);
          o1 := '$1$';
          o2 := '$2$';
          o3 := format('$%s$', ans + 1);
          if lang = 'de' then
            p_txt := format('Welchen Grad hat das Polynom $p(x) = %sx^2 - %sx^{%s} + %sx - 1$?', b, a, ans, d);
            e_txt := format('Der Grad eines Polynoms ist der höchste vorkommende Exponent der Variablen $x$ mit einem Koeffizienten ungleich null. Der führende Term $-%sx^{%s}$ hat den Exponenten $%s$.', a, ans, ans);
          elsif lang = 'en' then
            p_txt := format('What is the degree of the polynomial $p(x) = %sx^2 - %sx^{%s} + %sx - 1$?', b, a, ans, d);
            e_txt := format('The degree of a polynomial is the highest exponent of $x$ with a nonzero coefficient. The leading term $-%sx^{%s}$ has exponent $%s$.', a, ans, ans);
          else
            p_txt := format('Какова степень многочлена $p(x) = %sx^2 - %sx^{%s} + %sx - 1$?', b, a, ans, d);
            e_txt := format('Степень многочлена равна наибольшему показателю степени переменной $x$ с ненулевым коэффициентом. Старший член $-%sx^{%s}$ имеет показатель $%s$.', a, ans, ans);
          end if;
      end case;

    elsif topic_kind = 'quadratik' then
      case variant
        when 0 then
          f_txt := format('$f(x) = %s(x - %s)^2 + %s$', a, d, b);
          c_txt := format('$(%s;\, %s)$', d, b);
          o1 := format('$(%s;\, %s)$', -d, b);
          o2 := format('$(%s;\, %s)$', d, -b);
          o3 := format('$(%s;\, %s)$', -d, -b);
          if lang = 'de' then
            p_txt := format('Lies den Scheitelpunkt $S$ der Parabel $f(x) = %s(x - %s)^2 + %s$ ab.', a, d, b);
            e_txt := format('In der Scheitelpunktform $f(x) = a(x - d)^2 + e$ ist $S(d;\, e)$. Hier gilt $d = %s$ und $e = %s$, also $S(%s;\, %s)$.', d, b, d, b);
          elsif lang = 'en' then
            p_txt := format('Read off the vertex $S$ of the parabola $f(x) = %s(x - %s)^2 + %s$.', a, d, b);
            e_txt := format('In vertex form $f(x) = a(x - d)^2 + e$, the vertex is $S(d;\, e)$. Here $d = %s$ and $e = %s$, so $S(%s;\, %s)$.', d, b, d, b);
          else
            p_txt := format('Определите координаты вершины $S$ параболы $f(x) = %s(x - %s)^2 + %s$.', a, d, b);
            e_txt := format('Из вида $f(x) = a(x - d)^2 + e$ вершина имеет координаты $S(d;\, e)$. Здесь $d = %s$ и $e = %s$, поэтому $S(%s;\, %s)$.', d, b, d, b);
          end if;

        when 1 then
          ans := b + 1;
          tbl := jsonb_build_object(
            'x', jsonb_build_array(d - 1, d, d + 1, d + 2),
            'fx', jsonb_build_array(to_jsonb(b + 1), to_jsonb(b), to_jsonb('?'::text), to_jsonb(b + 4))
          );
          f_txt := format('$f(x) = (x - %s)^2 + %s$', d, b);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', b);
          o2 := format('$%s$', b + 2);
          o3 := format('$%s$', b + 4);
          if lang = 'de' then
            p_txt := format('Vervollständige die Wertetabelle der quadratischen Funktion $f(x) = (x - %s)^2 + %s$. Welcher Wert fehlt bei $x = %s$?', d, b, d + 1);
            e_txt := format('Setze $x = %s$ ein (oder nutze die Symmetrie zur Stelle $x = %s$): $f(%s) = (%s - %s)^2 + %s = 1 + %s = %s$.', d + 1, d - 1, d + 1, d + 1, d, b, b, ans);
          elsif lang = 'en' then
            p_txt := format('Complete the value table of the quadratic function $f(x) = (x - %s)^2 + %s$. Which value is missing at $x = %s$?', d, b, d + 1);
            e_txt := format('Substitute $x = %s$ (or use symmetry with $x = %s$): $f(%s) = (%s - %s)^2 + %s = 1 + %s = %s$.', d + 1, d - 1, d + 1, d + 1, d, b, b, ans);
          else
            p_txt := format('Заполните таблицу значений квадратичной функции $f(x) = (x - %s)^2 + %s$. Какое значение пропущено при $x = %s$?', d, b, d + 1);
            e_txt := format('Подставьте $x = %s$ (или используйте симметрию с $x = %s$): $f(%s) = (%s - %s)^2 + %s = 1 + %s = %s$.', d + 1, d - 1, d + 1, d + 1, d, b, b, ans);
          end if;

        when 2 then
          ans := c * c;
          f_txt := format('$x^2 + %sx + \square = (x + %s)^2$', 2 * c, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', c);
          o2 := format('$%s$', ans + 1);
          o3 := format('$%s$', 4 * ans);
          if lang = 'de' then
            p_txt := format('Welche Zahl muss bei der quadratischen Ergänzung für $\square$ eingesetzt werden: $x^2 + %sx + \square = (x + %s)^2$?', 2 * c, c);
            e_txt := format('Man halbiert den Koeffizienten vor $x$ und quadriert ihn: $\left(\frac{%s}{2}\right)^2 = %s^2 = %s$.', 2 * c, c, ans);
          elsif lang = 'en' then
            p_txt := format('Which number completes the square in $x^2 + %sx + \square = (x + %s)^2$?', 2 * c, c);
            e_txt := format('Take half of the coefficient of $x$ and square it: $\left(\frac{%s}{2}\right)^2 = %s^2 = %s$.', 2 * c, c, ans);
          else
            p_txt := format('Какое число нужно подставить вместо $\square$ для выделения полного квадрата: $x^2 + %sx + \square = (x + %s)^2$?', 2 * c, c);
            e_txt := format('Возьмите половину коэффициента при $x$ и возведите в квадрат: $\left(\frac{%s}{2}\right)^2 = %s^2 = %s$.', 2 * c, c, ans);
          end if;

        when 3 then
          f_txt := format('$(%sx - %s)^2$', a, d);
          c_txt := format('$%sx^2 - %sx + %s$', a * a, 2 * a * d, d * d);
          o1 := format('$%sx^2 - %s$', a * a, d * d);
          o2 := format('$%sx^2 + %sx + %s$', a * a, 2 * a * d, d * d);
          o3 := format('$%sx^2 - %sx + %s$', a, 2 * a * d, d * d);
          if lang = 'de' then
            p_txt := format('Multipliziere den Term $(%sx - %s)^2$ mithilfe der zweiten binomischen Formel aus.', a, d);
            e_txt := format('Mit $(u - v)^2 = u^2 - 2uv + v^2$ gilt: $(%sx)^2 - 2 \cdot %sx \cdot %s + %s^2 = %sx^2 - %sx + %s$.', a, a, d, d, a * a, 2 * a * d, d * d);
          elsif lang = 'en' then
            p_txt := format('Expand $(%sx - %s)^2$ using the binomial square formula.', a, d);
            e_txt := format('Using $(u - v)^2 = u^2 - 2uv + v^2$, we get $(%sx)^2 - 2 \cdot %sx \cdot %s + %s^2 = %sx^2 - %sx + %s$.', a, a, d, d, a * a, 2 * a * d, d * d);
          else
            p_txt := format('Раскройте скобки в выражении $(%sx - %s)^2$ по формуле квадрата разности.', a, d);
            e_txt := format('По формуле $(u - v)^2 = u^2 - 2uv + v^2$ получаем $(%sx)^2 - 2 \cdot %sx \cdot %s + %s^2 = %sx^2 - %sx + %s$.', a, a, d, d, a * a, 2 * a * d, d * d);
          end if;

        when 4 then
          ans := 2 * d + c;
          g := d * (d + c);
          f_txt := format('$x^2 + %sx + %s$', ans, g);
          c_txt := format('$(x + %s)(x + %s)$', d, d + c);
          o1 := format('$(x - %s)(x - %s)$', d, d + c);
          o2 := format('$(x + %s)(x - %s)$', d, d + c);
          o3 := format('$(x - %s)(x + %s)$', d, d + c);
          if lang = 'de' then
            p_txt := format('Faktorisiere den quadratischen Term $x^2 + %sx + %s$ in Linearfaktoren.', ans, g);
            e_txt := format('Gesucht sind zwei Zahlen mit Summe $%s$ und Produkt $%s$. Dies sind $%s$ und $%s$, also $(x + %s)(x + %s)$.', ans, g, d, d + c, d, d + c);
          elsif lang = 'en' then
            p_txt := format('Factor the quadratic expression $x^2 + %sx + %s$ into linear factors.', ans, g);
            e_txt := format('Find two numbers whose sum is $%s$ and product is $%s$. They are $%s$ and $%s$, giving $(x + %s)(x + %s)$.', ans, g, d, d + c, d, d + c);
          else
            p_txt := format('Разложите квадратный трёхчлен $x^2 + %sx + %s$ на линейные множители.', ans, g);
            e_txt := format('Найдём два числа с суммой $%s$ и произведением $%s$. Это $%s$ и $%s$, значит $(x + %s)(x + %s)$.', ans, g, d, d + c, d, d + c);
          end if;

        when 5 then
          ans := 2 * d + a;
          g := d * (d + a);
          f_txt := format('$x^2 - %sx + %s = 0$', ans, g);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', -ans);
          o2 := format('$%s$', g);
          o3 := format('$%s$', -g);
          if lang = 'de' then
            p_txt := format('Bestimme nach dem Satz von Vieta die Summe $x_1 + x_2$ der beiden Lösungen von $x^2 - %sx + %s = 0$.', ans, g);
            e_txt := format('Bei $x^2 + px + q = 0$ gilt nach Vieta $x_1 + x_2 = -p$. Mit $p = -%s$ folgt $x_1 + x_2 = %s$ (die Lösungen sind $%s$ und $%s$).', ans, ans, d, d + a);
          elsif lang = 'en' then
            p_txt := format('Using the Vieta formulas, find the sum $x_1 + x_2$ of the two solutions of $x^2 - %sx + %s = 0$.', ans, g);
            e_txt := format('For $x^2 + px + q = 0$, the Vieta formula gives $x_1 + x_2 = -p$. With $p = -%s$, we have $x_1 + x_2 = %s$ (the roots are $%s$ and $%s$).', ans, ans, d, d + a);
          else
            p_txt := format('Используя теорему Виета, найдите сумму $x_1 + x_2$ корней уравнения $x^2 - %sx + %s = 0$.', ans, g);
            e_txt := format('Для уравнения $x^2 + px + q = 0$ по теореме Виета $x_1 + x_2 = -p$. При $p = -%s$ получаем $x_1 + x_2 = %s$ (корни равны $%s$ и $%s$).', ans, ans, d, d + a);
          end if;

        when 6 then
          ans := (a + b) % 3;
          if ans = 0 then
            g := d * d + c;
            f_txt := format('$x^2 + %sx + %s = 0$', 2 * d, g);
            c_txt := '$0$';
            o1 := '$1$';
            o2 := '$2$';
          elsif ans = 1 then
            g := d * d;
            f_txt := format('$x^2 + %sx + %s = 0$', 2 * d, g);
            c_txt := '$1$';
            o1 := '$0$';
            o2 := '$2$';
          else
            g := d * d;
            f_txt := format('$x^2 + %sx + %s = 0$', 2 * (d + 1), g);
            c_txt := '$2$';
            o1 := '$0$';
            o2 := '$1$';
          end if;
          if lang = 'de' then
            o3 := '$\text{unendlich viele}$';
            if ans = 0 then
              p_txt := format('Wie viele reelle Lösungen besitzt die quadratische Gleichung $x^2 + %sx + %s = 0$?', 2 * d, g);
              e_txt := format('Die Diskriminante lautet $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = -%s < 0$. Da $\Delta < 0$, gibt es $0$ reelle Lösungen.', 2 * d, g, 4 * d * d, 4 * g, 4 * c);
            elsif ans = 1 then
              p_txt := format('Wie viele reelle Lösungen besitzt die quadratische Gleichung $x^2 + %sx + %s = 0$?', 2 * d, g);
              e_txt := format('Die Diskriminante lautet $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = 0$. Da $\Delta = 0$, gibt es genau $1$ reelle Lösung.', 2 * d, g, 4 * d * d, 4 * g);
            else
              p_txt := format('Wie viele reelle Lösungen besitzt die quadratische Gleichung $x^2 + %sx + %s = 0$?', 2 * (d + 1), g);
              e_txt := format('Die Diskriminante lautet $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = %s > 0$. Da $\Delta > 0$, gibt es $2$ reelle Lösungen.', 2 * (d + 1), g, 4 * (d + 1) * (d + 1), 4 * g, 4 * (2 * d + 1));
            end if;
          elsif lang = 'en' then
            o3 := '$\text{infinitely many}$';
            if ans = 0 then
              p_txt := format('How many real solutions does the quadratic equation $x^2 + %sx + %s = 0$ have?', 2 * d, g);
              e_txt := format('The discriminant is $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = -%s < 0$. Because $\Delta < 0$, there are $0$ real solutions.', 2 * d, g, 4 * d * d, 4 * g, 4 * c);
            elsif ans = 1 then
              p_txt := format('How many real solutions does the quadratic equation $x^2 + %sx + %s = 0$ have?', 2 * d, g);
              e_txt := format('The discriminant is $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = 0$. Because $\Delta = 0$, there is exactly $1$ real solution.', 2 * d, g, 4 * d * d, 4 * g);
            else
              p_txt := format('How many real solutions does the quadratic equation $x^2 + %sx + %s = 0$ have?', 2 * (d + 1), g);
              e_txt := format('The discriminant is $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = %s > 0$. Because $\Delta > 0$, there are $2$ real solutions.', 2 * (d + 1), g, 4 * (d + 1) * (d + 1), 4 * g, 4 * (2 * d + 1));
            end if;
          else
            o3 := '$\text{бесконечно много}$';
            if ans = 0 then
              p_txt := format('Сколько действительных корней имеет квадратное уравнение $x^2 + %sx + %s = 0$?', 2 * d, g);
              e_txt := format('Дискриминант равен $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = -%s < 0$. Так как $\Delta < 0$, действительных корней $0$.', 2 * d, g, 4 * d * d, 4 * g, 4 * c);
            elsif ans = 1 then
              p_txt := format('Сколько действительных корней имеет квадратное уравнение $x^2 + %sx + %s = 0$?', 2 * d, g);
              e_txt := format('Дискриминант равен $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = 0$. Так как $\Delta = 0$, уравнение имеет ровно $1$ корень.', 2 * d, g, 4 * d * d, 4 * g);
            else
              p_txt := format('Сколько действительных корней имеет квадратное уравнение $x^2 + %sx + %s = 0$?', 2 * (d + 1), g);
              e_txt := format('Дискриминант равен $\Delta = %s^2 - 4 \cdot 1 \cdot %s = %s - %s = %s > 0$. Так как $\Delta > 0$, уравнение имеет $2$ действительных корня.', 2 * (d + 1), g, 4 * (d + 1) * (d + 1), 4 * g, 4 * (2 * d + 1));
            end if;
          end if;

        when 7 then
          ans := a * d * d + b;
          f_txt := format('$f(x) = %s(x - %s)^2 + %s$', a, d, b);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', b);
          o2 := format('$%s$', -a * d * d + b);
          o3 := format('$%s$', a * a * d * d + b);
          if lang = 'de' then
            p_txt := format('Berechne den $y$-Achsenabschnitt $f(0)$ der Parabel $f(x) = %s(x - %s)^2 + %s$.', a, d, b);
            e_txt := format('Setze $x = 0$ ein: $f(0) = %s(0 - %s)^2 + %s = %s \cdot %s + %s = %s$.', a, d, b, a, d * d, b, ans);
          elsif lang = 'en' then
            p_txt := format('Find the $y$-intercept $f(0)$ of the parabola $f(x) = %s(x - %s)^2 + %s$.', a, d, b);
            e_txt := format('Substitute $x = 0$: $f(0) = %s(0 - %s)^2 + %s = %s \cdot %s + %s = %s$.', a, d, b, a, d * d, b, ans);
          else
            p_txt := format('Найдите ординату точки пересечения с осью $y$, то есть $f(0)$, для параболы $f(x) = %s(x - %s)^2 + %s$.', a, d, b);
            e_txt := format('Подставьте $x = 0$: $f(0) = %s(0 - %s)^2 + %s = %s \cdot %s + %s = %s$.', a, d, b, a, d * d, b, ans);
          end if;

        when 8 then
          ans := (a + c) % 2;
          if ans = 0 then
            f_txt := format('$f(x) = %s(x - %s)^2 + %s$', a, d, b);
          else
            f_txt := format('$f(x) = -%s(x + %s)^2 + %s$', a, d, b);
          end if;
          if lang = 'de' then
            if ans = 0 then
              c_txt := format('$\text{nach oben geöffnet},\; x = %s$', d);
              o1 := format('$\text{nach oben geöffnet},\; x = -%s$', d);
              o2 := format('$\text{nach unten geöffnet},\; x = %s$', d);
              o3 := format('$\text{nach unten geöffnet},\; x = -%s$', d);
              p_txt := format('In welche Richtung ist die Parabel $f(x) = %s(x - %s)^2 + %s$ geöffnet und wie lautet ihre Symmetrieachse?', a, d, b);
              e_txt := format('Da der Öffnungsfaktor $a = %s > 0$ positiv ist, ist die Parabel nach oben geöffnet. Die Symmetrieachse verläuft durch den Scheitelpunkt $x_S = %s$, also $x = %s$.', a, d, d);
            else
              c_txt := format('$\text{nach unten geöffnet},\; x = -%s$', d);
              o1 := format('$\text{nach unten geöffnet},\; x = %s$', d);
              o2 := format('$\text{nach oben geöffnet},\; x = -%s$', d);
              o3 := format('$\text{nach oben geöffnet},\; x = %s$', d);
              p_txt := format('In welche Richtung ist die Parabel $f(x) = -%s(x + %s)^2 + %s$ geöffnet und wie lautet ihre Symmetrieachse?', a, d, b);
              e_txt := format('Da der Öffnungsfaktor $a = -%s < 0$ negativ ist, ist die Parabel nach unten geöffnet. Der Scheitelpunkt liegt bei $x_S = -%s$, daher ist die Symmetrieachse $x = -%s$.', a, d, d);
            end if;
          elsif lang = 'en' then
            if ans = 0 then
              c_txt := format('$\text{opens upward},\; x = %s$', d);
              o1 := format('$\text{opens upward},\; x = -%s$', d);
              o2 := format('$\text{opens downward},\; x = %s$', d);
              o3 := format('$\text{opens downward},\; x = -%s$', d);
              p_txt := format('Which direction does the parabola $f(x) = %s(x - %s)^2 + %s$ open, and what is its axis of symmetry?', a, d, b);
              e_txt := format('Since the leading coefficient $a = %s > 0$ is positive, it opens upward. The axis of symmetry passes through the vertex $x_S = %s$, so $x = %s$.', a, d, d);
            else
              c_txt := format('$\text{opens downward},\; x = -%s$', d);
              o1 := format('$\text{opens downward},\; x = %s$', d);
              o2 := format('$\text{opens upward},\; x = -%s$', d);
              o3 := format('$\text{opens upward},\; x = %s$', d);
              p_txt := format('Which direction does the parabola $f(x) = -%s(x + %s)^2 + %s$ open, and what is its axis of symmetry?', a, d, b);
              e_txt := format('Since the leading coefficient $a = -%s < 0$ is negative, it opens downward. The vertex is at $x_S = -%s$, so the axis of symmetry is $x = -%s$.', a, d, d);
            end if;
          else
            if ans = 0 then
              c_txt := format('$\text{ветви вверх},\; x = %s$', d);
              o1 := format('$\text{ветви вверх},\; x = -%s$', d);
              o2 := format('$\text{ветви вниз},\; x = %s$', d);
              o3 := format('$\text{ветви вниз},\; x = -%s$', d);
              p_txt := format('Куда направлены ветви параболы $f(x) = %s(x - %s)^2 + %s$ и каково уравнение её оси симметрии?', a, d, b);
              e_txt := format('Так как коэффициент $a = %s > 0$, ветви направлены вверх. Ось симметрии проходит через вершину $x_S = %s$, значит $x = %s$.', a, d, d);
            else
              c_txt := format('$\text{ветви вниз},\; x = -%s$', d);
              o1 := format('$\text{ветви вниз},\; x = %s$', d);
              o2 := format('$\text{ветви вверх},\; x = -%s$', d);
              o3 := format('$\text{ветви вверх},\; x = %s$', d);
              p_txt := format('Куда направлены ветви параболы $f(x) = -%s(x + %s)^2 + %s$ и каково уравнение её оси симметрии?', a, d, b);
              e_txt := format('Так как коэффициент $a = -%s < 0$, ветви направлены вниз. Вершина находится при $x_S = -%s$, поэтому ось симметрии равна $x = -%s$.', a, d, d);
            end if;
          end if;

        when 9 then
          f_txt := format('$f(x) = %s(x + %s)^2 - %s$', a, d, c);
          c_txt := format('$%s$', -c);
          o1 := format('$%s$', c);
          o2 := format('$%s$', -a * c);
          o3 := format('$%s$', a * c);
          if lang = 'de' then
            p_txt := format('Welchen kleinsten Funktionswert (Minimum) nimmt der quadratische Term $f(x) = %s(x + %s)^2 - %s$ für $x \in \mathbb{R}$ an?', a, d, c);
            e_txt := format('Da $%s(x + %s)^2 \ge 0$ für alle $x \in \mathbb{R}$ gilt, wird das Minimum bei $x = -%s$ erreicht und beträgt $f(-%s) = 0 - %s = -%s$.', a, d, d, d, c, c);
          elsif lang = 'en' then
            p_txt := format('What is the minimum value of the quadratic function $f(x) = %s(x + %s)^2 - %s$ for $x \in \mathbb{R}$?', a, d, c);
            e_txt := format('Because $%s(x + %s)^2 \ge 0$ for all $x \in \mathbb{R}$, the minimum occurs at $x = -%s$ and equals $f(-%s) = 0 - %s = -%s$.', a, d, d, d, c, c);
          else
            p_txt := format('Какое наименьшее значение принимает квадратичная функция $f(x) = %s(x + %s)^2 - %s$ при $x \in \mathbb{R}$?', a, d, c);
            e_txt := format('Так как $%s(x + %s)^2 \ge 0$ для всех $x \in \mathbb{R}$, минимум достигается при $x = -%s$ и равен $f(-%s) = 0 - %s = -%s$.', a, d, d, d, c, c);
          end if;

        when 10 then
          ans := a * d * d + b;
          f_txt := format('$f(x) = %s(x - %s)^2 + %s$', a, d, b);
          c_txt := format('$%sx^2 - %sx + %s$', a, 2 * a * d, ans);
          o1 := format('$%sx^2 + %sx + %s$', a, 2 * a * d, ans);
          o2 := format('$%sx^2 - %sx + %s$', a, 2 * a * d, d * d + b);
          o3 := format('$%sx^2 - %sx + %s$', a, 2 * d, ans);
          if lang = 'de' then
            p_txt := format('Wandle die Scheitelpunktform $f(x) = %s(x - %s)^2 + %s$ in die allgemeine Form um.', a, d, b);
            e_txt := format('$f(x) = %s(x^2 - %sx + %s) + %s = %sx^2 - %sx + %s + %s = %sx^2 - %sx + %s$.', a, 2 * d, d * d, b, a, 2 * a * d, a * d * d, b, a, 2 * a * d, ans);
          elsif lang = 'en' then
            p_txt := format('Convert the vertex form $f(x) = %s(x - %s)^2 + %s$ into standard form.', a, d, b);
            e_txt := format('$f(x) = %s(x^2 - %sx + %s) + %s = %sx^2 - %sx + %s + %s = %sx^2 - %sx + %s$.', a, 2 * d, d * d, b, a, 2 * a * d, a * d * d, b, a, 2 * a * d, ans);
          else
            p_txt := format('Преобразуйте форму $f(x) = %s(x - %s)^2 + %s$ в стандартный вид квадратичной функции.', a, d, b);
            e_txt := format('$f(x) = %s(x^2 - %sx + %s) + %s = %sx^2 - %sx + %s + %s = %sx^2 - %sx + %s$.', a, 2 * d, d * d, b, a, 2 * a * d, a * d * d, b, a, 2 * a * d, ans);
          end if;

        else
          ans := d * d + b;
          f_txt := format('$f(x) = x^2 - %sx + %s$', 2 * d, ans);
          c_txt := format('$(x - %s)^2 + %s$', d, b);
          o1 := format('$(x + %s)^2 + %s$', d, b);
          o2 := format('$(x - %s)^2 - %s$', d, b);
          o3 := format('$(x - %s)^2 + %s$', 2 * d, b);
          if lang = 'de' then
            p_txt := format('Bringe die quadratische Funktion $f(x) = x^2 - %sx + %s$ durch quadratische Ergänzung in die Scheitelpunktform.', 2 * d, ans);
            e_txt := format('$f(x) = (x^2 - %sx + %s) - %s + %s = (x - %s)^2 + %s$.', 2 * d, d * d, d * d, ans, d, b);
          elsif lang = 'en' then
            p_txt := format('Convert $f(x) = x^2 - %sx + %s$ to vertex form by completing the square.', 2 * d, ans);
            e_txt := format('$f(x) = (x^2 - %sx + %s) - %s + %s = (x - %s)^2 + %s$.', 2 * d, d * d, d * d, ans, d, b);
          else
            p_txt := format('Приведите функцию $f(x) = x^2 - %sx + %s$ к виду с выделенным полным квадратом.', 2 * d, ans);
            e_txt := format('$f(x) = (x^2 - %sx + %s) - %s + %s = (x - %s)^2 + %s$.', 2 * d, d * d, d * d, ans, d, b);
          end if;
      end case;

    elsif topic_kind = 'geometrie' then
      case variant
        when 0 then
          ans := 180 - 10 * a - 5 * b;
          f_txt := format('$\alpha = %s^\circ, \quad \beta = %s^\circ, \quad \alpha + \beta + \gamma = 180^\circ$', 10 * a, 5 * b);
          c_txt := format('$%s^\circ$', ans);
          o1 := format('$%s^\circ$', ans + 10);
          o2 := format('$%s^\circ$', ans + 10 * b);
          o3 := format('$%s^\circ$', ans + 180);
          if lang = 'de' then
            p_txt := format('In einem Dreieck $ABC$ sind die Winkel $\alpha = %s^\circ$ und $\beta = %s^\circ$ gegeben. Berechne den dritten Winkel $\gamma$.', 10 * a, 5 * b);
            e_txt := format('Die Innenwinkelsumme im Dreieck beträgt $180^\circ$. Daher gilt $\gamma = 180^\circ - %s^\circ - %s^\circ = %s^\circ$.', 10 * a, 5 * b, ans);
          elsif lang = 'en' then
            p_txt := format('In triangle $ABC$, the angles are $\alpha = %s^\circ$ and $\beta = %s^\circ$. Calculate the third angle $\gamma$.', 10 * a, 5 * b);
            e_txt := format('The angle sum of a triangle is $180^\circ$. Thus $\gamma = 180^\circ - %s^\circ - %s^\circ = %s^\circ$.', 10 * a, 5 * b, ans);
          else
            p_txt := format('В треугольнике $ABC$ известны углы $\alpha = %s^\circ$ и $\beta = %s^\circ$. Найдите третий угол $\gamma$.', 10 * a, 5 * b);
            e_txt := format('Сумма углов треугольника равна $180^\circ$. Следовательно, $\gamma = 180^\circ - %s^\circ - %s^\circ = %s^\circ$.', 10 * a, 5 * b, ans);
          end if;

        when 1 then
          ans := 90 - 10 * d;
          f_txt := format('$\gamma = %s^\circ, \quad \alpha = \beta$', 20 * d);
          c_txt := format('$%s^\circ$', ans);
          o1 := format('$%s^\circ$', 90 - 5 * d);
          o2 := format('$%s^\circ$', 2 * ans);
          o3 := format('$%s^\circ$', ans + 90);
          if lang = 'de' then
            p_txt := format('Ein gleichschenkliges Dreieck hat an der Spitze den Winkel $\gamma = %s^\circ$. Wie groß ist jeder der beiden Basiswinkel $\alpha = \beta$?', 20 * d);
            e_txt := format('Ziehe $\gamma$ von $180^\circ$ ab und teile durch $2$: $\alpha = \frac{180^\circ - %s^\circ}{2} = \frac{%s^\circ}{2} = %s^\circ$.', 20 * d, 2 * ans, ans);
          elsif lang = 'en' then
            p_txt := format('An isosceles triangle has a vertex angle of $\gamma = %s^\circ$. What is the measure of each base angle $\alpha = \beta$?', 20 * d);
            e_txt := format('Subtract $\gamma$ from $180^\circ$ and divide by $2$: $\alpha = \frac{180^\circ - %s^\circ}{2} = \frac{%s^\circ}{2} = %s^\circ$.', 20 * d, 2 * ans, ans);
          else
            p_txt := format('В равнобедренном треугольнике угол при вершине равен $\gamma = %s^\circ$. Чему равен каждый угол при основании $\alpha = \beta$?', 20 * d);
            e_txt := format('Вычтем $\gamma$ из $180^\circ$ и разделим на $2$: $\alpha = \frac{180^\circ - %s^\circ}{2} = \frac{%s^\circ}{2} = %s^\circ$.', 20 * d, 2 * ans, ans);
          end if;

        when 2 then
          g := 10 * c + 2;
          ans := 180 - g;
          f_txt := format('$g \parallel h, \quad \alpha = %s^\circ, \quad \alpha + \beta = 180^\circ$', g);
          c_txt := format('$%s^\circ$', ans);
          o1 := format('$%s^\circ$', 90 - g);
          o2 := format('$%s^\circ$', g);
          o3 := format('$%s^\circ$', 360 - g);
          if lang = 'de' then
            p_txt := format('Zwei parallele Geraden $g \parallel h$ werden von einer dritten Geraden geschnitten. Ein Winkel beträgt $\alpha = %s^\circ$. Wie groß ist der zugehörige Nachbarwinkel (E-Winkel) $\beta$ zwischen den Parallelen?', g);
            e_txt := format('Nachbarwinkel (innere Ergänzungswinkel) an parallelen Geraden ergänzen sich zu $180^\circ$: $\beta = 180^\circ - %s^\circ = %s^\circ$.', g, ans);
          elsif lang = 'en' then
            p_txt := format('Two parallel lines $g \parallel h$ are cut by a transversal. One interior angle is $\alpha = %s^\circ$. What is its co-interior (consecutive interior) angle $\beta$?', g);
            e_txt := format('Co-interior angles between parallel lines are supplementary and add up to $180^\circ$: $\beta = 180^\circ - %s^\circ = %s^\circ$.', g, ans);
          else
            p_txt := format('Две параллельные прямые $g \parallel h$ пересечены секущей. Один из внутренних односторонних углов равен $\alpha = %s^\circ$. Найдите второй односторонний угол $\beta$.', g);
            e_txt := format('Сумма внутренних односторонних углов при параллельных прямых равна $180^\circ$: $\beta = 180^\circ - %s^\circ = %s^\circ$.', g, ans);
          end if;

        when 3 then
          g := a * a - 1;
          ans := a * a + 1;
          f_txt := format('$a_1 = %s, \quad b_1 = %s, \quad c = \sqrt{a_1^2 + b_1^2}$', 2 * a, g);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', a * a);
          o2 := format('$%s$', a * a + 2);
          o3 := format('$%s$', 2 * a + g);
          if lang = 'de' then
            p_txt := format('Ein rechtwinkliges Dreieck hat die Katheten $%s\,\text{cm}$ und $%s\,\text{cm}$. Berechne die Länge der Hypotenuse $c$ in $\text{cm}$.', 2 * a, g);
            e_txt := format('Nach dem Satz des Pythagoras gilt $c = \sqrt{%s^2 + %s^2} = \sqrt{%s + %s} = \sqrt{%s} = %s\,\text{cm}$.', 2 * a, g, 4 * a * a, g * g, ans * ans, ans);
          elsif lang = 'en' then
            p_txt := format('A right triangle has legs of length $%s\,\text{cm}$ and $%s\,\text{cm}$. Find the length of the hypotenuse $c$ in $\text{cm}$.', 2 * a, g);
            e_txt := format('By the Pythagorean theorem, $c = \sqrt{%s^2 + %s^2} = \sqrt{%s + %s} = \sqrt{%s} = %s\,\text{cm}$.', 2 * a, g, 4 * a * a, g * g, ans * ans, ans);
          else
            p_txt := format('Катеты прямоугольного треугольника равны $%s\,\text{см}$ и $%s\,\text{см}$. Найдите длину гипотенузы $c$ в $\text{см}$.', 2 * a, g);
            e_txt := format('По теореме Пифагора $c = \sqrt{%s^2 + %s^2} = \sqrt{%s + %s} = \sqrt{%s} = %s\,\text{см}$.', 2 * a, g, 4 * a * a, g * g, ans * ans, ans);
          end if;

        when 4 then
          g := a * a - 1;
          ans := 2 * a;
          f_txt := format('$c = %s, \quad b_1 = %s, \quad a_1 = \sqrt{c^2 - b_1^2}$', a * a + 1, g);
          c_txt := format('$%s$', ans);
          o1 := '$2$';
          o2 := format('$%s$', ans - 1);
          o3 := format('$%s$', ans + 2);
          if lang = 'de' then
            p_txt := format('In einem rechtwinkligen Dreieck ist die Hypotenuse $c = %s\,\text{cm}$ und eine Kathete $b = %s\,\text{cm}$ lang. Wie lang ist die andere Kathete $a$ in $\text{cm}$?', a * a + 1, g);
            e_txt := format('Stelle den Satz des Pythagoras um: $a = \sqrt{%s^2 - %s^2} = \sqrt{%s - %s} = \sqrt{%s} = %s\,\text{cm}$.', a * a + 1, g, (a * a + 1) * (a * a + 1), g * g, ans * ans, ans);
          elsif lang = 'en' then
            p_txt := format('In a right triangle, the hypotenuse is $c = %s\,\text{cm}$ and one leg is $b = %s\,\text{cm}$. What is the length of the other leg $a$ in $\text{cm}$?', a * a + 1, g);
            e_txt := format('Rearrange the Pythagorean theorem: $a = \sqrt{%s^2 - %s^2} = \sqrt{%s - %s} = \sqrt{%s} = %s\,\text{cm}$.', a * a + 1, g, (a * a + 1) * (a * a + 1), g * g, ans * ans, ans);
          else
            p_txt := format('В прямоугольном треугольнике гипотенуза равна $c = %s\,\text{см}$, а один из катетов равен $b = %s\,\text{см}$. Найдите другой катет $a$ в $\text{см}$.', a * a + 1, g);
            e_txt := format('Из теоремы Пифагора $a = \sqrt{%s^2 - %s^2} = \sqrt{%s - %s} = \sqrt{%s} = %s\,\text{см}$.', a * a + 1, g, (a * a + 1) * (a * a + 1), g * g, ans * ans, ans);
          end if;

        when 5 then
          ans := 5 * d;
          f_txt := format('$a = %s, \quad b = %s, \quad d = \sqrt{a^2 + b^2}$', 3 * d, 4 * d);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 6 * d);
          o2 := format('$%s$', 7 * d);
          o3 := format('$%s$', 25 * d * d);
          if lang = 'de' then
            p_txt := format('Ein Rechteck hat die Seitenlängen $%s\,\text{cm}$ und $%s\,\text{cm}$. Berechne die Länge seiner Diagonalen in $\text{cm}$.', 3 * d, 4 * d);
            e_txt := format('Die Diagonale bildet mit zwei Seiten ein rechtwinkliges Dreieck (pythagoreisches Tripel $(3;\,4;\,5)$ mal $%s$): $\sqrt{%s^2 + %s^2} = \sqrt{%s} = %s\,\text{cm}$.', d, 3 * d, 4 * d, ans * ans, ans);
          elsif lang = 'en' then
            p_txt := format('A rectangle has side lengths $%s\,\text{cm}$ and $%s\,\text{cm}$. Find the length of its diagonal in $\text{cm}$.', 3 * d, 4 * d);
            e_txt := format('The diagonal forms a right triangle with two sides (Pythagorean triple $(3;\,4;\,5)$ scaled by $%s$): $\sqrt{%s^2 + %s^2} = \sqrt{%s} = %s\,\text{cm}$.', d, 3 * d, 4 * d, ans * ans, ans);
          else
            p_txt := format('Стороны прямоугольника равны $%s\,\text{см}$ и $%s\,\text{см}$. Найдите длину его диагонали в $\text{см}$.', 3 * d, 4 * d);
            e_txt := format('Диагональ образует со сторонами прямоугольный треугольник (пифагорова тройка $(3;\,4;\,5)$, умноженная на $%s$): $\sqrt{%s^2 + %s^2} = \sqrt{%s} = %s\,\text{см}$.', d, 3 * d, 4 * d, ans * ans, ans);
          end if;

        when 6 then
          g := 10 * c + 2;
          ans := 90 - g;
          f_txt := format('$\gamma = 90^\circ, \quad \alpha = %s^\circ$', g);
          c_txt := format('$%s^\circ$', ans);
          o1 := format('$%s^\circ$', g);
          o2 := '$90^\circ$';
          o3 := format('$%s^\circ$', 180 - g);
          if lang = 'de' then
            p_txt := format('In einem Thaleskreis über der Strecke $AB$ liegt der Punkt $C$ auf dem Halbkreis. Der Winkel bei $A$ beträgt $\alpha = %s^\circ$. Wie groß ist der Winkel $\beta$ bei $B$?', g);
            e_txt := format('Nach dem Satz des Thales ist der Winkel bei $C$ ein rechter Winkel ($\gamma = 90^\circ$). Somit gilt $\beta = 90^\circ - %s^\circ = %s^\circ$.', g, ans);
          elsif lang = 'en' then
            p_txt := format('In a semicircle with diameter $AB$, point $C$ lies on the circle. The angle at $A$ is $\alpha = %s^\circ$. What is the angle $\beta$ at $B$?', g);
            e_txt := format('By the theorem of Thales, the angle at $C$ is a right angle ($\gamma = 90^\circ$). Therefore $\beta = 90^\circ - %s^\circ = %s^\circ$.', g, ans);
          else
            p_txt := format('Точка $C$ лежит на окружности с диаметром $AB$. Угол при вершине $A$ равен $\alpha = %s^\circ$. Найдите угол $\beta$ при вершине $B$.', g);
            e_txt := format('По теореме Фалеса угол при вершине $C$ прямой ($\gamma = 90^\circ$). Тогда $\beta = 90^\circ - %s^\circ = %s^\circ$.', g, ans);
          end if;

        when 7 then
          g := c * (d + 1);
          ans := b * (d + 1);
          f_txt := format('$\frac{\overline{ZB''}}{\overline{ZB}} = \frac{\overline{ZA''}}{\overline{ZA}} = k$');
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', b + d);
          o2 := format('$%s$', ans + 1);
          o3 := format('$%s$', b * (d + 2));
          if lang = 'de' then
            p_txt := format('Beim Vierstreckensatz mit Zentrum $Z$ und $AB \parallel A''B''$ gilt $\overline{ZA} = %s\,\text{cm}$, $\overline{ZA''} = %s\,\text{cm}$ und $\overline{ZB} = %s\,\text{cm}$. Berechne $\overline{ZB''}$ in $\text{cm}$.', c, g, b);
            e_txt := format('Da $AB \parallel A''B''$ gilt, beträgt der Streckungsfaktor $k = \frac{%s}{%s} = %s$. Damit ist $\overline{ZB''} = %s \cdot %s = %s\,\text{cm}$.', g, c, d + 1, d + 1, b, ans);
          elsif lang = 'en' then
            p_txt := format('In an intercept theorem configuration centered at $Z$ with $AB \parallel A''B''$, we have $ZA = %s\,\text{cm}$, $ZA'' = %s\,\text{cm}$, and $ZB = %s\,\text{cm}$. Find $ZB''$ in $\text{cm}$.', c, g, b);
            e_txt := format('Since $AB \parallel A''B''$, the scale factor is $k = \frac{%s}{%s} = %s$. Thus $ZB'' = %s \cdot %s = %s\,\text{cm}$.', g, c, d + 1, d + 1, b, ans);
          else
            p_txt := format('По теореме о пропорциональных отрезках с центром $Z$ и $AB \parallel A''B''$ дано: $ZA = %s\,\text{см}$, $ZA'' = %s\,\text{см}$ и $ZB = %s\,\text{см}$. Найдите $ZB''$ в $\text{см}$.', c, g, b);
            e_txt := format('Так как $AB \parallel A''B''$, коэффициент подобия равен $k = \frac{%s}{%s} = %s$. Тогда $ZB'' = %s \cdot %s = %s\,\text{см}$.', g, c, d + 1, d + 1, b, ans);
          end if;

        when 8 then
          ans := (a + c) % 3;
          f_txt := format('$a = %s, \quad b = %s, \quad c = %s$', 3 * d, 4 * d, 5 * d);
          if ans = 0 then
            c_txt := '$\frac{3}{5}$';
            o1 := '$\frac{4}{5}$';
            o2 := '$\frac{3}{4}$';
            o3 := '$\frac{4}{3}$';
          elsif ans = 1 then
            c_txt := '$\frac{4}{5}$';
            o1 := '$\frac{3}{5}$';
            o2 := '$\frac{3}{4}$';
            o3 := '$\frac{4}{3}$';
          else
            c_txt := '$\frac{3}{4}$';
            o1 := '$\frac{3}{5}$';
            o2 := '$\frac{4}{5}$';
            o3 := '$\frac{4}{3}$';
          end if;
          if lang = 'de' then
            if ans = 0 then
              p_txt := format('In einem rechtwinkligen Dreieck ist die Gegenkathete zu $\alpha$ gleich $%s\,\text{cm}$, die Ankathete $%s\,\text{cm}$ und die Hypotenuse $%s\,\text{cm}$. Wie groß ist $\sin(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('Es gilt $\sin(\alpha) = \frac{\text{Gegenkathete}}{\text{Hypotenuse}} = \frac{%s}{%s} = \frac{3}{5}$.', 3 * d, 5 * d);
            elsif ans = 1 then
              p_txt := format('In einem rechtwinkligen Dreieck ist die Gegenkathete zu $\alpha$ gleich $%s\,\text{cm}$, die Ankathete $%s\,\text{cm}$ und die Hypotenuse $%s\,\text{cm}$. Wie groß ist $\cos(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('Es gilt $\cos(\alpha) = \frac{\text{Ankathete}}{\text{Hypotenuse}} = \frac{%s}{%s} = \frac{4}{5}$.', 4 * d, 5 * d);
            else
              p_txt := format('In einem rechtwinkligen Dreieck ist die Gegenkathete zu $\alpha$ gleich $%s\,\text{cm}$, die Ankathete $%s\,\text{cm}$ und die Hypotenuse $%s\,\text{cm}$. Wie groß ist $\tan(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('Es gilt $\tan(\alpha) = \frac{\text{Gegenkathete}}{\text{Ankathete}} = \frac{%s}{%s} = \frac{3}{4}$.', 3 * d, 4 * d);
            end if;
          elsif lang = 'en' then
            if ans = 0 then
              p_txt := format('In a right triangle, the side opposite $\alpha$ is $%s\,\text{cm}$, the adjacent side is $%s\,\text{cm}$, and the hypotenuse is $%s\,\text{cm}$. What is $\sin(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('By definition, $\sin(\alpha) = \frac{\text{opposite}}{\text{hypotenuse}} = \frac{%s}{%s} = \frac{3}{5}$.', 3 * d, 5 * d);
            elsif ans = 1 then
              p_txt := format('In a right triangle, the side opposite $\alpha$ is $%s\,\text{cm}$, the adjacent side is $%s\,\text{cm}$, and the hypotenuse is $%s\,\text{cm}$. What is $\cos(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('By definition, $\cos(\alpha) = \frac{\text{adjacent}}{\text{hypotenuse}} = \frac{%s}{%s} = \frac{4}{5}$.', 4 * d, 5 * d);
            else
              p_txt := format('In a right triangle, the side opposite $\alpha$ is $%s\,\text{cm}$, the adjacent side is $%s\,\text{cm}$, and the hypotenuse is $%s\,\text{cm}$. What is $\tan(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('By definition, $\tan(\alpha) = \frac{\text{opposite}}{\text{adjacent}} = \frac{%s}{%s} = \frac{3}{4}$.', 3 * d, 4 * d);
            end if;
          else
            if ans = 0 then
              p_txt := format('В прямоугольном треугольнике противолежащий углу $\alpha$ катет равен $%s\,\text{см}$, прилежащий катет равен $%s\,\text{см}$, а гипотенуза равна $%s\,\text{см}$. Чему равен $\sin(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('По определению $\sin(\alpha) = \frac{\text{противолежащий}}{\text{гипотенуза}} = \frac{%s}{%s} = \frac{3}{5}$.', 3 * d, 5 * d);
            elsif ans = 1 then
              p_txt := format('В прямоугольном треугольнике противолежащий углу $\alpha$ катет равен $%s\,\text{см}$, прилежащий катет равен $%s\,\text{см}$, а гипотенуза равна $%s\,\text{см}$. Чему равен $\cos(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('По определению $\cos(\alpha) = \frac{\text{прилежащий}}{\text{гипотенуза}} = \frac{%s}{%s} = \frac{4}{5}$.', 4 * d, 5 * d);
            else
              p_txt := format('В прямоугольном треугольнике противолежащий углу $\alpha$ катет равен $%s\,\text{см}$, прилежащий катет равен $%s\,\text{см}$, а гипотенуза равна $%s\,\text{см}$. Чему равен $\tan(\alpha)$?', 3 * d, 4 * d, 5 * d);
              e_txt := format('По определению $\tan(\alpha) = \frac{\text{противолежащий}}{\text{прилежащий}} = \frac{%s}{%s} = \frac{3}{4}$.', 3 * d, 4 * d);
            end if;
          end if;

        when 9 then
          ans := a * a * d;
          f_txt := format('$V = \frac{1}{3}\pi r^2 h, \quad r = %s\,\text{%s}, \quad h = %s\,\text{%s}$', a, case when lang = 'ru' then 'см' else 'cm' end, 3 * d, case when lang = 'ru' then 'см' else 'cm' end);
          c_txt := format('$%s\pi\,\text{%s}^3$', ans, case when lang = 'ru' then 'см' else 'cm' end);
          o1 := format('$%s\pi\,\text{%s}^3$', a * d, case when lang = 'ru' then 'см' else 'cm' end);
          o2 := format('$%s\pi\,\text{%s}^3$', 2 * ans, case when lang = 'ru' then 'см' else 'cm' end);
          o3 := format('$%s\pi\,\text{%s}^3$', 3 * ans, case when lang = 'ru' then 'см' else 'cm' end);
          if lang = 'de' then
            p_txt := format('Berechne das Volumen $V$ eines Kreiskegels mit Radius $r = %s\,\text{cm}$ und Höhe $h = %s\,\text{cm}$ als Vielfaches von $\pi$.', a, 3 * d);
            e_txt := format('Mit der Kegelformel $V = \frac{1}{3}\pi r^2 h$ ergibt sich $V = \frac{1}{3}\pi \cdot %s^2 \cdot %s = \frac{1}{3}\pi \cdot %s \cdot %s = %s\pi\,\text{cm}^3$.', a, 3 * d, a * a, 3 * d, ans);
          elsif lang = 'en' then
            p_txt := format('Calculate the volume $V$ of a right circular cone with radius $r = %s\,\text{cm}$ and height $h = %s\,\text{cm}$ in terms of $\pi$.', a, 3 * d);
            e_txt := format('Using the cone formula $V = \frac{1}{3}\pi r^2 h$, we get $V = \frac{1}{3}\pi \cdot %s^2 \cdot %s = \frac{1}{3}\pi \cdot %s \cdot %s = %s\pi\,\text{cm}^3$.', a, 3 * d, a * a, 3 * d, ans);
          else
            p_txt := format('Вычислите объём $V$ конуса с радиусом $r = %s\,\text{см}$ и высотой $h = %s\,\text{см}$, выразив ответ через $\pi$.', a, 3 * d);
            e_txt := format('По формуле объёма конуса $V = \frac{1}{3}\pi r^2 h$ получаем $V = \frac{1}{3}\pi \cdot %s^2 \cdot %s = \frac{1}{3}\pi \cdot %s \cdot %s = %s\pi\,\text{см}^3$.', a, 3 * d, a * a, 3 * d, ans);
          end if;

        when 10 then
          ans := 36 * d * d * d;
          f_txt := format('$V = \frac{4}{3}\pi r^3, \quad r = %s\,\text{%s}$', 3 * d, case when lang = 'ru' then 'см' else 'cm' end);
          c_txt := format('$%s\pi\,\text{%s}^3$', ans, case when lang = 'ru' then 'см' else 'cm' end);
          o1 := format('$%s\pi\,\text{%s}^3$', 9 * d * d * d, case when lang = 'ru' then 'см' else 'cm' end);
          o2 := format('$%s\pi\,\text{%s}^3$', 27 * d * d * d, case when lang = 'ru' then 'см' else 'cm' end);
          o3 := format('$%s\pi\,\text{%s}^3$', 108 * d * d * d, case when lang = 'ru' then 'см' else 'cm' end);
          if lang = 'de' then
            p_txt := format('Berechne das Volumen $V$ einer Kugel mit Radius $r = %s\,\text{cm}$ als Vielfaches von $\pi$.', 3 * d);
            e_txt := format('Die Kugelformel liefert $V = \frac{4}{3}\pi r^3 = \frac{4}{3}\pi \cdot %s^3 = \frac{4}{3}\pi \cdot %s = %s\pi\,\text{cm}^3$.', 3 * d, 27 * d * d * d, ans);
          elsif lang = 'en' then
            p_txt := format('Calculate the volume $V$ of a sphere with radius $r = %s\,\text{cm}$ in terms of $\pi$.', 3 * d);
            e_txt := format('The sphere volume formula gives $V = \frac{4}{3}\pi r^3 = \frac{4}{3}\pi \cdot %s^3 = \frac{4}{3}\pi \cdot %s = %s\pi\,\text{cm}^3$.', 3 * d, 27 * d * d * d, ans);
          else
            p_txt := format('Вычислите объём $V$ шара радиусом $r = %s\,\text{см}$, выразив ответ через $\pi$.', 3 * d);
            e_txt := format('По формуле объёма шара $V = \frac{4}{3}\pi r^3 = \frac{4}{3}\pi \cdot %s^3 = \frac{4}{3}\pi \cdot %s = %s\pi\,\text{см}^3$.', 3 * d, 27 * d * d * d, ans);
          end if;

        else
          ans := (c + d) % 3;
          f_txt := format('$P(%s;\, %s)$', a, b);
          if ans = 0 then
            c_txt := format('$(%s;\, -%s)$', a, b);
            o1 := format('$(-%s;\, %s)$', a, b);
            o2 := format('$(-%s;\, -%s)$', a, b);
          elsif ans = 1 then
            c_txt := format('$(-%s;\, %s)$', a, b);
            o1 := format('$(%s;\, -%s)$', a, b);
            o2 := format('$(-%s;\, -%s)$', a, b);
          else
            c_txt := format('$(-%s;\, -%s)$', a, b);
            o1 := format('$(%s;\, -%s)$', a, b);
            o2 := format('$(-%s;\, %s)$', a, b);
          end if;
          o3 := format('$(%s;\, %s)$', a, b);
          if lang = 'de' then
            if ans = 0 then
              p_txt := format('Der Punkt $P(%s;\, %s)$ wird an der $x$-Achse gespiegelt. Wie lauten die Koordinaten des Bildpunktes $P''$?', a, b);
              e_txt := format('Bei einer Achsenspiegelung an der $x$-Achse bleibt die $x$-Koordinate gleich und die $y$-Koordinate wechselt das Vorzeichen: $P''(%s;\, -%s)$.', a, b);
            elsif ans = 1 then
              p_txt := format('Der Punkt $P(%s;\, %s)$ wird an der $y$-Achse gespiegelt. Wie lauten die Koordinaten des Bildpunktes $P''$?', a, b);
              e_txt := format('Bei einer Achsenspiegelung an der $y$-Achse wechselt die $x$-Koordinate das Vorzeichen und die $y$-Koordinate bleibt gleich: $P''(-%s;\, %s)$.', a, b);
            else
              p_txt := format('Der Punkt $P(%s;\, %s)$ wird am Koordinatenursprung $O(0;\, 0)$ punktgespiegelt. Wie lauten die Koordinaten des Bildpunktes $P''$?', a, b);
              e_txt := format('Bei einer Punktspiegelung am Ursprung wechseln beide Koordinaten ihr Vorzeichen: $P''(-%s;\, -%s)$.', a, b);
            end if;
          elsif lang = 'en' then
            if ans = 0 then
              p_txt := format('The point $P(%s;\, %s)$ is reflected across the $x$-axis. What are the coordinates of the image point $P''$?', a, b);
              e_txt := format('Reflecting across the $x$-axis keeps the $x$-coordinate unchanged and negates the $y$-coordinate: $P''(%s;\, -%s)$.', a, b);
            elsif ans = 1 then
              p_txt := format('The point $P(%s;\, %s)$ is reflected across the $y$-axis. What are the coordinates of the image point $P''$?', a, b);
              e_txt := format('Reflecting across the $y$-axis negates the $x$-coordinate and keeps the $y$-coordinate unchanged: $P''(-%s;\, %s)$.', a, b);
            else
              p_txt := format('The point $P(%s;\, %s)$ undergoes a point reflection through the origin $O(0;\, 0)$. What are the coordinates of the image point $P''$?', a, b);
              e_txt := format('A point reflection through the origin negates both coordinates: $P''(-%s;\, -%s)$.', a, b);
            end if;
          else
            if ans = 0 then
              p_txt := format('Точка $P(%s;\, %s)$ отражается симметрично относительно оси $x$. Каковы координаты образа $P''$?', a, b);
              e_txt := format('При осевой симметрии относительно оси $x$ абсцисса сохраняется, а ордината меняет знак: $P''(%s;\, -%s)$.', a, b);
            elsif ans = 1 then
              p_txt := format('Точка $P(%s;\, %s)$ отражается симметрично относительно оси $y$. Каковы координаты образа $P''$?', a, b);
              e_txt := format('При осевой симметрии относительно оси $y$ абсцисса меняет знак, а ордината сохраняется: $P''(-%s;\, %s)$.', a, b);
            else
              p_txt := format('Точка $P(%s;\, %s)$ подвергается центральной симметрии относительно начала координат $O(0;\, 0)$. Каковы координаты образа $P''$?', a, b);
              e_txt := format('При центральной симметрии относительно начала координат обе координаты меняют знак: $P''(-%s;\, -%s)$.', a, b);
            end if;
          end if;
      end case;
    elsif topic_kind = 'trigo_exp' then
      case variant
        when 0 then
          ans := c + 1;
          g := power(2, ans)::int;
          f_txt := format('$2^t = %s$', g);
          c_txt := format('$t = %s$', ans);
          o1 := format('$t = %s$', ans - 1);
          o2 := format('$t = %s$', ans + 1);
          o3 := format('$t = %s$', ans * 2);
          if lang = 'de' then
            p_txt := format('Löse die Exponentialgleichung $2^t = %s$ nach $t$ auf.', g);
            e_txt := format('Schreibe $%s$ als Zweierpotenz: $%s = 2^{%s}$. Durch Exponentenvergleich erhält man $t = %s$.', g, g, ans, ans);
          elsif lang = 'en' then
            p_txt := format('Solve the exponential equation $2^t = %s$ for $t$.', g);
            e_txt := format('Write $%s$ as a power of $2$: $%s = 2^{%s}$. Comparing exponents gives $t = %s$.', g, g, ans, ans);
          else
            p_txt := format('Решите показательное уравнение $2^t = %s$ относительно $t$.', g);
            e_txt := format('Представим $%s$ как степень двойки: $%s = 2^{%s}$. Приравнивая показатели, получаем $t = %s$.', g, g, ans, ans);
          end if;

        when 1 then
          f_txt := format('$p = +%s\,\%%$', a);
          c_txt := format('$q = 1%s0%s$', case when lang = 'en' then '.' else '{,}' end, a);
          o1 := format('$q = 0%s0%s$', case when lang = 'en' then '.' else '{,}' end, a);
          o2 := format('$q = 1%s%s$', case when lang = 'en' then '.' else '{,}' end, a);
          o3 := format('$q = 0%s9%s$', case when lang = 'en' then '.' else '{,}' end, 10 - a);
          if lang = 'de' then
            p_txt := format('Eine Größe wächst pro Jahr um $%s\,\%%$. Wie lautet der Wachstumsfaktor $q$?', a);
            e_txt := format('Für den Wachstumsfaktor gilt $q = 1 + \frac{p}{100} = 1 + \frac{%s}{100} = 1{,}0%s$.', a, a);
          elsif lang = 'en' then
            p_txt := format('A quantity grows by $%s\,\%%$ per year. What is the growth factor $q$?', a);
            e_txt := format('The growth factor is $q = 1 + \frac{p}{100} = 1 + \frac{%s}{100} = 1.0%s$.', a, a);
          else
            p_txt := format('Величина увеличивается на $%s\,\%%$ в год. Чему равен коэффициент роста $q$?', a);
            e_txt := format('Коэффициент роста равен $q = 1 + \frac{p}{100} = 1 + \frac{%s}{100} = 1{,}0%s$.', a, a);
          end if;

        when 2 then
          f_txt := format('$p = -%s\,\%%$', a);
          c_txt := format('$q = 0%s9%s$', case when lang = 'en' then '.' else '{,}' end, 10 - a);
          o1 := format('$q = 1%s0%s$', case when lang = 'en' then '.' else '{,}' end, a);
          o2 := format('$q = 0%s0%s$', case when lang = 'en' then '.' else '{,}' end, a);
          o3 := format('$q = -0%s0%s$', case when lang = 'en' then '.' else '{,}' end, a);
          if lang = 'de' then
            p_txt := format('Ein Wert nimmt pro Schritt um $%s\,\%%$ ab. Wie lautet der Abnahmefaktor $q$?', a);
            e_txt := format('Für den Abnahmefaktor gilt $q = 1 - \frac{p}{100} = 1 - \frac{%s}{100} = 0{,}9%s$.', a, 10 - a);
          elsif lang = 'en' then
            p_txt := format('A value decreases by $%s\,\%%$ per step. What is the decay factor $q$?', a);
            e_txt := format('The decay factor is $q = 1 - \frac{p}{100} = 1 - \frac{%s}{100} = 0.9%s$.', a, 10 - a);
          else
            p_txt := format('Величина уменьшается на $%s\,\%%$ на каждом шаге. Чему равен коэффициент убывания $q$?', a);
            e_txt := format('Коэффициент убывания равен $q = 1 - \frac{p}{100} = 1 - \frac{%s}{100} = 0{,}9%s$.', a, 10 - a);
          end if;

        when 3 then
          ans := a * power(2, d + 2)::int;
          g := c * (d + 2);
          f_txt := format('$N_0 = %s,\; T_{1/2} = %s\,\text{h},\; t = %s\,\text{h}$', ans, c, g);
          c_txt := format('$%s$', a);
          o1 := format('$%s$', 2 * a);
          o2 := format('$%s$', 3 * a);
          o3 := format('$%s$', 4 * a);
          if lang = 'de' then
            p_txt := format('Eine Substanz hat die Anfangsmasse $%s\,\text{mg}$ und die Halbwertszeit $%s\,\text{h}$. Wie viele $\text{mg}$ sind nach $%s\,\text{h}$ noch vorhanden?', ans, c, g);
            e_txt := format('Anzahl der Halbwertszeiten: $n = \frac{%s}{%s} = %s$. Somit verbleiben $\frac{%s}{2^{%s}} = %s\,\text{mg}$.', g, c, d + 2, ans, d + 2, a);
          elsif lang = 'en' then
            p_txt := format('A substance has an initial mass of $%s\,\text{mg}$ and a half-life of $%s\,\text{h}$. How many $\text{mg}$ remain after $%s\,\text{h}$?', ans, c, g);
            e_txt := format('Number of half-lives: $n = \frac{%s}{%s} = %s$. Thus $\frac{%s}{2^{%s}} = %s\,\text{mg}$ remain.', g, c, d + 2, ans, d + 2, a);
          else
            p_txt := format('Начальная масса вещества равна $%s\,\text{мг}$, а период полураспада составляет $%s\,\text{ч}$. Сколько $\text{мг}$ останется через $%s\,\text{ч}$?', ans, c, g);
            e_txt := format('Число периодов полураспада: $n = \frac{%s}{%s} = %s$. Тогда останется $\frac{%s}{2^{%s}} = %s\,\text{мг}$.', g, c, d + 2, ans, d + 2, a);
          end if;

        when 4 then
          ans := a + d;
          f_txt := format('$\ln(e^{%s}) + \log_{10}(10^{%s})$', a, d);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', a - d);
          o2 := format('$%s$', ans + 1);
          o3 := format('$%s$', 2 * a + d);
          if lang = 'de' then
            p_txt := 'Berechne den genauen Wert des Logarithmusausdrucks.';
            e_txt := format('Es gilt $\ln(e^{%s}) = %s$ und $\log_{10}(10^{%s}) = %s$. Die Summe ist $%s + %s = %s$.', a, a, d, d, a, d, ans);
          elsif lang = 'en' then
            p_txt := 'Evaluate the exact value of the logarithmic expression.';
            e_txt := format('We have $\ln(e^{%s}) = %s$ and $\log_{10}(10^{%s}) = %s$. Their sum is $%s + %s = %s$.', a, a, d, d, a, d, ans);
          else
            p_txt := 'Вычислите точное значение логарифмического выражения.';
            e_txt := format('По определению логарифма $\ln(e^{%s}) = %s$ и $\log_{10}(10^{%s}) = %s$. Сумма равна $%s + %s = %s$.', a, a, d, d, a, d, ans);
          end if;

        when 5 then
          f_txt := format('$\log_{10}(%s) + \log_{10}(%s)$', a, a + 1);
          c_txt := format('$\log_{10}(%s)$', a * (a + 1));
          o1 := format('$\log_{10}(%s)$', 2 * a + 1);
          o2 := format('$\log_{10}(%s)$', a * a);
          o3 := format('$\log_{10}(%s)$', a * (a + 2));
          if lang = 'de' then
            p_txt := 'Fasse die Summe mithilfe der Logarithmusgesetze zu einem einzigen Logarithmus zusammen.';
            e_txt := format('Nach dem Produktgesetz gilt $\log_{10}(u) + \log_{10}(v) = \log_{10}(u \cdot v)$, also $\log_{10}(%s \cdot %s) = \log_{10}(%s)$.', a, a + 1, a * (a + 1));
          elsif lang = 'en' then
            p_txt := 'Combine the sum into a single logarithm using the laws of logarithms.';
            e_txt := format('By the product law, $\log_{10}(u) + \log_{10}(v) = \log_{10}(u \cdot v)$, so $\log_{10}(%s \cdot %s) = \log_{10}(%s)$.', a, a + 1, a * (a + 1));
          else
            p_txt := 'Сверните сумму в один логарифм, используя свойства логарифмов.';
            e_txt := format('По свойству суммы логарифмов $\log_{10}(u) + \log_{10}(v) = \log_{10}(u \cdot v)$, поэтому $\log_{10}(%s \cdot %s) = \log_{10}(%s)$.', a, a + 1, a * (a + 1));
          end if;

        when 6 then
          case d
            when 1 then
              f_txt := '$30^\circ$';
              c_txt := '$\frac{\pi}{6}$';
              o1 := '$\frac{\pi}{3}$';
              o2 := '$\frac{\pi}{4}$';
              o3 := '$\frac{\pi}{2}$';
              ans := 30;
            when 2 then
              f_txt := '$45^\circ$';
              c_txt := '$\frac{\pi}{4}$';
              o1 := '$\frac{\pi}{3}$';
              o2 := '$\frac{\pi}{6}$';
              o3 := '$\frac{\pi}{2}$';
              ans := 45;
            when 3 then
              f_txt := '$60^\circ$';
              c_txt := '$\frac{\pi}{3}$';
              o1 := '$\frac{\pi}{6}$';
              o2 := '$\frac{\pi}{4}$';
              o3 := '$\frac{2\pi}{3}$';
              ans := 60;
            when 4 then
              f_txt := '$90^\circ$';
              c_txt := '$\frac{\pi}{2}$';
              o1 := '$\frac{\pi}{3}$';
              o2 := '$\frac{\pi}{4}$';
              o3 := '$\pi$';
              ans := 90;
            else
              f_txt := '$120^\circ$';
              c_txt := '$\frac{2\pi}{3}$';
              o1 := '$\frac{3\pi}{4}$';
              o2 := '$\frac{5\pi}{6}$';
              o3 := '$\frac{\pi}{3}$';
              ans := 120;
          end case;
          if lang = 'de' then
            p_txt := format('Rechne den Winkel $%s^\circ$ ins Bogenmaß um.', ans);
            e_txt := format('Multipliziere mit $\frac{\pi}{180^\circ}$: $%s^\circ \cdot \frac{\pi}{180^\circ} = %s$.', ans, replace(c_txt, '$', ''));
          elsif lang = 'en' then
            p_txt := format('Convert the angle $%s^\circ$ to radians.', ans);
            e_txt := format('Multiply by $\frac{\pi}{180^\circ}$: $%s^\circ \cdot \frac{\pi}{180^\circ} = %s$.', ans, replace(c_txt, '$', ''));
          else
            p_txt := format('Переведите угол $%s^\circ$ в радианы.', ans);
            e_txt := format('Умножим на $\frac{\pi}{180^\circ}$: $%s^\circ \cdot \frac{\pi}{180^\circ} = %s$.', ans, replace(c_txt, '$', ''));
          end if;

        when 7 then
          case y
            when 1 then
              f_txt := '$\frac{\pi}{6}$';
              c_txt := '$30^\circ$';
              o1 := '$45^\circ$';
              o2 := '$60^\circ$';
              o3 := '$90^\circ$';
              ans := 30;
            when 2 then
              f_txt := '$\frac{3\pi}{4}$';
              c_txt := '$135^\circ$';
              o1 := '$120^\circ$';
              o2 := '$150^\circ$';
              o3 := '$225^\circ$';
              ans := 135;
            when 3 then
              f_txt := '$\frac{2\pi}{3}$';
              c_txt := '$120^\circ$';
              o1 := '$60^\circ$';
              o2 := '$135^\circ$';
              o3 := '$150^\circ$';
              ans := 120;
            when 4 then
              f_txt := '$\frac{5\pi}{6}$';
              c_txt := '$150^\circ$';
              o1 := '$120^\circ$';
              o2 := '$135^\circ$';
              o3 := '$210^\circ$';
              ans := 150;
            else
              f_txt := '$\frac{3\pi}{2}$';
              c_txt := '$270^\circ$';
              o1 := '$180^\circ$';
              o2 := '$240^\circ$';
              o3 := '$300^\circ$';
              ans := 270;
          end case;
          if lang = 'de' then
            p_txt := format('Rechne den Winkel %s ins Gradmaß um.', f_txt);
            e_txt := format('Multipliziere mit $\frac{180^\circ}{\pi}$: $%s \cdot \frac{180^\circ}{\pi} = %s^\circ$.', replace(f_txt, '$', ''), ans);
          elsif lang = 'en' then
            p_txt := format('Convert the angle %s to degrees.', f_txt);
            e_txt := format('Multiply by $\frac{180^\circ}{\pi}$: $%s \cdot \frac{180^\circ}{\pi} = %s^\circ$.', replace(f_txt, '$', ''), ans);
          else
            p_txt := format('Переведите угол %s в градусы.', f_txt);
            e_txt := format('Умножим на $\frac{180^\circ}{\pi}$: $%s \cdot \frac{180^\circ}{\pi} = %s^\circ$.', replace(f_txt, '$', ''), ans);
          end if;

        when 8 then
          f_txt := format('$f(x) = -%s \sin(%s x) + %s$', a, b, c);
          c_txt := format('$%s$', a);
          o1 := format('$%s$', -a);
          o2 := format('$%s$', a + c);
          o3 := format('$%s$', 2 * a + c);
          if lang = 'de' then
            p_txt := 'Bestimme die Amplitude der trigonometrischen Funktion.';
            e_txt := format('Bei $f(x) = A \sin(bx) + c$ ist die Amplitude $|A| = |-%s| = %s$ (ohne Vorzeichen und ohne Verschiebung $+%s$).', a, a, c);
          elsif lang = 'en' then
            p_txt := 'Determine the amplitude of the trigonometric function.';
            e_txt := format('For $f(x) = A \sin(bx) + c$, the amplitude is $|A| = |-%s| = %s$ (always non-negative and independent of $+%s$).', a, a, c);
          else
            p_txt := 'Найдите амплитуду тригонометрической функции.';
            e_txt := format('Для функции $f(x) = A \sin(bx) + c$ амплитуда равна $|A| = |-%s| = %s$ (неотрицательна и не зависит от сдвига $+%s$).', a, a, c);
          end if;

        when 9 then
          f_txt := format('$f(x) = %s \sin(%s x)$', a, b);
          if b = 2 then
            c_txt := '$\pi$';
          elsif b % 2 = 0 then
            c_txt := format('$\frac{\pi}{%s}$', b / 2);
          else
            c_txt := format('$\frac{2\pi}{%s}$', b);
          end if;
          o1 := format('$%s\pi$', b);
          o2 := format('$\frac{\pi}{%s}$', b);
          o3 := format('$\frac{\pi}{%s}$', 2 * b);
          if lang = 'de' then
            p_txt := 'Bestimme die Periodenlänge $p$ der Funktion.';
            e_txt := format('Für $f(x) = a \sin(bx)$ gilt $p = \frac{2\pi}{b} = \frac{2\pi}{%s} = %s$.', b, replace(c_txt, '$', ''));
          elsif lang = 'en' then
            p_txt := 'Find the period $p$ of the function.';
            e_txt := format('For $f(x) = a \sin(bx)$, the period is $p = \frac{2\pi}{b} = \frac{2\pi}{%s} = %s$.', b, replace(c_txt, '$', ''));
          else
            p_txt := 'Найдите период $p$ данной функции.';
            e_txt := format('Для функции $f(x) = a \sin(bx)$ период равен $p = \frac{2\pi}{b} = \frac{2\pi}{%s} = %s$.', b, replace(c_txt, '$', ''));
          end if;

        when 10 then
          case d
            when 1 then
              f_txt := '$\sin(30^\circ)$';
              c_txt := '$\frac{1}{2}$';
              o1 := '$\frac{\sqrt{3}}{2}$';
              o2 := '$\frac{\sqrt{2}}{2}$';
              o3 := '$1$';
            when 2 then
              f_txt := '$\cos(60^\circ)$';
              c_txt := '$\frac{1}{2}$';
              o1 := '$\frac{\sqrt{3}}{2}$';
              o2 := '$\frac{\sqrt{2}}{2}$';
              o3 := '$0$';
            when 3 then
              f_txt := '$\tan(45^\circ)$';
              c_txt := '$1$';
              o1 := '$\frac{1}{2}$';
              o2 := '$\frac{\sqrt{2}}{2}$';
              o3 := '$\sqrt{3}$';
            when 4 then
              f_txt := '$\sin(60^\circ)$';
              c_txt := '$\frac{\sqrt{3}}{2}$';
              o1 := '$\frac{1}{2}$';
              o2 := '$\frac{\sqrt{2}}{2}$';
              o3 := '$1$';
            else
              f_txt := '$\cos(45^\circ)$';
              c_txt := '$\frac{\sqrt{2}}{2}$';
              o1 := '$\frac{1}{2}$';
              o2 := '$\frac{\sqrt{3}}{2}$';
              o3 := '$1$';
          end case;
          if lang = 'de' then
            p_txt := 'Gib den exakten Wert des trigonometrischen Ausdrucks an.';
            e_txt := format('Aus den Standardwerten am Einheitskreis bzw. im rechtwinkligen Dreieck folgt $%s = %s$.', replace(f_txt, '$', ''), replace(c_txt, '$', ''));
          elsif lang = 'en' then
            p_txt := 'Give the exact value of the trigonometric expression.';
            e_txt := format('From the standard unit circle and special triangle values, $%s = %s$.', replace(f_txt, '$', ''), replace(c_txt, '$', ''));
          else
            p_txt := 'Найдите точное значение тригонометрического выражения.';
            e_txt := format('По табличным значениям на единичной окружности получаем $%s = %s$.', replace(f_txt, '$', ''), replace(c_txt, '$', ''));
          end if;

        else
          ans := a + c;
          f_txt := format('$f(x) = %s \cdot %s^x + %s$', a, b, c);
          c_txt := format('$(0;\, %s)$', ans);
          o1 := format('$(0;\, %s)$', c);
          o2 := '$(0;\, 1)$';
          o3 := format('$(0;\, %s)$', a * b + c);
          if lang = 'de' then
            p_txt := 'Bestimme den Schnittpunkt des Graphen der Exponentialfunktion mit der $y$-Achse.';
            e_txt := format('Für den Schnittpunkt mit der $y$-Achse setzt man $x = 0$: $f(0) = %s \cdot %s^0 + %s = %s \cdot 1 + %s = %s$, also $S_y(0;\, %s)$. (Die waagerechte Asymptote ist $y = %s$.)', a, b, c, a, c, ans, ans, c);
          elsif lang = 'en' then
            p_txt := 'Find the point where the graph of the exponential function intersects the $y$-axis.';
            e_txt := format('Set $x = 0$: $f(0) = %s \cdot %s^0 + %s = %s \cdot 1 + %s = %s$, so the intersection point is $(0;\, %s)$. (The horizontal asymptote is $y = %s$.)', a, b, c, a, c, ans, ans, c);
          else
            p_txt := 'Найдите точку пересечения графика показательной функции с осью $y$.';
            e_txt := format('Подставим $x = 0$: $f(0) = %s \cdot %s^0 + %s = %s \cdot 1 + %s = %s$, значит точка пересечения равна $(0;\, %s)$. (Горизонтальная асимптота: $y = %s$.)', a, b, c, a, c, ans, ans, c);
          end if;
      end case;

    elsif topic_kind = 'analysis' then
      case variant
        when 0 then
          f_txt := format('$f(x) = %sx^3 + %sx^2 + %sx + %s$', a, b, c, d);
          c_txt := format('$f''(x) = %sx^2 + %sx + %s$', 3 * a, 2 * b, c);
          o1 := format('$f''(x) = %sx^2 + %sx + %s$', 3 * a, 2 * b, c + d);
          o2 := format('$f''(x) = %sx^2 + %sx + %s$', a, b, c);
          o3 := format('$f''(x) = %sx^3 + %sx^2 + %s$', 3 * a, 2 * b, c);
          if lang = 'de' then
            p_txt := 'Bestimme die erste Ableitung $f''(x)$ mit der Potenz- und Summenregel.';
            e_txt := format('Potenzregel gliedweise anwenden: $(%sx^3)'' = %sx^2$, $(%sx^2)'' = %sx$, $(%sx)'' = %s$ und $(%s)'' = 0$.', a, 3 * a, b, 2 * b, c, c, d);
          elsif lang = 'en' then
            p_txt := 'Find the first derivative $f''(x)$ using the power and sum rules.';
            e_txt := format('Differentiate term by term: $(%sx^3)'' = %sx^2$, $(%sx^2)'' = %sx$, $(%sx)'' = %s$, and $(%s)'' = 0$.', a, 3 * a, b, 2 * b, c, c, d);
          else
            p_txt := 'Найдите первую производную $f''(x)$ по степенному правилу и правилу суммы.';
            e_txt := format('Дифференцируем почленно: $(%sx^3)'' = %sx^2$, $(%sx^2)'' = %sx$, $(%sx)'' = %s$, а $(%s)'' = 0$.', a, 3 * a, b, 2 * b, c, c, d);
          end if;

        when 1 then
          ans := 2 * d + a;
          f_txt := format('$f(x) = x^2 + %sx + %s,\; x_0 = %s$', a, b, d);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', d * d + a * d + b);
          o2 := format('$%s$', 2 * d);
          o3 := format('$%s$', ans - 1);
          if lang = 'de' then
            p_txt := format('Berechne die Steigung der Tangente an den Graphen von $f$ an der Stelle $x_0 = %s$.', d);
            e_txt := format('Die Ableitung lautet $f''(x) = 2x + %s$. Einsetzen von $x_0 = %s$ liefert $f''(%s) = 2 \cdot %s + %s = %s$.', a, d, d, d, a, ans);
          elsif lang = 'en' then
            p_txt := format('Compute the slope of the tangent line to the graph of $f$ at $x_0 = %s$.', d);
            e_txt := format('The derivative is $f''(x) = 2x + %s$. Evaluating at $x_0 = %s$ gives $f''(%s) = 2 \cdot %s + %s = %s$.', a, d, d, d, a, ans);
          else
            p_txt := format('Вычислите угловой коэффициент касательной к графику функции $f$ в точке $x_0 = %s$.', d);
            e_txt := format('Производная равна $f''(x) = 2x + %s$. Подставив $x_0 = %s$, получим $f''(%s) = 2 \cdot %s + %s = %s$.', a, d, d, d, a, ans);
          end if;

        when 2 then
          f_txt := format('$f(x) = (%sx + %s)^{%s}$', a, b, c + 1);
          c_txt := format('$f''(x) = %s(%sx + %s)^{%s}$', a * (c + 1), a, b, c);
          o1 := format('$f''(x) = %s(%sx + %s)^{%s}$', c + 1, a, b, c);
          o2 := format('$f''(x) = %s(%sx + %s)^{%s}$', a * (c + 1), a, b, c + 1);
          o3 := format('$f''(x) = %s(%sx + %s)^{%s}$', a * c, a, b, c);
          if lang = 'de' then
            p_txt := 'Leite die verkettete Funktion mit der Kettenregel ab.';
            e_txt := format('Äußere Ableitung mal innere Ableitung: $f''(x) = %s(%sx + %s)^{%s} \cdot %s = %s(%sx + %s)^{%s}$.', c + 1, a, b, c, a, a * (c + 1), a, b, c);
          elsif lang = 'en' then
            p_txt := 'Differentiate the composite function using the chain rule.';
            e_txt := format('Outer derivative times inner derivative: $f''(x) = %s(%sx + %s)^{%s} \cdot %s = %s(%sx + %s)^{%s}$.', c + 1, a, b, c, a, a * (c + 1), a, b, c);
          else
            p_txt := 'Найдите производную сложной функции по цепному правилу.';
            e_txt := format('Производная внешней функции на производную внутренней: $f''(x) = %s(%sx + %s)^{%s} \cdot %s = %s(%sx + %s)^{%s}$.', c + 1, a, b, c, a, a * (c + 1), a, b, c);
          end if;

        when 3 then
          f_txt := format('$f(x) = (%sx + %s)e^x$', a, b);
          c_txt := format('$f''(x) = (%sx + %s)e^x$', a, a + b);
          o1 := format('$f''(x) = %se^x$', a);
          o2 := format('$f''(x) = (%sx + %s)e^x$', a, b);
          o3 := format('$f''(x) = (%sx + %s)e^x$', a, b + 1);
          if lang = 'de' then
            p_txt := 'Bestimme die Ableitung mithilfe der Produktregel.';
            e_txt := format('Mit $(u \cdot v)'' = u''v + uv''$ erhält man $f''(x) = %s \cdot e^x + (%sx + %s) \cdot e^x = (%sx + %s)e^x$.', a, a, b, a, a + b);
          elsif lang = 'en' then
            p_txt := 'Find the derivative using the product rule.';
            e_txt := format('By $(u \cdot v)'' = u''v + uv''$, we get $f''(x) = %s \cdot e^x + (%sx + %s) \cdot e^x = (%sx + %s)e^x$.', a, a, b, a, a + b);
          else
            p_txt := 'Найдите производную функции с помощью правила произведения.';
            e_txt := format('По формуле $(u \cdot v)'' = u''v + uv''$ получаем $f''(x) = %s \cdot e^x + (%sx + %s) \cdot e^x = (%sx + %s)e^x$.', a, a, b, a, a + b);
          end if;

        when 4 then
          f_txt := format('$f(x) = x^2 - %sx + %s$', 2 * a, b);
          c_txt := format('$(%s, \infty)$', a);
          o1 := format('$(-\infty, %s)$', a);
          o2 := format('$(%s, \infty)$', -a);
          o3 := format('$(%s, \infty)$', 2 * a);
          if lang = 'de' then
            p_txt := 'Auf welchem offenen Intervall ist $f$ streng monoton steigend ($f''(x) > 0$)?';
            e_txt := format('Es ist $f''(x) = 2x - %s$. Die Bedingung $2x - %s > 0$ führt zu $x > %s$, also zum Intervall $(%s, \infty)$.', 2 * a, 2 * a, a, a);
          elsif lang = 'en' then
            p_txt := 'On which open interval is $f$ strictly increasing ($f''(x) > 0$)?';
            e_txt := format('We have $f''(x) = 2x - %s$. Solving $2x - %s > 0$ gives $x > %s$, which is the interval $(%s, \infty)$.', 2 * a, 2 * a, a, a);
          else
            p_txt := 'На каком открытом интервале функция $f$ строго возрастает ($f''(x) > 0$)?';
            e_txt := format('Производная равна $f''(x) = 2x - %s$. Неравенство $2x - %s > 0$ даёт $x > %s$, то есть интервал $(%s, \infty)$.', 2 * a, 2 * a, a, a);
          end if;

        when 5 then
          f_txt := format('$f(x) = x^3 - %sx + %s$', 3 * c * c, d);
          c_txt := format('$x = %s$', c);
          o1 := format('$x = %s$', -c);
          o2 := '$x = 0$';
          o3 := format('$x = %s$', c * c);
          if lang = 'de' then
            p_txt := 'An welcher Stelle $x$ besitzt $f$ ein lokales Minimum?';
            e_txt := format('$f''(x) = 3x^2 - %s = 0 \Rightarrow x = \pm %s$. Mit $f''''(x) = 6x$ gilt $f''''(%s) = %s > 0$, also liegt bei $x = %s$ ein lokales Minimum.', 3 * c * c, c, c, 6 * c, c);
          elsif lang = 'en' then
            p_txt := 'At which value of $x$ does $f$ have a local minimum?';
            e_txt := format('$f''(x) = 3x^2 - %s = 0 \Rightarrow x = \pm %s$. Since $f''''(x) = 6x$, we have $f''''(%s) = %s > 0$, so $x = %s$ is a local minimum.', 3 * c * c, c, c, 6 * c, c);
          else
            p_txt := 'В какой точке $x$ функция $f$ имеет локальный минимум?';
            e_txt := format('$f''(x) = 3x^2 - %s = 0 \Rightarrow x = \pm %s$. Так как $f''''(x) = 6x$ и $f''''(%s) = %s > 0$, минимум достигается при $x = %s$.', 3 * c * c, c, c, 6 * c, c);
          end if;

        when 6 then
          f_txt := format('$f(x) = x^3 - %sx^2 + %sx + %s$', 3 * a, b, c);
          c_txt := format('$x = %s$', a);
          o1 := format('$x = %s$', -a);
          o2 := format('$x = %s$', 3 * a);
          o3 := format('$x = %s$', 2 * a);
          if lang = 'de' then
            p_txt := 'Bestimme die Wendestelle $x_W$ (Krümmungswechsel) der Funktion $f$.';
            e_txt := format('$f''(x) = 3x^2 - %sx + %s$, $f''''(x) = 6x - %s$ und $f''''''(x) = 6 \neq 0$. Aus $f''''(x) = 0$ folgt $x_W = %s$ mit Vorzeichenwechsel von $f''''$ von $-$ nach $+$.', 6 * a, b, 6 * a, a);
          elsif lang = 'en' then
            p_txt := 'Find the $x$-coordinate of the inflection point of $f$.';
            e_txt := format('$f''(x) = 3x^2 - %sx + %s$, $f''''(x) = 6x - %s$, and $f''''''(x) = 6 \neq 0$. Setting $f''''(x) = 0$ yields $x_W = %s$, where $f''''$ changes sign from $-$ to $+$.', 6 * a, b, 6 * a, a);
          else
            p_txt := 'Найдите абсциссу точки перегиба функции $f$.';
            e_txt := format('$f''(x) = 3x^2 - %sx + %s$, $f''''(x) = 6x - %s$ и $f''''''(x) = 6 \neq 0$. Из $f''''(x) = 0$ получаем $x_W = %s$ со сменой знака $f''''$ с $-$ на $+$.', 6 * a, b, 6 * a, a);
          end if;

        when 7 then
          f_txt := format('$f(x) = %sx^2 + %sx + %s$', 3 * a, 2 * b, c);
          c_txt := format('$F(x) = %sx^3 + %sx^2 + %sx$', a, b, c);
          o1 := format('$F(x) = %sx^3 + %sx^2 + %sx$', 3 * a, 2 * b, c);
          o2 := format('$F(x) = %sx + %s$', 6 * a, 2 * b);
          o3 := format('$F(x) = %sx^3 + %sx^2 + %s$', a, b, c);
          if lang = 'de' then
            p_txt := 'Welche Funktion $F(x)$ ist eine Stammfunktion von $f(x)$?';
            e_txt := format('Beim Integrieren erhöht sich der Exponent um $1$ und man teilt durch den neuen Exponenten: $F(x) = %sx^3 + %sx^2 + %sx$ (allgemein $+ C$ mit $C \in \mathbb{R}$; Probe: $F''(x) = f(x)$).', a, b, c);
          elsif lang = 'en' then
            p_txt := 'Which function $F(x)$ is an antiderivative of $f(x)$?';
            e_txt := format('Integrating term by term increases each exponent by $1$ and divides by the new exponent: $F(x) = %sx^3 + %sx^2 + %sx$ (up to an arbitrary constant $+ C$; check: $F''(x) = f(x)$).', a, b, c);
          else
            p_txt := 'Какая функция $F(x)$ является первообразной для $f(x)$?';
            e_txt := format('Интегрируя почленно, увеличиваем степень на $1$ и делим на новый показатель: $F(x) = %sx^3 + %sx^2 + %sx$ (с точностью до константы $+ C$; проверка: $F''(x) = f(x)$).', a, b, c);
          end if;

        when 8 then
          ans := d * d * d + a * d * d;
          f_txt := format('$\int_0^{%s} (3x^2 + %sx)\,dx$', d, 2 * a);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 3 * d * d + 2 * a * d);
          o2 := format('$%s$', 2 * ans);
          o3 := format('$%s$', ans - 1);
          if lang = 'de' then
            p_txt := 'Berechne das bestimmte Integral.';
            e_txt := format('Eine Stammfunktion ist $F(x) = x^3 + %sx^2$. Damit gilt $F(%s) - F(0) = (%s^3 + %s \cdot %s^2) - 0 = %s$.', a, d, d, a, d, ans);
          elsif lang = 'en' then
            p_txt := 'Evaluate the definite integral.';
            e_txt := format('An antiderivative is $F(x) = x^3 + %sx^2$. Thus $F(%s) - F(0) = (%s^3 + %s \cdot %s^2) - 0 = %s$.', a, d, d, a, d, ans);
          else
            p_txt := 'Вычислите определённый интеграл.';
            e_txt := format('Первообразная равна $F(x) = x^3 + %sx^2$. Тогда $F(%s) - F(0) = (%s^3 + %s \cdot %s^2) - 0 = %s$.', a, d, d, a, d, ans);
          end if;

        when 9 then
          f_txt := format('$f(x) = %s\ln(x) + %sx$', a, b);
          c_txt := format('$f''(x) = \frac{%s}{x} + %s$', a, b);
          o1 := format('$f''(x) = %s\ln(x) + %s$', a, b);
          o2 := format('$f''(x) = \frac{1}{%sx} + %s$', a, b);
          o3 := format('$f''(x) = \frac{%s}{x^2} + %s$', a, b);
          if lang = 'de' then
            p_txt := 'Bestimme die Ableitung von $f(x)$ für $x > 0$.';
            e_txt := format('Es gilt $(\ln(x))'' = \frac{1}{x}$. Mit Faktor- und Summenregel folgt $f''(x) = \frac{%s}{x} + %s$.', a, b);
          elsif lang = 'en' then
            p_txt := 'Find the derivative of $f(x)$ for $x > 0$.';
            e_txt := format('Since $(\ln(x))'' = \frac{1}{x}$, the constant multiple and sum rules give $f''(x) = \frac{%s}{x} + %s$.', a, b);
          else
            p_txt := 'Найдите производную функции $f(x)$ при $x > 0$.';
            e_txt := format('Так как $(\ln(x))'' = \frac{1}{x}$, получаем $f''(x) = \frac{%s}{x} + %s$.', a, b);
          end if;

        when 10 then
          if d % 2 = 0 then
            f_txt := format('$\lim_{x \to -\infty} (-%sx^3 + %sx^2 + %s)$', a, b, c);
            c_txt := '$+\infty$';
            o1 := '$-\infty$';
            o2 := '$0$';
            o3 := format('$%s$', -a);
            if lang = 'de' then
              p_txt := 'Bestimme das Globalverhalten (Grenzwert) des Polynoms für $x \to -\infty$.';
              e_txt := format('Der Leitkoeffizient bestimmt das Verhalten: Für $x \to -\infty$ geht $x^3 \to -\infty$, also geht $-%sx^3 \to +\infty$.', a);
            elsif lang = 'en' then
              p_txt := 'Determine the limit of the polynomial as $x \to -\infty$.';
              e_txt := format('The leading term dominates: as $x \to -\infty$, $x^3 \to -\infty$, so $-%sx^3 \to +\infty$.', a);
            else
              p_txt := 'Найдите предел многочлена при $x \to -\infty$.';
              e_txt := format('Поведение на бесконечности определяет старший член: при $x \to -\infty$ имеем $x^3 \to -\infty$, значит $-%sx^3 \to +\infty$.', a);
            end if;
          else
            f_txt := format('$\lim_{x \to -\infty} (%sx^3 - %sx^2 + %s)$', a, b, c);
            c_txt := '$-\infty$';
            o1 := '$+\infty$';
            o2 := '$0$';
            o3 := format('$%s$', a);
            if lang = 'de' then
              p_txt := 'Bestimme das Globalverhalten (Grenzwert) des Polynoms für $x \to -\infty$.';
              e_txt := format('Der Leitkoeffizient bestimmt das Verhalten: Für $x \to -\infty$ geht $x^3 \to -\infty$, und mit $+%s > 0$ folgt $%sx^3 \to -\infty$.', a, a);
            elsif lang = 'en' then
              p_txt := 'Determine the limit of the polynomial as $x \to -\infty$.';
              e_txt := format('The leading term dominates: as $x \to -\infty$, $x^3 \to -\infty$, and since $%s > 0$, we get $%sx^3 \to -\infty$.', a, a);
            else
              p_txt := 'Найдите предел многочлена при $x \to -\infty$.';
              e_txt := format('Поведение на бесконечности определяет старший член: при $x \to -\infty$ имеем $x^3 \to -\infty$, и так как $%s > 0$, получаем $%sx^3 \to -\infty$.', a, a);
            end if;
          end if;

        else
          f_txt := format('$f(x) = \frac{%s}{x - %s} + %s$', b, a, c);
          c_txt := format('$x = %s$', a);
          o1 := format('$x = %s$', -a);
          o2 := format('$y = %s$', c);
          o3 := '$x = 0$';
          if lang = 'de' then
            p_txt := 'Gib die Gleichung der senkrechten Asymptote von $f$ an.';
            e_txt := format('Der Nenner wird bei $x = %s$ null, während der Zähler $%s \neq 0$ ist. Daher liegt bei $x = %s$ eine Polstelle mit der senkrechten Asymptote $x = %s$.', a, b, a, a);
          elsif lang = 'en' then
            p_txt := 'State the equation of the vertical asymptote of $f$.';
            e_txt := format('The denominator equals zero at $x = %s$ while the numerator $%s \neq 0$, so the vertical asymptote is $x = %s$.', a, b, a);
          else
            p_txt := 'Укажите уравнение вертикальной асимптоты функции $f$.';
            e_txt := format('Знаменатель обращается в нуль при $x = %s$, а числитель $%s \neq 0$, поэтому вертикальная асимптота задаётся уравнением $x = %s$.', a, b, a);
          end if;
      end case;

    elsif topic_kind = 'stochastik' then
      case variant
        when 0 then
          case d
            when 1 then
              f_txt := '$P(\text{even on } 6\text{-sided die})$';
              c_txt := '$\frac{1}{2}$';
              o1 := '$\frac{1}{3}$';
              o2 := '$\frac{1}{6}$';
              o3 := '$\frac{2}{3}$';
              if lang = 'de' then
                f_txt := '$P(\text{gerade Zahl beim Würfel})$';
                p_txt := 'Ein fairer $6$-seitiger Würfel wird einmal geworfen. Wie groß ist die Wahrscheinlichkeit für eine gerade Augenzahl?';
                e_txt := 'Es gibt $3$ günstige Ergebnisse ($\{2, 4, 6\}$) von $6$ möglichen, also $P = \frac{3}{6} = \frac{1}{2}$.';
              elsif lang = 'en' then
                p_txt := 'A fair $6$-sided die is rolled once. What is the probability of rolling an even number?';
                e_txt := 'There are $3$ favorable outcomes ($\{2, 4, 6\}$) out of $6$ equally likely outcomes, so $P = \frac{3}{6} = \frac{1}{2}$.';
              else
                f_txt := '$P(\text{чётное число на кубике})$';
                p_txt := 'Честный шестигранный кубик бросают один раз. Какова вероятность выпадения чётного числа?';
                e_txt := 'Из $6$ равновозможных исходов благоприятны $3$ ($\{2, 4, 6\}$), поэтому $P = \frac{3}{6} = \frac{1}{2}$.';
              end if;
            when 2 then
              f_txt := '$P(X > 4)$';
              c_txt := '$\frac{1}{3}$';
              o1 := '$\frac{1}{2}$';
              o2 := '$\frac{1}{6}$';
              o3 := '$\frac{2}{3}$';
              if lang = 'de' then
                p_txt := 'Ein fairer $6$-seitiger Würfel wird einmal geworfen. Wie groß ist die Wahrscheinlichkeit für eine Zahl größer als $4$?';
                e_txt := 'Günstige Ergebnisse sind $\{5, 6\}$ ($2$ von $6$), also $P(X > 4) = \frac{2}{6} = \frac{1}{3}$.';
              elsif lang = 'en' then
                p_txt := 'A fair $6$-sided die is rolled once. What is the probability of rolling a number greater than $4$?';
                e_txt := 'The favorable outcomes are $\{5, 6\}$ ($2$ out of $6$), so $P(X > 4) = \frac{2}{6} = \frac{1}{3}$.';
              else
                p_txt := 'Честный шестигранный кубик бросают один раз. Какова вероятность выпадения числа больше $4$?';
                e_txt := 'Благоприятны исходы $\{5, 6\}$ ($2$ из $6$), значит $P(X > 4) = \frac{2}{6} = \frac{1}{3}$.';
              end if;
            when 3 then
              f_txt := '$P(X = 6)$';
              c_txt := '$\frac{1}{6}$';
              o1 := '$\frac{1}{3}$';
              o2 := '$\frac{1}{2}$';
              o3 := '$\frac{1}{5}$';
              if lang = 'de' then
                p_txt := 'Ein fairer $6$-seitiger Würfel wird einmal geworfen. Wie groß ist die Wahrscheinlichkeit für eine $6$?';
                e_txt := 'Bei einem Laplace-Würfel hat jede der $6$ Seiten dieselbe Wahrscheinlichkeit $\frac{1}{6}$.';
              elsif lang = 'en' then
                p_txt := 'A fair $6$-sided die is rolled once. What is the probability of rolling a $6$?';
                e_txt := 'On a fair $6$-sided die, each of the $6$ faces is equally likely, so $P(X = 6) = \frac{1}{6}$.';
              else
                p_txt := 'Честный шестигранный кубик бросают один раз. Какова вероятность выпадения шестёрки?';
                e_txt := 'У честного кубика все $6$ граней равновероятны, поэтому $P(X = 6) = \frac{1}{6}$.';
              end if;
            when 4 then
              f_txt := '$P(\text{Ace from } 52\text{ cards})$';
              c_txt := '$\frac{1}{13}$';
              o1 := '$\frac{1}{4}$';
              o2 := '$\frac{1}{52}$';
              o3 := '$\frac{4}{13}$';
              if lang = 'de' then
                f_txt := '$P(\text{Ass aus } 52\text{ Karten})$';
                p_txt := 'Aus einem gut gemischten $52$-Karten-Blatt wird eine Karte gezogen. Wie groß ist die Wahrscheinlichkeit für ein Ass?';
                e_txt := 'Es gibt $4$ Asse unter $52$ Karten, also $P = \frac{4}{52} = \frac{1}{13}$.';
              elsif lang = 'en' then
                p_txt := 'One card is drawn from a standard $52$-card deck. What is the probability of drawing an Ace?';
                e_txt := 'There are $4$ Aces in a $52$-card deck, so $P = \frac{4}{52} = \frac{1}{13}$.';
              else
                f_txt := '$P(\text{туз из } 52\text{ карт})$';
                p_txt := 'Из стандартной колоды в $52$ карты вытягивают одну карту. Какова вероятность вытянуть туз?';
                e_txt := 'В колоде $4$ туза из $52$ карт, поэтому $P = \frac{4}{52} = \frac{1}{13}$.';
              end if;
            else
              f_txt := '$P(\text{Hearts from } 52\text{ cards})$';
              c_txt := '$\frac{1}{4}$';
              o1 := '$\frac{1}{13}$';
              o2 := '$\frac{1}{2}$';
              o3 := '$\frac{1}{52}$';
              if lang = 'de' then
                f_txt := '$P(\text{Herz aus } 52\text{ Karten})$';
                p_txt := 'Aus einem gut gemischten $52$-Karten-Blatt wird eine Karte gezogen. Wie groß ist die Wahrscheinlichkeit für Herz?';
                e_txt := 'Es gibt $13$ Herzkarten unter $52$ Karten, also $P = \frac{13}{52} = \frac{1}{4}$.';
              elsif lang = 'en' then
                p_txt := 'One card is drawn from a standard $52$-card deck. What is the probability of drawing a Heart?';
                e_txt := 'There are $13$ Hearts in a $52$-card deck, so $P = \frac{13}{52} = \frac{1}{4}$.';
              else
                f_txt := '$P(\text{червы из } 52\text{ карт})$';
                p_txt := 'Из стандартной колоды в $52$ карты вытягивают одну карту. Какова вероятность вытянуть карту масти червы?';
                e_txt := 'В колоде $13$ карт масти червы из $52$ карт, поэтому $P = \frac{13}{52} = \frac{1}{4}$.';
              end if;
          end case;

        when 1 then
          f_txt := format('$P(A) = \frac{1}{%s}$', b);
          c_txt := format('$\frac{%s}{%s}$', b - 1, b);
          o1 := format('$\frac{1}{%s}$', b + 1);
          o2 := format('$\frac{%s}{%s}$', b, b + 1);
          o3 := format('$-\frac{1}{%s}$', b);
          if lang = 'de' then
            p_txt := format('Es gilt $P(A) = \frac{1}{%s}$. Berechne die Wahrscheinlichkeit des Gegenereignisses $P(\overline{A})$.', b);
            e_txt := format('Mit der Gegenwahrscheinlichkeit gilt $P(\overline{A}) = 1 - P(A) = 1 - \frac{1}{%s} = \frac{%s}{%s}$.', b, b - 1, b);
          elsif lang = 'en' then
            p_txt := format('Given $P(A) = \frac{1}{%s}$, find the probability of the complementary event $P(\overline{A})$.', b);
            e_txt := format('By the complement rule, $P(\overline{A}) = 1 - P(A) = 1 - \frac{1}{%s} = \frac{%s}{%s}$.', b, b - 1, b);
          else
            p_txt := format('Дано $P(A) = \frac{1}{%s}$. Найдите вероятность противоположного события $P(\overline{A})$.', b);
            e_txt := format('По правилу противоположного события $P(\overline{A}) = 1 - P(A) = 1 - \frac{1}{%s} = \frac{%s}{%s}$.', b, b - 1, b);
          end if;

        when 2 then
          g := d + 2;
          ans := power(2, g)::int;
          f_txt := format('$n = %s,\; P(\text{H}) = \frac{1}{2}$', g);
          c_txt := format('$\frac{1}{%s}$', ans);
          o1 := format('$\frac{1}{%s}$', 2 * g);
          o2 := format('$\frac{1}{%s}$', g);
          o3 := format('$\frac{%s}{%s}$', g, ans);
          if lang = 'de' then
            f_txt := format('$n = %s,\; P(\text{Kopf}) = \frac{1}{2}$', g);
            p_txt := format('Eine faire Münze wird $%s$-mal geworfen. Wie groß ist die Wahrscheinlichkeit, bei allen $%s$ Würfen Kopf zu erhalten?', g, g);
            e_txt := format('Nach der 1. Pfadregel (UND-Regel) werden die Wahrscheinlichkeiten multipliziert: $\left(\frac{1}{2}\right)^{%s} = \frac{1}{%s}$.', g, ans);
          elsif lang = 'en' then
            p_txt := format('A fair coin is tossed $%s$ times. What is the probability of getting Heads on all $%s$ tosses?', g, g);
            e_txt := format('By the tree multiplication rule (AND), multiply along the branch: $\left(\frac{1}{2}\right)^{%s} = \frac{1}{%s}$.', g, ans);
          else
            f_txt := format('$n = %s,\; P(\text{орёл}) = \frac{1}{2}$', g);
            p_txt := format('Честную монету подбрасывают $%s$ раз(а). Какова вероятность, что во всех $%s$ бросках выпадет орёл?', g, g);
            e_txt := format('По правилу умножения вероятностей (И) перемножаем вдоль ветви дерева: $\left(\frac{1}{2}\right)^{%s} = \frac{1}{%s}$.', g, ans);
          end if;

        when 3 then
          ans := a * c;
          f_txt := format('$n = %s,\; p = 0%s0%s$', 100 * a, case when lang = 'en' then '.' else '{,}' end, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 10 * a * c);
          o2 := format('$%s$', a * (100 - c));
          o3 := format('$%s$', 10 * c);
          if lang = 'de' then
            p_txt := format('Eine Zufallsgröße ist binomialverteilt mit $n = %s$ und $p = 0{,}0%s$. Berechne den Erwartungswert $\mu$.', 100 * a, c);
            e_txt := format('Der Erwartungswert einer Binomialverteilung lautet $\mu = n \cdot p = %s \cdot 0{,}0%s = %s$.', 100 * a, c, ans);
          elsif lang = 'en' then
            p_txt := format('A random variable is binomially distributed with $n = %s$ and $p = 0.0%s$. Find the expected value $\mu$.', 100 * a, c);
            e_txt := format('The expected value of a binomial distribution is $\mu = n \cdot p = %s \cdot 0.0%s = %s$.', 100 * a, c, ans);
          else
            p_txt := format('Случайная величина имеет биномиальное распределение с $n = %s$ и $p = 0{,}0%s$. Найдите математическое ожидание $\mu$.', 100 * a, c);
            e_txt := format('Математическое ожидание биномиального распределения равно $\mu = n \cdot p = %s \cdot 0{,}0%s = %s$.', 100 * a, c, ans);
          end if;

        when 4 then
          ans := d * c * (10 - c);
          f_txt := format('$n = %s,\; p = 0%s%s$', 100 * d, case when lang = 'en' then '.' else '{,}' end, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 10 * d * c);
          o2 := format('$%s$', d * c);
          o3 := format('$%s$', d * c * (11 - c));
          if lang = 'de' then
            p_txt := format('Für eine Binomialverteilung gilt $n = %s$ und $p = 0{,}%s$. Berechne die Varianz $\sigma^2$.', 100 * d, c);
            e_txt := format('Die Varianz beträgt $\sigma^2 = n \cdot p \cdot (1 - p) = %s \cdot 0{,}%s \cdot 0{,}%s = %s$.', 100 * d, c, 10 - c, ans);
          elsif lang = 'en' then
            p_txt := format('For a binomial distribution with $n = %s$ and $p = 0.%s$, compute the variance $\sigma^2$.', 100 * d, c);
            e_txt := format('The variance is $\sigma^2 = n \cdot p \cdot (1 - p) = %s \cdot 0.%s \cdot 0.%s = %s$.', 100 * d, c, 10 - c, ans);
          else
            p_txt := format('Для биномиального распределения даны $n = %s$ и $p = 0{,}%s$. Вычислите дисперсию $\sigma^2$.', 100 * d, c);
            e_txt := format('Дисперсия равна $\sigma^2 = n \cdot p \cdot (1 - p) = %s \cdot 0{,}%s \cdot 0{,}%s = %s$.', 100 * d, c, 10 - c, ans);
          end if;

        when 5 then
          g := a + 2;
          ans := (g * (g - 1)) / 2;
          f_txt := format('$\binom{%s}{2}$', g);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', g * (g - 1));
          o2 := format('$%s$', g);
          o3 := format('$%s$', ans - 1);
          if lang = 'de' then
            p_txt := format('Berechne den Binomialkoeffizienten $\binom{%s}{2}$.', g);
            e_txt := format('Mit $\binom{n}{k} = \frac{n!}{k!(n-k)!}$ gilt $\binom{%s}{2} = \frac{%s \cdot %s}{2 \cdot 1} = %s$.', g, g, g - 1, ans);
          elsif lang = 'en' then
            p_txt := format('Evaluate the binomial coefficient $\binom{%s}{2}$.', g);
            e_txt := format('Using $\binom{n}{k} = \frac{n!}{k!(n-k)!}$, we get $\binom{%s}{2} = \frac{%s \cdot %s}{2 \cdot 1} = %s$.', g, g, g - 1, ans);
          else
            p_txt := format('Вычислите биномиальный коэффициент $\binom{%s}{2}$.', g);
            e_txt := format('По формуле $\binom{n}{k} = \frac{n!}{k!(n-k)!}$ получаем $\binom{%s}{2} = \frac{%s \cdot %s}{2 \cdot 1} = %s$.', g, g, g - 1, ans);
          end if;

        when 6 then
          g := a + 1;
          ans := b + 1;
          f_txt := format('$P(A) = \frac{1}{%s},\; P(B) = \frac{1}{%s}$', g, ans);
          c_txt := format('$\frac{1}{%s}$', g * ans);
          o1 := format('$\frac{1}{%s}$', g + ans);
          o2 := format('$\frac{2}{%s}$', g * ans);
          o3 := format('$\frac{2}{%s}$', g + ans);
          if lang = 'de' then
            p_txt := format('Die Ereignisse $A$ und $B$ sind stochastisch unabhängig mit $P(A) = \frac{1}{%s}$ und $P(B) = \frac{1}{%s}$. Berechne $P(A \cap B)$.', g, ans);
            e_txt := format('Bei Unabhängigkeit gilt $P(A \mid B) = P(A)$ und $P(A \cap B) = P(A) \cdot P(B) = \frac{1}{%s} \cdot \frac{1}{%s} = \frac{1}{%s}$.', g, ans, g * ans);
          elsif lang = 'en' then
            p_txt := format('Events $A$ and $B$ are independent with $P(A) = \frac{1}{%s}$ and $P(B) = \frac{1}{%s}$. Find $P(A \cap B)$.', g, ans);
            e_txt := format('By independence, $P(A \mid B) = P(A)$ and $P(A \cap B) = P(A) \cdot P(B) = \frac{1}{%s} \cdot \frac{1}{%s} = \frac{1}{%s}$.', g, ans, g * ans);
          else
            p_txt := format('События $A$ и $B$ независимы, причём $P(A) = \frac{1}{%s}$ и $P(B) = \frac{1}{%s}$. Найдите $P(A \cap B)$.', g, ans);
            e_txt := format('В силу независимости $P(A \mid B) = P(A)$ и $P(A \cap B) = P(A) \cdot P(B) = \frac{1}{%s} \cdot \frac{1}{%s} = \frac{1}{%s}$.', g, ans, g * ans);
          end if;

        when 7 then
          ans := 3 * a;
          f_txt := format('$\vec{v} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', -2 * a, a, 2 * a);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 9 * a * a);
          o2 := format('$%s$', 5 * a);
          o3 := format('$%s$', a);
          if lang = 'de' then
            p_txt := 'Berechne den Betrag (die Länge) $|\vec{v}|$ des Vektors.';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + %s^2 + %s^2} = \sqrt{%s + %s + %s} = \sqrt{%s} = %s$.', -2 * a, a, 2 * a, 4 * a * a, a * a, 4 * a * a, 9 * a * a, ans);
          elsif lang = 'en' then
            p_txt := 'Compute the magnitude $|\vec{v}|$ of the vector.';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + %s^2 + %s^2} = \sqrt{%s + %s + %s} = \sqrt{%s} = %s$.', -2 * a, a, 2 * a, 4 * a * a, a * a, 4 * a * a, 9 * a * a, ans);
          else
            p_txt := 'Вычислите длину (модуль) $|\vec{v}|$ вектора.';
            e_txt := format('$|\vec{v}| = \sqrt{(%s)^2 + %s^2 + %s^2} = \sqrt{%s + %s + %s} = \sqrt{%s} = %s$.', -2 * a, a, 2 * a, 4 * a * a, a * a, 4 * a * a, 9 * a * a, ans);
          end if;

        when 8 then
          ans := 2 * (a + b);
          f_txt := format('$\vec{u} = \begin{pmatrix} 2 \\ %s \\ -1 \end{pmatrix},\; \vec{v} = \begin{pmatrix} %s \\ 2 \\ t \end{pmatrix}$', a, b);
          c_txt := format('$t = %s$', ans);
          o1 := format('$t = %s$', -ans);
          o2 := format('$t = %s$', a + b);
          o3 := format('$t = %s$', ans + 2);
          if lang = 'de' then
            p_txt := 'Für welchen Wert von $t$ sind die Vektoren $\vec{u}$ und $\vec{v}$ orthogonal zueinander?';
            e_txt := format('Orthogonalität bedeutet $\vec{u} \cdot \vec{v} = 0$: $2 \cdot %s + %s \cdot 2 + (-1) \cdot t = 0 \Rightarrow %s - t = 0 \Rightarrow t = %s$.', b, a, ans, ans);
          elsif lang = 'en' then
            p_txt := 'For what value of $t$ are the vectors $\vec{u}$ and $\vec{v}$ orthogonal?';
            e_txt := format('Orthogonality requires $\vec{u} \cdot \vec{v} = 0$: $2 \cdot %s + %s \cdot 2 + (-1) \cdot t = 0 \Rightarrow %s - t = 0 \Rightarrow t = %s$.', b, a, ans, ans);
          else
            p_txt := 'При каком значении $t$ векторы $\vec{u}$ и $\vec{v}$ ортогональны?';
            e_txt := format('Условие ортогональности $\vec{u} \cdot \vec{v} = 0$: $2 \cdot %s + %s \cdot 2 + (-1) \cdot t = 0 \Rightarrow %s - t = 0 \Rightarrow t = %s$.', b, a, ans, ans);
          end if;

        when 9 then
          f_txt := format('$E: %sx - %sy + %sz = %s$', a, b, c, d);
          c_txt := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', a, -b, c);
          o1 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', a, b, c);
          o2 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', -b, c, d);
          o3 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', a, -b, -c);
          if lang = 'de' then
            p_txt := 'Gib einen Normalenvektor $\vec{n}$ der Ebene $E$ an.';
            e_txt := format('Aus der Koordinatenform $n_1 x + n_2 y + n_3 z = d$ liest man die Koeffizienten direkt ab: $\vec{n} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$.', a, -b, c);
          elsif lang = 'en' then
            p_txt := 'Find a normal vector $\vec{n}$ of the plane $E$.';
            e_txt := format('From the plane equation $n_1 x + n_2 y + n_3 z = d$, read off the coefficients directly: $\vec{n} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$.', a, -b, c);
          else
            p_txt := 'Найдите вектор нормали $\vec{n}$ плоскости $E$.';
            e_txt := format('Из общего уравнения плоскости $n_1 x + n_2 y + n_3 z = d$ коэффициенты считываются напрямую: $\vec{n} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$.', a, -b, c);
          end if;

        when 10 then
          f_txt := format('$2 \begin{pmatrix} %s \\ -1 \\ %s \end{pmatrix} + \begin{pmatrix} %s \\ 3 \\ %s \end{pmatrix}$', a, c, b, d);
          c_txt := format('$\begin{pmatrix} %s \\ 1 \\ %s \end{pmatrix}$', 2 * a + b, 2 * c + d);
          o1 := format('$\begin{pmatrix} %s \\ 2 \\ %s \end{pmatrix}$', a + b, c + d);
          o2 := format('$\begin{pmatrix} %s \\ 1 \\ %s \end{pmatrix}$', 2 * a + b, c + d);
          o3 := format('$\begin{pmatrix} %s \\ -2 \\ %s \end{pmatrix}$', 2 * a + b, 2 * c + d);
          if lang = 'de' then
            p_txt := 'Berechne die Linearkombination der beiden Raumvektoren.';
            e_txt := format('Komponentenweise rechnen: $2 \cdot %s + %s = %s$, $2 \cdot (-1) + 3 = 1$ und $2 \cdot %s + %s = %s$.', a, b, 2 * a + b, c, d, 2 * c + d);
          elsif lang = 'en' then
            p_txt := 'Compute the linear combination of the two 3D vectors.';
            e_txt := format('Compute component by component: $2 \cdot %s + %s = %s$, $2 \cdot (-1) + 3 = 1$, and $2 \cdot %s + %s = %s$.', a, b, 2 * a + b, c, d, 2 * c + d);
          else
            p_txt := 'Вычислите линейную комбинацию двух трёхмерных векторов.';
            e_txt := format('Считаем по координатам: $2 \cdot %s + %s = %s$, $2 \cdot (-1) + 3 = 1$, и $2 \cdot %s + %s = %s$.', a, b, 2 * a + b, c, d, 2 * c + d);
          end if;

        else
          f_txt := format('$A(%s \mid %s \mid %s),\; B(%s \mid %s \mid %s)$', a, b, c, a + d, b - y, c + x);
          c_txt := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', d, -y, x);
          o1 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', -d, y, -x);
          o2 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', 2 * a + d, 2 * b - y, 2 * c + x);
          o3 := format('$\begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$', d, y, x);
          if lang = 'de' then
            p_txt := 'Bestimme den Verbindungsvektor $\overrightarrow{AB}$.';
            e_txt := format('Mit Spitze minus Schaft ($\overrightarrow{AB} = \overrightarrow{OB} - \overrightarrow{OA}$) erhält man $\begin{pmatrix} %s - %s \\ %s - %s \\ %s - %s \end{pmatrix} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$.', a + d, a, b - y, b, c + x, c, d, -y, x);
          elsif lang = 'en' then
            p_txt := 'Find the connecting vector $\overrightarrow{AB}$.';
            e_txt := format('Subtract the position vectors ($\overrightarrow{AB} = \overrightarrow{OB} - \overrightarrow{OA}$): $\begin{pmatrix} %s - %s \\ %s - %s \\ %s - %s \end{pmatrix} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$.', a + d, a, b - y, b, c + x, c, d, -y, x);
          else
            p_txt := 'Найдите координаты вектора $\overrightarrow{AB}$.';
            e_txt := format('Вычитаем радиус-вектор начала из радиус-вектора конца ($\overrightarrow{AB} = \overrightarrow{OB} - \overrightarrow{OA}$): $\begin{pmatrix} %s - %s \\ %s - %s \\ %s - %s \end{pmatrix} = \begin{pmatrix} %s \\ %s \\ %s \end{pmatrix}$.', a + d, a, b - y, b, c + x, c, d, -y, x);
          end if;
      end case;
    end if;

    opts := jsonb_build_array(c_txt, o1, o2, o3);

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
          'prompt', p_txt,
          'formula', f_txt,
          'tableData', tbl,
          'options', opts,
          'correctAnswer', c_txt,
          'explanation', e_txt
        )
      else
        jsonb_build_object(
          'prompt', p_txt,
          'formula', f_txt,
          'options', opts,
          'correctAnswer', c_txt,
          'explanation', e_txt
        )
      end
    );
  end loop;

  return qs;
end;
$$;
