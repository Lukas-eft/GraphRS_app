import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const MATH_ALLOWED_WORDS = new Set([
  'sin',
  'cos',
  'tan',
  'log',
  'ln',
  'lim',
  'dx',
  'cm',
  'und',
  'oder',
  'nur',
  'beide',
  'über',
  'gegenkathete',
  'ankathete',
  'hypotenuse',
  'min',
  'max',
  'text',
  'frac',
  'sqrt',
  'cdot',
  'times',
  'pm',
  'neq',
  'le',
  'ge',
  'int',
  'pi',
  'alpha',
  'beta',
  'gamma',
  'delta',
  'mu',
  'sigma',
  'infty',
  'to',
  'circ',
  'mathbb',
  'vec',
  'binom',
  'quad',
  'mid',
  'left',
  'right',
  'overline',
  'overrightarrow',
  'pmatrix',
  'begin',
  'end',
  'square',
  'perp',
  'rightarrow',
  'Rightarrow',
  'Leftrightarrow',
]);

/**
 * Converts Unicode / plain-text math notation into clean LaTeX for KaTeX.
 * If the string already contains LaTeX commands (\frac, \sqrt, etc.), preserves them cleanly.
 */
export function toLatex(input: string | number | null | undefined): string {
  let s = String(input ?? '').trim();

  // Strip surrounding $...$ if passed directly into MathFormula
  if (s.startsWith('$') && s.endsWith('$') && s.length > 2) {
    s = s.slice(1, -1).trim();
  }

  // Integrals
  s = s.replace(/∫₀\^(\d+)/g, '\\int_{0}^{$1}');
  s = s.replace(/∫₀¹/g, '\\int_{0}^{1}');
  s = s.replace(/∫₀²/g, '\\int_{0}^{2}');
  s = s.replace(/∫₀³/g, '\\int_{0}^{3}');
  s = s.replace(/∫₁³/g, '\\int_{1}^{3}');
  s = s.replace(/∫ₐᵇ/g, '\\int_{a}^{b}');
  s = s.replace(/∫/g, '\\int ');

  // Brackets with limits
  s = s.replace(/\]₀¹/g, '\\big]_{0}^{1}');
  s = s.replace(/\]₀²/g, '\\big]_{0}^{2}');
  s = s.replace(/\]₀³/g, '\\big]_{0}^{3}');
  s = s.replace(/\]₁³/g, '\\big]_{1}^{3}');

  // Logarithms & trig functions (only if not already escaped)
  s = s.replace(/log₁₀/g, '\\log_{10}');
  s = s.replace(/log₂/g, '\\log_{2}');
  s = s.replace(/log_b/g, '\\log_{b}');
  s = s.replace(/(?<!\\)\bln\(/g, '\\ln(');
  s = s.replace(/(?<!\\)\bsin\(/g, '\\sin(');
  s = s.replace(/(?<!\\)\bcos\(/g, '\\cos(');
  s = s.replace(/(?<!\\)\btan\(/g, '\\tan(');
  s = s.replace(/sin⁻¹/g, '\\sin^{-1}');
  s = s.replace(/(?<!\\)\blim\(([^)]+)\)/g, '\\lim_{$1}');

  // Square roots
  s = s.replace(/√\(([^)]+)\)/g, '\\sqrt{$1}');
  s = s.replace(/√(\d+)/g, '\\sqrt{$1}');

  // Exponents
  s = s.replace(/\^\(([^)]+)\)/g, '^{$1}');
  s = s.replace(/²/g, '^{2}');
  s = s.replace(/³/g, '^{3}');
  s = s.replace(/⁴/g, '^{4}');
  s = s.replace(/⁵/g, '^{5}');
  s = s.replace(/ˣ/g, '^{x}');
  s = s.replace(/ⁿ⁻ᵏ/g, '^{n-k}');
  s = s.replace(/ⁿ⁻¹/g, '^{n-1}');
  s = s.replace(/ⁿ/g, '^{n}');
  s = s.replace(/ᵏ/g, '^{k}');

  // Subscripts
  s = s.replace(/₁,₂/g, '_{1,2}');
  s = s.replace(/₀/g, '_{0}');
  s = s.replace(/₁/g, '_{1}');
  s = s.replace(/₂/g, '_{2}');
  s = s.replace(/₃/g, '_{3}');

  // Operators & Greek symbols
  s = s.replace(/·/g, ' \\cdot ');
  s = s.replace(/×/g, ' \\times ');
  s = s.replace(/±/g, ' \\pm ');
  s = s.replace(/≠/g, ' \\neq ');
  s = s.replace(/≤/g, ' \\le ');
  s = s.replace(/≥/g, ' \\ge ');
  s = s.replace(/⇒/g, ' \\Rightarrow ');
  s = s.replace(/⇔/g, ' \\Leftrightarrow ');
  s = s.replace(/→/g, ' \\to ');
  s = s.replace(/∞/g, '\\infty');
  s = s.replace(/π/g, '\\pi ');
  s = s.replace(/α/g, '\\alpha ');
  s = s.replace(/β/g, '\\beta ');
  s = s.replace(/γ/g, '\\gamma ');
  s = s.replace(/δ/g, '\\delta ');
  s = s.replace(/μ/g, '\\mu ');
  s = s.replace(/σ/g, '\\sigma ');
  s = s.replace(/Δ/g, '\\Delta ');
  s = s.replace(/Ω/g, '\\Omega ');
  s = s.replace(/ℝ/g, '\\mathbb{R}');
  s = s.replace(/°/g, '^{\\circ}');
  s = s.replace(/(?<!\\)%/g, '\\%');
  s = s.replace(/\\text\{€\}/g, '\\text{EURSYMBOL}');
  s = s.replace(/€/g, '\\,\\text{EURSYMBOL}');
  s = s.replace(/\bcm³/g, '\\,\\text{cm}^{3}');
  s = s.replace(/\bcm²/g, '\\,\\text{cm}^{2}');
  s = s.replace(/(?<!\\text\{\s*)\bcm\b/g, '\\,\\text{cm}');

  // Binomial & German trig fraction labels
  s = s.replace(/\(\s*([A-Za-z0-9]+)\s+über\s+([A-Za-z0-9]+)\s*\)/gi, '\\binom{$1}{$2}');
  s = s.replace(
    /\b(Gegenkathete|Ankathete|Hypotenuse)\s*\/\s*(Gegenkathete|Ankathete|Hypotenuse)\b/g,
    '\\frac{\\text{$1}}{\\text{$2}}'
  );

  // Clean simple numeric fractions like 1/3 or 2/3 when not already \frac
  if (!s.includes('\\frac')) {
    s = s.replace(/(^|\s)(\d+)\/(\d+)(\s|$)/g, '$1\\frac{$2}{$3}$4');
  }

  return s;
}

/**
 * Returns true if the entire string is a pure math expression (or wrapped in $...$).
 */
export function isPureMath(text: string | number | null | undefined): boolean {
  const t = String(text ?? '').trim();
  if (!t) return false;
  if (t.startsWith('$') && t.endsWith('$') && t.indexOf('$', 1) === t.length - 1) {
    return true;
  }
  if (t.includes('$')) return false;

  // Strip \text{...}, LaTeX commands, digit-prefixed products (2ab, 4ac), and prime products (u'v, uv')
  const stripped = t
    .replace(/\\text\{[^}]*\}/g, ' ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/\b\d+[A-Za-z]{2,}\b/g, ' ')
    .replace(/\b[A-Za-z]'[A-Za-z]\b/g, ' ')
    .replace(/\b[A-Za-z]{2}'/g, ' ');
  const words = stripped.match(/[A-Za-zÄÖÜäöüß]{2,}/g) || [];
  const proseWords = words.filter((w) => !MATH_ALLOWED_WORDS.has(w.toLowerCase()));
  if (proseWords.length > 0) return false;

  return /[=+\-·×^²³⁴⁵ˣ√∫πΔαβγμ≤≥≠±⇒⇔°/|\\]|\b[fFgG]\([^)]*\)|\d/.test(t);
}

interface MathFormulaProps {
  math: string | number | null | undefined;
  displayMode?: boolean;
  className?: string;
}

export const MathFormula: React.FC<MathFormulaProps> = ({
  math,
  displayMode = false,
  className = '',
}) => {
  const safeMath = String(math ?? '');
  const pure = isPureMath(safeMath);

  const html = useMemo(() => {
    if (!pure) return '';
    try {
      const rendered = katex.renderToString(toLatex(safeMath), {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
      });
      return rendered.replace(/EURSYMBOL/g, '€');
    } catch {
      return '';
    }
  }, [safeMath, displayMode, pure]);

  if (!pure) {
    return <SmartMath text={safeMath} className={className} />;
  }

  if (!html) {
    return <span className={className}>{safeMath}</span>;
  }

  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
};

// Word-boundary-safe fallback matcher for legacy strings without explicit $...$ delimiters
const INLINE_MATH_REGEX =
  /((?:∫[^\s.,;]+(?:\s+[^\s.,;]+)?\s*dx)|(?<![A-Za-zÄÖÜäöüß])(?:[fFgGT]'*'?\([^)]+\)(?:\s*=\s*[-+]?[\d,a-zA-Z²³⁴ˣ·+\-/()°∞π]+(?:\s*[+\-·/]\s*[-+]?[\d,a-zA-Z²³⁴ˣ()°∞π]+)*)?)|(?<![A-Za-zÄÖÜäöüß])(?:(?:log₁₀|log₂|sin|cos|tan|ln)\([^)]+\)(?:\s*=\s*[-+]?[\d,/√]+)?)|(?:√\([^)]+\)|√\d+)|(?<![A-Za-zÄÖÜäöüß])(?:[SPQ]\([^)]+\))|(?:\([+-]?\d+(?:,\s*[+-]?\d+)+\)\s*·\s*\([+-]?\d+(?:,\s*[+-]?\d+)+\))|(?:\([+-]?\d+\|[+-]?\d+\))|(?<![A-Za-zÄÖÜäöüß])(?:(?:[-+]?\d+[a-zA-Z²³⁴ˣ]*|[a-zA-ZαβγμΔ][²³⁴ˣ₀₁₂₃]?)(?:\s*[+\-·]\s*(?:\d+[a-zA-Z²³⁴ˣ]*|[a-zA-Z][²³⁴ˣ]?))*\s*(?:=|≠|≤|≥|<|>|→)\s*[-+]?[\d,a-zA-Z²³⁴ˣ·+\-/()°∞π]+(?:\s*[+\-·/]\s*[-+]?[\d,a-zA-Z²³⁴ˣ()°∞π]+)*)(?![A-Za-zÄÖÜäöüß])|(?<![A-Za-zÄÖÜäöüß])(?:[-+]\d+(?:,\d+)?[a-zA-Z²³⁴ˣ]*|\d+[a-zA-Z][²³⁴ˣ]?|\d+\/\d+|\d+(?:,\d+)?°)(?![A-Za-zÄÖÜäöüß]))/g;

