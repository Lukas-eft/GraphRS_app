-- ============================================================================
-- Graph.rs(a) — Expanded Long Learning Paths (9 Lessons/Course) & More Tutorials
-- Project: GraphRS (qmokfuflfsxsalsaqksg) ONLY
-- ============================================================================

-- 1. Add more Video Tutorials (total 12 across all categories)
insert into public.tutorials (id, course_id, unit_label, section_label, category, title, subtitle, description, duration, duration_seconds, formula, thumb_type, is_featured, sort_order, chapters)
values
  (
    't6', 'gym-9-ntg', 'Einheit 06', 'Abschnitt 02', 'Funktionen',
    'Scheitelpunktform & Parabeln',
    'Parabeln verschieben, strecken & spiegeln',
    'Lies den Scheitelpunkt S(d|e) direkt ab und erkenne am Parameter a sofort Öffnung und Streckung jeder Parabel.',
    '06:18', 378, 'f(x) = a(x - d)² + e', 'binom', false, 6,
    '[{"time":"00:00","label":"Normalparabel & Verschiebung"},{"time":"02:15","label":"Streckfaktor a verstehen"},{"time":"04:30","label":"Umwandeln in die Normalform"}]'::jsonb
  ),
  (
    't7', 'gym-9-ntg', 'Einheit 07', 'Abschnitt 02', 'Gleichungen',
    'Mitternachtsformel & pq-Formel',
    'Quadratische Gleichungen sicher lösen',
    'Schritt-für-Schritt-Anleitung für quadratische Gleichungen inklusive Diskriminante und Anzahl der Lösungen.',
    '07:05', 425, 'x₁,₂ = (-b ± √(b² - 4ac)) / 2a', 'linear', false, 7,
    '[{"time":"00:00","label":"Normalform herstellen"},{"time":"02:20","label":"Diskriminante prüfen"},{"time":"05:00","label":"Typische Vorzeichenfehler"}]'::jsonb
  ),
  (
    't8', 'gym-10-ntg', 'Einheit 08', 'Abschnitt 03', 'Geometrie',
    'Sinus, Kosinus & Tangens',
    'Seiten und Winkel im Dreieck berechnen',
    'Beherrsche die Winkelfunktionen am rechtwinkligen und allgemeinen Dreieck inklusive Sinussatz und Kosinussatz.',
    '06:50', 410, 'sin(α) = Gegenkathete / Hypotenuse', 'slope', false, 8,
    '[{"time":"00:00","label":"Katheten richtig benennen"},{"time":"02:30","label":"Winkel mit sin⁻¹ berechnen"},{"time":"04:45","label":"Sinussatz im allgemeinen Dreieck"}]'::jsonb
  ),
  (
    't9', 'gym-10-ntg', 'Einheit 09', 'Abschnitt 03', 'Funktionen',
    'Exponential- & Logarithmusfunktionen',
    'Wachstum, Zerfall & Logarithmen',
    'Berechne Wachstumsfaktoren, Halbwertszeiten und löse Exponentialgleichungen sicher mit dem Logarithmus.',
    '05:48', 348, 'f(x) = a · bˣ  ⇔  x = log_b(y/a)', 'graph', false, 9,
    '[{"time":"00:00","label":"Lineares vs. exponentielles Wachstum"},{"time":"02:10","label":"Wachstumsfaktor bestimmen"},{"time":"04:00","label":"Nach dem Exponenten auflösen"}]'::jsonb
  ),
  (
    't10', 'gym-11-ntg', 'Einheit 10', 'Abschnitt 04', 'Analysis',
    'Ableitungsregeln komplett',
    'Potenz-, Produkt- & Kettenregel',
    'Alle wichtigen Ableitungsregeln kompakt erklärt mit Beispielen für Polynome, e-Funktionen und Verkettungen.',
    '08:12', 492, '(u · v)'' = u''v + uv''', 'slope', false, 10,
    '[{"time":"00:00","label":"Potenz- und Summenregel"},{"time":"03:00","label":"Produktregel anwenden"},{"time":"05:40","label":"Kettenregel Schritt für Schritt"}]'::jsonb
  ),
  (
    't11', 'gym-12-all', 'Einheit 11', 'Abschnitt 04', 'Analysis',
    'Integralrechnung & Flächen',
    'Stammfunktionen und Hauptsatz',
    'Berechne bestimmte Integrale, Flächen zwischen Graph und x-Achse sowie Flächen zwischen zwei Funktionsgraphen.',
    '07:35', 455, '∫ₐᵇ f(x) dx = F(b) - F(a)', 'graph', false, 11,
    '[{"time":"00:00","label":"Stammfunktion F(x) finden"},{"time":"02:50","label":"Hauptsatz richtig einsetzen"},{"time":"05:15","label":"Nullstellen & Betragsstriche"}]'::jsonb
  ),
  (
    't12', 'gym-12-all', 'Einheit 12', 'Abschnitt 04', 'Stochastik',
    'Binomialverteilung & Stochastik',
    'Bernoulli-Ketten, Erwartungswert & Tests',
    'Wann liegt eine Bernoulli-Kette vor? Berechne Trefferwahrscheinlichkeiten, Erwartungswert μ und Standardabweichung σ.',
    '06:40', 400, 'P(X = k) = (n über k) · pᵏ · (1-p)ⁿ⁻ᵏ', 'terms', false, 12,
    '[{"time":"00:00","label":"Bernoulli-Experiment erkennen"},{"time":"02:20","label":"Erwartungswert & Varianz"},{"time":"04:40","label":"Kumulierte Wahrscheinlichkeit"}]'::jsonb
  )
