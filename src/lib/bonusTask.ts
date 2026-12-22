import type { AppLanguage } from './i18n';
import type { Lesson, LessonQuestion } from '../types/database';

function hashId(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

type TopicBucket =
  | 'grundrechnen'
  | 'brueche'
  | 'prozent_zins'
  | 'flaechen_koerper'
  | 'terme'
  | 'gleichungen'
  | 'funktionen'
  | 'quadratik'
  | 'geometrie'
  | 'trigo_exp'
  | 'analysis'
  | 'stochastik';

function detectTopicBucket(lesson: Lesson): TopicBucket {
  const hay = `${lesson.section_title || ''} ${lesson.title || ''} ${
    lesson.curriculum_ref || ''
  } ${lesson.course_id || ''}`.toLowerCase();

  if (hay.includes('integral') || hay.includes('ableit') || hay.includes('differential') || hay.includes('extrema') || hay.includes('kurvendisk') || hay.includes('deriv') || hay.includes('calcul') || hay.includes('производ') || hay.includes('интеграл')) {
    return 'analysis';
  }
  if (hay.includes('stochastik') || hay.includes('wahrscheinlich') || hay.includes('binomial') || hay.includes('vektor') || hay.includes('ebene') || hay.includes('probab') || hay.includes('vector') || hay.includes('вероят') || hay.includes('вектор')) {
    return 'stochastik';
  }
  if (hay.includes('trigon') || hay.includes('sinus') || hay.includes('kosinus') || hay.includes('expon') || hay.includes('logarith') || hay.includes('тригон') || hay.includes('логариф') || hay.includes('показат')) {
    return 'trigo_exp';
  }
  if (hay.includes('quadrat') || hay.includes('parabel') || hay.includes('scheitel') || hay.includes('binom') || hay.includes('parabola') || hay.includes('парабол') || hay.includes('квадрат')) {
    return 'quadratik';
  }
  if (hay.includes('pythagoras') || hay.includes('winkel') || hay.includes('dreieck') || hay.includes('vierstrecken') || hay.includes('angle') || hay.includes('triangle') || hay.includes('пифагор') || hay.includes('треугол')) {
    return 'geometrie';
  }
  if (hay.includes('volumen') || hay.includes('körper') || hay.includes('zylinder') || hay.includes('pyramide') || hay.includes('kreis') || hay.includes('umfang') || hay.includes('fläche') || hay.includes('solid') || hay.includes('perimeter') || hay.includes('площад') || hay.includes('периметр') || hay.includes('объём')) {
    return 'flaechen_koerper';
  }
  if (hay.includes('funktion') || hay.includes('polynom') || hay.includes('graph') || hay.includes('function') || hay.includes('функц')) {
    return 'funktionen';
  }
  if (hay.includes('prozent') || hay.includes('zins') || hay.includes('rabatt') || hay.includes('percent') || hay.includes('interest') || hay.includes('процент')) {
    return 'prozent_zins';
  }
  if (hay.includes('bruch') || hay.includes('dezimal') || hay.includes('rational') || hay.includes('fraction') || hay.includes('decimal') || hay.includes('дроб') || hay.includes('десятич')) {
    return 'brueche';
  }
  if (hay.includes('gleichung') || hay.includes('lgs') || hay.includes('ungleich') || hay.includes('equation') || hay.includes('system') || hay.includes('уравнен') || hay.includes('систем')) {
    return 'gleichungen';
  }
  if (hay.includes('term') || hay.includes('klammer') || hay.includes('expression') || hay.includes('выражен')) {
    return 'terme';
  }
  return 'grundrechnen';
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function tr(de: string, en: string, ru: string, lang: AppLanguage): string {
  if (lang === 'en') return en;
  if (lang === 'ru') return ru;
  return de;
}

/**
 * Generates a deterministic, mathematically verified type-in Bonusaufgabe for the end of a lesson.
 */
export function generateLessonBonusQuestion(lesson: Lesson, lang: AppLanguage): LessonQuestion {
  const h = hashId(`${lesson.id}:${lesson.sort_order}`);
  const a = (h % 7) + 2; // 2..8
  const b = ((h >> 3) % 8) + 2; // 2..9
  const c = ((h >> 6) % 5) + 2; // 2..6
  const topic = detectTopicBucket(lesson);

  switch (topic) {
    case 'grundrechnen': {
      const ans = a + b * c;
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          'Berechne das Ergebnis exakt und tippe nur die Zahl ein:',
          'Calculate the exact result and type the number:',
          'Вычисли точный результат и введи число:',
          lang
        ),
        formula: `$${a} + ${b} \\cdot ${c} = \\text{?}$`,
        options: [],
        correctAnswer: String(ans),
        acceptedAnswers: [String(ans)],
        hint: tr(
          'Multipliziere zuerst die hinteren beiden Zahlen, dann addiere.',
          'Multiply the last two numbers first, then add.',
          'Сначала умножь два последних числа, затем сложи.',
          lang
        ),
        explanation: tr(
          `Erst $${b} \\cdot ${c} = ${b * c}$, dann $${a} + ${b * c} = ${ans}$.`,
          `First $${b} \\cdot ${c} = ${b * c}$, then $${a} + ${b * c} = ${ans}$.`,
          `Сначала $${b} \\cdot ${c} = ${b * c}$, затем $${a} + ${b * c} = ${ans}$.`,
          lang
        ),
      };
    }

    case 'brueche': {
      const den = 2 * c;
      const numRaw = 1 + c; // (1/den) + (1/2) = (1 + c) / (2c)
      const g = gcd(numRaw, den);
      const nRed = numRaw / g;
      const dRed = den / g;
      const fracStr = dRed === 1 ? String(nRed) : `${nRed}/${dRed}`;
      const decVal = Number((nRed / dRed).toFixed(4));
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          'Addiere die Brüche und gib das gekürzte Ergebnis ein (z. B. 3/4):',
          'Add the fractions and type the simplified result (e.g. 3/4):',
          'Сложи дроби и введи несократимый результат (напр. 3/4):',
          lang
        ),
        formula: `$\\frac{1}{${den}} + \\frac{1}{2} = \\text{?}$`,
        options: [],
        correctAnswer: fracStr,
        acceptedAnswers: [fracStr, String(decVal), String(decVal).replace('.', ',')],
        hint: tr(
          `Bringe $\\frac{1}{2}$ auf den Hauptnenner $${den}$, indem du mit $${c}$ erweiterst.`,
          `Rewrite $\\frac{1}{2}$ with denominator $${den}$ by multiplying top and bottom by $${c}$.`,
          `Приведи $\\frac{1}{2}$ к знаменателю $${den}$, умножив числитель и знаменатель на $${c}$.`,
          lang
        ),
        explanation: tr(
          `$\\frac{1}{${den}} + \\frac{${c}}{${den}} = \\frac{${numRaw}}{${den}}${g > 1 ? ` = \\frac{${nRed}}{${dRed}}` : ''}$.`,
          `$\\frac{1}{${den}} + \\frac{${c}}{${den}} = \\frac{${numRaw}}{${den}}${g > 1 ? ` = \\frac{${nRed}}{${dRed}}` : ''}$.`,
          `$\\frac{1}{${den}} + \\frac{${c}}{${den}} = \\frac{${numRaw}}{${den}}${g > 1 ? ` = \\frac{${nRed}}{${dRed}}` : ''}$.`,
          lang
        ),
      };
    }

    case 'prozent_zins': {
      const pct = ((h % 4) + 1) * 10; // 10, 20, 30, 40
      const base = (((h >> 2) % 6) + 2) * 50; // 100..350
      const ans = (base * pct) / 100;
      return {
        isBonusStep: true,
        inputType: 'text',
        answerUnit: '€',
        prompt: tr(
          'Berechne den Prozentwert und tippe das Ergebnis ein:',
          'Calculate the percentage value and type the result:',
          'Вычисли процент от суммы и введи число:',
          lang
        ),
        formula: `$${pct}\\,\\% \\text{ ${tr('von', 'of', 'от', lang)} } ${base}\\,\\text{€}$`,
        options: [],
        correctAnswer: String(ans),
        acceptedAnswers: [String(ans), `${ans} €`, `${ans}€`],
        hint: tr(
          `Teile den Grundwert $${base}$ durch $100$ und multipliziere mit $${pct}$.`,
          `Divide the base value $${base}$ by $100$ and multiply by $${pct}$.`,
          `Раздели $${base}$ на $100$ и умножь на $${pct}$.`,
          lang
        ),
        explanation: tr(
          `$W = ${base} \\cdot \\frac{${pct}}{100} = ${ans}\\,\\text{€}$.`,
          `$W = ${base} \\cdot \\frac{${pct}}{100} = ${ans}\\,\\text{€}$.`,
          `$W = ${base} \\cdot \\frac{${pct}}{100} = ${ans}\\,\\text{€}$.`,
          lang
        ),
      };
    }

    case 'flaechen_koerper': {
      const w = a + 2;
      const len = b + 3;
      const area = w * len;
      return {
        isBonusStep: true,
        inputType: 'text',
        answerUnit: 'cm²',
        prompt: tr(
          'Berechne den Flächeninhalt des Rechtecks und tippe den Zahlenwert ein:',
          'Calculate the area of the rectangle and type the numeric value:',
          'Найди площадь прямоугольника и введи число:',
          lang
        ),
        formula:
          lang === 'ru'
            ? `$a = ${len}\\,\\text{см},\\quad b = ${w}\\,\\text{см},\\quad S = \\text{?}$`
            : `$a = ${len}\\,\\text{cm},\\quad b = ${w}\\,\\text{cm},\\quad A = \\text{?}$`,
        options: [],
        correctAnswer: String(area),
        acceptedAnswers: [String(area), `${area} cm²`, `${area}cm²`, `${area} см²`, `${area}см²`],
        hint: tr(
          'Der Flächeninhalt eines Rechtecks ist Länge mal Breite ($A = a \\cdot b$).',
          'Rectangle area is length times width ($A = a \\cdot b$).',
          'Площадь прямоугольника равна произведению сторон: $S = a \\cdot b$.',
          lang
        ),
        explanation: tr(
          `$A = ${len} \\cdot ${w} = ${area}\\,\\text{cm}^2$.`,
          `$A = ${len} \\cdot ${w} = ${area}\\,\\text{cm}^2$.`,
          `$S = ${len} \\cdot ${w} = ${area}\\,\\text{см}^2$.`,
          lang
        ),
      };
    }

    case 'terme': {
      const val = c;
      const ans = a * val + b;
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          `Berechne den Termwert für $x = ${val}$ und tippe das Ergebnis ein:`,
          `Evaluate the expression for $x = ${val}$ and type the result:`,
          `Вычисли значение выражения при $x = ${val}$ и введи ответ:`,
          lang
        ),
        formula: `$T(x) = ${a}x + ${b},\\quad T(${val}) = \\text{?}$`,
        options: [],
        correctAnswer: String(ans),
        acceptedAnswers: [String(ans)],
        hint: tr(
          `Ersetze $x$ durch $${val}$ und rechne zuerst die Multiplikation aus.`,
          `Substitute $x = ${val}$ and multiply before adding $${b}$.`,
          `Подставь $x = ${val}$ и сначала выполни умножение.`,
          lang
        ),
        explanation: tr(
          `$T(${val}) = ${a} \\cdot ${val} + ${b} = ${a * val} + ${b} = ${ans}$.`,
          `$T(${val}) = ${a} \\cdot ${val} + ${b} = ${a * val} + ${b} = ${ans}$.`,
          `$T(${val}) = ${a} \\cdot ${val} + ${b} = ${a * val} + ${b} = ${ans}$.`,
          lang
        ),
      };
    }

    case 'gleichungen': {
      const xSol = c + 1;
      const rhs = a * xSol + b;
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          'Löse die Gleichung nach $x$ auf und tippe den Wert für $x$ ein:',
          'Solve the equation for $x$ and type the value of $x$:',
          'Реши уравнение и введи значение $x$:',
          lang
        ),
        formula: `$${a}x + ${b} = ${rhs}$`,
        options: [],
        correctAnswer: String(xSol),
        acceptedAnswers: [String(xSol), `x=${xSol}`, `x = ${xSol}`],
        hint: tr(
          `Subtrahiere auf beiden Seiten zuerst $${b}$ und teile danach durch $${a}$.`,
          `Subtract $${b}$ from both sides first, then divide by $${a}$.`,
          `Сначала вычти $${b}$ из обеих частей, затем раздели на $${a}$.`,
          lang
        ),
        explanation: tr(
          `$${a}x = ${rhs} - ${b} = ${a * xSol} \\Rightarrow x = \\frac{${a * xSol}}{${a}} = ${xSol}$.`,
          `$${a}x = ${rhs} - ${b} = ${a * xSol} \\Rightarrow x = \\frac{${a * xSol}}{${a}} = ${xSol}$.`,
          `$${a}x = ${rhs} - ${b} = ${a * xSol} \\Rightarrow x = \\frac{${a * xSol}}{${a}} = ${xSol}$.`,
          lang
        ),
      };
    }

    case 'funktionen': {
      // Every other linear-function bonus task uses the interactive slope triangle
      if (h % 2 === 0) {
        const slopeVal = ((h >> 1) % 3) + 1; // 1, 2, 3
        const interceptVal = ((h >> 4) % 3) - 1; // -1, 0, 1
        const interceptSign = interceptVal > 0 ? `+ ${interceptVal}` : interceptVal < 0 ? `- ${Math.abs(interceptVal)}` : '';
        return {
          isBonusStep: true,
          inputType: 'slope_triangle',
          interactiveConfig: {
            slope: slopeVal,
            intercept: interceptVal,
            targetDx: 1,
            targetDy: slopeVal,
          },
          prompt: tr(
            'Stelle das Steigungsdreieck so ein, dass es zur Geraden passt:',
            'Adjust the slope triangle to match the line:',
            'Настрой треугольник наклона так, чтобы он совпадал с прямой:',
            lang
          ),
          formula: `$f(x) = ${slopeVal}x${interceptSign ? ` ${interceptSign}` : ''}$`,
          options: [],
          correctAnswer: `Δx=1, Δy=${slopeVal} (m=${slopeVal})`,
          explanation: tr(
            `Die Steigung ist $m = ${slopeVal}$, also geht man z. B. $1$ nach rechts und $${slopeVal}$ nach oben.`,
            `The slope is $m = ${slopeVal}$, so move $1$ right and $${slopeVal}$ up.`,
            `Наклон равен $m = ${slopeVal}$: сдвиг на $1$ вправо и $${slopeVal}$ вверх.`,
            lang
          ),
        };
      }
      const xIn = c;
      const yOut = a * xIn - b;
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          `Berechne den Funktionswert $f(${xIn})$ und tippe die Zahl ein:`,
          `Compute the function value $f(${xIn})$ and type the number:`,
          `Вычисли значение функции $f(${xIn})$ и введи ответ:`,
          lang
        ),
        formula: `$f(x) = ${a}x - ${b},\\quad f(${xIn}) = \\text{?}$`,
        options: [],
        correctAnswer: String(yOut),
        acceptedAnswers: [String(yOut)],
        hint: tr(
          `Setze $x = ${xIn}$ ein und achte auf das Minuszeichen vor $${b}$.`,
          `Plug in $x = ${xIn}$ and watch the subtraction of $${b}$.`,
          `Подставь $x = ${xIn}$ и не забудь вычесть $${b}$.`,
          lang
        ),
        explanation: tr(
          `$f(${xIn}) = ${a} \\cdot ${xIn} - ${b} = ${a * xIn} - ${b} = ${yOut}$.`,
          `$f(${xIn}) = ${a} \\cdot ${xIn} - ${b} = ${a * xIn} - ${b} = ${yOut}$.`,
          `$f(${xIn}) = ${a} \\cdot ${xIn} - ${b} = ${a * xIn} - ${b} = ${yOut}$.`,
          lang
        ),
      };
    }

    case 'quadratik': {
      const yMin = b;
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          'Welchen kleinsten $y$-Wert nimmt die nach oben geöffnete Parabel an?',
          'What is the minimum $y$-value of this upward-opening parabola?',
          'Чему равно наименьшее значение $y$ этой параболы?',
          lang
        ),
        formula: `$f(x) = (x - ${a})^2 + ${yMin}$`,
        options: [],
        correctAnswer: String(yMin),
        acceptedAnswers: [String(yMin), `y=${yMin}`, `y = ${yMin}`],
        hint: tr(
          'Ein Quadrat $(x - d)^2$ kann nie kleiner als $0$ werden. Der kleinste Wert steht am Ende.',
          'A square $(x - d)^2$ is always $\\ge 0$. The minimum equals the vertical shift $e$.',
          'Квадрат $(x - d)^2$ всегда $\\ge 0$. Наименьшее значение равно свободному слагаемому.',
          lang
        ),
        explanation: tr(
          `Für $x = ${a}$ ist $(x - ${a})^2 = 0$, also beträgt der Scheitelwert $y_{\\min} = ${yMin}$.`,
          `At $x = ${a}$, $(x - ${a})^2 = 0$, so the minimum value is $y_{\\min} = ${yMin}$.`,
          `При $x = ${a}$ скобка $(x - ${a})^2 = 0$, значит минимум равен $y_{\\min} = ${yMin}$.`,
          lang
        ),
      };
    }

    case 'geometrie': {
      const alpha = 35 + (a % 4) * 10; // 35..65
      const beta = 40 + (b % 4) * 10; // 40..70
      const gamma = 180 - alpha - beta;
      if (h % 2 === 0) {
        const supp = 180 - alpha;
        return {
          isBonusStep: true,
          inputType: 'angle_slider',
          interactiveConfig: {
            angleMode: 'supplementary',
            givenAngle: alpha,
            targetAngle: supp,
          },
          prompt: tr(
            `Stelle den Nebenwinkel $\\beta$ zu $\\alpha = ${alpha}^\\circ$ mit dem Regler ein:`,
            `Set the supplementary angle $\\beta$ to $\\alpha = ${alpha}^\\circ$ using the slider:`,
            `Установи смежный угол $\\beta$ к $\\alpha = ${alpha}^\\circ$ с помощью ползунка:`,
            lang
          ),
          formula: `$\\alpha = ${alpha}^\\circ,\\quad \\alpha + \\beta = 180^\\circ$`,
          options: [],
          correctAnswer: `${supp}°`,
          explanation: tr(
            `Nebenwinkel ergänzen sich zu $180^\\circ$: $\\beta = 180^\\circ - ${alpha}^\\circ = ${supp}^\\circ$.`,
            `Supplementary angles sum to $180^\\circ$: $\\beta = 180^\\circ - ${alpha}^\\circ = ${supp}^\\circ$.`,
            `Смежные углы дают $180^\\circ$: $\\beta = 180^\\circ - ${alpha}^\\circ = ${supp}^\\circ$.`,
            lang
          ),
        };
      }
      return {
        isBonusStep: true,
        inputType: 'text',
        answerUnit: '°',
        prompt: tr(
          'Wie groß ist der fehlende Winkel $\\gamma$ im Dreieck? Tippe die Gradzahl ein:',
          'Find the missing angle $\\gamma$ in the triangle and type the number of degrees:',
          'Найди неизвестный угол $\\gamma$ треугольника и введи число градусов:',
          lang
        ),
        formula: `$\\alpha = ${alpha}^\\circ,\\quad \\beta = ${beta}^\\circ,\\quad \\gamma = \\text{?}$`,
        options: [],
        correctAnswer: String(gamma),
        acceptedAnswers: [String(gamma), `${gamma}°`],
        hint: tr(
          'Die Winkelsumme im Dreieck beträgt immer $180^\\circ$.',
          'The interior angles of a triangle always sum to $180^\\circ$.',
          'Сумма углов любого треугольника равна $180^\\circ$.',
          lang
        ),
        explanation: tr(
          `$\\gamma = 180^\\circ - ${alpha}^\\circ - ${beta}^\\circ = ${gamma}^\\circ$.`,
          `$\\gamma = 180^\\circ - ${alpha}^\\circ - ${beta}^\\circ = ${gamma}^\\circ$.`,
          `$\\gamma = 180^\\circ - ${alpha}^\\circ - ${beta}^\\circ = ${gamma}^\\circ$.`,
          lang
        ),
      };
    }

    case 'trigo_exp': {
      const k = (h % 4) + 3; // 3..6
      const rhs = Math.pow(2, k);
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          'Bestimme den Exponenten $t$ und tippe die Zahl ein:',
          'Find the exponent $t$ and type the number:',
          'Найди показатель степени $t$ и введи число:',
          lang
        ),
        formula: `$2^t = ${rhs},\\quad t = \\text{?}$`,
        options: [],
        correctAnswer: String(k),
        acceptedAnswers: [String(k), `t=${k}`, `t = ${k}`],
        hint: tr(
          `Überlege, wie oft du $2$ mit sich selbst multiplizieren musst, um $${rhs}$ zu erhalten.`,
          `Count how many times you multiply $2$ by itself to get $${rhs}$.`,
          `Посчитай, сколько двоек нужно перемножить, чтобы получить $${rhs}$.`,
          lang
        ),
        explanation: tr(
          `$2^{${k}} = ${rhs}$, also ist $t = ${k}$.`,
          `$2^{${k}} = ${rhs}$, so $t = ${k}$.`,
          `$2^{${k}} = ${rhs}$, значит $t = ${k}$.`,
          lang
        ),
      };
    }

    case 'analysis': {
      const x0 = c;
      const slope = 2 * a * x0 + b;
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          `Bilde die erste Ableitung $f'(x)$ und berechne $f'(${x0})$:`,
          `Differentiate $f(x)$ and calculate $f'(${x0})$:`,
          `Найди производную $f'(x)$ и вычисли $f'(${x0})$:`,
          lang
        ),
        formula: `$f(x) = ${a}x^2 + ${b}x,\\quad f'(${x0}) = \\text{?}$`,
        options: [],
        correctAnswer: String(slope),
        acceptedAnswers: [String(slope)],
        hint: tr(
          `Nach der Potenzregel ist $(x^2)' = 2x$, also $f'(x) = ${2 * a}x + ${b}$.`,
          `By the power rule, $(x^2)' = 2x$, so $f'(x) = ${2 * a}x + ${b}$.`,
          `По правилу степени $(x^2)' = 2x$, то есть $f'(x) = ${2 * a}x + ${b}$.`,
          lang
        ),
        explanation: tr(
          `$f'(x) = ${2 * a}x + ${b} \\Rightarrow f'(${x0}) = ${2 * a} \\cdot ${x0} + ${b} = ${slope}$.`,
          `$f'(x) = ${2 * a}x + ${b} \\Rightarrow f'(${x0}) = ${2 * a} \\cdot ${x0} + ${b} = ${slope}$.`,
          `$f'(x) = ${2 * a}x + ${b} \\Rightarrow f'(${x0}) = ${2 * a} \\cdot ${x0} + ${b} = ${slope}$.`,
          lang
        ),
      };
    }

    case 'stochastik':
    default: {
      const n = (((h % 4) + 2) * 10); // 20, 30, 40, 50
      const pDec = ((h >> 2) % 3) + 2; // 0.2, 0.3, 0.4
      const pStr = lang === 'en' ? `0.${pDec}` : `0{,}${pDec}`;
      const mu = (n * pDec) / 10;
      return {
        isBonusStep: true,
        inputType: 'text',
        prompt: tr(
          'Berechne den Erwartungswert $\\mu = n \\cdot p$ der Binomialverteilung:',
          'Calculate the expected value $\\mu = n \\cdot p$ of the binomial distribution:',
          'Вычисли математическое ожидание $\\mu = n \\cdot p$ биномиального распределения:',
          lang
        ),
        formula: `$n = ${n},\\quad p = ${pStr},\\quad \\mu = \\text{?}$`,
        options: [],
        correctAnswer: String(mu),
        acceptedAnswers: [String(mu)],
        hint: tr(
          'Multipliziere die Anzahl der Versuche $n$ mit der Trefferwahrscheinlichkeit $p$.',
          'Multiply the number of trials $n$ by the success probability $p$.',
          'Умножь число испытаний $n$ на вероятность успеха $p$.',
          lang
        ),
        explanation: tr(
          `$\\mu = ${n} \\cdot ${pStr} = ${mu}$.`,
          `$\\mu = ${n} \\cdot ${pStr} = ${mu}$.`,
          `$\\mu = ${n} \\cdot ${pStr} = ${mu}$.`,
          lang
        ),
      };
    }
  }
}

