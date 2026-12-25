import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { PiThinkingLoader } from './mascot/PiThinkingLoader';
import {
  AccountRevokedError,
  PiRateLimitError,
  assignPiSessionNotebook,
  attachPiMessagesToSession,
  compressChatImageToBase64,
  createPiChatSession,
  createPiNotebook,
  deletePiChatImage,
  deletePiChatSession,
  deletePiNotebook,
  fetchPiChatHistory,
  fetchPiChatImages,
  fetchPiChatSessions,
  fetchPiNotebooks,
  fetchPiRateLimitStatus,
  renamePiChatSession,
  sendPiChatMessage,
  updatePiNotebook,
  uploadPiChatImageToStorage,
  type PiGalleryImage,
} from '../lib/api';
import { useI18n } from '../lib/i18n';
import { playTapSound } from '../lib/sounds';
import { PiMascot, type PiState } from './mascot/PiMascot';
import type {
  Course,
  ExerciseMistake,
  Lesson,
  PiChatMessage,
  PiChatSession,
  PiNotebook,
  PiRateLimitStatus,
  Profile,
  Tutorial,
  UserLessonProgress,
} from '../types/database';

interface PiChatViewProps {
  userId: string;
  profile: Profile;
  activeCourse: Course | null;
  lessons: Lesson[];
  lessonProgress: Record<string, UserLessonProgress>;
  tutorials?: Tutorial[];
  recentMistakes: ExerciseMistake[];
  theme: 'dark' | 'light';
  initialPrompt?: string | null;
  inModal?: boolean;
  explainMode?: boolean;
  onOpenVideo?: (tutorial: Tutorial) => void;
  onShowToast: (msg: string) => void;
  onSessionRevoked: (msg?: string) => void;
}

const MATCH_STOPWORDS = new Set([
  'aber', 'alle', 'alles', 'also', 'auch', 'auf', 'aus', 'bei', 'beim', 'bin', 'bis', 'bist',
  'bitte', 'dann', 'das', 'dass', 'dein', 'deine', 'dem', 'den', 'der', 'des', 'dich', 'die',
  'dies', 'diese', 'diesem', 'diesen', 'dieser', 'dir', 'doch', 'dort', 'durch', 'ein', 'eine',
  'einem', 'einen', 'einer', 'eines', 'einfach', 'erkläre', 'erklären', 'etwas', 'euch', 'für',
  'ganz', 'gibt', 'gut', 'habe', 'haben', 'hat', 'hier', 'ich', 'ihm', 'ihn', 'ihr', 'ist',
  'jetzt', 'kann', 'kannst', 'kein', 'keine', 'klappt', 'kurz', 'mal', 'man', 'mehr', 'mein',
  'meine', 'mich', 'mir', 'mit', 'muss', 'nach', 'nicht', 'noch', 'nun', 'nur', 'oder', 'ohne',
  'schritt', 'sehr', 'sein', 'seine', 'sich', 'sie', 'sind', 'soll', 'über', 'und', 'uns',
  'unter', 'vom', 'von', 'vor', 'war', 'warum', 'was', 'weil', 'weiter', 'welche', 'wenn',
  'wer', 'werde', 'werden', 'wie', 'wieder', 'will', 'wir', 'wird', 'wo', 'zum', 'zur', 'zwei',
  'mathe', 'mathematik', 'aufgabe', 'beispiel', 'antwort', 'lösung', 'falsch', 'richtig',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'have', 'what', 'how', 'why',
  'explain', 'step', 'math', 'question', 'answer', 'wrong', 'correct', 'please', 'video',
  'как', 'что', 'это', 'для', 'или', 'мне', 'мой', 'моя', 'шаг', 'ответ', 'задача', 'объясни',
]);

function tokenizeForMatch(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9а-яё]+/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !MATCH_STOPWORDS.has(w));
}

function findMatchingTutorials(
  userText: string,
  assistantText: string,
  tutorials: Tutorial[],
  lessons: Lesson[]
): Tutorial[] {
  if (!tutorials.length) return [];

  // 1. Explicit [[VIDEO:<id>]] tags if emitted by the model
  const explicitIds = new Set<string>();
  const tagRegex = /\[\[VIDEO:([^\]]+)\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(assistantText)) !== null) {
    explicitIds.add(m[1].trim());
  }

  const combinedText = `${userText} ${assistantText}`.toLowerCase();
  const queryTokens = Array.from(new Set(tokenizeForMatch(`${userText} ${userText} ${assistantText}`)));

  const scored = tutorials.map((tut) => {
    let score = 0;
    if (explicitIds.has(tut.id)) score += 100;

    const cleanTitle = (tut.title || '').trim().toLowerCase();
    if (cleanTitle.length >= 5 && combinedText.includes(cleanTitle)) {
      score += 18;
    }

    const relatedLessons = lessons.filter((l) => l.related_tutorial_id === tut.id);
    const titleTokens = tokenizeForMatch(tut.title || '');
    const metaTokens = tokenizeForMatch(
      [
        tut.subtitle || '',
        tut.description || '',
        tut.category || '',
        ...(tut.chapters || []).map((c) => c.label || ''),
        ...relatedLessons.map((l) => `${l.title} ${l.section_title}`),
      ].join(' ')
    );

    const matchedTitle = new Set<string>();
    const matchedMeta = new Set<string>();

    for (const q of queryTokens) {
      for (const tt of titleTokens) {
        if (q === tt || (q.length >= 5 && tt.length >= 5 && (q.startsWith(tt.slice(0, 5)) || tt.startsWith(q.slice(0, 5))))) {
          matchedTitle.add(tt);
        }
      }
      for (const mt of metaTokens) {
        if (q === mt || (q.length >= 6 && mt.length >= 6 && (q.startsWith(mt.slice(0, 6)) || mt.startsWith(q.slice(0, 6))))) {
          matchedMeta.add(mt);
        }
      }
    }

    score += matchedTitle.size * 7 + matchedMeta.size * 3;
    // Slight preference for real uploaded videos when equally relevant
    if (score > 0 && tut.video_url) score += 1.5;

    return { tut, score };
  });

  // Require a meaningful match threshold so greetings/unrelated replies don't show random videos
  return scored
    .filter((s) => s.score >= 8)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((s) => s.tut);
}

function renderInlineMarkdownAndMath(text: string, keyPrefix = 'in'): React.ReactNode[] {
  // Normalize \( ... \) and \[ ... \] (trimming inner spaces so KaTeX always catches them on iPad/Safari)
  const normalized = text
    .replace(/\\\[\s*([\s\S]+?)\s*\\\]/g, (_, expr: string) => `$$${expr.trim()}$$`)
    .replace(/\\\(\s*([\s\S]+?)\s*\\\)/g, (_, expr: string) => `$${expr.trim()}$`);

  // Match inline code, $$...$$, $...$ (including spaces inside), bold/italic/strikethrough,
  // and fallback bare LaTeX commands like \frac{a}{b}, \sqrt{x}, \cdot, \pm, \Rightarrow
  const tokenRegex =
    /(`[^`\n]+`|\$\$[^$\n]+?\$\$|\$[^$\n]+?\$|\*\*\*[^*\n]+?\*\*\*|\*\*[^*\n]+?\*\*|\*(?!\s)[^*\n]+?\*|~~[^~\n]+?~~|\\(?:frac\{[^{}]+\}\{[^{}]+\}|sqrt(?:\[[^\]]+\])?\{[^{}]+\}|cdot|times|div|pm|mp|neq|leq|geq|approx|Rightarrow|rightarrow|Leftarrow|leftarrow|infty|pi|alpha|beta|gamma|delta|theta|lambda|sum|int|Delta))/g;
  const parts = normalized.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;
    const key = `${keyPrefix}-${idx}`;

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="font-mono text-[12px] rounded-md border border-[#27272a] bg-[#1e1e22] px-1.5 py-0.5 text-[#fafafa]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (
      (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) ||
      (part.startsWith('$') && part.endsWith('$') && part.length > 2) ||
      part.startsWith('\\')
    ) {
      const expr =
        part.startsWith('$$') && part.endsWith('$$')
          ? part.slice(2, -2).trim()
          : part.startsWith('$') && part.endsWith('$')
          ? part.slice(1, -1).trim()
          : part.trim();
      if (!expr) return <span key={key}>{part}</span>;
      try {
        const html = katex.renderToString(expr, {
          displayMode: false,
          throwOnError: false,
          strict: false,
          trust: false,
        });
        return (
          <span
            key={key}
            className="inline-block align-baseline mx-0.5 text-[#fafafa]"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } catch {
        return <span key={key}>{part}</span>;
      }
    }

    if (part.startsWith('***') && part.endsWith('***') && part.length > 6) {
      return (
        <strong key={key} className="font-semibold italic text-[#fafafa]">
          {renderInlineMarkdownAndMath(part.slice(3, -3), `${key}-bi`)}
        </strong>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-[#fafafa]">
          {renderInlineMarkdownAndMath(part.slice(2, -2), `${key}-b`)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic text-[#e4e4e7]">
          {renderInlineMarkdownAndMath(part.slice(1, -1), `${key}-i`)}
        </em>
      );
    }

    if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
      return (
        <del key={key} className="line-through text-[#71717a]">
          {renderInlineMarkdownAndMath(part.slice(2, -2), `${key}-s`)}
        </del>
      );
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

/** Splits a Markdown table row on `|` while ignoring pipes inside `$...$`, `` `...` ``, or `\|`. */
function splitTableRow(rawLine: string): string[] {
  let line = rawLine.trim();
  if (line.startsWith('|')) line = line.slice(1);
  if (line.endsWith('|') && !line.endsWith('\\|')) line = line.slice(0, -1);

  const cells: string[] = [];
  let current = '';
  let inMath = false;
  let inCode = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\' && i + 1 < line.length) {
      if (line[i + 1] === '|') {
        current += '|';
        i++;
        continue;
      }
      current += ch + line[i + 1];
      i++;
      continue;
    }
    if (ch === '`' && !inMath) {
      inCode = !inCode;
      current += ch;
      continue;
    }
    if (ch === '$' && !inCode) {
      inMath = !inMath;
      current += ch;
      continue;
    }
    if (ch === '|' && !inMath && !inCode) {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  if (cells.length === 0) return false;
  return cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseTableAlignments(line: string): Array<'left' | 'center' | 'right'> {
  return splitTableRow(line).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    return 'left';
  });
}