on conflict (id) do update set
  title = excluded.title,
  subtitle = excluded.subtitle,
  description = excluded.description,
  formula = excluded.formula,
  chapters = excluded.chapters;

-- 2. Expand ALL curriculum courses to 9 rich lessons each (using PL/pgSQL helper with level-authentic math pools)
do $$
declare
  c record;
  existing_count int;
  next_order int;
  pool jsonb;
  item jsonb;
  idx int;
  target_count int := 9;
begin
  for c in
    select id, title, school_type, branch, grade_level
    from public.courses
    where school_type is not null or is_default = true
  loop
    select count(*) into existing_count from public.lessons where course_id = c.id;
    next_order := existing_count + 1;

    -- Choose authentic LehrplanPLUS lesson pool by grade / school level
    if c.grade_level in ('11. Klasse (Q11)', '12. Klasse (Q12)', '11. Klasse (FOS/BOS)', '12. Klasse (Fachabi)', '13. Klasse (Abitur)') then
      -- Oberstufe / FOS / BOS: Analysis, Vektoren, Stochastik
      pool := '[
        {"title":"Tangentengleichung aufstellen","sub":"Steigung & Punkt-Steigungsform","dur":4,"xp":65,"type":"lesson","tut":"t10","ref":"Analysis · Tangente","qs":[
          {"prompt":"Bestimme die Steigung der Tangente an f(x) = x² + 3x bei x = 2.","formula":"f''(x) = 2x + 3","options":["5","7","10","13"],"correctAnswer":"7","explanation":"f''(2) = 2·2 + 3 = 7."},
          {"prompt":"Welchen y-Wert hat f(x) = x² - 1 an der Stelle x = 3?","formula":"f(3) = ?","options":["6","8","9","10"],"correctAnswer":"8","explanation":"3² - 1 = 8."}
        ]},
        {"title":"Wendepunkte & Krümmung","sub":"Zweite Ableitung auswerten","dur":5,"xp":70,"type":"lesson","tut":"t10","ref":"Analysis · Krümmung","qs":[
          {"prompt":"Welche notwendige Bedingung gilt für einen Wendepunkt?","formula":"Wendepunkt bei x_W","options":["f(x) = 0","f''(x) = 0","f''''(x) = 0","f''''''(x) = 0"],"correctAnswer":"f''''(x) = 0","explanation":"An einer Wendestelle ändert sich die Krümmung, daher muss f''''(x) = 0 gelten."},
          {"prompt":"Was bedeutet f''''(x) > 0 für den Graphen?","formula":"Krümmungsverhalten","options":["Linkskrümmung","Rechtskrümmung","Waagrechte Tangente","Nullstelle"],"correctAnswer":"Linkskrümmung","explanation":"f''''(x) > 0 entspricht einer Linkskrümmung (konvex)."}
        ]},
        {"title":"Produkt- & Kettenregel","sub":"Zusammengesetzte Funktionen ableiten","dur":5,"xp":75,"type":"lesson","tut":"t10","ref":"Analysis · Regeln","qs":[
          {"prompt":"Leite f(x) = e^(2x) ab.","formula":"Kettenregel","options":["e^(2x)","2·e^(2x)","2x·e^(2x)","e^x"],"correctAnswer":"2·e^(2x)","explanation":"Innere Ableitung (2x)'' = 2 multipliziert mit äußerer Ableitung e^(2x)."},
          {"prompt":"Wie lautet die Ableitung von f(x) = ln(x)?","formula":"(ln(x))'' = ?","options":["1/x","e^x","x","1/x²"],"correctAnswer":"1/x","explanation":"Die Ableitung des natürlichen Logarithmus ln(x) ist 1/x."}
        ]},
        {"title":"Bonus-Challenge: Kurvendiskussion","sub":"Prüfungssprint Analysis","dur":4,"xp":95,"type":"bonus","tut":"t10","ref":"Bonus · Analysis","qs":[
          {"prompt":"Wie viele Extremstellen kann ein Polynom 3. Grades höchstens haben?","formula":"Grad n = 3","options":["1","2","3","4"],"correctAnswer":"2","explanation":"f''(x) hat Grad 2 und damit höchstens 2 Nullstellen."}
        ]},
        {"title":"Stammfunktionen bestimmen","sub":"Aufleiten von Polynomen","dur":4,"xp":70,"type":"lesson","tut":"t11","ref":"Analysis · Integral","qs":[
          {"prompt":"Welche Funktion ist eine Stammfunktion von f(x) = 4x³?","formula":"F''(x) = 4x³","options":["x⁴","4x⁴","12x²","x³"],"correctAnswer":"x⁴","explanation":"(x⁴)'' = 4x³."},
          {"prompt":"Was ist eine Stammfunktion von f(x) = 2x + 5?","formula":"∫ (2x + 5) dx","options":["x² + 5x","2x² + 5x","x² + 5","2"],"correctAnswer":"x² + 5x","explanation":"(x² + 5x)'' = 2x + 5."}
        ]},
        {"title":"Bestimmtes Integral & Fläche","sub":"Hauptsatz sicher anwenden","dur":5,"xp":75,"type":"lesson","tut":"t11","ref":"Analysis · Fläche","qs":[
          {"prompt":"Berechne das bestimmte Integral.","formula":"∫₀² 2x dx","options":["2","4","6","8"],"correctAnswer":"4","explanation":"[x²]₀² = 2² - 0² = 4."},
          {"prompt":"Berechne ∫₁³ 3 dx.","formula":"Konstante Funktion","options":["3","6","9","12"],"correctAnswer":"6","explanation":"[3x]₁³ = 9 - 3 = 6."}
        ]},
        {"title":"Vektoren & Geraden im ℝ³","sub":"Stütz- und Richtungsvektor","dur":5,"xp":75,"type":"lesson","tut":"t8","ref":"Geometrie · Vektoren","qs":[
          {"prompt":"Berechne das Skalarprodukt von a = (1, 2, 3) und b = (4, -2, 0).","formula":"a · b = a₁b₁ + a₂b₂ + a₃b₃","options":["0","4","8","-4"],"correctAnswer":"0","explanation":"1·4 + 2·(-2) + 3·0 = 4 - 4 + 0 = 0 (orthogonal!)."},
          {"prompt":"Wie lautet der Verbindungsvektor AB für A(1|2|0) und B(4|5|2)?","formula":"AB = B - A","options":["(3, 3, 2)","(5, 7, 2)","(-3, -3, -2)","(4, 5, 2)"],"correctAnswer":"(3, 3, 2)","explanation":"(4-1, 5-2, 2-0) = (3, 3, 2)."}
        ]},
        {"title":"Stochastik: Erwartungswert","sub":"Binomialverteilung & Varianz","dur":4,"xp":75,"type":"lesson","tut":"t12","ref":"Stochastik · Bernoulli","qs":[
          {"prompt":"Berechne den Erwartungswert μ bei n = 80 und p = 0,25.","formula":"μ = n · p","options":["15","20","25","40"],"correctAnswer":"20","explanation":"80 · 0,25 = 20."},
          {"prompt":"Wie lautet die Varianz einer Binomialverteilung?","formula":"V(X) = ?","options":["n · p","n · p · (1 - p)","√(n · p)","p · (1 - p)"],"correctAnswer":"n · p · (1 - p)","explanation":"Die Varianz beträgt V(X) = n · p · (1 - p)."}
        ]},
        {"title":"Abschluss-Bonus: Abitur-Mix","sub":"Meisterprüfung für Extra-XP","dur":5,"xp":110,"type":"bonus","tut":"t11","ref":"Bonus · Prüfung","qs":[
          {"prompt":"Berechne ∫₀¹ eˣ dx.","formula":"[eˣ]₀¹","options":["e","e - 1","e + 1","1"],"correctAnswer":"e - 1","explanation":"e¹ - e⁰ = e - 1."}
        ]}
      ]'::jsonb;

    elsif c.grade_level in ('9. Klasse', '10. Klasse') then
      -- Mittelstufe 9/10: Quadratik, Pythagoras, Trigonometrie, Wachstum, Raumgeometrie
      pool := '[
        {"title":"Quadratische Ergänzung","sub":"In die Scheitelpunktform umformen","dur":4,"xp":60,"type":"lesson","tut":"t6","ref":"Lehrplan · Quadratik","qs":[
          {"prompt":"Welche Zahl ergänzt x² + 6x zu einem Binom?","formula":"x² + 6x + ___ = (x + 3)²","options":["3","6","9","12"],"correctAnswer":"9","explanation":"(6 / 2)² = 3² = 9."},
          {"prompt":"Bestimme den Scheitelpunkt von f(x) = (x + 5)² - 2.","formula":"f(x) = (x + 5)² - 2","options":["S(-5|-2)","S(5|-2)","S(-5|2)","S(5|2)"],"correctAnswer":"S(-5|-2)","explanation":"d = -5, e = -2 → S(-5|-2)."}
        ]},
        {"title":"Nullstellen mit pq-Formel","sub":"Quadratische Gleichungen lösen","dur":5,"xp":65,"type":"lesson","tut":"t7","ref":"Lehrplan · Gleichungen","qs":[
          {"prompt":"Löse x² - 5x + 6 = 0.","formula":"(x - 2)(x - 3) = 0","options":["2 und 3","-2 und -3","1 und 6","-1 und 6"],"correctAnswer":"2 und 3","explanation":"2 + 3 = 5 und 2 · 3 = 6 → x₁ = 2, x₂ = 3."},
          {"prompt":"Welche Lösungen hat x² - 25 = 0?","formula":"x² = 25","options":["Nur 5","-5 und 5","0 und 25","-25 und 25"],"correctAnswer":"-5 und 5","explanation":"Sowohl (-5)² als auch 5² ergeben 25."}
        ]},
        {"title":"Satz des Pythagoras intensiv","sub":"Katheten & Diagonalen berechnen","dur":4,"xp":60,"type":"lesson","tut":"t8","ref":"Lehrplan · Geometrie","qs":[
          {"prompt":"Berechne die Hypotenuse c für a = 5 cm und b = 12 cm.","formula":"c = √(a² + b²)","options":["13 cm","15 cm","17 cm","19 cm"],"correctAnswer":"13 cm","explanation":"√(25 + 144) = √169 = 13 cm."},
          {"prompt":"Welche Seite liegt dem rechten Winkel gegenüber?","formula":"Rechtwinkliges Dreieck","options":["Ankathete","Gegenkathete","Hypotenuse","Höhe"],"correctAnswer":"Hypotenuse","explanation":"Die längste Seite gegenüber dem 90°-Winkel heißt Hypotenuse."}
        ]},
        {"title":"Bonus-Challenge: Parabel-Sprint","sub":"Schnellrunde für Extra-XP","dur":4,"xp":90,"type":"bonus","tut":"t6","ref":"Bonus · Parabeln","qs":[
          {"prompt":"Wo schneidet f(x) = x² - 4x + 7 die y-Achse?","formula":"f(0) = ?","options":["(0|-4)","(0|0)","(0|7)","(7|0)"],"correctAnswer":"(0|7)","explanation":"Für x = 0 ergibt sich f(0) = 7."}
        ]},
        {"title":"Trigonometrie: Sinus & Kosinus","sub":"Winkel & Seiten berechnen","dur":5,"xp":65,"type":"lesson","tut":"t8","ref":"Lehrplan · Trigonometrie","qs":[
          {"prompt":"Welcher Wert entspricht cos(60°)?","formula":"cos(60°) = ?","options":["0","0,5","0,866","1"],"correctAnswer":"0,5","explanation":"cos(60°) = sin(30°) = 0,5."},
          {"prompt":"Welches Verhältnis beschreibt tan(α)?","formula":"tan(α) = ?","options":["Gegenkathete / Ankathete","Ankathete / Gegenkathete","Gegenkathete / Hypotenuse","Hypotenuse / Ankathete"],"correctAnswer":"Gegenkathete / Ankathete","explanation":"Tangens = Gegenkathete geteilt durch Ankathete."}
        ]},
        {"title":"Exponentielles Wachstum","sub":"Zinseszins & Zerfall","dur":4,"xp":65,"type":"lesson","tut":"t9","ref":"Lehrplan · Wachstum","qs":[
          {"prompt":"Ein Kapital von 1000 € wächst pro Jahr um 5 %. Wie lautet der Faktor q?","formula":"K_n = K₀ · qⁿ","options":["0,05","0,95","1,05","1,5"],"correctAnswer":"1,05","explanation":"1 + 5/100 = 1,05."},
          {"prompt":"Ein Stoff zerfällt jährlich um 10 %. Wie lautet q?","formula":"q = 1 - p/100","options":["0,1","0,9","1,1","-0,1"],"correctAnswer":"0,9","explanation":"1 - 0,10 = 0,9."}
        ]},
        {"title":"Logarithmus-Grundlagen","sub":"Nach dem Exponenten auflösen","dur":4,"xp":70,"type":"lesson","tut":"t9","ref":"Lehrplan · Logarithmus","qs":[
          {"prompt":"Berechne log₂(16).","formula":"2ˣ = 16","options":["2","3","4","8"],"correctAnswer":"4","explanation":"2⁴ = 16, also log₂(16) = 4."},
          {"prompt":"Was ist log₁₀(100)?","formula":"10ˣ = 100","options":["1","2","10","100"],"correctAnswer":"2","explanation":"10² = 100."}
        ]},
        {"title":"Körper: Zylinder, Kegel & Kugel","sub":"Volumen & Oberfläche","dur":5,"xp":70,"type":"lesson","tut":"t8","ref":"Lehrplan · Raumgeometrie","qs":[
          {"prompt":"Welches Volumen hat ein Würfel mit Kantenlänge a = 4 cm?","formula":"V = a³","options":["16 cm³","48 cm³","64 cm³","96 cm³"],"correctAnswer":"64 cm³","explanation":"4 · 4 · 4 = 64 cm³."},
          {"prompt":"Wie verhält sich das Kegelvolumen zum Zylinder mit gleicher Grundfläche & Höhe?","formula":"V_Kegel / V_Zylinder","options":["1/2","1/3","1/4","2/3"],"correctAnswer":"1/3","explanation":"Ein Kegel fasst genau ein Drittel des zugehörigen Zylinders."}
        ]},
        {"title":"Prüfungs-Bonus: Schulaufgaben-Check","sub":"Gemischte Abschlussaufgaben","dur":5,"xp":100,"type":"bonus","tut":"t7","ref":"Bonus · Prüfung","qs":[
          {"prompt":"Löse die Gleichung: 2(x - 3)² = 18.","formula":"(x - 3)² = 9","options":["x = 0 oder x = 6","x = 3","x = -3 oder x = 3","x = 6"],"correctAnswer":"x = 0 oder x = 6","explanation":"x - 3 = ±3 → x₁ = 6, x₂ = 0."}
        ]}
      ]'::jsonb;

    else
      -- Unter-/Mittelstufe 7/8 & Default Kurse: Terme, Gleichungen, Prozent, Lineare Funktionen, Geometrie
      pool := '[
        {"title":"Klammern & Distributivgesetz","sub":"Terme sicher ausmultiplizieren","dur":3,"xp":45,"type":"lesson","tut":"t1","ref":"Lehrplan · Terme","qs":[
          {"prompt":"Multipliziere die Klammer aus.","formula":"4 · (2x - 3)","options":["8x - 3","8x - 12","6x - 7","8x + 12"],"correctAnswer":"8x - 12","explanation":"4·2x - 4·3 = 8x - 12."},
          {"prompt":"Löse die Minusklammer auf.","formula":"10x - (3x - 4)","options":["7x - 4","7x + 4","13x - 4","7x"],"correctAnswer":"7x + 4","explanation":"Minus vor der Klammer dreht alle Vorzeichen: 10x - 3x + 4 = 7x + 4."}
        ]},
        {"title":"Gleichungen mit x auf beiden Seiten","sub":"Äquivalenzumformungen trainieren","dur":4,"xp":50,"type":"lesson","tut":"t2","ref":"Lehrplan · Gleichungen","qs":[
          {"prompt":"Löse nach x auf.","formula":"5x - 4 = 2x + 11","options":["x = 3","x = 5","x = 7","x = 15"],"correctAnswer":"x = 5","explanation":"3x = 15 → x = 5."},
          {"prompt":"Welche Zahl löst 4x + 2 = 3x + 9?","formula":"4x + 2 = 3x + 9","options":["x = 5","x = 7","x = 9","x = 11"],"correctAnswer":"x = 7","explanation":"4x - 3x = 9 - 2 → x = 7."}
        ]},
        {"title":"Wertetabellen & Funktionswerte","sub":"Lineare Zuordnungen berechnen","dur":4,"xp":55,"type":"lesson","tut":"t3","ref":"Lehrplan · Funktionen","qs":[
          {"prompt":"Welcher Wert fehlt für x = 3?","formula":"f(x) = 2x + 3","tableData":{"x":["1","2","3"],"fx":["5","7","?"]},"options":["8","9","10","11"],"correctAnswer":"9","explanation":"f(3) = 2 · 3 + 3 = 9."},
          {"prompt":"Bestimme f(0) für g(x) = -4x + 6.","formula":"g(0) = ?","options":["-4","0","2","6"],"correctAnswer":"6","explanation":"g(0) = -4·0 + 6 = 6."}
        ]},
        {"title":"Bonus-Challenge: Algebra-Sprint","sub":"Extra-XP für Schnelldenker","dur":3,"xp":85,"type":"bonus","tut":"t1","ref":"Bonus · Algebra","qs":[
          {"prompt":"Fasse vollständig zusammen.","formula":"6a + 3b - 2a + 5b","options":["4a + 8b","8a + 8b","4a + 2b","12ab"],"correctAnswer":"4a + 8b","explanation":"6a - 2a = 4a und 3b + 5b = 8b."}
        ]},
        {"title":"Prozentrechnung im Alltag","sub":"Grundwert, Prozentwert & Prozentsatz","dur":4,"xp":50,"type":"lesson","tut":"t1","ref":"Lehrplan · Prozent","qs":[
          {"prompt":"Wie viel sind 25 % von 240 €?","formula":"W = G · p / 100","options":["40 €","50 €","60 €","80 €"],"correctAnswer":"60 €","explanation":"25 % ist ein Viertel: 240 / 4 = 60 €."},
          {"prompt":"12 von 40 Schülern fahren Rad. Wie viel Prozent sind das?","formula":"p = W / G · 100 %","options":["20 %","25 %","30 %","35 %"],"correctAnswer":"30 %","explanation":"12 / 40 = 3 / 10 = 30 %."}
        ]},
        {"title":"Steigung & Steigungsdreieck","sub":"m und t aus dem Graphen ablesen","dur":4,"xp":55,"type":"lesson","tut":"t5","ref":"Lehrplan · Geraden","qs":[
          {"prompt":"Berechne die Steigung m zwischen (0|1) und (2|7).","formula":"m = Δy / Δx","options":["2","3","4","6"],"correctAnswer":"3","explanation":"(7 - 1) / (2 - 0) = 6 / 2 = 3."},
          {"prompt":"Fällt oder steigt die Gerade f(x) = -2x + 5?","formula":"m = -2","options":["Steigt","Fällt","Waagrecht","Senkrecht"],"correctAnswer":"Fällt","explanation":"Negative Steigung (m < 0) bedeutet, die Gerade fällt."}
        ]},
        {"title":"Binomische Formeln sicher anwenden","sub":"1., 2. und 3. Formel","dur":5,"xp":60,"type":"lesson","tut":"t4","ref":"Lehrplan · Binome","qs":[
          {"prompt":"Wende die 2. binomische Formel an.","formula":"(x - 5)²","options":["x² - 25","x² - 10x + 25","x² - 5x + 25","x² + 10x + 25"],"correctAnswer":"x² - 10x + 25","explanation":"(a - b)² = a² - 2ab + b² = x² - 10x + 25."},
          {"prompt":"Faktorisiere rückwärts mit der 3. Formel.","formula":"x² - 49","options":["(x - 7)²","(x + 7)²","(x - 7)(x + 7)","(x - 49)(x + 1)"],"correctAnswer":"(x - 7)(x + 7)","explanation":"a² - b² = (a - b)(a + b) = (x - 7)(x + 7)."}
        ]},
        {"title":"Flächen & Winkel in Figuren","sub":"Dreieck, Parallelogramm & Trapez","dur":4,"xp":55,"type":"lesson","tut":"t5","ref":"Lehrplan · Geometrie","qs":[
          {"prompt":"Wie groß ist die Winkelsumme in jedem Viereck?","formula":"α + β + γ + δ","options":["180°","270°","360°","540°"],"correctAnswer":"360°","explanation":"Ein Viereck lässt sich in zwei Dreiecke zerlegen: 2 · 180° = 360°."},
          {"prompt":"Berechne die Fläche eines Parallelogramms mit g = 8 cm und h = 5 cm.","formula":"A = g · h","options":["13 cm²","20 cm²","40 cm²","80 cm²"],"correctAnswer":"40 cm²","explanation":"A = 8 · 5 = 40 cm²."}
        ]},
        {"title":"Abschluss-Bonus: Meister-Check","sub":"Schulaufgaben-Training","dur":5,"xp":95,"type":"bonus","tut":"t3","ref":"Bonus · Check","qs":[
          {"prompt":"Bei welchem x-Wert hat f(x) = 3x - 12 seine Nullstelle?","formula":"3x - 12 = 0","options":["x = 3","x = 4","x = 6","x = 12"],"correctAnswer":"x = 4","explanation":"3x = 12 → x = 4."}
        ]}
      ]'::jsonb;
    end if;

    idx := 0;
    while next_order <= target_count and idx < jsonb_array_length(pool) loop
      item := pool -> idx;
      idx := idx + 1;

      insert into public.lessons (
        id, course_id, sort_order, unit_label, title, subtitle,
        duration_minutes, xp_reward, node_type, related_tutorial_id,
        curriculum_ref, questions
      )
      values (
        c.id || '-exp-' || next_order,
        c.id,
        next_order,
        case when (item->>'type') = 'bonus' then 'Bonus' else 'Einheit ' || lpad(next_order::text, 2, '0') end,
        item->>'title',
        item->>'sub',
        (item->>'dur')::int,
        (item->>'xp')::int,
        item->>'type',
        item->>'tut',
        item->>'ref',
        item->'qs'
      )
      on conflict (id) do nothing;

      next_order := next_order + 1;
    end loop;
  end loop;
end $$;
