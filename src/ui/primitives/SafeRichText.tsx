import type React from 'react';

const MAX_TEXT_LENGTH = 2000;
const MAX_NESTING_DEPTH = 4;

interface SafeRichTextProps {
  text: string;
  className?: string;
}

const SINGLE_ARG_TOKENS = new Set([
  'code',
  'b',
  'i',
  'sqrt',
  'vec',
  'bar',
  'hat',
  'ce',
  'mat',
  'det',
  'img',
]);

const TWO_ARG_TOKENS = new Set(['frac', 'root', 'lim']);
const THREE_ARG_TOKENS = new Set(['int', 'sum']);

function readBraceGroup(src: string, startIndex: number): { content: string; nextIndex: number } | null {
  if (src[startIndex] !== '{') return null;
  let depth = 0;
  for (let i = startIndex; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        return {
          content: src.slice(startIndex + 1, i),
          nextIndex: i + 1,
        };
      }
    }
  }
  return null;
}

function renderMathToken(content: string, depth: number, key: string): React.ReactNode {
  return <mrow key={key}>{parseNodes(content, depth + 1, true)}</mrow>;
}

function formatChemicalText(raw: string): string {
  return raw
    .replaceAll('<=>', ' ⇌ ')
    .replaceAll('->', ' → ')
    .replace(/([A-Za-z)])(\d+)/g, (_, base: string, num: string) => {
      const subMap: Record<string, string> = {
        '0': '₀',
        '1': '₁',
        '2': '₂',
        '3': '₃',
        '4': '₄',
        '5': '₅',
        '6': '₆',
        '7': '₇',
        '8': '₈',
        '9': '₉',
      };
      return base + [...num].map((d) => subMap[d] ?? d).join('');
    });
}

function renderMatrixTable(raw: string, isDet: boolean, depth: number, key: string): React.ReactNode {
  const rows = raw.split(';').map((r) => r.split(',').map((c) => c.trim()));
  const table = (
    <mtable>
      {rows.map((cells, rIdx) => (
        <mtr key={`${key}-r${rIdx}`}>
          {cells.map((cell, cIdx) => (
            <mtd key={`${key}-c${cIdx}`}>{parseNodes(cell, depth + 1, true)}</mtd>
          ))}
        </mtr>
      ))}
    </mtable>
  );
  return (
    <math key={key}>
      <mrow>
        <mo>{isDet ? '|' : '['}</mo>
        {table}
        <mo>{isDet ? '|' : ']'}</mo>
      </mrow>
    </math>
  );
}