type MarkdownBlock =
  | { type: 'math'; expr: string }
  | { type: 'code'; lang: string; code: string }
  | { type: 'hr' }
  | { type: 'heading'; level: number; text: string }
  | { type: 'table'; headers: string[]; alignments: Array<'left' | 'center' | 'right'>; rows: string[][] }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'list'; items: Array<{ ordered: boolean; marker: string; indent: number; text: string }> }
  | { type: 'paragraph'; lines: string[] };

function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const normalized = content
    .replace(/\r\n/g, '\n')
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, inner) => `\n$$\n${inner.trim()}\n$$\n`);

  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```
    const fenceMatch = trimmed.match(/^```([\w-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // consume closing ```
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Display math block $$...$$ (single-line or multi-line)
    if (trimmed.startsWith('$$')) {
      if (trimmed.endsWith('$$') && trimmed.length > 4) {
        blocks.push({ type: 'math', expr: trimmed.slice(2, -2).trim() });
        i++;
        continue;
      }
      const mathLines: string[] = [];
      const afterOpen = trimmed.slice(2).trim();
      if (afterOpen) mathLines.push(afterOpen);
      i++;
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (cur.endsWith('$$')) {
          const beforeClose = cur.slice(0, -2).trim();
          if (beforeClose) mathLines.push(beforeClose);
          i++;
          break;
        }
        mathLines.push(lines[i]);
        i++;
      }
      blocks.push({ type: 'math', expr: mathLines.join('\n').trim() });
      continue;
    }

    // Horizontal rule --- / *** / ___
    if (/^(?:[-*_]\s*){3,}$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Headings # .. ####
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2].trim() });
      i++;
      continue;
    }

    // Markdown table: header row + separator row
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      const alignments = parseTableAlignments(lines[i + 1]);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length) {
        const rowTrimmed = lines[i].trim();
        if (!rowTrimmed || !rowTrimmed.includes('|')) break;
        if (isTableSeparatorLine(rowTrimmed)) {
          i++;
          continue;
        }
        rows.push(splitTableRow(rowTrimmed));
        i++;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      continue;
    }

    // Blockquote > ...
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Lists (unordered & ordered)
    const isListLine = (ln: string) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(ln);
    if (isListLine(raw)) {
      const items: Array<{ ordered: boolean; marker: string; indent: number; text: string }> = [];
      while (i < lines.length && isListLine(lines[i])) {
        const curRaw = lines[i];
        const leadingSpaces = curRaw.match(/^(\s*)/)?.[1].length ?? 0;
        const indent = Math.min(2, Math.floor(leadingSpaces / 2));
        const curTrim = curRaw.trim();
        const ord = curTrim.match(/^(\d+)[.)]\s+(.+)$/);
        if (ord) {
          items.push({ ordered: true, marker: `${ord[1]}.`, indent, text: ord[2] });
        } else {
          const bul = curTrim.match(/^[-*•]\s+(.+)$/);
          items.push({ ordered: false, marker: '•', indent, text: bul ? bul[1] : curTrim });
        }
        i++;
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    // Paragraph (collect consecutive plain lines until another block starts)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curRaw = lines[i];
      const curTrim = curRaw.trim();
      if (!curTrim) break;
      if (
        curTrim.startsWith('```') ||
        curTrim.startsWith('$$') ||
        /^(?:[-*_]\s*){3,}$/.test(curTrim) ||
        /^#{1,4}\s+/.test(curTrim) ||
        curTrim.startsWith('>') ||
        isListLine(curRaw) ||
        (curTrim.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paraLines });
    } else {
      i++;
    }
  }

  return blocks;
}

