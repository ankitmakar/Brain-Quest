import type React from 'react';
import { useState } from 'react';
import type { QuestionOption } from '../../engine/types';
import { SafeRichText } from './SafeRichText';

interface MatchPairsProps {
  left: QuestionOption[];
  right: QuestionOption[];
  pairs: Record<string, string>;
  onChange: (nextPairs: Record<string, string>) => void;
  locked?: boolean;
}

export const MatchPairs: React.FC<MatchPairsProps> = ({
  left,
  right,
  pairs,
  onChange,
  locked = false,
}) => {
  const [activeLeft, setActiveLeft] = useState<string | null>(left[0]?.id ?? null);
  const rightMap = new Map(right.map((r) => [r.id, r]));

  const assignPair = (rightId: string) => {
    if (locked || !activeLeft) return;
    const next = { ...pairs, [activeLeft]: rightId };
    onChange(next);
    const curIdx = left.findIndex((l) => l.id === activeLeft);
    const nextUnpaired = left.find((l, i) => i > curIdx && !next[l.id]) ?? left.find((l) => !next[l.id]);
    if (nextUnpaired) setActiveLeft(nextUnpaired.id);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div className="bq-field-label">Select Item</div>
        {left.map((l) => {
          const matchedRight = pairs[l.id] ? rightMap.get(pairs[l.id] ?? '') : undefined;
          const isActive = activeLeft === l.id && !locked;
          return (
            <button
              key={l.id}
              type="button"
              disabled={locked}
              className={`bq-choice-card ${isActive ? 'is-selected' : ''}`}
              onClick={() => setActiveLeft(l.id)}
            >
              <div>
                <div>
                  <SafeRichText text={l.text} />
                </div>
                {matchedRight ? (
                  <div style={{ fontSize: '0.82rem', color: 'var(--bq-gold)', marginTop: '0.2rem' }}>
                    → <SafeRichText text={matchedRight.text} />
                  </div>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <div className="bq-field-label">Connect Match</div>
        {right.map((r) => {
          const isUsed = Object.values(pairs).includes(r.id);
          return (
            <button
              key={r.id}
              type="button"
              disabled={locked || !activeLeft}
              className={`bq-choice-card ${isUsed ? 'is-dimmed' : ''}`}
              onClick={() => assignPair(r.id)}
            >
              <SafeRichText text={r.text} />
            </button>
          );
        })}
      </div>
    </div>
  );
};