function parseNodes(src: string, depth: number, insideMath = false): React.ReactNode[] {
  if (depth > MAX_NESTING_DEPTH) {
    return [src];
  }
  const nodes: React.ReactNode[] = [];
  let textBuffer = '';
  let idx = 0;
  let seq = 0;

  const flushBuffer = () => {
    if (textBuffer.length > 0) {
      if (insideMath) {
        nodes.push(<mtext key={`t-${depth}-${seq++}`}>{textBuffer}</mtext>);
      } else {
        nodes.push(textBuffer);
      }
      textBuffer = '';
    }
  };

  while (idx < src.length) {
    // Handle ^{...} and _{...}
    if ((src[idx] === '^' || src[idx] === '_') && src[idx + 1] === '{') {
      const grp = readBraceGroup(src, idx + 1);
      if (grp) {
        flushBuffer();
        const isSup = src[idx] === '^';
        if (isSup) {
          nodes.push(<sup key={`sup-${depth}-${seq++}`}>{parseNodes(grp.content, depth + 1)}</sup>);
        } else {
          nodes.push(<sub key={`sub-${depth}-${seq++}`}>{parseNodes(grp.content, depth + 1)}</sub>);
        }
        idx = grp.nextIndex;
        continue;
      }
    }

    // Match named tokens like frac{a}{b}, int{0}{pi}{f}, code{...}
    const rest = src.slice(idx);
    const tokenMatch = /^([a-z]+)\{/.exec(rest);
    if (tokenMatch) {
      const name = tokenMatch[1] ?? '';
      const arg1Start = idx + name.length;

      if (THREE_ARG_TOKENS.has(name)) {
        const g1 = readBraceGroup(src, arg1Start);
        const g2 = g1 ? readBraceGroup(src, g1.nextIndex) : null;
        const g3 = g2 ? readBraceGroup(src, g2.nextIndex) : null;
        if (g1 && g2 && g3) {
          flushBuffer();
          const op = name === 'int' ? '∫' : '∑';
          const mathEl = (
            <math key={`m3-${depth}-${seq++}`}>
              <mrow>
                <munderover>
                  <mo>{op}</mo>
                  {renderMathToken(g1.content, depth, `l-${seq}`)}
                  {renderMathToken(g2.content, depth, `u-${seq}`)}
                </munderover>
                {renderMathToken(g3.content, depth, `b-${seq}`)}
              </mrow>
            </math>
          );
          nodes.push(mathEl);
          idx = g3.nextIndex;
          continue;
        }
      } else if (TWO_ARG_TOKENS.has(name)) {
        const g1 = readBraceGroup(src, arg1Start);
        const g2 = g1 ? readBraceGroup(src, g1.nextIndex) : null;
        if (g1 && g2) {
          flushBuffer();
          if (name === 'frac') {
            nodes.push(
              <math key={`frac-${depth}-${seq++}`}>
                <mfrac>
                  {renderMathToken(g1.content, depth, `fn-${seq}`)}
                  {renderMathToken(g2.content, depth, `fd-${seq}`)}
                </mfrac>
              </math>,
            );
          } else if (name === 'root') {
            nodes.push(
              <math key={`root-${depth}-${seq++}`}>
                <mroot>
                  {renderMathToken(g2.content, depth, `rb-${seq}`)}
                  {renderMathToken(g1.content, depth, `rn-${seq}`)}
                </mroot>
              </math>,
            );
          } else if (name === 'lim') {
            nodes.push(
              <math key={`lim-${depth}-${seq++}`}>
                <mrow>
                  <munder>
                    <mo>lim</mo>
                    {renderMathToken(g1.content, depth, `lc-${seq}`)}
                  </munder>
                  {renderMathToken(g2.content, depth, `lb-${seq}`)}
                </mrow>
              </math>,
            );
          }
          idx = g2.nextIndex;
          continue;
        }
      } else if (SINGLE_ARG_TOKENS.has(name)) {
        const g1 = readBraceGroup(src, arg1Start);
        if (g1) {
          flushBuffer();
          const k = `s-${depth}-${seq++}`;
          if (name === 'code') {
            nodes.push(
              <code key={k} className="bq-mono" style={{ padding: '0.1em 0.35em', background: 'rgba(128,128,160,0.16)', borderRadius: 4 }}>
                {g1.content}
              </code>,
            );
          } else if (name === 'b') {
            nodes.push(<strong key={k}>{parseNodes(g1.content, depth + 1)}</strong>);
          } else if (name === 'i') {
            nodes.push(<em key={k}>{parseNodes(g1.content, depth + 1)}</em>);
          } else if (name === 'ce') {
            nodes.push(
              <span key={k} className="bq-chem-eq">
                {formatChemicalText(g1.content)}
              </span>,
            );
          } else if (name === 'sqrt') {
            nodes.push(
              <math key={k}>
                <msqrt>{renderMathToken(g1.content, depth, `${k}-in`)}</msqrt>
              </math>,
            );
          } else if (name === 'vec' || name === 'bar' || name === 'hat') {
            const accent = name === 'vec' ? '→' : name === 'bar' ? '¯' : '^';
            nodes.push(
              <math key={k}>
                <mover accent="true">
                  {renderMathToken(g1.content, depth, `${k}-in`)}
                  <mo>{accent}</mo>
                </mover>
              </math>,
            );
          } else if (name === 'mat' || name === 'det') {
            nodes.push(renderMatrixTable(g1.content, name === 'det', depth, k));
          } else if (name === 'img') {
            nodes.push(
              <span key={k} className="bq-mono" style={{ fontSize: '0.85em', opacity: 0.8 }}>
                [Asset: {g1.content}]
              </span>,
            );
          }
          idx = g1.nextIndex;
          continue;
        }
      }
    }

    textBuffer += src[idx];
    idx++;
  }

  flushBuffer();
  return nodes;
}

/**
 * PRD §5.5 Safe rich-text & native MathML renderer.
 * Never produces HTML strings; converts safe tokens directly into React / MathML elements.
 */
export const SafeRichText: React.FC<SafeRichTextProps> = ({ text, className }) => {
  const safeText = text.length > MAX_TEXT_LENGTH ? text.slice(0, MAX_TEXT_LENGTH) : text;
  return <span className={className}>{parseNodes(safeText, 0)}</span>;
};
