import type React from 'react';
import { useState } from 'react';
import type { QuestionOption } from '../../engine/types';
import { IconArrowDown, IconArrowUp } from './Icons';
import { SafeRichText } from './SafeRichText';

interface OrderListProps {
  items: QuestionOption[];
  sequence: string[];
  onChange: (nextSequence: string[]) => void;
  locked?: boolean;
}

export const OrderList: React.FC<OrderListProps> = ({
  items,
  sequence,
  onChange,
  locked = false,
}) => {
  const [grabbedId, setGrabbedId] = useState<string | null>(null);
  const [liveMsg, setLiveMsg] = useState('');

  const itemMap = new Map(items.map((i) => [i.id, i]));

  const moveItem = (index: number, delta: -1 | 1) => {
    if (locked) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= sequence.length) return;
    const copy = [...sequence];
    const current = copy[index];
    const swap = copy[targetIdx];
    if (current === undefined || swap === undefined) return;
    copy[index] = swap;
    copy[targetIdx] = current;
    onChange(copy);
    const label = itemMap.get(current)?.text ?? current;
    setLiveMsg(`Moved "${label}" to position ${targetIdx + 1} of ${sequence.length}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div className="sr-only" aria-live="polite">
        {liveMsg}
      </div>
      <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--bq-ink-soft)' }}>
        Use buttons or focus an item’s position badge and press Space + Arrow Up/Down to reorder.
      </p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: '0.5rem' }}>
        {sequence.map((id, idx) => {
          const item = itemMap.get(id);
          if (!item) return null;
          const isGrabbed = grabbedId === id;

          return (
            <li
              key={id}
              className="bq-panel-ink"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                padding: '0.65rem 0.9rem',
                borderColor: isGrabbed ? 'var(--bq-energy)' : undefined,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <button
                  type="button"
                  disabled={locked}
                  aria-pressed={isGrabbed}
                  aria-label={`Position ${idx + 1}: ${item.text}${isGrabbed ? ', picked up' : ''}`}
                  className="bq-choice-key"
                  style={{ cursor: locked ? 'default' : 'grab', background: 'transparent', color: 'inherit' }}
                  onClick={() => {
                    if (locked) return;
                    if (isGrabbed) {
                      setGrabbedId(null);
                      setLiveMsg(`Dropped "${item.text}" at position ${idx + 1}`);
                    } else {
                      setGrabbedId(id);
                      setLiveMsg(`Picked up "${item.text}" at position ${idx + 1}`);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (locked) return;
                    if (isGrabbed && e.key === 'ArrowUp') {
                      e.preventDefault();
                      moveItem(idx, -1);
                    } else if (isGrabbed && e.key === 'ArrowDown') {
                      e.preventDefault();
                      moveItem(idx, 1);
                    }
                  }}
                >
                  {idx + 1}
                </button>
                <SafeRichText text={item.text} />
              </div>
              {!locked ? (
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="bq-btn bq-btn-secondary"
                    style={{ minWidth: 38, minHeight: 38, padding: '0.3rem' }}
                    disabled={idx === 0}
                    aria-label={`Move ${item.text} up`}
                    onClick={() => moveItem(idx, -1)}
                  >
                    <IconArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    className="bq-btn bq-btn-secondary"
                    style={{ minWidth: 38, minHeight: 38, padding: '0.3rem' }}
                    disabled={idx === sequence.length - 1}
                    aria-label={`Move ${item.text} down`}
                    onClick={() => moveItem(idx, 1)}
                  >
                    <IconArrowDown size={16} />
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