const ChatMarkdownMath: React.FC<{ content: string }> = React.memo(({ content }) => {
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);

  return (
    <div className="space-y-3 break-words text-[13.5px] leading-[1.65]">
      {blocks.map((block, bIdx) => {
        switch (block.type) {
          case 'math': {
            try {
              const html = katex.renderToString(block.expr, {
                displayMode: true,
                throwOnError: false,
                strict: false,
                trust: false,
              });
              return (
                <div
                  key={bIdx}
                  className="rounded-2xl border border-[#27272a] bg-[#141416] px-4 py-3 text-center text-[#fafafa] overflow-x-auto no-scrollbar"
                  dangerouslySetInnerHTML={{ __html: html }}
                />
              );
            } catch {
              return (
                <div
                  key={bIdx}
                  className="rounded-2xl border border-[#27272a] bg-[#141416] px-4 py-3 font-mono text-xs text-[#fafafa] overflow-x-auto"
                >
                  {block.expr}
                </div>
              );
            }
          }

          case 'code':
            return (
              <div
                key={bIdx}
                className="rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden"
              >
                {block.lang && (
                  <div className="px-3.5 py-1.5 border-b border-[#27272a] bg-[#18181b] text-[10.5px] font-mono uppercase tracking-wider text-[#a1a1aa]">
                    {block.lang}
                  </div>
                )}
                <pre className="p-3.5 overflow-x-auto admin-scroll font-mono text-[12px] leading-relaxed text-[#fafafa] m-0">
                  <code>{block.code}</code>
                </pre>
              </div>
            );

          case 'hr':
            return <hr key={bIdx} className="my-2 border-0 border-t border-[#27272a]" />;

          case 'heading': {
            const headingClasses =
              block.level === 1
                ? 'text-[16.5px] font-bold tracking-tight text-[#fafafa] pt-1.5'
                : block.level === 2
                ? 'text-[15px] font-bold tracking-tight text-[#fafafa] pt-2 pb-1 border-b border-[#27272a]'
                : block.level === 3
                ? 'text-[14px] font-semibold text-[#fafafa] pt-1.5'
                : 'text-[13.5px] font-semibold text-[#e4e4e7] pt-1';
            return (
              <p key={bIdx} className={headingClasses}>
                {renderInlineMarkdownAndMath(block.text, `h-${bIdx}`)}
              </p>
            );
          }

          case 'table': {
            const colCount = Math.max(
              block.headers.length,
              ...block.rows.map((r) => r.length)
            );
            const alignClass = (idx: number) =>
              block.alignments[idx] === 'center'
                ? 'text-center'
                : block.alignments[idx] === 'right'
                ? 'text-right'
                : 'text-left';

            return (
              <div
                key={bIdx}
                className="rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden"
              >
                <div className="overflow-x-auto admin-scroll">
                  <table className="w-full border-collapse text-[12.5px]">
                    <thead>
                      <tr className="bg-[#18181b] border-b border-[#27272a]">
                        {Array.from({ length: colCount }).map((_, cIdx) => (
                          <th
                            key={cIdx}
                            className={`px-3.5 py-2.5 font-semibold text-[#fafafa] whitespace-nowrap ${alignClass(cIdx)}`}
                          >
                            {renderInlineMarkdownAndMath(block.headers[cIdx] ?? '', `th-${bIdx}-${cIdx}`)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#27272a]">
                      {block.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-[#18181b]/50 transition-colors">
                          {Array.from({ length: colCount }).map((_, cIdx) => (
                            <td
                              key={cIdx}
                              className={`px-3.5 py-2.5 text-[#e4e4e7] align-top leading-relaxed ${alignClass(cIdx)}`}
                            >
                              {renderInlineMarkdownAndMath(row[cIdx] ?? '', `td-${bIdx}-${rIdx}-${cIdx}`)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }

          case 'blockquote':
            return (
              <blockquote
                key={bIdx}
                className="rounded-r-xl border-l-2 border-[#fafafa] bg-[#141416] px-3.5 py-2.5 text-[13px] text-[#e4e4e7] space-y-1 m-0"
              >
                {block.lines.map((ln, lIdx) =>
                  ln ? (
                    <p key={lIdx} className="leading-relaxed">
                      {renderInlineMarkdownAndMath(ln, `bq-${bIdx}-${lIdx}`)}
                    </p>
                  ) : null
                )}
              </blockquote>
            );

          case 'list':
            return (
              <div key={bIdx} className="space-y-1.5">
                {block.items.map((item, lIdx) => (
                  <div
                    key={lIdx}
                    className="flex items-start gap-2.5"
                    style={{ paddingLeft: `${item.indent * 16 + 2}px` }}
                  >
                    {item.ordered ? (
                      <span className="font-mono text-[11.5px] font-semibold text-[#a1a1aa] mt-[2px] min-w-[1.15rem] shrink-0">
                        {item.marker}
                      </span>
                    ) : (
                      <span
                        className={`mt-[9px] w-1.5 h-1.5 rounded-full shrink-0 ${
                          item.indent > 0 ? 'border border-[#71717a] bg-transparent' : 'bg-[#71717a]'
                        }`}
                      />
                    )}
                    <p className="flex-1 leading-[1.6]">
                      {renderInlineMarkdownAndMath(item.text, `li-${bIdx}-${lIdx}`)}
                    </p>
                  </div>
                ))}
              </div>
            );

          case 'paragraph':
            return (
              <div key={bIdx} className="space-y-1.5">
                {block.lines.map((ln, lIdx) => (
                  <p key={lIdx} className="leading-[1.65]">
                    {renderInlineMarkdownAndMath(ln, `p-${bIdx}-${lIdx}`)}
                  </p>
                ))}
              </div>
            );
        }
      })}
    </div>
  );
});

const PI_CHAT_BG_SYMBOLS: Array<{
  char: string;
  left: string;
  top: string;
  size: number;
  rot: number;
  dur: number;
  delay: number;
  opacity: number;
  alt?: boolean;
}> = [
  { char: 'π', left: '8%', top: '12%', size: 22, rot: -10, dur: 19, delay: 0, opacity: 0.085 },
  { char: '∑', left: '84%', top: '10%', size: 20, rot: 8, dur: 23, delay: -4, opacity: 0.08, alt: true },
  { char: '∫', left: '16%', top: '34%', size: 24, rot: 12, dur: 21, delay: -7, opacity: 0.07, alt: true },
  { char: '√', left: '78%', top: '28%', size: 19, rot: -8, dur: 17, delay: -2, opacity: 0.08 },
  { char: '∞', left: '46%', top: '16%', size: 18, rot: 5, dur: 25, delay: -11, opacity: 0.065, alt: true },
  { char: 'Δ', left: '9%', top: '58%', size: 18, rot: -6, dur: 20, delay: -5, opacity: 0.075 },
  { char: 'f(x)', left: '74%', top: '52%', size: 14, rot: 6, dur: 24, delay: -9, opacity: 0.07, alt: true },
  { char: '±', left: '28%', top: '72%', size: 20, rot: -12, dur: 18, delay: -3, opacity: 0.075 },
  { char: 'θ', left: '88%', top: '70%', size: 19, rot: 10, dur: 22, delay: -13, opacity: 0.08, alt: true },
  { char: '≈', left: '54%', top: '78%', size: 18, rot: -5, dur: 19, delay: -6, opacity: 0.065 },
  { char: 'x²', left: '18%', top: '86%', size: 15, rot: 9, dur: 23, delay: -15, opacity: 0.07, alt: true },
  { char: 'λ', left: '66%', top: '38%', size: 17, rot: -9, dur: 21, delay: -8, opacity: 0.06 },
  { char: '∂', left: '34%', top: '24%', size: 17, rot: 7, dur: 26, delay: -10, opacity: 0.06, alt: true },
  { char: 'α', left: '86%', top: '42%', size: 16, rot: -7, dur: 20, delay: -1, opacity: 0.07 },
];

export const PiChatView: React.FC<PiChatViewProps> = ({
  userId,
  profile,
  activeCourse,
  lessons,
  lessonProgress,
  tutorials = [],
  recentMistakes,
  theme,
  initialPrompt = null,
  inModal = false,
  explainMode = false,
  onOpenVideo,
  onShowToast,
  onSessionRevoked,
}) => {
  const { lang, t } = useI18n();
  const [sessions, setSessions] = useState<PiChatSession[]>([]);
  const [notebooks, setNotebooks] = useState<PiNotebook[]>([]);
  const [galleryImages, setGalleryImages] = useState<PiGalleryImage[]>([]);
  const [sidebarGalleryOpen, setSidebarGalleryOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<PiGalleryImage | null>(null);
  const [deletingImageId, setDeletingImageId] = useState<string | null>(null);
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [creatingNotebook, setCreatingNotebook] = useState(false);
  const [newNotebookTitle, setNewNotebookTitle] = useState('');
  const [notebookNotesDraft, setNotebookNotesDraft] = useState('');
  const [savingNotebookNotes, setSavingNotebookNotes] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarSearchOpen, setSidebarSearchOpen] = useState(false);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [openSessionMenuId, setOpenSessionMenuId] = useState<string | null>(null);
  const [renamingSessionId, setRenamingSessionId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [savingRename, setSavingRename] = useState(false);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);
  const [sidebarDragX, setSidebarDragX] = useState(0);
  const [isDraggingSidebar, setIsDraggingSidebar] = useState(false);
  const sidebarTouchRef = useRef<{ x: number; y: number; time: number; locked: 'x' | 'y' | null } | null>(null);
  const [messages, setMessages] = useState<PiChatMessage[]>([]);
  const [messageImages, setMessageImages] = useState<Record<string, string>>({});
  const [attachedImage, setAttachedImage] = useState<{
    base64: string;
    mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
    previewUrl: string;
  } | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [piMood, setPiMood] = useState<PiState>('default');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rateLimit, setRateLimit] = useState<PiRateLimitStatus>({
    used: 0,
    remaining: 30,
    limit: 30,
    resetAt: null,
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);
  const lastUserMsgRef = useRef<HTMLDivElement>(null);
  const initialScrolledRef = useRef(false);
  const pendingScrollToQuestionRef = useRef(false);
  const consumedInitialPromptRef = useRef<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const moodTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Smooth Gemini-style word/character reveal buffer refs
  const streamTargetRef = useRef('');
  const streamShownLenRef = useRef(0);
  const streamFinishedRef = useRef(false);
  const streamRafRef = useRef<number | null>(null);
  const streamDoneResolverRef = useRef<(() => void) | null>(null);

  const loaderColor = theme === 'light' ? '#18181b' : '#fafafa';

  const makeSessionTitle = (raw: string) => {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned) return t.piNewChat;
    return cleaned.length > 52 ? `${cleaned.slice(0, 52).trimEnd()}…` : cleaned;
  };

  const stopSmoothReveal = () => {
    if (streamRafRef.current !== null) {
      cancelAnimationFrame(streamRafRef.current);
      streamRafRef.current = null;
    }
    if (streamDoneResolverRef.current) {
      const resolve = streamDoneResolverRef.current;
      streamDoneResolverRef.current = null;
      resolve();
    }
  };

  const startSmoothRevealLoop = () => {
    if (streamRafRef.current !== null) return;

    const tick = () => {
      const target = streamTargetRef.current;
      const shown = streamShownLenRef.current;

      if (shown < target.length) {
        const backlog = target.length - shown;
        // Adaptive Gemini-like cadence: fluid word-by-word pacing that speeds up gently on long responses
        let step = 2;
        if (backlog > 360) step = Math.min(18, Math.ceil(backlog / 24));
        else if (backlog > 180) step = 8;
        else if (backlog > 80) step = 5;
        else if (backlog > 30) step = 3;

        let nextLen = Math.min(target.length, shown + step);
        // Snap lightly to word boundary if a space is right ahead (1-2 chars) for crisp Gemini word-flow
        if (nextLen < target.length) {
          const lookAhead = target.slice(nextLen, nextLen + 3);
          const spaceOffset = lookAhead.indexOf(' ');
          if (spaceOffset >= 0 && spaceOffset <= 2) {
            nextLen = Math.min(target.length, nextLen + spaceOffset + 1);
          }
        }

        streamShownLenRef.current = nextLen;
        setStreamingContent(target.slice(0, nextLen));
        streamRafRef.current = requestAnimationFrame(tick);
        return;
      }

      streamRafRef.current = null;
      if (streamFinishedRef.current && streamDoneResolverRef.current) {
        const resolve = streamDoneResolverRef.current;
        streamDoneResolverRef.current = null;
        resolve();
      }
    };

    streamRafRef.current = requestAnimationFrame(tick);
  };

  const scheduleMoodReset = (nextMood: PiState, durationMs = 2600) => {
    setPiMood(nextMood);
    if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
    moodTimerRef.current = window.setTimeout(() => {
      setPiMood('default');
    }, durationMs);
  };

  useEffect(() => {
    return () => {
      stopSmoothReveal();
      if (moodTimerRef.current) window.clearTimeout(moodTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    initialScrolledRef.current = false;
    setLoadingHistory(true);
    Promise.all([
      fetchPiChatSessions(userId),
      fetchPiNotebooks(userId),
      fetchPiChatImages(userId),
      fetchPiRateLimitStatus(),
    ])
      .then(async ([sessList, nbList, imgList, rl]) => {
        if (cancelled) return;
        setSessions(sessList);
        setNotebooks(nbList);
        setGalleryImages(imgList);
        setRateLimit(rl);

        // If opened from LessonModal with an automatic explain prompt, start a fresh session
        if (initialPrompt) {
          setActiveSessionId(null);
          setMessages([]);
          return;
        }

        if (sessList.length > 0) {
          const latest = sessList[0];
          setActiveSessionId(latest.id);
          const hist = await fetchPiChatHistory(userId, latest.id);
          if (!cancelled) setMessages(hist);
        } else {
          setActiveSessionId(null);
          const hist = await fetchPiChatHistory(userId);
          if (!cancelled) setMessages(hist);
        }
      })
      .catch(() => {
        // non-fatal on initial load
      })
      .finally(() => {
        if (!cancelled) setLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userId, initialPrompt]);

  // Reset initial scroll guard whenever active chat session changes
  useEffect(() => {
    initialScrolledRef.current = false;
    setShowScrollToBottom(false);
  }, [activeSessionId]);

  // Scroll to bottom once after history loads for the active session
  useEffect(() => {
    if (loadingHistory || initialScrolledRef.current || messages.length === 0) return;
    const el = scrollRef.current;
    if (!el) return;
    initialScrolledRef.current = true;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
      setShowScrollToBottom(false);
    });
  }, [loadingHistory, messages.length, activeSessionId]);

  const handleChatScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distFromBottom >= 400);
  };

  const scrollToChatBottom = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setShowScrollToBottom(false);
  };

  // When the user sends a new question, align their question near the top so the
  // answer grows downward without ever auto-scrolling to the bottom during streaming.
  useEffect(() => {
    if (!pendingScrollToQuestionRef.current) return;
    pendingScrollToQuestionRef.current = false;
    const container = scrollRef.current;
    if (!container) return;
    requestAnimationFrame(() => {
      const targetEl = lastUserMsgRef.current;
      if (targetEl) {
        const containerRect = container.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();
        const nextTop = container.scrollTop + (targetRect.top - containerRect.top) - 16;
        container.scrollTo({ top: Math.max(0, nextTop), behavior: 'smooth' });
      }
    });
  }, [messages]);

  const activeLesson = useMemo(
    () => lessons.find((l) => lessonProgress[l.id]?.status !== 'completed') || lessons[0] || null,
    [lessons, lessonProgress]
  );

  const latestMistake = recentMistakes[0] || null;
  const firstName = useMemo(
    () => (profile.full_name || '').trim().split(/\s+/)[0] || '',
    [profile.full_name]
  );

  const quickPrompts = useMemo(() => {
    const items: Array<{ label: string; sub: string; prompt: string }> = [];

    if (latestMistake) {
      items.push({
        label: t.piPromptLastMistake,
        sub: latestMistake.lesson_title || latestMistake.section_title || activeCourse?.title || '',
        prompt:
          lang === 'en'
            ? `Can you explain my latest mistake in "${latestMistake.lesson_title}" step by step so I don't make it again?`
            : lang === 'ru'
            ? `Объясни, пожалуйста, шаг за шагом мою последнюю ошибку в уроке «${latestMistake.lesson_title}», чтобы я её больше не делал.`
            : `Kannst du mir meinen letzten Fehler aus „${latestMistake.lesson_title}“ Schritt für Schritt erklären, damit ich ihn beim nächsten Mal sicher löse?`,
      });
    }

    const topicLabel = activeLesson?.title || activeCourse?.unit_title || activeCourse?.title || '';
    items.push({
      label: t.piPromptCurrentTopic,
      sub: topicLabel,
      prompt:
        lang === 'en'
          ? `Explain "${topicLabel || 'my current math topic'}" simply with a clear example.`
          : lang === 'ru'
          ? `Объясни просто и на понятном примере тему «${topicLabel || 'моя текущая тема по математике'}».`
          : `Erkläre mir mein aktuelles Thema „${topicLabel || 'im Kurs'}“ einfach anhand eines Beispiels.`,
    });

    items.push({
      label: t.piPromptPracticeTip,
      sub: `${profile.school_type} · ${profile.grade_level}`,
      prompt:
        lang === 'en'
          ? 'Based on my progress and mistakes, what math topic should I focus on next?'
          : lang === 'ru'
          ? 'Исходя из моего прогресса и ошибок, какую тему по математике мне лучше повторить следующей?'
          : 'Was sollte ich basierend auf meinem Lernstand und meinen bisherigen Fehlern als Nächstes in Mathe üben?',
    });

    items.push({
      label:
        lang === 'en'
          ? 'Give me a practice problem'
          : lang === 'ru'
          ? 'Дай задачу для практики'
          : 'Übungsaufgabe stellen',
      sub: topicLabel,
      prompt:
        lang === 'en'
          ? `Give me one short practice problem on "${topicLabel || 'my current math topic'}" and wait for my answer before revealing the solution.`
          : lang === 'ru'
          ? `Дай мне одну короткую задачу по теме «${topicLabel || 'моя текущая тема'}» и дождись моего ответа, прежде чем показывать решение.`
          : `Stell mir eine kurze Übungsaufgabe zu „${topicLabel || 'meinem aktuellen Thema'}“ und warte auf meine Antwort, bevor du die Lösung verrätst.`,
    });

    return items;
  }, [latestMistake, activeLesson, activeCourse, profile.school_type, profile.grade_level, lang, t]);

  const resizeTextarea = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(110, Math.max(24, el.scrollHeight))}px`;
  };

  const handleCopyText = async (id: string, content: string) => {
    playTapSound();
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handlePickImage = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressChatImageToBase64(file);
      setAttachedImage(compressed);
      playTapSound();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Bild konnte nicht geladen werden.');
    } finally {
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleSend = async (customText?: string) => {
    const rawText = (customText ?? input).trim();
    const pendingImg = customText ? null : attachedImage;
    if ((!rawText && !pendingImg) || sending) return;

    const text =
      rawText ||
      (lang === 'en'
        ? 'Please read the math problem in this image and explain it step by step.'
        : lang === 'ru'
        ? 'Прочитай задачу по математике на этом изображении и объясни её шаг за шагом.'
        : 'Bitte lies die Mathe-Aufgabe auf diesem Bild und erkläre sie mir Schritt für Schritt.');

    const isUnlimited = Boolean(profile.is_admin || profile.is_teacher || rateLimit.unlimited);
    if (!isUnlimited && rateLimit.remaining <= 0) {
      scheduleMoodReset('sad', 2400);
      setErrorMsg(t.piRateLimitBanner);
      return;
    }

    playTapSound();
    setErrorMsg(null);
    setSending(true);
    setStreamingContent('');
    setPiMood('thinking');

    // Reset smooth Gemini-style reveal buffer
    stopSmoothReveal();
    streamTargetRef.current = '';
    streamShownLenRef.current = 0;
    streamFinishedRef.current = false;

    const optimisticId = `temp-user-${Date.now()}`;
    const optimisticMsg: PiChatMessage = {
      id: optimisticId,
      role: 'user',
      content: text,
      created_at: new Date().toISOString(),
    };

    if (pendingImg) {
      setMessageImages((prev) => ({ ...prev, [optimisticId]: pendingImg.previewUrl }));
      setAttachedImage(null);
    }

    pendingScrollToQuestionRef.current = true;
    setMessages((prev) => [...prev, optimisticMsg]);
    if (!customText) {
      setInput('');
      if (textareaRef.current) {
        textareaRef.current.style.height = '24px';
      }
    }

    // Ensure a Supabase chat session exists for this conversation
    let sessionId = activeSessionId;
    const sessionTitle = makeSessionTitle(text);
    if (!sessionId) {
      try {
        const created = await createPiChatSession(userId, sessionTitle, selectedNotebookId);
        sessionId = created.id;
        setActiveSessionId(created.id);
        setSessions((prev) => [created, ...prev.filter((s) => s.id !== created.id)]);
      } catch {
        // Non-fatal: continue sending even if session table isn't ready yet
      }
    }

    // Upload attached image to Supabase Storage in parallel so it persists across chat reloads
    const uploadedImagePromise = pendingImg
      ? uploadPiChatImageToStorage(userId, pendingImg.base64, pendingImg.mimeType)
      : Promise.resolve<string | null>(null);

    try {
      const res = await sendPiChatMessage({
        message: text,
        language: lang,
        sessionId,
        imageBase64: pendingImg?.base64 ?? null,
        imageMimeType: pendingImg?.mimeType ?? null,
        onMeta: (meta) => {
          if (meta.offTopic) setPiMood('mad');
        },
        onDelta: (chunk) => {
          streamTargetRef.current += chunk;
          startSmoothRevealLoop();
        },
      });

      const persistedImageUrl = await uploadedImagePromise;
      const displayImageUrl = persistedImageUrl || pendingImg?.previewUrl || null;

      if (displayImageUrl && res.userMessage?.id) {
        setMessageImages((prev) => ({
          ...prev,
          [res.userMessage.id]: displayImageUrl,
        }));
        if (persistedImageUrl) {
          setGalleryImages((prev) => [
            {
              id: res.userMessage.id,
              session_id: sessionId,
              image_url: persistedImageUrl,
              content: res.userMessage.content || text,
              created_at: res.userMessage.created_at || new Date().toISOString(),
            },
            ...prev.filter((g) => g.id !== res.userMessage.id),
          ]);
        }
      }

      // Ensure full reply is in buffer (also handles non-stream JSON fallbacks smoothly!)
      const finalReply = res.assistantMessage?.content || res.reply || streamTargetRef.current;
      if (finalReply.length > streamTargetRef.current.length) {
        streamTargetRef.current = finalReply;
      }
      streamFinishedRef.current = true;

      // Wait until the smooth Gemini-style reveal catches up to the end of the response
      if (streamShownLenRef.current < streamTargetRef.current.length) {
        await new Promise<void>((resolve) => {
          streamDoneResolverRef.current = resolve;
          startSmoothRevealLoop();
        });
      }

      // Attach both persisted messages (and image_url) to the active Supabase session & bump timestamp
      if (sessionId) {
        void attachPiMessagesToSession(
          sessionId,
          [res.userMessage.id, res.assistantMessage.id],
          sessionTitle,
          persistedImageUrl
        );
        const nowIso = new Date().toISOString();
        setSessions((prev) => {
          const existing = prev.find((s) => s.id === sessionId);
          const updated: PiChatSession = existing
            ? { ...existing, updated_at: nowIso }
            : {
                id: sessionId!,
                user_id: userId,
                title: sessionTitle,
                created_at: nowIso,
                updated_at: nowIso,
              };
          return [updated, ...prev.filter((s) => s.id !== sessionId)];
        });
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        { ...res.userMessage, session_id: sessionId, image_url: displayImageUrl },
        { ...res.assistantMessage, session_id: sessionId },
      ]);
      setRateLimit(res.rateLimit);
      scheduleMoodReset(res.offTopic ? 'mad' : 'happy', 2600);
    } catch (err) {
      stopSmoothReveal();
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      if (!customText) setInput(text);

      if (err instanceof AccountRevokedError) {
        onSessionRevoked(err.message);
        return;
      }
      if (err instanceof PiRateLimitError) {
        setRateLimit(err.rateLimit);
        setErrorMsg(err.message);
        scheduleMoodReset('sad', 2800);
        return;
      }

      const msg = err instanceof Error ? err.message : 'Anfrage fehlgeschlagen.';
      setErrorMsg(msg);
      scheduleMoodReset('sad', 2400);
    } finally {
      stopSmoothReveal();
      setSending(false);
      setStreamingContent('');
    }
  };

  // Automatically send an initial prompt (e.g. from LessonModal "Explain with Pi")
  useEffect(() => {
    if (loadingHistory || !initialPrompt) return;
    if (consumedInitialPromptRef.current === initialPrompt) return;
    consumedInitialPromptRef.current = initialPrompt;
    void handleSend(initialPrompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingHistory, initialPrompt]);

  const handleStartNewChat = () => {
    if (sending) return;
    playTapSound();
    setSidebarOpen(false);
    setActiveSessionId(null);
    setMessages([]);
    setErrorMsg(null);
    scheduleMoodReset('default', 400);
    textareaRef.current?.focus();
  };

  const handleSelectSession = async (session: PiChatSession) => {
    if (sending) return;
    playTapSound();
    setSidebarOpen(false);
    if (session.id === activeSessionId) return;
    setActiveSessionId(session.id);
    setErrorMsg(null);
    setLoadingHistory(true);
    initialScrolledRef.current = false;
    try {
      const hist = await fetchPiChatHistory(userId, session.id);
      setMessages(hist);
    } catch {
      onShowToast(t.toastChatLoadFailed);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDeleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (sending || deletingSessionId) return;
    playTapSound();
    setDeletingSessionId(sessionId);
    try {
      await deletePiChatSession(userId, sessionId);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (activeSessionId === sessionId) {
        if (remaining.length > 0) {
          setActiveSessionId(remaining[0].id);
          const hist = await fetchPiChatHistory(userId, remaining[0].id);
          setMessages(hist);
        } else {
          setActiveSessionId(null);
          setMessages([]);
        }
      }
      onShowToast(t.piChatDeletedToast);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastChatDeleteFailed);
    } finally {
      setDeletingSessionId(null);
    }
  };

  const handleStartRenameSession = (e: React.MouseEvent, sess: PiChatSession) => {
    e.stopPropagation();
    playTapSound();
    setOpenSessionMenuId(null);
    setRenamingSessionId(sess.id);
    setRenameDraft(sess.title);
  };

  const handleCommitRename = async (sessionId: string) => {
    const trimmed = renameDraft.replace(/\s+/g, ' ').trim();
    const existing = sessions.find((s) => s.id === sessionId);
    if (!trimmed || (existing && existing.title === trimmed)) {
      setRenamingSessionId(null);
      return;
    }
    setSavingRename(true);
    try {
      const updated = await renamePiChatSession(userId, sessionId, trimmed);
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? updated : s)));
      setRenamingSessionId(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastChatRenameFailed);
    } finally {
      setSavingRename(false);
    }
  };

  const handleCreateNotebook = async () => {
    const title = newNotebookTitle.replace(/\s+/g, ' ').trim();
    if (!title) {
      setCreatingNotebook(false);
      return;
    }
    try {
      const created = await createPiNotebook(userId, title);
      setNotebooks((prev) => [created, ...prev]);
      setSelectedNotebookId(created.id);
      setNotebookNotesDraft(created.notes || '');
      setNewNotebookTitle('');
      setCreatingNotebook(false);
      playTapSound();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastNotebookError);
    }
  };

  const handleSaveNotebookNotes = async () => {
    if (!selectedNotebookId) return;
    const nb = notebooks.find((n) => n.id === selectedNotebookId);
    if (!nb || nb.notes === notebookNotesDraft) return;
    setSavingNotebookNotes(true);
    try {
      const updated = await updatePiNotebook(userId, selectedNotebookId, {
        notes: notebookNotesDraft,
      });
      setNotebooks((prev) => prev.map((n) => (n.id === selectedNotebookId ? updated : n)));
    } catch {
      // non-fatal
    } finally {
      setSavingNotebookNotes(false);
    }
  };

  const handleDeleteNotebook = async (e: React.MouseEvent, nbId: string) => {
    e.stopPropagation();
    playTapSound();
    try {
      await deletePiNotebook(userId, nbId);
      setNotebooks((prev) => prev.filter((n) => n.id !== nbId));
      setSessions((prev) =>
        prev.map((s) => (s.notebook_id === nbId ? { ...s, notebook_id: null } : s))
      );
      if (selectedNotebookId === nbId) {
        setSelectedNotebookId(null);
        setNotebookNotesDraft('');
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastNotebookError);
    }
  };

  const handleAssignNotebook = async (
    e: React.MouseEvent,
    sessionId: string,
    notebookId: string | null
  ) => {
    e.stopPropagation();
    playTapSound();
    setOpenSessionMenuId(null);
    try {
      const updated = await assignPiSessionNotebook(userId, sessionId, notebookId);
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? updated : s)));
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    }
  };

  const handleDeleteGalleryImage = async (
    e: React.MouseEvent,
    img: PiGalleryImage
  ) => {
    e.stopPropagation();
    if (deletingImageId) return;
    playTapSound();
    setDeletingImageId(img.id);
    try {
      await deletePiChatImage(userId, img.id, img.image_url);
      setGalleryImages((prev) => prev.filter((g) => g.id !== img.id));
      setMessages((prev) =>
        prev.map((m) => (m.id === img.id ? { ...m, image_url: null } : m))
      );
      setMessageImages((prev) => {
        if (!prev[img.id]) return prev;
        const next = { ...prev };
        delete next[img.id];
        return next;
      });
      if (lightboxImage?.id === img.id) setLightboxImage(null);
      onShowToast(
        lang === 'en' ? 'Image deleted' : lang === 'ru' ? 'Изображение удалено' : 'Bild gelöscht'
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setDeletingImageId(null);
    }
  };

  const handleOpenImageChat = async (img: PiGalleryImage) => {
    setLightboxImage(null);
    setSidebarGalleryOpen(false);
    if (img.session_id) {
      const targetSession = sessions.find((s) => s.id === img.session_id);
      if (targetSession) {
        await handleSelectSession(targetSession);
        return;
      }
    }
    setSidebarOpen(false);
  };

  const handleSidebarTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!sidebarOpen || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('input, textarea')) return;
    const touch = e.touches[0];
    sidebarTouchRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
      locked: null,
    };
  };

  const handleSidebarTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const start = sidebarTouchRef.current;
    if (!start || !sidebarOpen || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (!start.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.locked = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
    }
    if (start.locked !== 'x') return;
    if (dx < 0) {
      setIsDraggingSidebar(true);
      setSidebarDragX(Math.max(-300, dx));
    } else {
      setSidebarDragX(0);
    }
  };

  const handleSidebarTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const start = sidebarTouchRef.current;
    sidebarTouchRef.current = null;
    setIsDraggingSidebar(false);
    if (!start || start.locked !== 'x') {
      setSidebarDragX(0);
      return;
    }
    const end = e.changedTouches[0];
    const dx = end.clientX - start.x;
    const dt = Math.max(1, Date.now() - start.time);
    const velocity = Math.abs(dx) / dt;
    if (dx <= -56 || (dx <= -26 && velocity >= 0.35)) {
      playTapSound();
      setOpenSessionMenuId(null);
      setRenamingSessionId(null);
      setSidebarOpen(false);
    }
    setSidebarDragX(0);
  };

  const handleSidebarTouchCancel = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    sidebarTouchRef.current = null;
    setIsDraggingSidebar(false);
    setSidebarDragX(0);
  };

  const handleRegenerateLast = () => {
    if (sending) return;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        void handleSend(messages[i].content);
        break;
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const isUnlimited = Boolean(profile.is_admin || profile.is_teacher || rateLimit.unlimited);
  const isLimitReached = !isUnlimited && rateLimit.remaining <= 0;
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId]
  );
  const selectedNotebook = useMemo(
    () => notebooks.find((n) => n.id === selectedNotebookId) || null,
    [notebooks, selectedNotebookId]
  );
  const filteredSessions = useMemo(() => {
    const q = sidebarQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (selectedNotebookId && s.notebook_id !== selectedNotebookId) return false;
      if (q && !s.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [sessions, sidebarQuery, selectedNotebookId]);

  const allLabel = lang === 'en' ? 'All' : lang === 'ru' ? 'Все' : 'Alle';
  const imagesLabel = lang === 'en' ? 'Images' : lang === 'ru' ? 'Изображения' : 'Bilder';
  const imagesEmptyLabel =
    lang === 'en'
      ? 'No uploaded images yet.'
      : lang === 'ru'
      ? 'Загруженных изображений пока нет.'
      : 'Noch keine hochgeladenen Bilder.';
  const openChatLabel =
    lang === 'en' ? 'Open chat' : lang === 'ru' ? 'Открыть чат' : 'Zum Chat';
  const deleteImgLabel =
    lang === 'en' ? 'Delete image' : lang === 'ru' ? 'Удалить фото' : 'Bild löschen';
  const notebooksLabel = lang === 'en' ? 'Notebooks' : lang === 'ru' ? 'Тетради' : 'Notebooks';
  const newNotebookLabel =
    lang === 'en' ? 'New notebook' : lang === 'ru' ? 'Новая тетрадь' : 'Neues Notebook';
  const notebookNamePlaceholder =
    lang === 'en' ? 'Notebook name...' : lang === 'ru' ? 'Название тетради...' : 'Notebook-Name...';
  const notebookNotesPlaceholder =
    lang === 'en'
      ? 'Save formulas, rules, or exam notes here...'
      : lang === 'ru'
      ? 'Записывай сюда формулы и заметки к экзамену...'
      : 'Formeln, Merksätze oder Klausur-Notizen speichern...';
  const renameLabel = lang === 'en' ? 'Rename' : lang === 'ru' ? 'Переименовать' : 'Umbenennen';
  const searchPlaceholder =
    lang === 'en' ? 'Filter chats...' : lang === 'ru' ? 'Поиск чатов...' : 'Chats filtern...';

  return (
    <div className="animate-view-enter relative flex-1 flex flex-col min-h-0 overflow-hidden w-full">
      {/* Ambient Floating Math Symbols Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 z-0 overflow-hidden"
      >
        {PI_CHAT_BG_SYMBOLS.map((sym, idx) => (
          <span
            key={idx}
            style={
              {
                left: sym.left,
                top: sym.top,
                fontSize: `${sym.size}px`,
                opacity: sym.opacity,
                '--pi-rot': `${sym.rot}deg`,
                '--pi-dur': `${sym.dur}s`,
                '--pi-delay': `${sym.delay}s`,
              } as React.CSSProperties
            }
            className={`absolute font-mono font-medium text-[#fafafa] ${
              sym.alt ? 'pi-bg-float-b' : 'pi-bg-float-a'
            }`}
          >
            {sym.char}
          </span>
        ))}
      </div>

      {/* Minimal Gemini-style Top Bar */}
      {!explainMode && (
      <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 pt-2.5 pb-2 bg-[#09090b]/85 backdrop-blur-md relative z-20">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setOpenSessionMenuId(null);
            setSidebarOpen((v) => !v);
          }}
          aria-label={t.piHistoryTitle}
          title={t.piHistoryTitle}
          className="w-9 h-9 rounded-full hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="4" x2="20" y1="6" y2="6" />
            <line x1="4" x2="20" y1="12" y2="12" />
            <line x1="4" x2="20" y1="18" y2="18" />
          </svg>
        </button>

        <span className="text-[13px] font-semibold text-[#e4e4e7] truncate flex-1 text-center">
          {activeSession?.title || t.piTitle}
        </span>

        <button
          type="button"
          disabled={sending}
          onClick={handleStartNewChat}
          aria-label={t.piNewChat}
          title={t.piNewChat}
          className="w-9 h-9 rounded-full hover:bg-[#18181b] text-[#a1a1aa] hover:text-[#fafafa] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
          </svg>
        </button>
      </div>
      )}

      {/* Sidebar Drawer (fullscreen on mobile/iPad, compact 320px side drawer on PC) */}
      <div
        onTouchStart={handleSidebarTouchStart}
        onTouchMove={handleSidebarTouchMove}
        onTouchEnd={handleSidebarTouchEnd}
        onTouchCancel={handleSidebarTouchCancel}
        onClick={() => {
          setOpenSessionMenuId(null);
          setRenamingSessionId(null);
          setSidebarOpen(false);
        }}
        className={`absolute inset-0 z-40 transition-opacity duration-250 lg:bg-black/50 lg:backdrop-blur-[2px] ${
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <aside
          onClick={(e) => {
            e.stopPropagation();
            if (openSessionMenuId) setOpenSessionMenuId(null);
          }}
          style={
            sidebarOpen && sidebarDragX !== 0
              ? {
                  transform: `translate3d(${sidebarDragX}px, 0, 0)`,
                  transition: isDraggingSidebar
                    ? 'none'
                    : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                }
              : undefined
          }
          className={`absolute inset-y-0 left-0 w-full lg:w-[320px] lg:border-r lg:border-[#27272a] lg:shadow-2xl bg-[#09090b] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } ${inModal ? 'pb-4' : 'pb-[100px] lg:pb-4'}`}
        >
          {/* Gemini Mobile Top Bar: Brand left, Search + Close circle buttons right */}
          <div className="shrink-0 flex items-center justify-between px-4 pt-3.5 pb-2.5">
            <span className="text-[20px] font-semibold tracking-tight text-[#fafafa]">
              {t.piTitle}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playTapSound();
                  setSidebarSearchOpen((v) => {
                    if (v) setSidebarQuery('');
                    return !v;
                  });
                }}
                aria-label={searchPlaceholder}
                className={`w-9 h-9 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  sidebarSearchOpen
                    ? 'border-[#3f3f46] bg-[#27272a] text-[#fafafa]'
                    : 'border-[#27272a] bg-[#18181b] text-[#e4e4e7] hover:bg-[#27272a]'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setOpenSessionMenuId(null);
                  setRenamingSessionId(null);
                  setSidebarOpen(false);
                }}
                aria-label="Schließen"
                className="w-9 h-9 rounded-full border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] text-[#e4e4e7] hover:text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
          </div>

          {sidebarSearchOpen && (
            <div className="shrink-0 px-4 pb-2.5" onClick={(e) => e.stopPropagation()}>
              <input
                type="text"
                value={sidebarQuery}
                onChange={(e) => setSidebarQuery(e.target.value)}
                placeholder={searchPlaceholder}
                autoFocus
                className="w-full rounded-full border border-[#27272a] bg-[#141416] px-4 py-2 text-[13px] text-[#fafafa] placeholder:text-[#71717a] outline-none focus:border-[#3f3f46]"
              />
            </div>
          )}

          {/* Single scrollable body matching Gemini mobile fullscreen drawer */}
          {sidebarGalleryOpen ? (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="shrink-0 flex items-center justify-between px-4 pb-3 border-b border-[#27272a]">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setSidebarGalleryOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                  {imagesLabel}
                </button>
                <span className="text-[11.5px] font-mono text-[#71717a]">
                  {galleryImages.length}
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-4">
                {galleryImages.length === 0 ? (
                  <p className="py-12 text-center text-[12.5px] text-[#71717a]">
                    {imagesEmptyLabel}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {galleryImages.map((img) => (
                      <div
                        key={img.id}
                        onClick={() => {
                          playTapSound();
                          setLightboxImage(img);
                        }}
                        role="button"
                        tabIndex={0}
                        className="group relative aspect-square rounded-2xl overflow-hidden border border-[#27272a] bg-[#141416] cursor-pointer"
                      >
                        <img
                          src={img.image_url}
                          alt={img.content || 'Chat-Bild'}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <button
                          type="button"
                          disabled={deletingImageId === img.id}
                          onClick={(e) => void handleDeleteGalleryImage(e, img)}
                          aria-label={deleteImgLabel}
                          title={deleteImgLabel}
                          className="keep-dark-btn absolute top-2 right-2 w-7 h-7 rounded-full bg-[#09090b]/80 hover:bg-[#dc2626] text-[#fafafa] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-3 pb-4">
            {/* Full-width "New chat" pill */}
            <button
              type="button"
              disabled={sending}
              onClick={handleStartNewChat}
              className="w-full rounded-full bg-[#18181b] hover:bg-[#1e1e22] px-4 py-2.5 text-[13.5px] font-medium text-[#fafafa] flex items-center gap-3 transition-colors disabled:opacity-45 cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-[#e4e4e7] shrink-0"
              >
                <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
              </svg>
              <span>{t.piNewChat}</span>
            </button>

            {/* Gemini-style "Images" gallery shortcut row */}
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setSidebarGalleryOpen(true);
                void fetchPiChatImages(userId).then(setGalleryImages);
              }}
              className="mt-1.5 w-full rounded-full hover:bg-[#18181b] px-4 py-2.5 text-[13.5px] font-medium text-[#e4e4e7] hover:text-[#fafafa] flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-[#a1a1aa] shrink-0"
                >
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                </svg>
                <span>{imagesLabel}</span>
              </span>
              {galleryImages.length > 0 && (
                <span className="text-[11.5px] font-mono text-[#71717a]">
                  {galleryImages.length}
                </span>
              )}
            </button>

            {/* Notebooks Section */}
            <div className="pt-5 pb-1">
              <p className="px-2.5 pb-1.5 text-[12px] font-medium text-[#71717a]">
                {notebooksLabel}
              </p>

              <div className="space-y-0.5">
                {notebooks.map((nb) => {
                  const isSel = selectedNotebookId === nb.id;
                  const nbCount = sessions.filter((s) => s.notebook_id === nb.id).length;
                  return (
                    <div
                      key={nb.id}
                      onClick={() => {
                        playTapSound();
                        if (isSel) {
                          setSelectedNotebookId(null);
                          setNotebookNotesDraft('');
                        } else {
                          setSelectedNotebookId(nb.id);
                          setNotebookNotesDraft(nb.notes || '');
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      className={`group flex items-center gap-2.5 rounded-full px-3 py-1.5 transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-[#27272a]/85 text-[#fafafa]'
                          : 'text-[#e4e4e7] hover:bg-[#18181b]'
                      }`}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="15"
                        height="15"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.9"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-[#a1a1aa] shrink-0"
                      >
                        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />
                      </svg>
                      <span className="flex-1 min-w-0 truncate text-[13px] font-medium">
                        {nb.title}
                      </span>
                      {nbCount > 0 && (
                        <span className="text-[11px] text-[#71717a] shrink-0">{nbCount}</span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => void handleDeleteNotebook(e, nb.id)}
                        aria-label={t.piDeleteChat}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#71717a] hover:text-[#dc2626] hover:bg-[#dc2626]/10 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0 cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="12"
                          height="12"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M18 6 6 18" />
                          <path d="m6 6 12 12" />
                        </svg>
                      </button>
                    </div>
                  );
                })}

                {creatingNotebook ? (
                  <div
                    className="flex items-center gap-1.5 px-2 py-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={newNotebookTitle}
                      onChange={(e) => setNewNotebookTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleCreateNotebook();
                        } else if (e.key === 'Escape') {
                          setCreatingNotebook(false);
                          setNewNotebookTitle('');
                        }
                      }}
                      placeholder={notebookNamePlaceholder}
                      maxLength={64}
                      autoFocus
                      className="flex-1 min-w-0 rounded-full border border-[#3f3f46] bg-[#141416] px-3 py-1.5 text-[12.5px] text-[#fafafa] placeholder:text-[#71717a] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCreateNotebook()}
                      className="keep-dark-btn w-7 h-7 rounded-full bg-[#fafafa] text-[#18181b] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setCreatingNotebook(true);
                    }}
                    className="w-full rounded-full hover:bg-[#18181b] px-3 py-2 text-[13px] font-medium text-[#e4e4e7] hover:text-[#fafafa] flex items-center gap-3 transition-colors cursor-pointer"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-[#a1a1aa] shrink-0"
                    >
                      <path d="M5 12h14" />
                      <path d="M12 5v14" />
                    </svg>
                    <span>{newNotebookLabel}</span>
                  </button>
                )}
              </div>

              {/* Active Notebook Scratch Notes (auto-saved to Supabase) */}
              {selectedNotebook && (
                <div
                  className="mt-2.5 mx-1 rounded-2xl border border-[#27272a] bg-[#141416] p-3 space-y-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#a1a1aa] truncate">
                      {selectedNotebook.title}
                    </span>
                    {savingNotebookNotes && (
                      <span className="text-[10px] text-[#71717a]">…</span>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={notebookNotesDraft}
                    onChange={(e) => setNotebookNotesDraft(e.target.value)}
                    onBlur={() => void handleSaveNotebookNotes()}
                    placeholder={notebookNotesPlaceholder}
                    className="w-full bg-transparent text-[12.5px] text-[#e4e4e7] placeholder:text-[#71717a] resize-none outline-none leading-relaxed select-text"
                  />
                </div>
              )}
            </div>

            {/* "All" / Active Notebook Header + Filter icon */}
            <div className="flex items-center justify-between px-2.5 pt-4 pb-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[12px] font-medium text-[#71717a] truncate">
                  {selectedNotebook ? selectedNotebook.title : allLabel}
                </span>
                {selectedNotebook && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedNotebookId(null);
                      setNotebookNotesDraft('');
                    }}
                    className="rounded-full bg-[#18181b] hover:bg-[#27272a] px-2 py-0.5 text-[10.5px] text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
                  >
                    {allLabel}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playTapSound();
                  setSidebarSearchOpen((v) => {
                    if (v) setSidebarQuery('');
                    return !v;
                  });
                }}
                aria-label={searchPlaceholder}
                title={searchPlaceholder}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  sidebarSearchOpen
                    ? 'bg-[#27272a] text-[#fafafa]'
                    : 'text-[#a1a1aa] hover:bg-[#18181b] hover:text-[#fafafa]'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
              </button>
            </div>

            {/* Compact single-line Gemini chat pills */}
            <div className="space-y-0.5">
              {filteredSessions.length === 0 ? (
                <p className="px-3 py-5 text-center text-[12px] text-[#71717a]">
                  {t.piHistoryEmpty}
                </p>
              ) : (
                filteredSessions.map((sess) => {
                  const isActive = sess.id === activeSessionId;
                  const isMenuOpen = openSessionMenuId === sess.id;
                  const isRenaming = renamingSessionId === sess.id;
                  return (
                    <div
                      key={sess.id}
                      onClick={() => {
                        if (isRenaming) return;
                        setOpenSessionMenuId(null);
                        void handleSelectSession(sess);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (isRenaming) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setOpenSessionMenuId(null);
                          void handleSelectSession(sess);
                        }
                      }}
                      className={`group relative flex items-center gap-1 rounded-full pl-3 pr-1 py-1 transition-colors cursor-pointer ${
                        isActive || isRenaming
                          ? 'bg-[#27272a]/85 text-[#fafafa]'
                          : 'text-[#e4e4e7] hover:bg-[#18181b]'
                      }`}
                    >
                      {isRenaming ? (
                        <div
                          className="flex items-center gap-1 flex-1 min-w-0 pr-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={renameDraft}
                            disabled={savingRename}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleCommitRename(sess.id);
                              } else if (e.key === 'Escape') {
                                setRenamingSessionId(null);
                              }
                            }}
                            onBlur={() => void handleCommitRename(sess.id)}
                            maxLength={64}
                            autoFocus
                            className="flex-1 min-w-0 bg-[#09090b] border border-[#3f3f46] rounded-full px-2.5 py-0.5 text-[12.5px] text-[#fafafa] outline-none"
                          />
                          <button
                            type="button"
                            disabled={savingRename}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => void handleCommitRename(sess.id)}
                            aria-label={t.setSave}
                            className="w-6 h-6 rounded-full bg-[#fafafa] text-[#18181b] keep-dark-btn flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          </button>
                        </div>
                      ) : (
                        <>
                          <span
                            className={`flex-1 min-w-0 truncate text-[12.5px] leading-snug ${
                              isActive ? 'font-medium text-[#fafafa]' : 'font-normal text-[#e4e4e7]'
                            }`}
                          >
                            {sess.title}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              playTapSound();
                              setOpenSessionMenuId((cur) => (cur === sess.id ? null : sess.id));
                            }}
                            aria-label="Optionen"
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#27272a] transition-opacity shrink-0 cursor-pointer ${
                              isActive || isMenuOpen
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                            }`}
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <circle cx="12" cy="5" r="1" />
                              <circle cx="12" cy="12" r="1" />
                              <circle cx="12" cy="19" r="1" />
                            </svg>
                          </button>
                        </>
                      )}

                      {isMenuOpen && !isRenaming && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="animate-accordion-open absolute right-2 top-full mt-1 z-50 min-w-[172px] rounded-2xl border border-[#27272a] bg-[#18181b]/95 backdrop-blur-xl p-1.5 shadow-2xl space-y-0.5"
                        >
                          <button
                            type="button"
                            onClick={(e) => handleStartRenameSession(e, sess)}
                            className="w-full rounded-xl px-2.5 py-2 text-left text-[12.5px] font-medium text-[#e4e4e7] hover:text-[#fafafa] hover:bg-[#27272a]/80 flex items-center gap-2.5 transition-colors cursor-pointer"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="text-[#a1a1aa] shrink-0"
                            >
                              <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                              <path d="m15 5 4 4" />
                            </svg>
                            <span>{renameLabel}</span>
                          </button>

                          {notebooks.length > 0 && (
                            <>
                              <div className="h-px bg-[#27272a]/80 mx-1.5 my-0.5" />
                              {notebooks.slice(0, 4).map((nb) => {
                                const assigned = sess.notebook_id === nb.id;
                                return (
                                  <button
                                    key={nb.id}
                                    type="button"
                                    onClick={(e) =>
                                      void handleAssignNotebook(e, sess.id, assigned ? null : nb.id)
                                    }
                                    className="w-full rounded-xl px-2.5 py-1.5 text-left text-[12px] text-[#a1a1aa] hover:text-[#fafafa] hover:bg-[#27272a]/80 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                                  >
                                    <span className="truncate">{nb.title}</span>
                                    {assigned && (
                                      <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        width="12"
                                        height="12"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.4"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="text-[#fafafa] shrink-0"
                                      >
                                        <polyline points="20 6 9 17 4 12" />
                                      </svg>
                                    )}
                                  </button>
                                );
                              })}
                            </>
                          )}

                          <div className="h-px bg-[#27272a]/80 mx-1.5 my-0.5" />

                          <button
                            type="button"
                            disabled={deletingSessionId === sess.id}
                            onClick={(e) => {
                              setOpenSessionMenuId(null);
                              void handleDeleteSession(e, sess.id);
                            }}
                            className="w-full rounded-xl px-2.5 py-2 text-left text-[12.5px] font-medium text-[#dc2626] hover:bg-[#dc2626]/12 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className="shrink-0"
                            >
                              <path d="M3 6h18" />
                              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                              <line x1="10" x2="10" y1="11" y2="17" />
                              <line x1="14" x2="14" y1="11" y2="17" />
                            </svg>
                            <span>{t.piDeleteChat}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
          )}
        </aside>

        {/* Fullscreen Image Lightbox Preview */}
        {lightboxImage && (
          <div
            onClick={() => setLightboxImage(null)}
            className="absolute inset-0 z-50 bg-[#09090b]/92 backdrop-blur-md flex flex-col items-center justify-center p-5 gap-4"
          >
            <img
              src={lightboxImage.image_url}
              alt={lightboxImage.content || 'Chat-Bild'}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[62vh] rounded-2xl border border-[#27272a] object-contain shadow-2xl"
            />
            {lightboxImage.content && (
              <p
                onClick={(e) => e.stopPropagation()}
                className="max-w-[340px] text-center text-[12px] text-[#a1a1aa] line-clamp-2"
              >
                {lightboxImage.content}
              </p>
            )}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-2.5"
            >
              {lightboxImage.session_id && (
                <button
                  type="button"
                  onClick={() => void handleOpenImageChat(lightboxImage)}
                  className="keep-dark-btn rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
                >
                  {openChatLabel}
                </button>
              )}
              <button
                type="button"
                disabled={deletingImageId === lightboxImage.id}
                onClick={(e) => void handleDeleteGalleryImage(e, lightboxImage)}
                className="rounded-full border border-[#dc2626]/40 bg-[#dc2626]/15 hover:bg-[#dc2626]/25 text-[#dc2626] px-4 py-2 text-[12.5px] font-semibold cursor-pointer"
              >
                {deleteImgLabel}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Scrollable Editorial Chat Transcript */}
      {(() => {
        const hasFollowUpUserMsg = messages.some((m, i) => i > 0 && m.role === 'user');
        const isSingleCenteredExplain = explainMode && !hasFollowUpUserMsg;
        const assistantMessages = messages.filter((m) => m.role === 'assistant');
        const singleExplainMsg = isSingleCenteredExplain ? assistantMessages[0] : undefined;

        if (isSingleCenteredExplain) {
          const isWaitingExplain =
            loadingHistory ||
            messages.length === 0 ||
            (sending && !streamingContent && !singleExplainMsg);

          const singleRawContent = singleExplainMsg
            ? singleExplainMsg.content.replace(/\[\[VIDEO:[^\]]+\]\]/g, '').trim()
            : streamingContent;
          const prevUserContent = messages[0]?.role === 'user' ? messages[0].content : '';
          const suggestedVideos =
            singleExplainMsg && !singleExplainMsg.off_topic && onOpenVideo && tutorials.length > 0
              ? findMatchingTutorials(prevUserContent, singleExplainMsg.content, tutorials, lessons)
              : [];
          const videoSuggestionLabel =
            lang === 'en'
              ? 'Recommended video'
              : lang === 'ru'
              ? 'Подходящее видео'
              : 'Passendes Lernvideo';
          const isCopied = singleExplainMsg ? copiedId === singleExplainMsg.id : false;

          return (
            <div
              ref={scrollRef}
              className="relative z-10 flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 py-5 flex flex-col"
            >
              {isWaitingExplain ? (
                <div className="my-auto py-8 flex items-center justify-center">
                  <PiThinkingLoader theme={theme} variant="full" label={t.piThinking} />
                </div>
              ) : (
                <div className="my-auto w-full max-w-[540px] mx-auto rounded-3xl border border-[#27272a] bg-[#141416] px-5 py-5 shadow-xl space-y-3 animate-accordion-open">
                  <div className="flex items-center gap-2.5">
                    <PiMascot
                      state={sending ? 'thinking' : 'happy'}
                      theme="currentColor"
                      size={34}
                      className="text-[#fafafa] shrink-0"
                    />
                    <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                      {t.piExplainHeading}
                    </p>
                  </div>

                  <div className="w-full text-[13.5px] text-[#e4e4e7] select-text">
                    <ChatMarkdownMath content={singleRawContent} />
                    {sending && !singleExplainMsg && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-1.5 h-3.5 mt-1 rounded-full bg-[#fafafa]/75 animate-pulse align-middle"
                      />
                    )}
                  </div>

                  {suggestedVideos.length > 0 && onOpenVideo && (
                    <div className="pt-1 space-y-2">
                      {suggestedVideos.map((vid) => (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() => {
                            playTapSound();
                            onOpenVideo(vid);
                          }}
                          className="w-full rounded-2xl border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] hover:border-[#3f3f46] p-2.5 flex items-center gap-3 text-left transition-all active:scale-[0.99] cursor-pointer group"
                        >
                          <div className="relative w-[84px] aspect-video rounded-xl overflow-hidden border border-[#27272a] bg-[#141416] math-grid shrink-0 flex items-center justify-center">
                            {vid.thumbnail_url ? (
                              <img
                                src={vid.thumbnail_url}
                                alt={vid.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-mono text-[10px] text-[#71717a] px-1 truncate">
                                {vid.category}
                              </span>
                            )}
                            <span className="keep-dark-btn absolute inset-0 m-auto w-7 h-7 rounded-full bg-[#fafafa]/90 text-[#18181b] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="11"
                                height="11"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="translate-x-[1px]"
                              >
                                <polygon points="6 3 20 12 6 21 6 3" />
                              </svg>
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                              {videoSuggestionLabel}
                            </p>
                            <p className="text-[13px] font-semibold text-[#fafafa] truncate mt-0.5">
                              {vid.title}
                            </p>
                            <p className="text-[11px] text-[#71717a] truncate mt-0.5">
                              {vid.category} · {vid.duration}
                            </p>
                          </div>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-[#71717a] group-hover:text-[#fafafa] shrink-0 mr-1 transition-colors"
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      ))}
                    </div>
                  )}

                  {singleExplainMsg && !sending && (
                    <div className="pt-1 flex items-center gap-1.5 text-[#71717a]">
                      <button
                        type="button"
                        onClick={() => void handleCopyText(singleExplainMsg.id, singleExplainMsg.content)}
                        aria-label="Kopieren"
                        className="p-1 rounded-md hover:text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-[#fafafa]"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                          </svg>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleRegenerateLast}
                        aria-label="Neu generieren"
                        className="p-1 rounded-md hover:text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                          <path d="M3 3v5h5" />
                          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                          <path d="M16 16h5v5" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        }

        return (
          <div
            ref={scrollRef}
            onScroll={handleChatScroll}
            className="relative z-10 flex-1 min-h-0 overflow-y-auto no-scrollbar overscroll-y-contain px-5 pt-4 pb-4"
          >
            <div className="max-w-[720px] mx-auto w-full min-h-full flex flex-col space-y-5">
            {loadingHistory ? (
              <div className="h-full flex flex-col items-center justify-center py-10">
                <PiThinkingLoader theme={theme} variant="full" />
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-6 space-y-4">
                <div className="flex items-center justify-center">
                  <PiMascot state={piMood} theme={theme} size={88} />
                </div>

                <div className="space-y-1.5 max-w-[300px]">
                  <h2 className="text-[19px] font-bold tracking-tight text-[#fafafa]">
                    {firstName ? `${t.piWelcomeTitle.replace('!', '')}, ${firstName}!` : t.piWelcomeTitle}
                  </h2>
                  <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">{t.piWelcomeSub}</p>
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const isCopied = copiedId === msg.id;

                  if (explainMode && isUser && idx === 0) {
                    return null;
                  }

                  if (isUser) {
                const isLastUserMsg =
                  idx === messages.length - 1 ||
                  (idx === messages.length - 2 && messages[messages.length - 1]?.role === 'assistant');
                return (
                  <div
                    key={msg.id}
                    ref={isLastUserMsg ? lastUserMsgRef : undefined}
                    className="flex flex-col items-end"
                  >
                    {(msg.image_url || messageImages[msg.id]) && (
                      <div className="mb-1.5 max-w-[200px] rounded-2xl overflow-hidden border border-[#27272a] bg-[#141416]">
                        <img
                          src={msg.image_url || messageImages[msg.id]}
                          alt="Hochgeladene Aufgabe"
                          className="w-full h-auto max-h-[180px] object-cover block"
                        />
                      </div>
                    )}
                    <div className="max-w-[85%] rounded-[20px] border border-[#27272a] bg-[#1e1e22] text-[#fafafa] px-4 py-2.5 text-[13.5px] leading-relaxed select-text whitespace-pre-wrap break-words">
                      {msg.content}
                    </div>
                    <div className="mt-1.5 pr-1 flex items-center gap-2 text-[#71717a]">
                      <button
                        type="button"
                        onClick={() => void handleCopyText(msg.id, msg.content)}
                        aria-label="Kopieren"
                        className="p-1 rounded-md hover:text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                      >
                        {isCopied ? (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-[#fafafa]"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>
                );
              }

              const isLatestAssistant = idx === messages.length - 1;
              const prevUserContent =
                idx > 0 && messages[idx - 1]?.role === 'user' ? messages[idx - 1].content : '';
              const cleanedContent = msg.content.replace(/\[\[VIDEO:[^\]]+\]\]/g, '').trim();
              const suggestedVideos =
                !msg.off_topic && onOpenVideo && tutorials.length > 0
                  ? findMatchingTutorials(prevUserContent, msg.content, tutorials, lessons)
                  : [];
              const videoSuggestionLabel =
                lang === 'en'
                  ? 'Recommended video'
                  : lang === 'ru'
                  ? 'Подходящее видео'
                  : 'Passendes Lernvideo';

              return (
                <div key={msg.id} className="flex flex-col items-start">
                  <div className="w-full text-[13.5px] text-[#e4e4e7] select-text">
                    <ChatMarkdownMath content={cleanedContent} />
                  </div>

                  {suggestedVideos.length > 0 && onOpenVideo && (
                    <div className="mt-3 w-full space-y-2">
                      {suggestedVideos.map((vid) => (
                        <button
                          key={vid.id}
                          type="button"
                          onClick={() => {
                            playTapSound();
                            onOpenVideo(vid);
                          }}
                          className="w-full rounded-2xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] hover:border-[#3f3f46] p-2.5 flex items-center gap-3 text-left transition-all active:scale-[0.99] cursor-pointer group"
                        >
                          <div className="relative w-[84px] aspect-video rounded-xl overflow-hidden border border-[#27272a] bg-[#0e0e10] math-grid shrink-0 flex items-center justify-center">
                            {vid.thumbnail_url ? (
                              <img
                                src={vid.thumbnail_url}
                                alt={vid.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-mono text-[10px] text-[#71717a] px-1 truncate">
                                {vid.category}
                              </span>
                            )}
                            <span className="keep-dark-btn absolute inset-0 m-auto w-7 h-7 rounded-full bg-[#fafafa]/90 text-[#18181b] flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="11"
                                height="11"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="translate-x-[1px]"
                              >
                                <polygon points="6 3 20 12 6 21 6 3" />
                              </svg>
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
                              {videoSuggestionLabel}
                            </p>
                            <p className="text-[13px] font-semibold text-[#fafafa] truncate mt-0.5">
                              {vid.title}
                            </p>
                            <p className="text-[11px] text-[#71717a] truncate mt-0.5">
                              {vid.category} · {vid.duration}
                            </p>
                          </div>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-[#71717a] group-hover:text-[#fafafa] shrink-0 mr-1 transition-colors"
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 flex items-center gap-1.5 text-[#71717a]">
                    <button
                      type="button"
                      onClick={() => void handleCopyText(msg.id, msg.content)}
                      aria-label="Kopieren"
                      className="p-1 rounded-md hover:text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="text-[#fafafa]"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                        </svg>
                      )}
                    </button>
                    {isLatestAssistant && !sending && (
                      <button
                        type="button"
                        onClick={handleRegenerateLast}
                        aria-label="Neu generieren"
                        className="p-1 rounded-md hover:text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                          <path d="M3 3v5h5" />
                          <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                          <path d="M16 16h5v5" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex flex-col items-start min-h-[55%] animate-accordion-open">
                {streamingContent ? (
                  <div className="w-full text-[13.5px] text-[#e4e4e7] select-text">
                    <ChatMarkdownMath content={streamingContent} />
                    <span
                      aria-hidden="true"
                      className="inline-block w-1.5 h-3.5 mt-1 rounded-full bg-[#fafafa]/75 animate-pulse align-middle"
                    />
                  </div>
                ) : (
                  <PiThinkingLoader theme={theme} variant="inline" label={t.piThinking} />
                )}
              </div>
            )}
              </>
            )}
            </div>
          </div>
        );
      })()}

      {/* Two-row Rounded Composer Card anchored above the floating BottomNav */}
      <div
        className={`shrink-0 px-4 pt-2 ${
          inModal ? 'pb-4' : 'pb-[108px] lg:pb-5'
        } bg-[#09090b] relative z-[25]`}
      >
        <div className="max-w-[720px] mx-auto w-full">
        {/* Scroll-to-Bottom Button (appears only when scrolled >= 400px up from bottom) */}
        {showScrollToBottom && messages.length > 0 && !explainMode && (
          <button
            type="button"
            onClick={() => {
              playTapSound();
              scrollToChatBottom();
            }}
            aria-label={lang === 'en' ? 'Scroll to bottom' : 'Nach unten scrollen'}
            title={lang === 'en' ? 'Scroll to bottom' : 'Nach unten scrollen'}
            className="animate-modal-enter absolute -top-11 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full border border-[#3f3f46] bg-[#141416]/95 hover:bg-[#18181b] backdrop-blur-md text-[#fafafa] shadow-xl flex items-center justify-center transition-colors cursor-pointer z-30"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 5v14" />
              <path d="m19 12-7 7-7-7" />
            </svg>
          </button>
        )}
        {errorMsg && (
          <div className="mb-2 rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/10 px-3 py-2 text-[11.5px] text-[#dc2626]">
            {errorMsg}
          </div>
        )}

        {/* Horizontal scrollable pill suggestions directly above composer */}
        {!explainMode && !loadingHistory && !sending && quickPrompts.length > 0 && (
          <div
            className="relative mb-2.5"
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pr-8">
              {quickPrompts.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={sending || isLimitReached}
                  onClick={() => void handleSend(item.prompt)}
                  className="rounded-full border border-[#27272a] bg-[#09090b] hover:bg-[#141416] hover:border-[#3f3f46] px-3.5 py-1.5 text-[12px] font-medium text-[#fafafa] whitespace-nowrap shrink-0 transition-colors active:scale-[0.98] disabled:opacity-45 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="suggestions-fade-right pointer-events-none absolute inset-y-0 right-0 w-10" />
          </div>
        )}

        <div className="rounded-[22px] border border-[#27272a] focus-within:border-[#3f3f46] bg-[#141416] px-4 pt-3 pb-2.5 transition-colors">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handlePickImage(e.target.files?.[0])}
            className="hidden"
          />

          {attachedImage && (
            <div className="mb-2.5 flex items-center gap-2">
              <div className="relative w-14 h-14 rounded-xl overflow-hidden border border-[#3f3f46] bg-[#09090b] shrink-0">
                <img
                  src={attachedImage.previewUrl}
                  alt="Vorschau"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  aria-label="Bild entfernen"
                  className="keep-dark-btn absolute top-1 right-1 w-5 h-5 rounded-full bg-[#09090b]/85 text-[#fafafa] flex items-center justify-center cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="11"
                    height="11"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>
              <span className="text-[11.5px] text-[#a1a1aa]">
                {lang === 'en'
                  ? 'Photo attached · tap send'
                  : lang === 'ru'
                  ? 'Фото прикреплено · отправь'
                  : 'Bild angehängt · jetzt senden'}
              </span>
            </div>
          )}

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            disabled={sending || isLimitReached}
            onChange={(e) => {
              setInput(e.target.value);
              resizeTextarea(e.target);
            }}
            onKeyDown={handleKeyDown}
            placeholder={isLimitReached ? t.piRateLimitBanner : t.piInputPlaceholder}
            maxLength={2000}
            className="w-full bg-transparent text-[14px] text-[#fafafa] placeholder:text-[#71717a] resize-none outline-none leading-snug max-h-[110px] no-scrollbar select-text"
          />

          <div className="mt-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={sending}
                onClick={handleStartNewChat}
                title={t.piNewChat}
                aria-label={t.piNewChat}
                className="w-8 h-8 rounded-full border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-[#fafafa] disabled:opacity-40 flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 12h14" />
                  <path d="M12 5v14" />
                </svg>
              </button>

              <button
                type="button"
                disabled={sending || isLimitReached}
                onClick={() => imageInputRef.current?.click()}
                title={
                  lang === 'en'
                    ? 'Upload math photo'
                    : lang === 'ru'
                    ? 'Загрузить фото задачи'
                    : 'Aufgabe fotografieren / Bild hochladen'
                }
                aria-label="Bild hochladen"
                className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer ${
                  attachedImage
                    ? 'border-[#fafafa] bg-[#27272a] text-[#fafafa]'
                    : 'border-[#27272a] bg-[#18181b] hover:bg-[#27272a] text-[#a1a1aa] hover:text-[#fafafa]'
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                </svg>
              </button>
            </div>

            <button
              type="button"
              disabled={sending || isLimitReached || (!input.trim() && !attachedImage)}
              onClick={() => void handleSend()}
              aria-label={t.piSendAria}
              className="keep-dark-btn w-8 h-8 rounded-full bg-[#fafafa] hover:bg-[#e4e4e7] text-[#09090b] disabled:opacity-35 flex items-center justify-center shrink-0 transition-all active:scale-95 cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12 7-7 7 7" />
                <path d="M12 19V5" />
              </svg>
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