function parseMathScalar(raw: string): number | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  if (/^[+-]?\d+(\.\d+)?$/.test(cleaned)) {
    const val = Number(cleaned);
    return Number.isFinite(val) ? val : null;
  }
  const fracMatch = /^([+-]?\d+(?:\.\d+)?)\/([+-]?\d+(?:\.\d+)?)$/.exec(cleaned);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && den !== 0) {
      return num / den;
    }
  }
  return null;
}

function normalizeMathAnswer(raw: string): string {
  let s = raw
    .trim()
    .replace(/\$/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
    .toLowerCase();

  // Strip optional variable prefix like `x=` or `f(2)=`
  if (s.includes('=')) {
    s = s.split('=').pop() || s;
  }

  // Strip common trailing units (cm², cm³, cm, €, eur, %, °, grad, deg)
  s = s.replace(/(cm\^?2|cm²|cm\^?3|cm³|cm|€|eur|%|°|grad|deg)$/i, '');
  return s;
}

function buildUnsimplifiedWarning(
  rawInput: string,
  normUser: string,
  lang: AppLanguage
): string | null {
  const fracMatch = /^([+-]?\d+)\/([+-]?\d+)$/.exec(normUser);
  if (!fracMatch) return null;
  const num = Number(fracMatch[1]);
  const den = Number(fracMatch[2]);
  if (!Number.isInteger(num) || !Number.isInteger(den) || den === 0) return null;

  const sign = (num < 0) !== (den < 0) ? '-' : '';
  const absN = Math.abs(num);
  const absD = Math.abs(den);
  const g = gcd(absN, absD);

  if (g > 1 || absD === 1) {
    const redN = absN / g;
    const redD = absD / g;
    const simplified = redD === 1 ? `${sign}${redN}` : `${sign}${redN}/${redD}`;
    const raw = rawInput.trim();
    if (lang === 'en') {
      return `Correct! Note: Your fraction ${raw} was not fully simplified (${simplified}).`;
    }
    if (lang === 'ru') {
      return `Верно! Совет: дробь ${raw} можно было сократить до ${simplified}.`;
    }
    return `Richtig! Hinweis: Dein Bruch ${raw} war noch nicht vollständig gekürzt (${simplified}).`;
  }
  return null;
}

/**
 * Evaluates a free-text math answer against `correctAnswer`, counting mathematically equal
 * fractions as correct and returning a localized warning when the fraction is unsimplified.
 */
export function evaluateFreeTextAnswer(
  userInput: string,
  correctAnswer: string,
  lang: AppLanguage = 'de'
): { isCorrect: boolean; warning: string | null } {
  const normUser = normalizeMathAnswer(userInput);
  const normCand = normalizeMathAnswer(correctAnswer);
  if (!normUser || !normCand) return { isCorrect: false, warning: null };

  const userNum = parseMathScalar(normUser);
  const candNum = parseMathScalar(normCand);
  const matches =
    normUser === normCand ||
    (userNum !== null && candNum !== null && Math.abs(userNum - candNum) < 1e-4);

  if (!matches) return { isCorrect: false, warning: null };

  return {
    isCorrect: true,
    warning: buildUnsimplifiedWarning(userInput, normUser, lang),
  };
}

export function isFreeTextAnswerCorrect(
  userInput: string,
  correctAnswer: string,
  lang: AppLanguage = 'de'
): boolean {
  return evaluateFreeTextAnswer(userInput, correctAnswer, lang).isCorrect;
}

/**
 * Checks a student's free-text math answer against `acceptedAnswers` and `correctAnswer`,
 * returning both correctness and an optional unsimplified-fraction warning.
 */
export function evaluateTypedMathAnswer(
  rawInput: string,
  question: LessonQuestion,
  lang: AppLanguage = 'de'
): { isCorrect: boolean; warning: string | null } {
  const normUser = normalizeMathAnswer(rawInput);
  if (!normUser) return { isCorrect: false, warning: null };

  const candidates =
    question.acceptedAnswers && question.acceptedAnswers.length > 0
      ? question.acceptedAnswers
      : [question.correctAnswer];

  for (const cand of candidates) {
    const res = evaluateFreeTextAnswer(rawInput, cand, lang);
    if (res.isCorrect) return res;
  }

  return { isCorrect: false, warning: null };
}

/**
 * Checks a student's free-text math answer cleanly against `acceptedAnswers` and `correctAnswer`,
 * supporting comma/dot decimals, fractions (e.g. `3/4` vs `0,75`), optional units, and `x = ...` prefixes.
 */
export function checkTypedMathAnswer(rawInput: string, question: LessonQuestion): boolean {
  return evaluateTypedMathAnswer(rawInput, question, 'de').isCorrect;
}
