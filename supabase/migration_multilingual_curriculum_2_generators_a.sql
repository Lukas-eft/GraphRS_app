-- ============================================================================
-- Graph.rs(a) — Multilingual Curriculum Part 2: Topic Generators (Group A: grundrechnen, brueche, prozent_zins, flaechen_koerper, terme, gleichungen)
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
-- ============================================================================

create or replace function public._gen_questions_group_a(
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

    if topic_kind = 'grundrechnen' then
      case variant
        when 0 then
          ans := a + b * (c + 1);
          p_txt := case lang
            when 'en' then 'Calculate the expression respecting the order of operations:'
            when 'ru' then 'Вычислите значение выражения с учётом порядка действий:'
            else 'Berechne den Term und beachte Punkt-vor-Strich:'
          end;
          f_txt := format('$%s + %s \cdot %s$', a, b, c + 1);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', (a + b) * (c + 1));
          o2 := format('$%s$', a + b + c + 1);
          o3 := format('$%s$', (a + b + 1) * (c + 1));
          e_txt := case lang
            when 'en' then format('Multiplication comes before addition: first compute $%s \cdot %s = %s$, then add $%s + %s = %s$.', b, c + 1, b * (c + 1), a, b * (c + 1), ans)
            when 'ru' then format('Сначала выполняется умножение: $%s \cdot %s = %s$, затем сложение: $%s + %s = %s$.', b, c + 1, b * (c + 1), a, b * (c + 1), ans)
            else format('Punkt-vor-Strich: Zuerst multiplizieren wir $%s \cdot %s = %s$, danach addieren wir $%s + %s = %s$.', b, c + 1, b * (c + 1), a, b * (c + 1), ans)
          end;

        when 1 then
          g := c * (d + 1);
          ans := (a + 3) * (b + 2) - (d + 1);
          p_txt := case lang
            when 'en' then 'Evaluate the expression using the correct order of operations:'
            when 'ru' then 'Найдите значение выражения, соблюдая порядок действий:'
            else 'Berechne den Term schrittweise (Punkt-vor-Strich):'
          end;
          f_txt := format('$%s \cdot %s - %s : %s$', a + 3, b + 2, g, c);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', (a + 3) * (b + 2));
          o2 := format('$%s$', (a + 3) * (b + 2) + (d + 1));
          o3 := format('$%s$', ans - (d + 1));
          e_txt := case lang
            when 'en' then format('First compute the multiplication and division: $%s \cdot %s = %s$ and $%s : %s = %s$. Then subtract: $%s - %s = %s$.', a + 3, b + 2, (a + 3) * (b + 2), g, c, d + 1, (a + 3) * (b + 2), d + 1, ans)
            when 'ru' then format('Сначала выполняем умножение и деление: $%s \cdot %s = %s$ и $%s : %s = %s$. Затем вычитаем: $%s - %s = %s$.', a + 3, b + 2, (a + 3) * (b + 2), g, c, d + 1, (a + 3) * (b + 2), d + 1, ans)
            else format('Zuerst Punktrechnung: $%s \cdot %s = %s$ und $%s : %s = %s$. Danach subtrahieren: $%s - %s = %s$.', a + 3, b + 2, (a + 3) * (b + 2), g, c, d + 1, (a + 3) * (b + 2), d + 1, ans)
          end;

        when 2 then
          ans := c * (a + b) + d;
          p_txt := case lang
            when 'en' then 'Calculate the expression with parentheses:'
            when 'ru' then 'Вычислите значение выражения со скобками:'
            else 'Berechne den Term mit Klammer:'
          end;
          f_txt := format('$%s \cdot (%s + %s) + %s$', c, a, b, d);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', c * a + b + d);
          o2 := format('$%s$', c * (a + b + d));
          o3 := format('$%s$', c * a + b);
          e_txt := case lang
            when 'en' then format('Parentheses first: $%s + %s = %s$. Next multiply: $%s \cdot %s = %s$. Finally add: $%s + %s = %s$.', a, b, a + b, c, a + b, c * (a + b), c * (a + b), d, ans)
            when 'ru' then format('Сначала действие в скобках: $%s + %s = %s$. Затем умножение: $%s \cdot %s = %s$. И сложение: $%s + %s = %s$.', a, b, a + b, c, a + b, c * (a + b), c * (a + b), d, ans)
            else format('Klammer zuerst: $%s + %s = %s$. Dann multiplizieren: $%s \cdot %s = %s$. Zuletzt addieren: $%s + %s = %s$.', a, b, a + b, c, a + b, c * (a + b), c * (a + b), d, ans)
          end;

        when 3 then
          ans := (a + 1) * (a + 1) + (c + 1) * (c + 1);
          p_txt := case lang
            when 'en' then 'Calculate the sum of the two squares:'
            when 'ru' then 'Вычислите сумму квадратов:'
            else 'Berechne die Summe der beiden Quadratzahlen:'
          end;
          f_txt := format('$%s^2 + %s^2$', a + 1, c + 1);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 2 * (a + 1) + 2 * (c + 1));
          o2 := format('$%s$', (a + c + 2) * (a + c + 2));
          o3 := format('$%s$', ans + (a + 1) * (c + 1));
          e_txt := case lang
            when 'en' then format('Square each number first: $%s^2 = %s \cdot %s = %s$ and $%s^2 = %s \cdot %s = %s$. Then add: $%s + %s = %s$.', a + 1, a + 1, a + 1, (a + 1) * (a + 1), c + 1, c + 1, c + 1, (c + 1) * (c + 1), (a + 1) * (a + 1), (c + 1) * (c + 1), ans)
            when 'ru' then format('Возводим каждое число в квадрат: $%s^2 = %s \cdot %s = %s$ и $%s^2 = %s \cdot %s = %s$. Складываем: $%s + %s = %s$.', a + 1, a + 1, a + 1, (a + 1) * (a + 1), c + 1, c + 1, c + 1, (c + 1) * (c + 1), (a + 1) * (a + 1), (c + 1) * (c + 1), ans)
            else format('Berechne zuerst die Quadratzahlen: $%s^2 = %s \cdot %s = %s$ und $%s^2 = %s \cdot %s = %s$. Dann addieren: $%s + %s = %s$.', a + 1, a + 1, a + 1, (a + 1) * (a + 1), c + 1, c + 1, c + 1, (c + 1) * (c + 1), (a + 1) * (a + 1), (c + 1) * (c + 1), ans)
          end;

        when 4 then
          g := c + 1;
          ans := g;
          p_txt := case lang
            when 'en' then format('Find the greatest common divisor ($\gcd$) of $%s$ and $%s$.', g * (x + 1), g * (x + 2))
            when 'ru' then format('Найдите наибольший общий делитель ($\text{НОД}$) чисел $%s$ и $%s$.', g * (x + 1), g * (x + 2))
            else format('Bestimme den größten gemeinsamen Teiler ($\operatorname{ggT}$) von $%s$ und $%s$.', g * (x + 1), g * (x + 2))
          end;
          f_txt := case lang
            when 'en' then format('$\gcd(%s, %s)$', g * (x + 1), g * (x + 2))
            when 'ru' then format('$\text{НОД}(%s, %s)$', g * (x + 1), g * (x + 2))
            else format('$\operatorname{ggT}(%s, %s)$', g * (x + 1), g * (x + 2))
          end;
          c_txt := format('$%s$', ans);
          o1 := '$1$';
          o2 := format('$%s$', 2 * g);
          o3 := format('$%s$', g * (x + 1) * (x + 2));
          e_txt := case lang
            when 'en' then format('Factor both numbers: $%s = %s \cdot %s$ and $%s = %s \cdot %s$. Since $%s$ and $%s$ are consecutive and share no divisor larger than $1$, the $\gcd$ is $%s$.', g * (x + 1), g, x + 1, g * (x + 2), g, x + 2, x + 1, x + 2, ans)
            when 'ru' then format('Разложим числа: $%s = %s \cdot %s$ и $%s = %s \cdot %s$. Соседние числа $%s$ и $%s$ взаимно просты, поэтому $\text{НОД} = %s$.', g * (x + 1), g, x + 1, g * (x + 2), g, x + 2, x + 1, x + 2, ans)
            else format('Zerlege beide Zahlen: $%s = %s \cdot %s$ und $%s = %s \cdot %s$. Da $%s$ und $%s$ teilerfremd sind, ist $\operatorname{ggT} = %s$.', g * (x + 1), g, x + 1, g * (x + 2), g, x + 2, x + 1, x + 2, ans)
          end;

        when 5 then
          g := d + 1;
          ans := g * (x + 1) * (x + 2);
          p_txt := case lang
            when 'en' then format('Find the least common multiple ($\operatorname{lcm}$) of $%s$ and $%s$.', g * (x + 1), g * (x + 2))
            when 'ru' then format('Найдите наименьшее общее кратное ($\text{НОК}$) чисел $%s$ и $%s$.', g * (x + 1), g * (x + 2))
            else format('Bestimme das kleinste gemeinsame Vielfache ($\operatorname{kgV}$) von $%s$ und $%s$.', g * (x + 1), g * (x + 2))
          end;
          f_txt := case lang
            when 'en' then format('$\operatorname{lcm}(%s, %s)$', g * (x + 1), g * (x + 2))
            when 'ru' then format('$\text{НОК}(%s, %s)$', g * (x + 1), g * (x + 2))
            else format('$\operatorname{kgV}(%s, %s)$', g * (x + 1), g * (x + 2))
          end;
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', g);
          o2 := format('$%s$', g * (x + 1) * g * (x + 2));
          o3 := format('$%s$', g * (x + 2));
          e_txt := case lang
            when 'en' then format('Since $\gcd(%s, %s) = %s$, we compute $\operatorname{lcm} = \frac{%s \cdot %s}{%s} = %s$.', g * (x + 1), g * (x + 2), g, g * (x + 1), g * (x + 2), g, ans)
            when 'ru' then format('Так как $\text{НОД}(%s, %s) = %s$, находим $\text{НОК} = \frac{%s \cdot %s}{%s} = %s$.', g * (x + 1), g * (x + 2), g, g * (x + 1), g * (x + 2), g, ans)
            else format('Da $\operatorname{ggT}(%s, %s) = %s$ ist, gilt $\operatorname{kgV} = \frac{%s \cdot %s}{%s} = %s$.', g * (x + 1), g * (x + 2), g, g * (x + 1), g * (x + 2), g, ans)
          end;

        when 6 then
          g := a * 1000 + c * 100 + (d + 2) * 10 + x;
          if d >= 3 then
            ans := a * 1000 + (c + 1) * 100;
            o1 := format('$%s$', a * 1000 + c * 100);
          else
            ans := a * 1000 + c * 100;
            o1 := format('$%s$', a * 1000 + (c + 1) * 100);
          end if;
          p_txt := case lang
            when 'en' then format('Round the number $%s$ to the nearest hundred.', g)
            when 'ru' then format('Округлите число $%s$ до сотен.', g)
            else format('Runde die Zahl $%s$ auf Hunderter.', g)
          end;
          f_txt := format('$%s \approx \text{?}$', g);
          c_txt := format('$%s$', ans);
          o2 := format('$%s$', a * 1000 + c * 100 + (d + 2) * 10 + (case when x >= 5 then 10 else 0 end));
          o3 := format('$%s$', case when c >= 5 then (a + 1) * 1000 else a * 1000 end);
          e_txt := case lang
            when 'en' then format('Look at the tens digit of $%s$, which is $%s$. %s So the number rounds to $%s$.', g, d + 2, case when d >= 3 then format('Since $%s \ge 5$, round up.', d + 2) else format('Since $%s < 5$, round down.', d + 2) end, ans)
            when 'ru' then format('Смотрим на цифру десятков числа $%s$ — это $%s$. %s Получаем $%s$.', g, d + 2, case when d >= 3 then format('Так как $%s \ge 5$, округляем в большую сторону.', d + 2) else format('Так как $%s < 5$, округляем в меньшую сторону.', d + 2) end, ans)
            else format('Wir betrachten die Zehnerziffer von $%s$, also $%s$. %s Damit erhalten wir $%s$.', g, d + 2, case when d >= 3 then format('Da $%s \ge 5$ ist, wird aufgerundet.', d + 2) else format('Da $%s < 5$ ist, wird abgerundet.', d + 2) end, ans)
          end;

        when 7 then
          g := (b - 1) * 10 + c;
          ans := a * 1000 + g;
          p_txt := case lang
            when 'en' then 'Convert the length into meters:'
            when 'ru' then 'Переведите длину в метры:'
            else 'Rechne die Länge in Meter um:'
          end;
          f_txt := case lang
            when 'ru' then format('$%s\,\text{км}\;%s\,\text{м}$', a, g)
            else format('$%s\,\text{km}\;%s\,\text{m}$', a, g)
          end;
          c_txt := case lang
            when 'ru' then format('$%s\,\text{м}$', ans)
            else format('$%s\,\text{m}$', ans)
          end;
          o1 := case lang
            when 'ru' then format('$%s\,\text{м}$', a * 100 + g)
            else format('$%s\,\text{m}$', a * 100 + g)
          end;
          o2 := case lang
            when 'ru' then format('$%s\,\text{м}$', a * 10000 + g)
            else format('$%s\,\text{m}$', a * 10000 + g)
          end;
          o3 := case lang
            when 'ru' then format('$%s\,\text{м}$', a * 1000 + g * 10)
            else format('$%s\,\text{m}$', a * 1000 + g * 10)
          end;
          e_txt := case lang
            when 'en' then format('Since $1\,\text{km} = 1000\,\text{m}$, we get $%s \cdot 1000\,\text{m} + %s\,\text{m} = %s\,\text{m}$.', a, g, ans)
            when 'ru' then format('Так как $1\,\text{км} = 1000\,\text{м}$, получаем $%s \cdot 1000\,\text{м} + %s\,\text{м} = %s\,\text{м}$.', a, g, ans)
            else format('Da $1\,\text{km} = 1000\,\text{m}$ gilt, rechnen wir $%s \cdot 1000\,\text{m} + %s\,\text{m} = %s\,\text{m}$.', a, g, ans)
          end;

        when 8 then
          g := c * 5 + d;
          ans := a * 60 + g;
          p_txt := case lang
            when 'en' then 'Convert the duration into minutes:'
            when 'ru' then 'Переведите время в минуты:'
            else 'Rechne die Zeitspanne in Minuten um:'
          end;
          f_txt := case lang
            when 'ru' then format('$%s\,\text{ч}\;%s\,\text{мин}$', a, g)
            else format('$%s\,\text{h}\;%s\,\text{min}$', a, g)
          end;
          c_txt := case lang
            when 'ru' then format('$%s\,\text{мин}$', ans)
            else format('$%s\,\text{min}$', ans)
          end;
          o1 := case lang
            when 'ru' then format('$%s\,\text{мин}$', a * 100 + g)
            else format('$%s\,\text{min}$', a * 100 + g)
          end;
          o2 := case lang
            when 'ru' then format('$%s\,\text{мин}$', a * 10 + g)
            else format('$%s\,\text{min}$', a * 10 + g)
          end;
          o3 := case lang
            when 'ru' then format('$%s\,\text{мин}$', a * 24 + g)
            else format('$%s\,\text{min}$', a * 24 + g)
          end;
          e_txt := case lang
            when 'en' then format('One hour has $60$ minutes, so $%s \cdot 60 + %s = %s + %s = %s\,\text{min}$.', a, g, a * 60, g, ans)
            when 'ru' then format('В одном часе $60$ минут, значит $%s \cdot 60 + %s = %s + %s = %s\,\text{мин}$.', a, g, a * 60, g, ans)
            else format('Eine Stunde hat $60$ Minuten, also $%s \cdot 60 + %s = %s + %s = %s\,\text{min}$.', a, g, a * 60, g, ans)
          end;

        when 9 then
          g := a + b + 3;
          ans := 2 * (g + d + 1);
          p_txt := case lang
            when 'en' then format('A rectangle has length $%s\,\text{cm}$ and width $%s\,\text{cm}$. What is its perimeter?', g, d + 1)
            when 'ru' then format('Прямоугольник имеет длину $%s\,\text{см}$ и ширину $%s\,\text{см}$. Найдите его периметр.', g, d + 1)
            else format('Ein Rechteck ist $%s\,\text{cm}$ lang und $%s\,\text{cm}$ breit. Wie groß ist sein Umfang?', g, d + 1)
          end;
          f_txt := case lang
            when 'ru' then format('$a = %s\,\text{см},\; b = %s\,\text{см}$', g, d + 1)
            else format('$a = %s\,\text{cm},\; b = %s\,\text{cm}$', g, d + 1)
          end;
          c_txt := case lang
            when 'ru' then format('$%s\,\text{см}$', ans)
            else format('$%s\,\text{cm}$', ans)
          end;
          o1 := case lang
            when 'ru' then format('$%s\,\text{см}$', g * (d + 1))
            else format('$%s\,\text{cm}$', g * (d + 1))
          end;
          o2 := case lang
            when 'ru' then format('$%s\,\text{см}$', g + d + 1)
            else format('$%s\,\text{cm}$', g + d + 1)
          end;
          o3 := case lang
            when 'ru' then format('$%s\,\text{см}$', 2 * g + d + 1)
            else format('$%s\,\text{cm}$', 2 * g + d + 1)
          end;
          e_txt := case lang
            when 'en' then format('The perimeter is $P = 2 \cdot (%s + %s) = 2 \cdot %s = %s\,\text{cm}$.', g, d + 1, g + d + 1, ans)
            when 'ru' then format('Периметр равен $P = 2 \cdot (%s + %s) = 2 \cdot %s = %s\,\text{см}$.', g, d + 1, g + d + 1, ans)
            else format('Für den Umfang gilt $U = 2 \cdot (%s + %s) = 2 \cdot %s = %s\,\text{cm}$.', g, d + 1, g + d + 1, ans)
          end;

        when 10 then
          g := a + c + 3;
          ans := -g + (d + 1);
          p_txt := case lang
            when 'en' then 'Calculate the sum with negative numbers:'
            when 'ru' then 'Вычислите сумму с отрицательным числом:'
            else 'Berechne mit negativen Zahlen:'
          end;
          f_txt := format('$(-%s) + %s$', g, d + 1);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', g + d + 1);
          o2 := format('$%s$', -g - (d + 1));
          o3 := format('$%s$', g - (d + 1));
          e_txt := case lang
            when 'en' then format('Start at $-%s$ on the number line and move $%s$ steps to the right: $-%s + %s = %s$.', g, d + 1, g, d + 1, ans)
            when 'ru' then format('Начинаем в точке $-%s$ и двигаемся на $%s$ шагов вправо: $-%s + %s = %s$.', g, d + 1, g, d + 1, ans)
            else format('Wir starten auf der Zahlengeraden bei $-%s$ und gehen $%s$ Schritte nach rechts: $-%s + %s = %s$.', g, d + 1, g, d + 1, ans)
          end;

        else
          g := (a + 4) * (b + 2) + d;
          ans := b + 2;
          p_txt := case lang
            when 'en' then 'Perform the division with remainder:'
            when 'ru' then 'Выполните деление с остатком:'
            else 'Bestimme das Ergebnis der Division mit Rest:'
          end;
          f_txt := format('$%s : %s$', g, a + 4);
          c_txt := case lang
            when 'en' then format('$%s\text{ R }%s$', ans, d)
            when 'ru' then format('$%s\text{ ост. }%s$', ans, d)
            else format('$%s\text{ Rest }%s$', ans, d)
          end;
          o1 := case lang
            when 'en' then format('$%s\text{ R }%s$', ans - 1, d)
            when 'ru' then format('$%s\text{ ост. }%s$', ans - 1, d)
            else format('$%s\text{ Rest }%s$', ans - 1, d)
          end;
          o2 := case lang
            when 'en' then format('$%s\text{ R }0$', ans)
            when 'ru' then format('$%s\text{ ост. }0$', ans)
            else format('$%s\text{ Rest }0$', ans)
          end;
          o3 := case lang
            when 'en' then format('$%s\text{ R }%s$', ans, d + 1)
            when 'ru' then format('$%s\text{ ост. }%s$', ans, d + 1)
            else format('$%s\text{ Rest }%s$', ans, d + 1)
          end;
          e_txt := case lang
            when 'en' then format('Since $%s \cdot %s = %s$ and $%s - %s = %s$, the quotient is $%s$ with remainder $%s$.', a + 4, ans, (a + 4) * ans, g, (a + 4) * ans, d, ans, d)
            when 'ru' then format('Так как $%s \cdot %s = %s$ и $%s - %s = %s$, получаем частное $%s$ и остаток $%s$.', a + 4, ans, (a + 4) * ans, g, (a + 4) * ans, d, ans, d)
            else format('Da $%s \cdot %s = %s$ und $%s - %s = %s$ ist, lautet das Ergebnis $%s$ Rest $%s$.', a + 4, ans, (a + 4) * ans, g, (a + 4) * ans, d, ans, d)
          end;
      end case;

    elsif topic_kind = 'brueche' then
      case variant
        when 0 then
          g := c + 1;
          p_txt := case lang
            when 'en' then 'Simplify the fraction completely:'
            when 'ru' then 'Сократите дробь до несократимой:'
            else 'Kürze den Bruch vollständig:'
          end;
          f_txt := format('$\frac{%s}{%s}$', g * (x + 1), g * (x + 2));
          c_txt := format('$\frac{%s}{%s}$', x + 1, x + 2);
          o1 := format('$\frac{%s}{%s}$', x, x + 1);
          o2 := format('$\frac{%s}{%s}$', x + 2, x + 1);
          o3 := format('$\frac{%s}{%s}$', x + 1, x + 3);
          e_txt := case lang
            when 'en' then format('Divide both numerator and denominator by $%s$: $\frac{%s : %s}{%s : %s} = \frac{%s}{%s}$.', g, g * (x + 1), g, g * (x + 2), g, x + 1, x + 2)
            when 'ru' then format('Разделим числитель и знаменатель на $%s$: $\frac{%s : %s}{%s : %s} = \frac{%s}{%s}$.', g, g * (x + 1), g, g * (x + 2), g, x + 1, x + 2)
            else format('Teile Zähler und Nenner durch die Kürzungszahl $%s$: $\frac{%s : %s}{%s : %s} = \frac{%s}{%s}$.', g, g * (x + 1), g, g * (x + 2), g, x + 1, x + 2)
          end;

        when 1 then
          g := (c + 1) * (x + 2);
          ans := (c + 1) * (x + 1);
          p_txt := case lang
            when 'en' then 'Find the missing numerator when expanding the fraction:'
            when 'ru' then 'Найдите пропущенный числитель при расширении дроби:'
            else 'Bestimme den fehlenden Zähler beim Erweitern:'
          end;
          f_txt := format('$\frac{%s}{%s} = \frac{\square}{%s}$', x + 1, x + 2, g);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', (x + 1) + (c + 1));
          o2 := format('$%s$', g);
          o3 := format('$%s$', ans + c);
          e_txt := case lang
            when 'en' then format('The denominator is multiplied by $%s : %s = %s$. Multiply the numerator by $%s$ as well: $%s \cdot %s = %s$.', g, x + 2, c + 1, c + 1, x + 1, c + 1, ans)
            when 'ru' then format('Знаменатель умножили на $%s : %s = %s$. Умножим числитель на $%s$: $%s \cdot %s = %s$.', g, x + 2, c + 1, c + 1, x + 1, c + 1, ans)
            else format('Der Nenner wurde mit $%s : %s = %s$ erweitert. Multipliziere auch den Zähler mit $%s$: $%s \cdot %s = %s$.', g, x + 2, c + 1, c + 1, x + 1, c + 1, ans)
          end;

        when 2 then
          g := x + d + 1;
          p_txt := case lang
            when 'en' then 'Add the fractions with the same denominator and simplify completely:'
            when 'ru' then 'Сложите дроби с одинаковым знаменателем и сократите ответ:'
            else 'Addiere die gleichnamigen Brüche und kürze vollständig:'
          end;
          f_txt := format('$\frac{%s}{%s} + \frac{%s}{%s}$', x + 1, 2 * (g + 1), x + 2 * d + 1, 2 * (g + 1));
          c_txt := format('$\frac{%s}{%s}$', g, g + 1);
          o1 := format('$\frac{%s}{%s}$', g, 2 * (g + 1));
          o2 := format('$\frac{%s}{%s}$', g + 1, g + 2);
          o3 := format('$\frac{%s}{%s}$', g - 1, g + 1);
          e_txt := case lang
            when 'en' then format('Add the numerators while keeping the denominator: $\frac{%s + %s}{%s} = \frac{%s}{%s}$. Then simplify by $2$ to get $\frac{%s}{%s}$.', x + 1, x + 2 * d + 1, 2 * (g + 1), 2 * g, 2 * (g + 1), g, g + 1)
            when 'ru' then format('Сложим числители, оставив знаменатель прежним: $\frac{%s + %s}{%s} = \frac{%s}{%s}$. Сократим на $2$: $\frac{%s}{%s}$.', x + 1, x + 2 * d + 1, 2 * (g + 1), 2 * g, 2 * (g + 1), g, g + 1)
            else format('Addiere die Zähler und behalte den Nenner bei: $\frac{%s + %s}{%s} = \frac{%s}{%s}$. Kürze anschließend mit $2$ auf $\frac{%s}{%s}$.', x + 1, x + 2 * d + 1, 2 * (g + 1), 2 * g, 2 * (g + 1), g, g + 1)
          end;

        when 3 then
          g := x * (2 * x + 1);
          ans := 4 * x + 1;
          p_txt := case lang
            when 'en' then 'Add the fractions with unlike denominators:'
            when 'ru' then 'Сложите дроби с разными знаменателями:'
            else 'Addiere die ungleichnamigen Brüche:'
          end;
          f_txt := format('$\frac{1}{%s} + \frac{2}{%s}$', x, 2 * x + 1);
          c_txt := format('$\frac{%s}{%s}$', ans, g);
          o1 := format('$\frac{3}{%s}$', 3 * x + 1);
          o2 := format('$\frac{3}{%s}$', g);
          o3 := format('$\frac{%s}{%s}$', 3 * x + 1, g);
          e_txt := case lang
            when 'en' then format('Common denominator is $%s \cdot %s = %s$. Expand: $\frac{%s}{%s} + \frac{%s}{%s} = \frac{%s}{%s}$.', x, 2 * x + 1, g, 2 * x + 1, g, 2 * x, g, ans, g)
            when 'ru' then format('Общий знаменатель: $%s \cdot %s = %s$. Приводим дроби: $\frac{%s}{%s} + \frac{%s}{%s} = \frac{%s}{%s}$.', x, 2 * x + 1, g, 2 * x + 1, g, 2 * x, g, ans, g)
            else format('Der Hauptnenner ist $%s \cdot %s = %s$. Erweitern ergibt $\frac{%s}{%s} + \frac{%s}{%s} = \frac{%s}{%s}$.', x, 2 * x + 1, g, 2 * x + 1, g, 2 * x, g, ans, g)
          end;

        when 4 then
          g := (c + 1) * (c + 2);
          ans := c * c + c - 1;
          p_txt := case lang
            when 'en' then 'Subtract the fractions:'
            when 'ru' then 'Вычтите дроби:'
            else 'Subtrahiere die Brüche:'
          end;
          f_txt := format('$\frac{%s}{%s} - \frac{1}{%s}$', c, c + 1, c + 2);
          c_txt := format('$\frac{%s}{%s}$', ans, g);
          o1 := format('$\frac{%s}{%s}$', c - 1, g);
          o2 := format('$\frac{%s}{%s}$', c - 1, 2 * c + 3);
          o3 := format('$\frac{%s}{%s}$', c * c + 3 * c + 1, g);
          e_txt := case lang
            when 'en' then format('Bring to common denominator $%s$: $\frac{%s}{%s} - \frac{%s}{%s} = \frac{%s}{%s}$.', g, c * (c + 2), g, c + 1, g, ans, g)
            when 'ru' then format('Приводим к общему знаменателю $%s$: $\frac{%s}{%s} - \frac{%s}{%s} = \frac{%s}{%s}$.', g, c * (c + 2), g, c + 1, g, ans, g)
            else format('Auf den Hauptnenner $%s$ bringen: $\frac{%s}{%s} - \frac{%s}{%s} = \frac{%s}{%s}$.', g, c * (c + 2), g, c + 1, g, ans, g)
          end;

        when 5 then
          p_txt := case lang
            when 'en' then 'Multiply the fractions and simplify completely:'
            when 'ru' then 'Умножьте дроби и сократите результат:'
            else 'Multipliziere die Brüche und kürze das Ergebnis vollständig:'
          end;
          f_txt := format('$\frac{%s}{%s} \cdot \frac{%s}{%s}$', x + 1, c + 1, c + 1, x + 2);
          c_txt := format('$\frac{%s}{%s}$', x + 1, x + 2);
          o1 := format('$\frac{%s}{%s}$', x + 2, x + 1);
          o2 := format('$\frac{%s}{%s}$', x + 1, 2 * (x + 2));
          o3 := format('$\frac{%s}{%s}$', x + c + 2, x + c + 3);
          e_txt := case lang
            when 'en' then format('Cancel the common factor $%s$ across numerator and denominator, leaving $\frac{%s}{%s}$.', c + 1, x + 1, x + 2)
            when 'ru' then format('Сократим на общий множитель $%s$ крест-накрест и получим $\frac{%s}{%s}$.', c + 1, x + 1, x + 2)
            else format('Kürze über Kreuz mit $%s$, dann bleibt $\frac{%s}{%s}$ übrig.', c + 1, x + 1, x + 2)
          end;

        when 6 then
          p_txt := case lang
            when 'en' then 'Divide the fractions and simplify completely:'
            when 'ru' then 'Разделите дроби и сократите результат:'
            else 'Dividiere die Brüche und kürze vollständig:'
          end;
          f_txt := format('$\frac{%s}{%s} : \frac{%s}{%s}$', x + 1, c + 10, x + 2, c + 10);
          c_txt := format('$\frac{%s}{%s}$', x + 1, x + 2);
          o1 := format('$\frac{%s}{%s}$', x + 2, x + 1);
          o2 := format('$\frac{%s}{%s}$', (x + 1) * (x + 2), (c + 10) * (c + 10));
          o3 := format('$\frac{%s}{%s}$', x + 1, 2 * (x + 2));
          e_txt := case lang
            when 'en' then format('Multiply by the reciprocal of the second fraction: $\frac{%s}{%s} \cdot \frac{%s}{%s}$. Cancel $%s$ to obtain $\frac{%s}{%s}$.', x + 1, c + 10, c + 10, x + 2, c + 10, x + 1, x + 2)
            when 'ru' then format('Умножаем на обратную дробь: $\frac{%s}{%s} \cdot \frac{%s}{%s}$. После сокращения на $%s$ получаем $\frac{%s}{%s}$.', x + 1, c + 10, c + 10, x + 2, c + 10, x + 1, x + 2)
            else format('Mit dem Kehrwert multiplizieren: $\frac{%s}{%s} \cdot \frac{%s}{%s}$. Kürze $%s$ und du erhältst $\frac{%s}{%s}$.', x + 1, c + 10, c + 10, x + 2, c + 10, x + 1, x + 2)
          end;

        when 7 then
          ans := (a + 1) * (x + 1) + x;
          p_txt := case lang
            when 'en' then 'Convert the mixed number into an improper fraction:'
            when 'ru' then 'Представьте смешанное число в виде неправильной дроби:'
            else 'Wandle die gemischte Zahl in einen unechten Bruch um:'
          end;
          f_txt := format('$%s\,\frac{%s}{%s}$', a + 1, x, x + 1);
          c_txt := format('$\frac{%s}{%s}$', ans, x + 1);
          o1 := format('$\frac{%s}{%s}$', (a + 1) * x, x + 1);
          o2 := format('$\frac{%s}{%s}$', a + 1 + x, x + 1);
          o3 := format('$\frac{%s}{%s}$', (a + 1) * x + x + 1, x + 1);
          e_txt := case lang
            when 'en' then format('Multiply the whole part by the denominator and add the numerator: $%s \cdot %s + %s = %s + %s = %s$, so $\frac{%s}{%s}$.', a + 1, x + 1, x, (a + 1) * (x + 1), x, ans, ans, x + 1)
            when 'ru' then format('Умножим целую часть на знаменатель и прибавим числитель: $%s \cdot %s + %s = %s + %s = %s$, получаем $\frac{%s}{%s}$.', a + 1, x + 1, x, (a + 1) * (x + 1), x, ans, ans, x + 1)
            else format('Rechne Ganze mal Nenner plus Zähler: $%s \cdot %s + %s = %s + %s = %s$, also $\frac{%s}{%s}$.', a + 1, x + 1, x, (a + 1) * (x + 1), x, ans, ans, x + 1)
          end;

        when 8 then
          g := c + 1;
          p_txt := case lang
            when 'en' then 'Which of the following fractions has the largest value?'
            when 'ru' then 'Какая из следующих дробей имеет наибольшее значение?'
            else 'Welcher der folgenden Brüche ist am größten?'
          end;
          f_txt := format('$\frac{1}{%s},\; \frac{1}{%s},\; \frac{1}{2},\; \frac{%s}{%s}$', g + 1, g, g, 2 * g - 1);
          c_txt := format('$\frac{%s}{%s}$', g, 2 * g - 1);
          o1 := '$\frac{1}{2}$';
          o2 := format('$\frac{1}{%s}$', g);
          o3 := format('$\frac{1}{%s}$', g + 1);
          e_txt := case lang
            when 'en' then format('Compare with $\frac{1}{2}$: both $\frac{1}{%s}$ and $\frac{1}{%s}$ are less than $\frac{1}{2}$, whereas $\frac{%s}{%s} > \frac{%s}{%s} = \frac{1}{2}$.', g + 1, g, g, 2 * g - 1, g, 2 * g)
            when 'ru' then format('Сравним с $\frac{1}{2}$: дроби $\frac{1}{%s}$ и $\frac{1}{%s}$ меньше $\frac{1}{2}$, а $\frac{%s}{%s} > \frac{%s}{%s} = \frac{1}{2}$.', g + 1, g, g, 2 * g - 1, g, 2 * g)
            else format('Vergleiche mit $\frac{1}{2}$: $\frac{1}{%s}$ und $\frac{1}{%s}$ sind kleiner als $\frac{1}{2}$, aber $\frac{%s}{%s} > \frac{%s}{%s} = \frac{1}{2}$.', g + 1, g, g, 2 * g - 1, g, 2 * g)
          end;

        when 9 then
          g := 2 * (d % 4) + 1;
          ans := g * 125;
          p_txt := case lang
            when 'en' then 'Convert the fraction into a decimal number:'
            when 'ru' then 'Запишите обыкновенную дробь в виде десятичной:'
            else 'Wandle den Bruch in eine Dezimalzahl um:'
          end;
          f_txt := format('$\frac{%s}{8}$', g);
          c_txt := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, ans);
          o1 := format('$0%s%s8$', case when lang = 'en' then '.' else '{,}' end, g);
          o2 := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, ans + 50);
          o3 := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, g);
          e_txt := case lang
            when 'en' then format('Since $\frac{1}{8} = 0.125$, we multiply: $%s \cdot 0.125 = 0.%s$.', g, ans)
            when 'ru' then format('Так как $\frac{1}{8} = 0{,}125$, умножаем: $%s \cdot 0{,}125 = 0{,}%s$.', g, ans)
            else format('Da $\frac{1}{8} = 0{,}125$ ist, gilt $%s \cdot 0{,}125 = 0{,}%s$.', g, ans)
          end;

        when 10 then
          g := case d when 1 then 3 when 2 then 7 when 3 then 9 when 4 then 13 else 17 end;
          p_txt := case lang
            when 'en' then 'Convert the decimal number into a completely reduced fraction:'
            when 'ru' then 'Запишите десятичную дробь в виде несократимой обыкновенной дроби:'
            else 'Wandle die Dezimalzahl in einen vollständig gekürzten Bruch um:'
          end;
          f_txt := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, g * 5);
          c_txt := format('$\frac{%s}{20}$', g);
          o1 := format('$\frac{%s}{10}$', g);
          o2 := format('$\frac{%s}{20}$', g + 1);
          o3 := format('$\frac{%s}{10}$', g * 5);
          e_txt := case lang
            when 'en' then format('Write $0.%s = \frac{%s}{100}$ and divide numerator and denominator by $5$: $\frac{%s}{20}$.', g * 5, g * 5, g)
            when 'ru' then format('Запишем $0{,}%s = \frac{%s}{100}$ и сократим на $5$: $\frac{%s}{20}$.', g * 5, g * 5, g)
            else format('Schreibe $0{,}%s = \frac{%s}{100}$ und kürze Zähler und Nenner mit $5$ auf $\frac{%s}{20}$.', g * 5, g * 5, g)
          end;

        else
          g := (d + 2) * (a + b);
          ans := (d + 1) * (a + b);
          p_txt := case lang
            when 'en' then format('Calculate $\frac{%s}{%s}$ of $%s\,\text{m}$.', d + 1, d + 2, g)
            when 'ru' then format('Найдите $\frac{%s}{%s}$ от $%s\,\text{м}$.', d + 1, d + 2, g)
            else format('Berechne $\frac{%s}{%s}$ von $%s\,\text{m}$.', d + 1, d + 2, g)
          end;
          f_txt := case lang
            when 'ru' then format('$\frac{%s}{%s} \cdot %s\,\text{м}$', d + 1, d + 2, g)
            else format('$\frac{%s}{%s} \cdot %s\,\text{m}$', d + 1, d + 2, g)
          end;
          c_txt := case lang
            when 'ru' then format('$%s\,\text{м}$', ans)
            else format('$%s\,\text{m}$', ans)
          end;
          o1 := case lang
            when 'ru' then format('$%s\,\text{м}$', a + b)
            else format('$%s\,\text{m}$', a + b)
          end;
          o2 := case lang
            when 'ru' then format('$%s\,\text{м}$', g)
            else format('$%s\,\text{m}$', g)
          end;
          o3 := case lang
            when 'ru' then format('$%s\,\text{м}$', (d + 1) * (a + b - 1))
            else format('$%s\,\text{m}$', (d + 1) * (a + b - 1))
          end;
          e_txt := case lang
            when 'en' then format('First divide by the denominator: $%s : %s = %s\,\text{m}$. Then multiply by the numerator: $%s \cdot %s = %s\,\text{m}$.', g, d + 2, a + b, d + 1, a + b, ans)
            when 'ru' then format('Сначала разделим на знаменатель: $%s : %s = %s\,\text{м}$. Затем умножим на числитель: $%s \cdot %s = %s\,\text{м}$.', g, d + 2, a + b, d + 1, a + b, ans)
            else format('Teile zuerst durch den Nenner: $%s : %s = %s\,\text{m}$. Multipliziere dann mit dem Zähler: $%s \cdot %s = %s\,\text{m}$.', g, d + 2, a + b, d + 1, a + b, ans)
          end;
      end case;

    elsif topic_kind = 'prozent_zins' then
      case variant
        when 0 then
          g := case d when 1 then 3 when 2 then 4 when 3 then 6 when 4 then 8 else 12 end;
          ans := 4 * g;
          p_txt := case lang
            when 'en' then 'Express the fraction as a percentage:'
            when 'ru' then 'Выразите дробь в процентах:'
            else 'Gib den Bruch in Prozent an:'
          end;
          f_txt := format('$\frac{%s}{25}$', g);
          c_txt := format('$%s\,\%%$', ans);
          o1 := format('$%s\,\%%$', g);
          o2 := format('$%s\,\%%$', ans + 10);
          o3 := format('$%s\,\%%$', 2 * g);
          e_txt := case lang
            when 'en' then format('Expand the fraction to denominator $100$ by multiplying by $4$: $\frac{%s}{25} = \frac{%s}{100} = %s\,\%%$.', g, ans, ans)
            when 'ru' then format('Приведём дробь к знаменателю $100$, умножив на $4$: $\frac{%s}{25} = \frac{%s}{100} = %s\,\%%$.', g, ans, ans)
            else format('Erweitere den Bruch mit $4$ auf den Nenner $100$: $\frac{%s}{25} = \frac{%s}{100} = %s\,\%%$.', g, ans, ans)
          end;

        when 1 then
          ans := a * 10 + d;
          p_txt := case lang
            when 'en' then 'Convert the decimal number into a percentage:'
            when 'ru' then 'Переведите десятичную дробь в проценты:'
            else 'Wandle die Dezimalzahl in eine Prozentangabe um:'
          end;
          f_txt := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, ans);
          c_txt := format('$%s\,\%%$', ans);
          o1 := format('$%s\,\%%$', ans * 10);
          o2 := format('$0%s%s\,\%%$', case when lang = 'en' then '.' else '{,}' end, ans);
          o3 := format('$%s\,\%%$', 100 - ans);
          e_txt := case lang
            when 'en' then format('Multiply the decimal by $100$ (shift the decimal point two places right): $0.%s \cdot 100\,\%% = %s\,\%%$.', ans, ans)
            when 'ru' then format('Умножим дробь на $100$ (перенесём запятую на $2$ знака вправо): $0{,}%s \cdot 100\,\%% = %s\,\%%$.', ans, ans)
            else format('Multipliziere die Dezimalzahl mit $100$ (Komma um zwei Stellen nach rechts): $0{,}%s \cdot 100\,\%% = %s\,\%%$.', ans, ans)
          end;

        when 2 then
          g := (a + 1) * 100;
          ans := (a + 1) * (c * 5 + d);
          p_txt := case lang
            when 'en' then format('Calculate $%s\,\%%$ of $%s$.', c * 5 + d, g)
            when 'ru' then format('Найдите $%s\,\%%$ от числа $%s$.', c * 5 + d, g)
            else format('Berechne den Prozentwert: $%s\,\%%$ von $%s$.', c * 5 + d, g)
          end;
          f_txt := format('$G = %s,\; p = %s\,\%%$', g, c * 5 + d);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 10 * ans);
          o2 := format('$%s$', g - ans);
          o3 := format('$%s$', a * (c * 5 + d));
          e_txt := case lang
            when 'en' then format('Use $W = G \cdot \frac{p}{100} = %s \cdot \frac{%s}{100} = %s \cdot %s = %s$.', g, c * 5 + d, a + 1, c * 5 + d, ans)
            when 'ru' then format('Находим часть от числа: $%s \cdot \frac{%s}{100} = %s \cdot %s = %s$.', g, c * 5 + d, a + 1, c * 5 + d, ans)
            else format('Mit $W = G \cdot \frac{p}{100}$ gilt $W = %s \cdot \frac{%s}{100} = %s \cdot %s = %s$.', g, c * 5 + d, a + 1, c * 5 + d, ans)
          end;

        when 3 then
          g := (a + 1) * 50;
          ans := 2 * (2 * c + d);
          p_txt := case lang
            when 'en' then format('What percentage of $%s$ is $%s$?', g, (a + 1) * (2 * c + d))
            when 'ru' then format('Сколько процентов составляет $%s$ от $%s$?', (a + 1) * (2 * c + d), g)
            else format('Wie viel Prozent sind $%s$ von $%s$?', (a + 1) * (2 * c + d), g)
          end;
          f_txt := format('$W = %s,\; G = %s$', (a + 1) * (2 * c + d), g);
          c_txt := format('$%s\,\%%$', ans);
          o1 := format('$%s\,\%%$', 2 * c + d);
          o2 := format('$%s\,\%%$', 100 - ans);
          o3 := format('$%s\,\%%$', ans + 10);
          e_txt := case lang
            when 'en' then format('Use $p = \frac{W}{G} \cdot 100\,\%% = \frac{%s}{%s} \cdot 100\,\%% = %s\,\%%$.', (a + 1) * (2 * c + d), g, ans)
            when 'ru' then format('Находим процентное отношение: $\frac{%s}{%s} \cdot 100\,\%% = %s\,\%%$.', (a + 1) * (2 * c + d), g, ans)
            else format('Mit $p = \frac{W}{G} \cdot 100\,\%%$ folgt $p = \frac{%s}{%s} \cdot 100\,\%% = %s\,\%%$.', (a + 1) * (2 * c + d), g, ans)
          end;

        when 4 then
          g := c * (b + 2);
          ans := 20 * (b + 2);
          p_txt := case lang
            when 'en' then format('$%s\,\%%$ of a number equals $%s$. Find the whole number (base value).', c * 5, g)
            when 'ru' then format('$%s\,\%%$ некоторого числа равны $%s$. Найдите всё число.', c * 5, g)
            else format('$%s\,\%%$ entsprechen $%s$. Berechne den Grundwert $G$.', c * 5, g)
          end;
          f_txt := format('$W = %s,\; p = %s\,\%%$', g, c * 5);
          c_txt := format('$%s$', ans);
          o1 := format('$%s$', 2 * (b + 2));
          o2 := format('$%s$', 10 * (b + 2));
          o3 := format('$%s$', 200 * (b + 2));
          e_txt := case lang
            when 'en' then format('Use $G = \frac{W}{p} \cdot 100 = \frac{%s}{%s} \cdot 100 = %s \cdot 20 = %s$.', g, c * 5, b + 2, ans)
            when 'ru' then format('Находим целое по его части: $G = \frac{%s}{%s} \cdot 100 = %s \cdot 20 = %s$.', g, c * 5, b + 2, ans)
            else format('Mit $G = \frac{W}{p} \cdot 100$ gilt $G = \frac{%s}{%s} \cdot 100 = %s \cdot 20 = %s$.', g, c * 5, b + 2, ans)
          end;

        when 5 then
          g := (a + 2) * 100;
          ans := (a + 2) * (100 - c * 5);
          p_txt := case lang
            when 'en' then format('A jacket originally costs $%s\,\text{€}$ and is discounted by $%s\,\%%$. What is the new price?', g, c * 5)
            when 'ru' then format('Куртка стоила $%s\,\text{€}$, на неё сделали скидку $%s\,\%%$. Сколько она стоит теперь?', g, c * 5)
            else format('Eine Jacke kostet regulär $%s\,\text{€}$ und wird um $%s\,\%%$ reduziert. Wie hoch ist der neue Preis?', g, c * 5)
          end;
          f_txt := format('$G = %s\,\text{€},\; -%s\,\%%$', g, c * 5);
          c_txt := format('$%s\,\text{€}$', ans);
          o1 := format('$%s\,\text{€}$', (a + 2) * c * 5);
          o2 := format('$%s\,\text{€}$', (a + 2) * (100 + c * 5));
          o3 := format('$%s\,\text{€}$', g - c * 5);
          e_txt := case lang
            when 'en' then format('Discount amount: $%s \cdot \frac{%s}{100} = %s\,\text{€}$. New price: $%s - %s = %s\,\text{€}$.', g, c * 5, (a + 2) * c * 5, g, (a + 2) * c * 5, ans)
            when 'ru' then format('Размер скидки: $%s \cdot \frac{%s}{100} = %s\,\text{€}$. Новая цена: $%s - %s = %s\,\text{€}$.', g, c * 5, (a + 2) * c * 5, g, (a + 2) * c * 5, ans)
            else format('Rabatt: $%s \cdot \frac{%s}{100} = %s\,\text{€}$. Neuer Preis: $%s - %s = %s\,\text{€}$.', g, c * 5, (a + 2) * c * 5, g, (a + 2) * c * 5, ans)
          end;

        when 6 then
          g := (b + 2) * 100;
          ans := (b + 2) * (100 + d * 5 + 5);
          p_txt := case lang
            when 'en' then format('A bicycle costs $%s\,\text{€}$ and its price increases by $%s\,\%%$. What is the new price?', g, d * 5 + 5)
            when 'ru' then format('Велосипед стоил $%s\,\text{€}$, цена выросла на $%s\,\%%$. Какова новая цена?', g, d * 5 + 5)
            else format('Ein Fahrrad kostet $%s\,\text{€}$. Der Preis steigt um $%s\,\%%$. Wie viel kostet es nun?', g, d * 5 + 5)
          end;
          f_txt := format('$G = %s\,\text{€},\; +%s\,\%%$', g, d * 5 + 5);
          c_txt := format('$%s\,\text{€}$', ans);
          o1 := format('$%s\,\text{€}$', (b + 2) * (d * 5 + 5));
          o2 := format('$%s\,\text{€}$', (b + 2) * (100 - (d * 5 + 5)));
          o3 := format('$%s\,\text{€}$', g + d * 5 + 5);
          e_txt := case lang
            when 'en' then format('Increase: $%s \cdot \frac{%s}{100} = %s\,\text{€}$. New price: $%s + %s = %s\,\text{€}$.', g, d * 5 + 5, (b + 2) * (d * 5 + 5), g, (b + 2) * (d * 5 + 5), ans)
            when 'ru' then format('Подорожание: $%s \cdot \frac{%s}{100} = %s\,\text{€}$. Новая цена: $%s + %s = %s\,\text{€}$.', g, d * 5 + 5, (b + 2) * (d * 5 + 5), g, (b + 2) * (d * 5 + 5), ans)
            else format('Preiserhöhung: $%s \cdot \frac{%s}{100} = %s\,\text{€}$. Neuer Preis: $%s + %s = %s\,\text{€}$.', g, d * 5 + 5, (b + 2) * (d * 5 + 5), g, (b + 2) * (d * 5 + 5), ans)
          end;

        when 7 then
          g := c * 10 + d;
          if x % 2 = 0 then
            p_txt := case lang
              when 'en' then format('Which growth factor $q$ corresponds to an increase of $%s\,\%%$?', g)
              when 'ru' then format('Какой коэффициент изменения $q$ соответствует увеличению на $%s\,\%%$?', g)
              else format('Welcher Wachstumsfaktor $q$ gehört zu einer Zunahme um $%s\,\%%$?', g)
            end;
            f_txt := format('$q = 1 + \frac{%s}{100}$', g);
            c_txt := format('$1%s%s$', case when lang = 'en' then '.' else '{,}' end, g);
            o1 := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, g);
            o2 := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, 100 - g);
            o3 := format('$1%s%s$', case when lang = 'en' then '.' else '{,}' end, 100 - g);
            e_txt := case lang
              when 'en' then format('For an increase by $%s\,\%%$, compute $q = 1 + 0.%s = 1.%s$.', g, g, g)
              when 'ru' then format('При увеличении на $%s\,\%%$ получаем $q = 1 + 0{,}%s = 1{,}%s$.', g, g, g)
              else format('Bei einer Zunahme um $%s\,\%%$ gilt $q = 1 + 0{,}%s = 1{,}%s$.', g, g, g)
            end;
          else
            p_txt := case lang
              when 'en' then format('Which factor $q$ corresponds to a decrease of $%s\,\%%$?', g)
              when 'ru' then format('Какой коэффициент изменения $q$ соответствует уменьшению на $%s\,\%%$?', g)
              else format('Welcher Abnahmefaktor $q$ gehört zu einer Abnahme um $%s\,\%%$?', g)
            end;
            f_txt := format('$q = 1 - \frac{%s}{100}$', g);
            c_txt := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, 100 - g);
            o1 := format('$0%s%s$', case when lang = 'en' then '.' else '{,}' end, g);
            o2 := format('$1%s%s$', case when lang = 'en' then '.' else '{,}' end, g);
            o3 := format('$1%s%s$', case when lang = 'en' then '.' else '{,}' end, 100 - g);
            e_txt := case lang
              when 'en' then format('For a decrease by $%s\,\%%$, compute $q = 1 - 0.%s = 0.%s$.', g, g, 100 - g)
              when 'ru' then format('При уменьшении на $%s\,\%%$ получаем $q = 1 - 0{,}%s = 0{,}%s$.', g, g, 100 - g)
              else format('Bei einer Abnahme um $%s\,\%%$ gilt $q = 1 - 0{,}%s = 0{,}%s$.', g, g, 100 - g)
            end;
          end if;

        when 8 then
          g := case d when 1 then 10 when 2 then 20 when 3 then 25 when 4 then 50 else 60 end;
          ans := (a + 1) * 400;
          p_txt := case lang
            when 'en' then format('After a $%s\,\%%$ price increase, an item costs $%s\,\text{€}$. What was its original price?', g, (a + 1) * 4 * (100 + g))
            when 'ru' then format('После повышения цены на $%s\,\%%$ товар стал стоить $%s\,\text{€}$. Сколько он стоил до повышения?', g, (a + 1) * 4 * (100 + g))
            else format('Nach einer Preiserhöhung um $%s\,\%%$ kostet ein Produkt $%s\,\text{€}$. Wie hoch war der ursprüngliche Preis?', g, (a + 1) * 4 * (100 + g))
          end;
          f_txt := format('$G_{\text{neu}} = %s\,\text{€},\; +%s\,\%%$', (a + 1) * 4 * (100 + g), g);
          c_txt := format('$%s\,\text{€}$', ans);
          o1 := format('$%s\,\text{€}$', (a + 1) * 4 * (100 + g) - g);
          o2 := format('$%s\,\text{€}$', (a + 1) * ((10000 - g * g) / 25));
          o3 := format('$%s\,\text{€}$', (a + 1) * (400 + 2 * g));
          e_txt := case lang
            when 'en' then format('The new price represents $%s\,\%%$ of the original price. Divide: $G = \frac{%s}{%s} \cdot 100 = %s\,\text{€}$.', 100 + g, (a + 1) * 4 * (100 + g), 100 + g, ans)
            when 'ru' then format('Новая цена составляет $%s\,\%%$ от исходной. Делим: $G = \frac{%s}{%s} \cdot 100 = %s\,\text{€}$.', 100 + g, (a + 1) * 4 * (100 + g), 100 + g, ans)
            else format('Der neue Preis entspricht $%s\,\%%$ des alten Preises. Also $G = \frac{%s}{%s} \cdot 100 = %s\,\text{€}$.', 100 + g, (a + 1) * 4 * (100 + g), 100 + g, ans)
          end;

        when 9 then
          g := (b + 2) * 100;
          ans := (b + 2) * (d + 1);
          p_txt := case lang
            when 'en' then format('You invest $%s\,\text{€}$ at an annual interest rate of $%s\,\%%$. How much interest do you earn in one year?', g, d + 1)
            when 'ru' then format('Вклад $%s\,\text{€}$ размещён под $%s\,\%%$ годовых. Какой доход в виде процентов будет получен за $1$ год?', g, d + 1)
            else format('Ein Kapital von $%s\,\text{€}$ wird zu einem Zinssatz von $%s\,\%%$ angelegt. Wie hoch sind die Jahreszinsen?', g, d + 1)
          end;
          f_txt := format('$K = %s\,\text{€},\; p = %s\,\%%$', g, d + 1);
          c_txt := format('$%s\,\text{€}$', ans);
          o1 := format('$%s\,\text{€}$', g + ans);
          o2 := format('$%s\,\text{€}$', 10 * ans);
          o3 := format('$%s\,\text{€}$', (b + 2) + (d + 1));
          e_txt := case lang
            when 'en' then format('Annual interest: $Z = K \cdot \frac{p}{100} = %s \cdot \frac{%s}{100} = %s\,\text{€}$.', g, d + 1, ans)
            when 'ru' then format('Годовые проценты: $Z = %s \cdot \frac{%s}{100} = %s\,\text{€}$.', g, d + 1, ans)
            else format('Jahreszinsen: $Z = K \cdot \frac{p}{100} = %s \cdot \frac{%s}{100} = %s\,\text{€}$.', g, d + 1, ans)
          end;

        when 10 then
          g := (a + 1) * 200;
          ans := d + 1;
          p_txt := case lang
            when 'en' then format('A capital of $%s\,\text{€}$ earns $%s\,\text{€}$ interest in one year. What is the annual interest rate?', g, (a + 1) * 2 * ans)
            when 'ru' then format('С капитала $%s\,\text{€}$ за один год начислено $%s\,\text{€}$ процентов. Найдите годовую процентную ставку.', g, (a + 1) * 2 * ans)
            else format('Ein Kapital von $%s\,\text{€}$ bringt in einem Jahr $%s\,\text{€}$ Zinsen. Wie hoch ist der Zinssatz?', g, (a + 1) * 2 * ans)
          end;
          f_txt := format('$K = %s\,\text{€},\; Z = %s\,\text{€}$', g, (a + 1) * 2 * ans);
          c_txt := format('$%s\,\%%$', ans);
          o1 := format('$%s\,\%%$', 2 * ans);
          o2 := format('$%s\,\%%$', ans - 1);
          o3 := format('$%s\,\%%$', 10 * ans);
          e_txt := case lang
            when 'en' then format('Use $p = \frac{Z \cdot 100}{K} = \frac{%s \cdot 100}{%s} = %s\,\%%$.', (a + 1) * 2 * ans, g, ans)
            when 'ru' then format('Вычисляем ставку: $p = \frac{%s \cdot 100}{%s} = %s\,\%%$.', (a + 1) * 2 * ans, g, ans)
            else format('Mit $p = \frac{Z \cdot 100}{K}$ erhält man $p = \frac{%s \cdot 100}{%s} = %s\,\%%$.', (a + 1) * 2 * ans, g, ans)
          end;

        else
          g := (b + 2) * 1200;
          ans := (b + 2) * x * (d + 1);
          p_txt := case lang
            when 'en' then format('Calculate the simple interest on $%s\,\text{€}$ at $%s\,\%%$ p.a. for $%s$ months.', g, x, d + 1)
            when 'ru' then format('Вычислите простые проценты на сумму $%s\,\text{€}$ под $%s\,\%%$ годовых за $%s$ мес.', g, x, d + 1)
            else format('Berechne die Monatszinsen für $%s\,\text{€}$ bei $%s\,\%%$ p.a. für $%s$ Monate.', g, x, d + 1)
          end;
          f_txt := format('$K = %s\,\text{€},\; p = %s\,\%%,\; m = %s$', g, x, d + 1);
          c_txt := format('$%s\,\text{€}$', ans);
          o1 := format('$%s\,\text{€}$', (b + 2) * x);
          o2 := format('$%s\,\text{€}$', (b + 2) * x * 12);
          o3 := format('$%s\,\text{€}$', (b + 2) * x * (d + 2));
          e_txt := case lang
            when 'en' then format('Interest for $%s$ months: $Z = %s \cdot \frac{%s}{100} \cdot \frac{%s}{12} = %s \cdot %s \cdot %s = %s\,\text{€}$.', d + 1, g, x, d + 1, b + 2, x, d + 1, ans)
            when 'ru' then format('Проценты за $%s$ мес.: $Z = %s \cdot \frac{%s}{100} \cdot \frac{%s}{12} = %s \cdot %s \cdot %s = %s\,\text{€}$.', d + 1, g, x, d + 1, b + 2, x, d + 1, ans)
            else format('Monatszinsen: $Z = K \cdot \frac{p}{100} \cdot \frac{m}{12} = %s \cdot \frac{%s}{100} \cdot \frac{%s}{12} = %s\,\text{€}$.', g, x, d + 1, ans)
          end;
      end case;
    elsif topic_kind = 'flaechen_koerper' then
        case variant
            when 0 then
                ans := a * (a + b);
                g := 2 * (2 * a + b);
                p_txt := case lang
                    when 'de' then format('Ein Rechteck hat den Umfang $U = %s\,\text{cm}$ und eine Breite von $b = %s\,\text{cm}$. Berechne den Flächeninhalt $A$.', g, a)
                    when 'en' then format('A rectangle has a perimeter of $P = %s\,\text{cm}$ and a width of $w = %s\,\text{cm}$. Calculate its area $A$.', g, a)
                    else format('Периметр прямоугольника равен $P = %s\,\text{cm}$, а ширина — $b = %s\,\text{cm}$. Найди его площадь $S$.', g, a)
                end;
                f_txt := case lang
                    when 'de' then format('$U = %s\,\text{cm},\quad b = %s\,\text{cm}$', g, a)
                    when 'en' then format('$P = %s\,\text{cm},\quad w = %s\,\text{cm}$', g, a)
                    else format('$P = %s\,\text{cm},\quad b = %s\,\text{cm}$', g, a)
                end;
                c_txt := format('$%s\,\text{cm}^2$', ans);
                o1 := format('$%s\,\text{cm}^2$', a * (2 * a + b));
                o2 := format('$%s\,\text{cm}^2$', 2 * a + b);
                o3 := format('$%s\,\text{cm}^2$', (a + b) * (a + b));
                e_txt := case lang
                    when 'de' then format('Zuerst berechnen wir die fehlende Seite $l$: $2 \cdot (l + %s) = %s \Rightarrow l + %s = %s \Rightarrow l = %s\,\text{cm}$. Dann gilt $A = l \cdot b = %s \cdot %s = %s\,\text{cm}^2$.', a, g, a, 2 * a + b, a + b, a + b, a, ans)
                    when 'en' then format('First find the missing length $l$: $2(l + %s) = %s \Rightarrow l + %s = %s \Rightarrow l = %s\,\text{cm}$. Then $A = l \cdot w = %s \cdot %s = %s\,\text{cm}^2$.', a, g, a, 2 * a + b, a + b, a + b, a, ans)
                    else format('Сначала найдём длину $a$: $2(a + %s) = %s \Rightarrow a + %s = %s \Rightarrow a = %s\,\text{cm}$. Тогда площадь $S = %s \cdot %s = %s\,\text{cm}^2$.', a, g, a, 2 * a + b, a + b, a + b, a, ans)
                end;
            when 1 then
                ans := a * (b + 1);
                p_txt := case lang
                    when 'de' then format('Ein Dreieck hat die Grundseite $g = %s\,\text{cm}$ und die zugehörige Höhe $h = %s\,\text{cm}$. Berechne den Flächeninhalt $A$.', 2 * a, b + 1)
                    when 'en' then format('A triangle has a base of $b = %s\,\text{cm}$ and a corresponding height of $h = %s\,\text{cm}$. Calculate its area $A$.', 2 * a, b + 1)
                    else format('Основание треугольника равно $a = %s\,\text{cm}$, а проведённая к нему высота — $h = %s\,\text{cm}$. Найди площадь треугольника.', 2 * a, b + 1)
                end;
                f_txt := format('$A = \frac{1}{2} \cdot %s \cdot %s$', 2 * a, b + 1);
                c_txt := format('$%s\,\text{cm}^2$', ans);
                o1 := format('$%s\,\text{cm}^2$', 2 * a * (b + 1));
                o2 := format('$%s\,\text{cm}^2$', a * b);
                o3 := format('$%s\,\text{cm}^2$', a * (b + 2));
                e_txt := case lang
                    when 'de' then format('Für den Flächeninhalt eines Dreiecks gilt $A = \frac{1}{2} \cdot g \cdot h = \frac{1}{2} \cdot %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, b + 1, ans)
                    when 'en' then format('The area of a triangle is $A = \frac{1}{2} \cdot b \cdot h = \frac{1}{2} \cdot %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, b + 1, ans)
                    else format('Площадь треугольника равна $S = \frac{1}{2} \cdot a \cdot h = \frac{1}{2} \cdot %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, b + 1, ans)
                end;
            when 2 then
                ans := 2 * a * b;
                p_txt := case lang
                    when 'de' then format('Ein Parallelogramm hat die Grundseite $g = %s\,\text{cm}$, die schräge Seitenlänge $s = %s\,\text{cm}$ und die Höhe $h_g = %s\,\text{cm}$. Berechne den Flächeninhalt $A$.', 2 * a, b + c, b)
                    when 'en' then format('A parallelogram has a base of $b = %s\,\text{cm}$, a slanted side of $s = %s\,\text{cm}$, and a height of $h = %s\,\text{cm}$. Calculate its area $A$.', 2 * a, b + c, b)
                    else format('Основание параллелограмма равно $a = %s\,\text{cm}$, боковая сторона — $s = %s\,\text{cm}$, а высота к основанию — $h = %s\,\text{cm}$. Найди площадь параллелограмма.', 2 * a, b + c, b)
                end;
                f_txt := format('$g = %s\,\text{cm},\quad s = %s\,\text{cm},\quad h = %s\,\text{cm}$', 2 * a, b + c, b);
                c_txt := format('$%s\,\text{cm}^2$', ans);
                o1 := format('$%s\,\text{cm}^2$', 2 * a * (b + c));
                o2 := format('$%s\,\text{cm}^2$', a * b);
                o3 := format('$%s\,\text{cm}^2$', 2 * a * (b + 1));
                e_txt := case lang
                    when 'de' then format('Der Flächeninhalt ist das Produkt aus Grundseite und zugehöriger Höhe (nicht der schrägen Seite): $A = %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, b, ans)
                    when 'en' then format('The area is base times perpendicular height (not the slanted side): $A = %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, b, ans)
                    else format('Площадь равна произведению основания на высоту (а не на боковую сторону): $S = %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, b, ans)
                end;
            when 3 then
                ans := (2 * a + c) * b;
                p_txt := case lang
                    when 'de' then format('Ein Trapez hat die parallelen Seiten $a = %s\,\text{cm}$ und $c = %s\,\text{cm}$ sowie die Höhe $h = %s\,\text{cm}$. Berechne den Flächeninhalt $A$.', 2 * a, 2 * (a + c), b)
                    when 'en' then format('A trapezoid has parallel sides $a = %s\,\text{cm}$ and $c = %s\,\text{cm}$, and a height of $h = %s\,\text{cm}$. Calculate its area $A$.', 2 * a, 2 * (a + c), b)
                    else format('Параллельные основания трапеции равны $a = %s\,\text{cm}$ и $b = %s\,\text{cm}$, а высота — $h = %s\,\text{cm}$. Найди площадь трапеции.', 2 * a, 2 * (a + c), b)
                end;
                f_txt := format('$A = \frac{%s + %s}{2} \cdot %s$', 2 * a, 2 * (a + c), b);
                c_txt := format('$%s\,\text{cm}^2$', ans);
                o1 := format('$%s\,\text{cm}^2$', 2 * ans);
                o2 := format('$%s\,\text{cm}^2$', 2 * a * b);
                o3 := format('$%s\,\text{cm}^2$', 2 * (a + c) * b);
                e_txt := case lang
                    when 'de' then format('Mit der Trapezformel $A = \frac{a + c}{2} \cdot h$ erhalten wir $\frac{%s + %s}{2} \cdot %s = %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, 2 * (a + c), b, 2 * a + c, b, ans)
                    when 'en' then format('Using $A = \frac{a + c}{2} \cdot h$, we get $\frac{%s + %s}{2} \cdot %s = %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, 2 * (a + c), b, 2 * a + c, b, ans)
                    else format('По формуле площади трапеции $S = \frac{a + b}{2} \cdot h = \frac{%s + %s}{2} \cdot %s = %s \cdot %s = %s\,\text{cm}^2$.', 2 * a, 2 * (a + c), b, 2 * a + c, b, ans)
                end;
            when 4 then
                g := a + 1;
                p_txt := case lang
                    when 'de' then format('Ein Kreis hat den Radius $r = %s\,\text{cm}$. Gib den exakten Umfang $U$ in Abhängigkeit von $\pi$ an.', g)
                    when 'en' then format('A circle has a radius of $r = %s\,\text{cm}$. Find its exact circumference $C$ in terms of $\pi$.', g)
                    else format('Радиус окружности равен $r = %s\,\text{cm}$. Найди точную длину окружности $C$ через $\pi$.', g)
                end;
                f_txt := format('$r = %s\,\text{cm}$', g);
                c_txt := format('$%s\pi\,\text{cm}$', 2 * g);
                o1 := format('$%s\pi\,\text{cm}$', g * g);
                o2 := format('$%s\pi\,\text{cm}$', g);
                o3 := format('$%s\pi\,\text{cm}$', 2 * g * g);
                e_txt := case lang
                    when 'de' then format('Der Kreisumfang lautet $U = 2\pi r = 2 \cdot \pi \cdot %s = %s\pi\,\text{cm}$.', g, 2 * g)
                    when 'en' then format('The circumference is $C = 2\pi r = 2 \cdot \pi \cdot %s = %s\pi\,\text{cm}$.', g, 2 * g)
                    else format('Длина окружности равна $C = 2\pi r = 2 \cdot \pi \cdot %s = %s\pi\,\text{cm}$.', g, 2 * g)
                end;
            when 5 then
                g := a + 1;
                p_txt := case lang
                    when 'de' then format('Ein Kreis hat den Durchmesser $d = %s\,\text{cm}$. Gib den exakten Flächeninhalt $A$ in Abhängigkeit von $\pi$ an.', 2 * g)
                    when 'en' then format('A circle has a diameter of $d = %s\,\text{cm}$. Find its exact area $A$ in terms of $\pi$.', 2 * g)
                    else format('Диаметр круга равен $d = %s\,\text{cm}$. Найди точную площадь круга $S$ через $\pi$.', 2 * g)
                end;
                f_txt := format('$d = %s\,\text{cm}$', 2 * g);
                c_txt := format('$%s\pi\,\text{cm}^2$', g * g);
                o1 := format('$%s\pi\,\text{cm}^2$', 4 * g * g);
                o2 := format('$%s\pi\,\text{cm}^2$', 2 * g);
                o3 := format('$%s\pi\,\text{cm}^2$', g);
                e_txt := case lang
                    when 'de' then format('Der Radius beträgt $r = \frac{d}{2} = %s\,\text{cm}$. Damit gilt $A = \pi r^2 = \pi \cdot %s^2 = %s\pi\,\text{cm}^2$.', g, g, g * g)
                    when 'en' then format('The radius is $r = \frac{d}{2} = %s\,\text{cm}$. Thus $A = \pi r^2 = \pi \cdot %s^2 = %s\pi\,\text{cm}^2$.', g, g, g * g)
                    else format('Радиус равен $r = \frac{d}{2} = %s\,\text{cm}$. Тогда $S = \pi r^2 = \pi \cdot %s^2 = %s\pi\,\text{cm}^2$.', g, g, g * g)
                end;
            when 6 then
                g := a + 1;
                ans := 6 * g * g;
                p_txt := case lang
                    when 'de' then format('Ein Würfel hat die Kantenlänge $s = %s\,\text{cm}$. Berechne seinen Oberflächeninhalt $O$.', g)
                    when 'en' then format('A cube has an edge length of $s = %s\,\text{cm}$. Calculate its surface area $S$.', g)
                    else format('Длина ребра куба равна $a = %s\,\text{cm}$. Найди площадь его поверхности $S$.', g)
                end;
                f_txt := format('$s = %s\,\text{cm}$', g);
                c_txt := format('$%s\,\text{cm}^2$', ans);
                o1 := format('$%s\,\text{cm}^2$', 4 * g * g);
                o2 := format('$%s\,\text{cm}^2$', 5 * g * g);
                o3 := format('$%s\,\text{cm}^2$', g * g);
                e_txt := case lang
                    when 'de' then format('Ein Würfel besteht aus $6$ quadratischen Seitenflächen. Also gilt $O = 6 \cdot s^2 = 6 \cdot %s^2 = 6 \cdot %s = %s\,\text{cm}^2$.', g, g * g, ans)
                    when 'en' then format('A cube has $6$ congruent square faces. So $S = 6s^2 = 6 \cdot %s^2 = 6 \cdot %s = %s\,\text{cm}^2$.', g, g * g, ans)
                    else format('У куба $6$ равных квадратных граней. Поэтому $S = 6a^2 = 6 \cdot %s^2 = 6 \cdot %s = %s\,\text{cm}^2$.', g, g * g, ans)
                end;
            when 7 then
                g := a * b + a * c + b * c;
                ans := 2 * g;
                p_txt := case lang
                    when 'de' then format('Ein Quader hat die Kantenlängen $a = %s\,\text{cm}$, $b = %s\,\text{cm}$ und $c = %s\,\text{cm}$. Berechne den Oberflächeninhalt $O$.', a, b, c)
                    when 'en' then format('A cuboid has dimensions $a = %s\,\text{cm}$, $b = %s\,\text{cm}$, and $c = %s\,\text{cm}$. Calculate its surface area $S$.', a, b, c)
                    else format('Измерения прямоугольного параллелепипеда равны $a = %s\,\text{cm}$, $b = %s\,\text{cm}$ и $c = %s\,\text{cm}$. Найди площадь его поверхности $S$.', a, b, c)
                end;
                f_txt := format('$O = 2 \cdot (%s \cdot %s + %s \cdot %s + %s \cdot %s)$', a, b, a, c, b, c);
                c_txt := format('$%s\,\text{cm}^2$', ans);
                o1 := format('$%s\,\text{cm}^2$', g);
                o2 := format('$%s\,\text{cm}^2$', ans + 2 * b * c);
                o3 := format('$%s\,\text{cm}^2$', 4 * g);
                e_txt := case lang
                    when 'de' then format('Für den Quader gilt $O = 2(ab + ac + bc) = 2(%s + %s + %s) = 2 \cdot %s = %s\,\text{cm}^2$.', a * b, a * c, b * c, g, ans)
                    when 'en' then format('For a cuboid, $S = 2(ab + ac + bc) = 2(%s + %s + %s) = 2 \cdot %s = %s\,\text{cm}^2$.', a * b, a * c, b * c, g, ans)
                    else format('Площадь поверхности равна $S = 2(ab + ac + bc) = 2(%s + %s + %s) = 2 \cdot %s = %s\,\text{cm}^2$.', a * b, a * c, b * c, g, ans)
                end;
            when 8 then
                ans := a * b * (c + 1);
                p_txt := case lang
                    when 'de' then format('Ein gerades dreiseitiges Prisma hat als Grundfläche ein rechtwinkliges Dreieck mit den Katheten $%s\,\text{cm}$ und $%s\,\text{cm}$. Die Körperhöhe beträgt $h = %s\,\text{cm}$. Berechne das Volumen $V$.', 2 * a, b, c + 1)
                    when 'en' then format('A right triangular prism has a right-triangle base with legs $%s\,\text{cm}$ and $%s\,\text{cm}$. The height of the prism is $h = %s\,\text{cm}$. Calculate its volume $V$.', 2 * a, b, c + 1)
                    else format('В основании прямой призмы лежит прямоугольный треугольник с катетами $%s\,\text{cm}$ и $%s\,\text{cm}$, а высота призмы равна $h = %s\,\text{cm}$. Найди объём призмы $V$.', 2 * a, b, c + 1)
                end;
                f_txt := format('$G = \frac{1}{2} \cdot %s \cdot %s,\quad h = %s\,\text{cm}$', 2 * a, b, c + 1);
                c_txt := format('$%s\,\text{cm}^3$', ans);
                o1 := format('$%s\,\text{cm}^3$', 2 * ans);
                o2 := format('$%s\,\text{cm}^3$', a * b * c);
                o3 := format('$%s\,\text{cm}^3$', a * b * (c + 2));
                e_txt := case lang
                    when 'de' then format('Grundfläche $G = \frac{1}{2} \cdot %s \cdot %s = %s\,\text{cm}^2$. Das Volumen ist $V = G \cdot h = %s \cdot %s = %s\,\text{cm}^3$.', 2 * a, b, a * b, a * b, c + 1, ans)
                    when 'en' then format('Base area $B = \frac{1}{2} \cdot %s \cdot %s = %s\,\text{cm}^2$. Then $V = B \cdot h = %s \cdot %s = %s\,\text{cm}^3$.', 2 * a, b, a * b, a * b, c + 1, ans)
                    else format('Площадь основания $S_{\text{осн}} = \frac{1}{2} \cdot %s \cdot %s = %s\,\text{cm}^2$. Тогда объём $V = %s \cdot %s = %s\,\text{cm}^3$.', 2 * a, b, a * b, a * b, c + 1, ans)
                end;
            when 9 then
                g := a + 1;
                ans := g * g * b;
                p_txt := case lang
                    when 'de' then format('Ein Zylinder hat den Radius $r = %s\,\text{cm}$ und die Höhe $h = %s\,\text{cm}$. Gib das exakte Volumen $V$ in Abhängigkeit von $\pi$ an.', g, b)
                    when 'en' then format('A cylinder has a radius of $r = %s\,\text{cm}$ and a height of $h = %s\,\text{cm}$. Find its exact volume $V$ in terms of $\pi$.', g, b)
                    else format('Радиус цилиндра равен $r = %s\,\text{cm}$, а высота — $h = %s\,\text{cm}$. Найди точный объём цилиндра $V$ через $\pi$.', g, b)
                end;
                f_txt := format('$V = \pi \cdot %s^2 \cdot %s$', g, b);
                c_txt := format('$%s\pi\,\text{cm}^3$', ans);
                o1 := format('$%s\pi\,\text{cm}^3$', 2 * g * b);
                o2 := format('$%s\pi\,\text{cm}^3$', 2 * ans);
                o3 := format('$%s\pi\,\text{cm}^3$', 4 * ans);
                e_txt := case lang
                    when 'de' then format('Für das Zylindervolumen gilt $V = \pi r^2 h = \pi \cdot %s^2 \cdot %s = %s \cdot %s \cdot \pi = %s\pi\,\text{cm}^3$.', g, b, g * g, b, ans)
                    when 'en' then format('The cylinder volume is $V = \pi r^2 h = \pi \cdot %s^2 \cdot %s = %s \cdot %s \cdot \pi = %s\pi\,\text{cm}^3$.', g, b, g * g, b, ans)
                    else format('Объём цилиндра равен $V = \pi r^2 h = \pi \cdot %s^2 \cdot %s = %s \cdot %s \cdot \pi = %s\pi\,\text{cm}^3$.', g, b, g * g, b, ans)
                end;
            when 10 then
                g := a + 1;
                ans := g * g * c;
                p_txt := case lang
                    when 'de' then format('Eine quadratische Pyramide hat die Grundkante $a = %s\,\text{cm}$ und die Höhe $h = %s\,\text{cm}$. Berechne das Volumen $V$.', g, 3 * c)
                    when 'en' then format('A square pyramid has a base side of $s = %s\,\text{cm}$ and a height of $h = %s\,\text{cm}$. Calculate its volume $V$.', g, 3 * c)
                    else format('Правильная четырёхугольная пирамида имеет сторону квадратного основания $a = %s\,\text{cm}$ и высоту $h = %s\,\text{cm}$. Найди её объём $V$.', g, 3 * c)
                end;
                f_txt := format('$V = \frac{1}{3} \cdot %s^2 \cdot %s$', g, 3 * c);
                c_txt := format('$%s\,\text{cm}^3$', ans);
                o1 := format('$%s\,\text{cm}^3$', 3 * ans);
                o2 := format('$%s\,\text{cm}^3$', g * c);
                o3 := format('$%s\,\text{cm}^3$', 2 * g * c);
                e_txt := case lang
                    when 'de' then format('Grundfläche $G = %s^2 = %s\,\text{cm}^2$. Damit ist $V = \frac{1}{3} \cdot G \cdot h = \frac{1}{3} \cdot %s \cdot %s = %s\,\text{cm}^3$.', g, g * g, g * g, 3 * c, ans)
                    when 'en' then format('Base area $B = %s^2 = %s\,\text{cm}^2$. Thus $V = \frac{1}{3} \cdot B \cdot h = \frac{1}{3} \cdot %s \cdot %s = %s\,\text{cm}^3$.', g, g * g, g * g, 3 * c, ans)
                    else format('Площадь основания $S_{\text{осн}} = %s^2 = %s\,\text{cm}^2$. Тогда $V = \frac{1}{3} \cdot %s \cdot %s = %s\,\text{cm}^3$.', g, g * g, g * g, 3 * c, ans)
                end;
            else
                ans := 10000 * a + 100 * b;
                p_txt := case lang
                    when 'de' then format('Rechne den Flächeninhalt $%s\,\text{m}^2 + %s\,\text{dm}^2$ in $\text{cm}^2$ um.', a, b)
                    when 'en' then format('Convert the area $%s\,\text{m}^2 + %s\,\text{dm}^2$ into $\text{cm}^2$.', a, b)
                    else format('Переведи площадь $%s\,\text{m}^2 + %s\,\text{dm}^2$ в $\text{cm}^2$.', a, b)
                end;
                f_txt := format('$%s\,\text{m}^2 + %s\,\text{dm}^2 = \text{? }\text{cm}^2$', a, b);
                c_txt := format('$%s\,\text{cm}^2$', ans);
                o1 := format('$%s\,\text{cm}^2$', 100 * a + 10 * b);
                o2 := format('$%s\,\text{cm}^2$', 1000 * a + 100 * b);
                o3 := format('$%s\,\text{cm}^2$', 10000 * a + 10 * b);
                e_txt := case lang
                    when 'de' then format('Es gilt $1\,\text{m}^2 = 10000\,\text{cm}^2$ und $1\,\text{dm}^2 = 100\,\text{cm}^2$. Also ergibt sich $%s \cdot 10000 + %s \cdot 100 = %s\,\text{cm}^2$.', a, b, ans)
                    when 'en' then format('Since $1\,\text{m}^2 = 10000\,\text{cm}^2$ and $1\,\text{dm}^2 = 100\,\text{cm}^2$, we obtain $%s \cdot 10000 + %s \cdot 100 = %s\,\text{cm}^2$.', a, b, ans)
                    else format('Так как $1\,\text{m}^2 = 10000\,\text{cm}^2$ и $1\,\text{dm}^2 = 100\,\text{cm}^2$, получаем $%s \cdot 10000 + %s \cdot 100 = %s\,\text{cm}^2$.', a, b, ans)
                end;
        end case;
    elsif topic_kind = 'terme' then
        case variant
            when 0 then
                p_txt := case lang
                    when 'de' then 'Fasse gleichartige Glieder zusammen und vereinfache den Term.'
                    when 'en' then 'Collect like terms and simplify the expression.'
                    else 'Приведи подобные слагаемые и упрости выражение.'
                end;
                f_txt := format('$%sx + %sy + %sx - y + %s$', a, b + 2, c, d);
                c_txt := format('$%sx + %sy + %s$', a + c, b + 1, d);
                o1 := format('$%sx + %sy + %s$', a + c, b + 3, d);
                o2 := format('$%sx + %sy + %s$', a + c, b + 2, d);
                o3 := format('$%sx + %sy$', a + c + d, b + 1);
                e_txt := case lang
                    when 'de' then format('Wir fassen $x$-Terme und $y$-Terme getrennt zusammen: $(%s + %s)x = %sx$ und $(%s - 1)y = %sy$. Die Konstante $+%s$ bleibt stehen.', a, c, a + c, b + 2, b + 1, d)
                    when 'en' then format('Combine the $x$-terms and $y$-terms separately: $(%s + %s)x = %sx$ and $(%s - 1)y = %sy$. The constant $+%s$ remains unchanged.', a, c, a + c, b + 2, b + 1, d)
                    else format('Сгруппируем слагаемые с $x$ и с $y$: $(%s + %s)x = %sx$, $(%s - 1)y = %sy$. Константа $+%s$ остаётся без изменений.', a, c, a + c, b + 2, b + 1, d)
                end;
            when 1 then
                p_txt := case lang
                    when 'de' then 'Wende das Distributivgesetz an und vereinfache den Term so weit wie möglich.'
                    when 'en' then 'Apply the distributive property and simplify the expression as much as possible.'
                    else 'Примени распределительный закон и максимально упрости выражение.'
                end;
                f_txt := format('$%s(%sx + %s) + %s$', a, b, c, d);
                c_txt := format('$%sx + %s$', a * b, a * c + d);
                o1 := format('$%sx + %s$', a * b, c + d);
                o2 := format('$%sx + %s$', a * b, a * c + a * d);
                o3 := format('$%sx + %s$', a * b + c, d);
                e_txt := case lang
                    when 'de' then format('Multipliziere jeden Summanden in der Klammer mit $%s$: $%s \cdot %sx + %s \cdot %s + %s = %sx + %s + %s = %sx + %s$.', a, a, b, a, c, d, a * b, a * c, d, a * b, a * c + d)
                    when 'en' then format('Multiply each term inside the parentheses by $%s$: $%s \cdot %sx + %s \cdot %s + %s = %sx + %s + %s = %sx + %s$.', a, a, b, a, c, d, a * b, a * c, d, a * b, a * c + d)
                    else format('Умножь каждое слагаемое в скобках на $%s$: $%s \cdot %sx + %s \cdot %s + %s = %sx + %s + %s = %sx + %s$.', a, a, b, a, c, d, a * b, a * c, d, a * b, a * c + d)
                end;
            when 2 then
                p_txt := case lang
                    when 'de' then 'Löse die Klammern (Minusklammer!) auf und fasse zusammen.'
                    when 'en' then 'Remove the parentheses carefully (mind the minus sign) and simplify.'
                    else 'Раскрой скобки (учитывая знак минус перед скобкой) и упрости выражение.'
                end;
                f_txt := format('$(%sx + %s) - (%sx - %s)$', a + c + 1, b + 4, c, d);
                c_txt := format('$%sx + %s$', a + 1, b + 4 + d);
                o1 := format('$%sx + %s$', a + 1, b + 4 - d);
                o2 := format('$%sx + %s$', a + 2 * c + 1, b + 4 + d);
                o3 := format('$%sx + %s$', a + 2 * c + 1, b + 4 - d);
                e_txt := case lang
                    when 'de' then format('Das Minuszeichen vor der zweiten Klammer dreht alle Vorzeichen darin um: $%sx + %s - %sx + %s = %sx + %s$.', a + c + 1, b + 4, c, d, a + 1, b + 4 + d)
                    when 'en' then format('The minus sign in front of the second parentheses reverses every sign inside: $%sx + %s - %sx + %s = %sx + %s$.', a + c + 1, b + 4, c, d, a + 1, b + 4 + d)
                    else format('Знак минус перед вторыми скобками меняет знаки всех слагаемых внутри на противоположные: $%sx + %s - %sx + %s = %sx + %s$.', a + c + 1, b + 4, c, d, a + 1, b + 4 + d)
                end;
            when 3 then
                g := a + 1;
                p_txt := case lang
                    when 'de' then 'Multipliziere die beiden Klammern aus und fasse zusammen.'
                    when 'en' then 'Multiply the two binomials and combine like terms.'
                    else 'Перемножь два двучлена и приведи подобные слагаемые.'
                end;
                f_txt := format('$(x + %s)(x + %s)$', g, b);
                c_txt := format('$x^2 + %sx + %s$', g + b, g * b);
                o1 := format('$x^2 + %s$', g * b);
                o2 := format('$x^2 + %sx + %s$', g + b, g + b);
                o3 := format('$x^2 + %sx + %s$', g * b, g + b);
                e_txt := case lang
                    when 'de' then format('Jedes Glied der ersten Klammer wird mit jedem der zweiten multipliziert: $x^2 + %sx + %sx + %s = x^2 + %sx + %s$.', b, g, g * b, g + b, g * b)
                    when 'en' then format('Multiply each term in the first binomial by each term in the second: $x^2 + %sx + %sx + %s = x^2 + %sx + %s$.', b, g, g * b, g + b, g * b)
                    else format('Умножим каждое слагаемое первой скобки на каждое слагаемое второй: $x^2 + %sx + %sx + %s = x^2 + %sx + %s$.', b, g, g * b, g + b, g * b)
                end;
            when 4 then
                g := a + 1;
                p_txt := case lang
                    when 'de' then 'Wende die erste binomische Formel an und multipliziere aus.'
                    when 'en' then 'Expand using the square of a sum formula.'
                    else 'Раскрой скобки по формуле квадрата суммы.'
                end;
                f_txt := format('$(x + %s)^2$', g);
                c_txt := format('$x^2 + %sx + %s$', 2 * g, g * g);
                o1 := format('$x^2 + %s$', g * g);
                o2 := format('$x^2 + %sx + %s$', g, g * g);
                o3 := format('$x^2 + %sx + %s$', 2 * g, 2 * g);
                e_txt := case lang
                    when 'de' then format('Nach $(a + b)^2 = a^2 + 2ab + b^2$ folgt: $x^2 + 2 \cdot x \cdot %s + %s^2 = x^2 + %sx + %s$.', g, g, 2 * g, g * g)
                    when 'en' then format('Using $(a + b)^2 = a^2 + 2ab + b^2$, we get $x^2 + 2 \cdot x \cdot %s + %s^2 = x^2 + %sx + %s$.', g, g, 2 * g, g * g)
                    else format('По формуле $(a + b)^2 = a^2 + 2ab + b^2$ получаем $x^2 + 2 \cdot x \cdot %s + %s^2 = x^2 + %sx + %s$.', g, g, 2 * g, g * g)
                end;
            when 5 then
                p_txt := case lang
                    when 'de' then 'Wende die dritte binomische Formel an und vereinfache.'
                    when 'en' then 'Expand using the difference of squares formula.'
                    else 'Упрости выражение, используя формулу разности квадратов.'
                end;
                f_txt := format('$(%sx + %s)(%sx - %s)$', a, b, a, b);
                c_txt := format('$%sx^2 - %s$', a * a, b * b);
                o1 := format('$%sx^2 + %s$', a * a, b * b);
                o2 := format('$%sx^2 - %s$', a, b * b);
                o3 := format('$%sx^2 - %sx + %s$', a * a, 2 * a * b, b * b);
                e_txt := case lang
                    when 'de' then format('Nach $(u + v)(u - v) = u^2 - v^2$ gilt $(%sx)^2 - %s^2 = %sx^2 - %s$.', a, b, a * a, b * b)
                    when 'en' then format('Using $(u + v)(u - v) = u^2 - v^2$, we get $(%sx)^2 - %s^2 = %sx^2 - %s$.', a, b, a * a, b * b)
                    else format('По формуле $(u + v)(u - v) = u^2 - v^2$ получаем $(%sx)^2 - %s^2 = %sx^2 - %s$.', a, b, a * a, b * b)
                end;
            when 6 then
                p_txt := case lang
                    when 'de' then 'Wende die zweite binomische Formel an und multipliziere aus.'
                    when 'en' then 'Expand using the square of a difference formula.'
                    else 'Раскрой скобки по формуле квадрата разности.'
                end;
                f_txt := format('$(%sx - %s)^2$', a, b);
                c_txt := format('$%sx^2 - %sx + %s$', a * a, 2 * a * b, b * b);
                o1 := format('$%sx^2 - %s$', a * a, b * b);
                o2 := format('$%sx^2 + %sx + %s$', a * a, 2 * a * b, b * b);
                o3 := format('$%sx^2 - %sx + %s$', a * a, a * b, b * b);
                e_txt := case lang
                    when 'de' then format('Nach $(u - v)^2 = u^2 - 2uv + v^2$ gilt $(%sx)^2 - 2 \cdot %sx \cdot %s + %s^2 = %sx^2 - %sx + %s$.', a, a, b, b, a * a, 2 * a * b, b * b)
                    when 'en' then format('Using $(u - v)^2 = u^2 - 2uv + v^2$, we obtain $(%sx)^2 - 2 \cdot %sx \cdot %s + %s^2 = %sx^2 - %sx + %s$.', a, a, b, b, a * a, 2 * a * b, b * b)
                    else format('По формуле $(u - v)^2 = u^2 - 2uv + v^2$ получаем $(%sx)^2 - 2 \cdot %sx \cdot %s + %s^2 = %sx^2 - %sx + %s$.', a, a, b, b, a * a, 2 * a * b, b * b)
                end;
            when 7 then
                p_txt := case lang
                    when 'de' then 'Klammere den größtmöglichen gemeinsamen Faktor vollständig aus.'
                    when 'en' then 'Factor out the greatest common factor completely.'
                    else 'Вынеси наибольший общий множитель за скобки.'
                end;
                f_txt := format('$%sx^2 + %sx$', a * b, a * (b + 1));
                c_txt := format('$%sx(%sx + %s)$', a, b, b + 1);
                o1 := format('$%sx(%sx + %s)$', a, b, a * (b + 1));
                o2 := format('$%s(%sx^2 + %s)$', a, b, b + 1);
                o3 := format('$%sx^2(%s + %s)$', a, b, b + 1);
                e_txt := case lang
                    when 'de' then format('Da $\operatorname{ggT}(%s, %s) = %s$ ist und beide Summanden $x$ enthalten, klammern wir $%sx$ aus: $%sx(%sx + %s)$.', a * b, a * (b + 1), a, a, a, b, b + 1)
                    when 'en' then format('Since $\gcd(%s, %s) = %s$ and both terms contain $x$, factor out $%sx$ to get $%sx(%sx + %s)$.', a * b, a * (b + 1), a, a, a, b, b + 1)
                    else format('Так как $\text{НОД}(%s, %s) = %s$ и оба слагаемых содержат $x$, выносим $%sx$: $%sx(%sx + %s)$.', a * b, a * (b + 1), a, a, a, b, b + 1)
                end;
            when 8 then
                g := d + 2;
                ans := a * g * g + b * g + c * y;
                p_txt := case lang
                    when 'de' then format('Berechne den Termwert für $x = %s$ und $y = %s$.', g, y)
                    when 'en' then format('Evaluate the expression for $x = %s$ and $y = %s$.', g, y)
                    else format('Найди значение выражения при $x = %s$ и $y = %s$.', g, y)
                end;
                f_txt := format('$T(x, y) = %sx^2 + %sx + %sy$', a, b, c);
                c_txt := format('$%s$', ans);
                o1 := format('$%s$', a * a * g * g + b * g + c * y);
                o2 := format('$%s$', 2 * a * g + b * g + c * y);
                o3 := format('$%s$', (a + b) * g + c * y);
                e_txt := case lang
                    when 'de' then format('Setze $x = %s$ und $y = %s$ ein (erst potenzieren, dann multiplizieren): $%s \cdot %s^2 + %s \cdot %s + %s \cdot %s = %s + %s + %s = %s$.', g, y, a, g, b, g, c, y, a * g * g, b * g, c * y, ans)
                    when 'en' then format('Substitute $x = %s$ and $y = %s$ (exponents before multiplication): $%s \cdot %s^2 + %s \cdot %s + %s \cdot %s = %s + %s + %s = %s$.', g, y, a, g, b, g, c, y, a * g * g, b * g, c * y, ans)
                    else format('Подставим $x = %s$ и $y = %s$ (сначала возводим в степень): $%s \cdot %s^2 + %s \cdot %s + %s \cdot %s = %s + %s + %s = %s$.', g, y, a, g, b, g, c, y, a * g * g, b * g, c * y, ans)
                end;
            when 9 then
                p_txt := case lang
                    when 'de' then format('Stelle den Term auf und vereinfache ihn: Multipliziere eine Zahl $x$ mit $%s$, addiere $%s$ und verdopple die gesamte Summe.', a, b)
                    when 'en' then format('Set up and simplify the expression: Multiply a number $x$ by $%s$, add $%s$, and double the entire sum.', a, b)
                    else format('Составь и упрости выражение: число $x$ умножили на $%s$, прибавили $%s$, а затем удвоили всю сумму.', a, b)
                end;
                f_txt := case lang
                    when 'de' then format('$x \xrightarrow{\cdot %s} \dots \xrightarrow{+ %s} \dots \xrightarrow{\cdot 2} \text{?}$', a, b)
                    when 'en' then format('$x \xrightarrow{\cdot %s} \dots \xrightarrow{+ %s} \dots \xrightarrow{\cdot 2} \text{?}$', a, b)
                    else format('$x \xrightarrow{\cdot %s} \dots \xrightarrow{+ %s} \dots \xrightarrow{\cdot 2} \text{?}$', a, b)
                end;
                c_txt := format('$%sx + %s$', 2 * a, 2 * b);
                o1 := format('$%sx + %s$', 2 * a, b);
                o2 := format('$%sx + %s$', a, 2 * b);
                o3 := format('$2x + %s$', 2 * a + 2 * b);
                e_txt := case lang
                    when 'de' then format('Die Beschreibung ergibt $2 \cdot (%sx + %s) = 2 \cdot %sx + 2 \cdot %s = %sx + %s$.', a, b, a, b, 2 * a, 2 * b)
                    when 'en' then format('The description translates to $2(%sx + %s) = 2 \cdot %sx + 2 \cdot %s = %sx + %s$.', a, b, a, b, 2 * a, 2 * b)
                    else format('По условию получаем $2(%sx + %s) = 2 \cdot %sx + 2 \cdot %s = %sx + %s$.', a, b, a, b, 2 * a, 2 * b)
                end;
            when 10 then
                p_txt := case lang
                    when 'de' then format('Ein Rechteck hat die Seitenlängen $(%sx + %s)\,\text{cm}$ und $(%sx + %s)\,\text{cm}$. Gib einen vereinfachten Term für den Umfang (in $\text{cm}$) an.', a, b, c, d)
                    when 'en' then format('A rectangle has side lengths $(%sx + %s)\,\text{cm}$ and $(%sx + %s)\,\text{cm}$. Find a simplified expression for its perimeter (in $\text{cm}$).', a, b, c, d)
                    else format('Стороны прямоугольника равны $(%sx + %s)\,\text{cm}$ и $(%sx + %s)\,\text{cm}$. Запиши упрощённое выражение для его периметра (в $\text{cm}$).', a, b, c, d)
                end;
                f_txt := case lang
                    when 'de' then format('$U = 2 \cdot \big((%sx + %s) + (%sx + %s)\big)$', a, b, c, d)
                    else format('$P = 2 \cdot \big((%sx + %s) + (%sx + %s)\big)$', a, b, c, d)
                end;
                c_txt := format('$%sx + %s$', 2 * (a + c), 2 * (b + d));
                o1 := format('$%sx + %s$', a + c, b + d);
                o2 := format('$%sx + %s$', 2 * (a + c), b + d);
                o3 := format('$%sx + %s$', a + c, 2 * (b + d));
                e_txt := case lang
                    when 'de' then format('Erst innerhalb der Klammer zusammenfassen: $(%sx + %s) + (%sx + %s) = %sx + %s$. Verdoppeln liefert $%sx + %s$.', a, b, c, d, a + c, b + d, 2 * (a + c), 2 * (b + d))
                    when 'en' then format('First combine inside the brackets: $(%sx + %s) + (%sx + %s) = %sx + %s$. Doubling gives $%sx + %s$.', a, b, c, d, a + c, b + d, 2 * (a + c), 2 * (b + d))
                    else format('Сначала сложим стороны: $(%sx + %s) + (%sx + %s) = %sx + %s$. Удвоив сумму, получим $%sx + %s$.', a, b, c, d, a + c, b + d, 2 * (a + c), 2 * (b + d))
                end;
            else
                g := (a + c) * (b + 4);
                p_txt := case lang
                    when 'de' then 'Multipliziere beide Klammern aus und vereinfache den Term.'
                    when 'en' then 'Expand both sets of parentheses and simplify the expression.'
                    else 'Раскрой обе скобки и упрости выражение.'
                end;
                f_txt := format('$%s(x + %s) - %s(x - %s)$', a + c, b + 4, c, d);
                c_txt := format('$%sx + %s$', a, g + c * d);
                o1 := format('$%sx + %s$', a, g - c * d);
                o2 := format('$%sx + %s$', a + 2 * c, g + c * d);
                o3 := format('$%sx + %s$', a + 2 * c, g - c * d);
                e_txt := case lang
                    when 'de' then format('Ausmultiplizieren ergibt $%sx + %s - %sx + %s$. Zusammenfassen liefert $%sx + %s$.', a + c, g, c, c * d, a, g + c * d)
                    when 'en' then format('Expanding gives $%sx + %s - %sx + %s$. Combining like terms yields $%sx + %s$.', a + c, g, c, c * d, a, g + c * d)
                    else format('После раскрытия скобок получаем $%sx + %s - %sx + %s$. Приводя подобные, имеем $%sx + %s$.', a + c, g, c, c * d, a, g + c * d)
                end;
        end case;
    elsif topic_kind = 'gleichungen' then
        case variant
            when 0 then
                p_txt := case lang
                    when 'de' then 'Löse die lineare Gleichung nach $x$ auf.'
                    when 'en' then 'Solve the linear equation for $x$.'
                    else 'Реши линейное уравнение относительно $x$.'
                end;
                f_txt := format('$%sx + %s = %s$', a, a * d, a * (c + d));
                c_txt := format('$x = %s$', c);
                o1 := format('$x = %s$', c + 2 * d);
                o2 := format('$x = %s$', -c);
                o3 := format('$x = %s$', c + d);
                e_txt := case lang
                    when 'de' then format('Subtrahiere auf beiden Seiten $%s$: $%sx = %s$. Teile anschließend durch $%s$: $x = %s$.', a * d, a, a * c, a, c)
                    when 'en' then format('Subtract $%s$ from both sides: $%sx = %s$. Then divide by $%s$ to get $x = %s$.', a * d, a, a * c, a, c)
                    else format('Вычтем $%s$ из обеих частей: $%sx = %s$. Разделив на $%s$, получим $x = %s$.', a * d, a, a * c, a, c)
                end;
            when 1 then
                p_txt := case lang
                    when 'de' then 'Löse die Gleichung mit Klammer nach $x$ auf.'
                    when 'en' then 'Solve the equation with parentheses for $x$.'
                    else 'Реши уравнение со скобками относительно $x$.'
                end;
                f_txt := format('$%s(x + %s) = %s$', a, a, a * (c + a));
                c_txt := format('$x = %s$', c);
                o1 := format('$x = %s$', c + 2 * a);
                o2 := format('$x = %s$', c + a);
                o3 := format('$x = %s$', c + a - 1);
                e_txt := case lang
                    when 'de' then format('Ausmultiplizieren ergibt $%sx + %s = %s$. Subtrahiere $%s$: $%sx = %s \Rightarrow x = %s$.', a, a * a, a * (c + a), a * a, a, a * c, c)
                    when 'en' then format('Expanding gives $%sx + %s = %s$. Subtract $%s$: $%sx = %s \Rightarrow x = %s$.', a, a * a, a * (c + a), a * a, a, a * c, c)
                    else format('Раскроем скобки: $%sx + %s = %s$. Вычтем $%s$: $%sx = %s \Rightarrow x = %s$.', a, a * a, a * (c + a), a * a, a, a * c, c)
                end;
            when 2 then
                p_txt := case lang
                    when 'de' then 'Löse die Gleichung (Variablen auf beiden Seiten) nach $x$ auf.'
                    when 'en' then 'Solve the equation with variables on both sides for $x$.'
                    else 'Реши уравнение с переменной в обеих частях.'
                end;
                f_txt := format('$%sx - %s = %sx + %s$', a + c, a * c, c, a * d);
                c_txt := format('$x = %s$', c + d);
                o1 := format('$x = %s$', d - c);
                o2 := format('$x = %s$', -(c + d));
                o3 := format('$x = %s$', c + 2 * d);
                e_txt := case lang
                    when 'de' then format('Subtrahiere $%sx$ und addiere $%s$ auf beiden Seiten: $%sx = %s + %s = %s \Rightarrow x = %s$.', c, a * c, a, a * d, a * c, a * (c + d), c + d)
                    when 'en' then format('Subtract $%sx$ and add $%s$ on both sides: $%sx = %s + %s = %s \Rightarrow x = %s$.', c, a * c, a, a * d, a * c, a * (c + d), c + d)
                    else format('Вычтем $%sx$ и прибавим $%s$ к обеим частям: $%sx = %s + %s = %s \Rightarrow x = %s$.', c, a * c, a, a * d, a * c, a * (c + d), c + d)
                end;
            when 3 then
                ans := a * (c + 1) + d;
                p_txt := case lang
                    when 'de' then format('Löse die Bruchgleichung für $x \neq %s$.', d)
                    when 'en' then format('Solve the fractional equation for $x \neq %s$.', d)
                    else format('Реши дробное уравнение при $x \neq %s$.', d)
                end;
                f_txt := format('$\frac{%s}{x - %s} = \frac{1}{%s}$', c + 1, d, a);
                c_txt := format('$x = %s$', ans);
                o1 := format('$x = %s$', a * (c + 1) - d);
                o2 := format('$x = %s$', 2 * a * (c + 1) + d);
                o3 := format('$x = %s$', -ans);
                e_txt := case lang
                    when 'de' then format('Multipliziere über Kreuz: $x - %s = %s \cdot %s = %s$. Addiere $%s$: $x = %s$.', d, a, c + 1, a * (c + 1), d, ans)
                    when 'en' then format('Cross-multiply: $x - %s = %s \cdot %s = %s$. Add $%s$: $x = %s$.', d, a, c + 1, a * (c + 1), d, ans)
                    else format('Перемножим крест-накрест: $x - %s = %s \cdot %s = %s$. Прибавим $%s$: $x = %s$.', d, a, c + 1, a * (c + 1), d, ans)
                end;
            when 4 then
                p_txt := case lang
                    when 'de' then 'Löse die lineare Ungleichung nach $x$ auf.'
                    when 'en' then 'Solve the linear inequality for $x$.'
                    else 'Реши линейное неравенство относительно $x$.'
                end;
                f_txt := format('$-%sx + %s > %s$', a, a * (c + d), a * d);
                c_txt := format('$x < %s$', c);
                o1 := format('$x > %s$', c);
                o2 := format('$x < %s$', -c);
                o3 := format('$x > %s$', -c);
                e_txt := case lang
                    when 'de' then format('Subtrahiere $%s$: $-%sx > -%s$. Beim Teilen durch die negative Zahl $-%s$ dreht sich das Ungleichheitszeichen um: $x < %s$.', a * (c + d), a, a * c, a, c)
                    when 'en' then format('Subtract $%s$: $-%sx > -%s$. Dividing by the negative number $-%s$ reverses the inequality sign: $x < %s$.', a * (c + d), a, a * c, a, c)
                    else format('Вычтем $%s$: $-%sx > -%s$. При делении на отрицательное число $-%s$ знак неравенства меняется на противоположный: $x < %s$.', a * (c + d), a, a * c, a, c)
                end;
            when 5 then
                p_txt := case lang
                    when 'de' then 'Löse das lineare Gleichungssystem (z. B. mit dem Additionsverfahren).'
                    when 'en' then 'Solve the 2×2 linear system (for example, using the elimination method).'
                    else 'Реши систему линейных уравнений (например, способом сложения).'
                end;
                f_txt := format('$\begin{cases} %sx + %sy = %s \\ %sx - %sy = %s \end{cases}$', a, b, a * x + b * y, c, b, c * x - b * y);
                c_txt := format('$x = %s,\; y = %s$', x, y);
                o1 := format('$x = %s,\; y = %s$', x, -y);
                o2 := format('$x = %s,\; y = %s$', -x, y);
                o3 := format('$x = %s,\; y = %s$', x + 1, y + 1);
                e_txt := case lang
                    when 'de' then format('Addiere beide Gleichungen: $%sx = %s \Rightarrow x = %s$. Setze in die erste Gleichung ein: $%s \cdot %s + %sy = %s \Rightarrow %sy = %s \Rightarrow y = %s$.', a + c, (a + c) * x, x, a, x, b, a * x + b * y, b, b * y, y)
                    when 'en' then format('Add both equations: $%sx = %s \Rightarrow x = %s$. Substitute into the first equation: $%s \cdot %s + %sy = %s \Rightarrow %sy = %s \Rightarrow y = %s$.', a + c, (a + c) * x, x, a, x, b, a * x + b * y, b, b * y, y)
                    else format('Сложим оба уравнения: $%sx = %s \Rightarrow x = %s$. Подставим в первое: $%s \cdot %s + %sy = %s \Rightarrow %sy = %s \Rightarrow y = %s$.', a + c, (a + c) * x, x, a, x, b, a * x + b * y, b, b * y, y)
                end;
            when 6 then
                ans := 2 * x + d;
                p_txt := case lang
                    when 'de' then 'Löse das lineare Gleichungssystem mit dem Einsetzungsverfahren.'
                    when 'en' then 'Solve the linear system using the substitution method.'
                    else 'Реши систему линейных уравнений способом подстановки.'
                end;
                f_txt := format('$\begin{cases} y = 2x + %s \\ %sx + y = %s \end{cases}$', d, a, (a + 2) * x + d);
                c_txt := format('$x = %s,\; y = %s$', x, ans);
                o1 := format('$x = %s,\; y = %s$', x, 2 * x - d);
                o2 := format('$x = %s,\; y = %s$', x + 1, ans);
                o3 := format('$x = %s,\; y = %s$', x + 1, ans + 2);
                e_txt := case lang
                    when 'de' then format('Setze $y = 2x + %s$ in die zweite Gleichung ein: $%sx + (2x + %s) = %s \Rightarrow %sx = %s \Rightarrow x = %s$. Damit ist $y = 2 \cdot %s + %s = %s$.', d, a, d, (a + 2) * x + d, a + 2, (a + 2) * x, x, x, d, ans)
                    when 'en' then format('Substitute $y = 2x + %s$ into the second equation: $%sx + (2x + %s) = %s \Rightarrow %sx = %s \Rightarrow x = %s$. Then $y = 2 \cdot %s + %s = %s$.', d, a, d, (a + 2) * x + d, a + 2, (a + 2) * x, x, x, d, ans)
                    else format('Подставим $y = 2x + %s$ во второе уравнение: $%sx + (2x + %s) = %s \Rightarrow %sx = %s \Rightarrow x = %s$. Тогда $y = 2 \cdot %s + %s = %s$.', d, a, d, (a + 2) * x + d, a + 2, (a + 2) * x, x, x, d, ans)
                end;
            when 7 then
                ans := c + 1;
                p_txt := case lang
                    when 'de' then format('Lisa ist $%s$-mal so alt wie Tom. Zusammen sind sie $%s$ Jahre alt. Wie viele Jahre ist Tom alt?', a, (a + 1) * ans)
                    when 'en' then format('Lisa is $%s$ times as old as Tom. Together their ages sum to $%s$ years. How old is Tom (in years)?', a, (a + 1) * ans)
                    else format('Лиза в $%s$ раз(а) старше Тома. Вместе им $%s$ лет. Сколько лет Тому?', a, (a + 1) * ans)
                end;
                f_txt := format('$x + %sx = %s$', a, (a + 1) * ans);
                c_txt := format('$%s$', ans);
                o1 := format('$%s$', a * ans);
                o2 := format('$%s$', ans + 1);
                o3 := format('$%s$', ans + a);
                e_txt := case lang
                    when 'de' then format('Sei $x$ Toms Alter, dann ist Lisa $%sx$ Jahre alt. Es gilt $x + %sx = %s \Rightarrow %sx = %s \Rightarrow x = %s$.', a, a, (a + 1) * ans, a + 1, (a + 1) * ans, ans)
                    when 'en' then format('Let $x$ be the age of Tom, so Lisa is $%sx$. Then $x + %sx = %s \Rightarrow %sx = %s \Rightarrow x = %s$.', a, a, (a + 1) * ans, a + 1, (a + 1) * ans, ans)
                    else format('Пусть возраст Тома равен $x$, тогда Лизе $%sx$. Получаем $x + %sx = %s \Rightarrow %sx = %s \Rightarrow x = %s$.', a, a, (a + 1) * ans, a + 1, (a + 1) * ans, ans)
                end;
            when 8 then
                p_txt := case lang
                    when 'de' then format('Bestimme den Parameter $k$ so, dass $x = %s$ eine Lösung der Gleichung ist.', c)
                    when 'en' then format('Determine the parameter $k$ such that $x = %s$ is a solution of the equation.', c)
                    else format('Найди параметр $k$, при котором $x = %s$ является решением уравнения.', c)
                end;
                f_txt := format('$kx + %s = %s$', b, a * c + b);
                c_txt := format('$k = %s$', a);
                o1 := format('$k = %s$', -a);
                o2 := format('$k = %s$', a + b);
                o3 := format('$k = %s$', a + 2 * b);
                e_txt := case lang
                    when 'de' then format('Setze $x = %s$ ein: $%sk + %s = %s$. Subtrahiere $%s$: $%sk = %s \Rightarrow k = %s$.', c, c, b, a * c + b, b, c, a * c, a)
                    when 'en' then format('Substitute $x = %s$: $%sk + %s = %s$. Subtract $%s$: $%sk = %s \Rightarrow k = %s$.', c, c, b, a * c + b, b, c, a * c, a)
                    else format('Подставим $x = %s$: $%sk + %s = %s$. Вычтем $%s$: $%sk = %s \Rightarrow k = %s$.', c, c, b, a * c + b, b, c, a * c, a)
                end;
            when 9 then
                p_txt := case lang
                    when 'de' then 'Untersuche die Lösungsmenge der linearen Gleichung.'
                    when 'en' then 'Determine the solution of the linear equation.'
                    else 'Реши линейное уравнение и определи его множество решений.'
                end;
                f_txt := format('$%s(x + %s) = %sx + %s$', a, b, a, a * b + c);
                c_txt := case lang
                    when 'de' then '$\mathbb{L} = \emptyset\;(\text{keine Lösung})$'
                    when 'en' then '$\emptyset\;(\text{no solution})$'
                    else '$\emptyset\;(\text{нет решений})$'
                end;
                o1 := case lang
                    when 'de' then '$\text{unendlich viele Lösungen}$'
                    when 'en' then '$\text{infinitely many solutions}$'
                    else '$\text{бесконечно много решений}$'
                end;
                o2 := '$x = 0$';
                o3 := format('$x = %s$', c);
                e_txt := case lang
                    when 'de' then format('Ausmultiplizieren ergibt $%sx + %s = %sx + %s$. Subtrahiert man $%sx + %s$, bleibt der Widerspruch $0 = %s$. Die Gleichung hat keine Lösung.', a, a * b, a, a * b + c, a, a * b, c)
                    when 'en' then format('Expanding gives $%sx + %s = %sx + %s$. Subtracting $%sx + %s$ leaves the contradiction $0 = %s$, so there is no solution.', a, a * b, a, a * b + c, a, a * b, c)
                    else format('После раскрытия скобок получаем $%sx + %s = %sx + %s$. Вычитая $%sx + %s$, приходим к противоречию $0 = %s$, поэтому решений нет.', a, a * b, a, a * b + c, a, a * b, c)
                end;
            when 10 then
                p_txt := case lang
                    when 'de' then 'Stelle die Gleichung nach $x$ um.'
                    when 'en' then 'Solve the literal equation for $x$.'
                    else 'Вырази $x$ из уравнения.'
                end;
                f_txt := format('$%sx + %sy = %s$', a, b, c);
                c_txt := format('$x = \frac{%s - %sy}{%s}$', c, b, a);
                o1 := format('$x = \frac{%s + %sy}{%s}$', c, b, a);
                o2 := format('$x = \frac{%sy - %s}{%s}$', b, c, a);
                o3 := format('$x = \frac{%s}{%s} - %sy$', c, a, b);
                e_txt := case lang
                    when 'de' then format('Subtrahiere zuerst $%sy$ auf beiden Seiten: $%sx = %s - %sy$. Teile dann die gesamte rechte Seite durch $%s$: $x = \frac{%s - %sy}{%s}$.', b, a, c, b, a, c, b, a)
                    when 'en' then format('First subtract $%sy$ from both sides: $%sx = %s - %sy$. Then divide the entire right-hand side by $%s$: $x = \frac{%s - %sy}{%s}$.', b, a, c, b, a, c, b, a)
                    else format('Сначала вычтем $%sy$ из обеих частей: $%sx = %s - %sy$. Затем разделим всю правую часть на $%s$: $x = \frac{%s - %sy}{%s}$.', b, a, c, b, a, c, b, a)
                end;
            else
                ans := c + 1;
                p_txt := case lang
                    when 'de' then 'Löse die Gleichung (quadratische Terme kürzen sich heraus!).'
                    when 'en' then 'Solve the equation (notice how the quadratic terms cancel out!).'
                    else 'Реши уравнение (квадратичные слагаемые взаимно уничтожаются).'
                end;
                f_txt := format('$(x + %s)^2 = x^2 + %s$', a, 2 * a * ans + a * a);
                c_txt := format('$x = %s$', ans);
                o1 := format('$x = %s$', 2 * ans);
                o2 := format('$x = %s$', 2 * ans + a);
                o3 := format('$x = %s$', -ans);
                e_txt := case lang
                    when 'de' then format('Links ausmultiplizieren: $x^2 + %sx + %s = x^2 + %s$. Subtrahiere $x^2$ und $%s$: $%sx = %s \Rightarrow x = %s$.', 2 * a, a * a, 2 * a * ans + a * a, a * a, 2 * a, 2 * a * ans, ans)
                    when 'en' then format('Expand the left side: $x^2 + %sx + %s = x^2 + %s$. Subtract $x^2$ and $%s$: $%sx = %s \Rightarrow x = %s$.', 2 * a, a * a, 2 * a * ans + a * a, a * a, 2 * a, 2 * a * ans, ans)
                    else format('Раскроем скобки слева: $x^2 + %sx + %s = x^2 + %s$. Вычтем $x^2$ и $%s$: $%sx = %s \Rightarrow x = %s$.', 2 * a, a * a, 2 * a * ans + a * a, a * a, 2 * a, 2 * a * ans, ans)
                end;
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