interface SmartMathProps {
  text: string | number | null | undefined;
  displayMode?: boolean;
  className?: string;
}

/**
 * Renders:
 * 1. Explicit `$ ... $` delimited LaTeX segments deterministically via KaTeX.
 * 2. Pure math expressions directly via KaTeX.
 * 3. Legacy German prose with word-boundary-safe inline KaTeX fallback.
 */
export const SmartMath: React.FC<SmartMathProps> = ({
  text,
  displayMode = false,
  className = '',
}) => {
  const safeText = String(text ?? '');

  if (isPureMath(safeText)) {
    return <MathFormula math={safeText} displayMode={displayMode} className={className} />;
  }

  // Deterministic explicit $...$ LaTeX parsing (zero ambiguity!)
  if (safeText.includes('$')) {
    const segments = safeText.split(/(\$[^$]+\$)/g);
    return (
      <span className={className}>
        {segments.map((seg, idx) => {
          if (seg.startsWith('$') && seg.endsWith('$') && seg.length > 2) {
            return (
              <MathFormula
                key={idx}
                math={seg}
                className="inline-block align-baseline mx-0.5 text-[#fafafa]"
              />
            );
          }
          return <React.Fragment key={idx}>{seg}</React.Fragment>;
        })}
      </span>
    );
  }

  const parts = safeText.split(INLINE_MATH_REGEX);

  return (
    <span className={className}>
      {parts.map((part, idx) => {
        if (idx % 2 === 1 && part && part.trim() && isPureMath(part.trim())) {
          return (
            <MathFormula
              key={idx}
              math={part.trim()}
              className="inline-block align-baseline mx-0.5 text-[#fafafa]"
            />
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
};
