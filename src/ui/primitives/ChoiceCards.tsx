import type React from 'react';
import { useEffect } from 'react';
import type { QuestionOption } from '../../engine/types';
import { SafeRichText } from './SafeRichText';

interface ChoiceCardsProps {
  options: QuestionOption[];
  multi: boolean;
  selectedIds: string[];
  onChange: (nextSelected: string[]) => void;
  locked?: boolean;
  correctIds?: string[];
}

export const ChoiceCards: React.FC<ChoiceCardsProps> = ({
  options,
  multi,
  selectedIds,
  onChange,
  locked = false,
  correctIds,
}) => {
  const toggleOption = (id: string) => {
    if (locked) return;
    if (multi) {
      if (selectedIds.includes(id)) {
        onChange(selectedIds.filter((x) => x !== id));
      } else {
        onChange([...selectedIds, id]);
      }
    } else {
      onChange([id]);
    }
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (locked) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const num = Number.parseInt(e.key, 10);
      if (num >= 1 && num <= options.length) {
        const opt = options[num - 1];
        if (opt) {
          e.preventDefault();
          if (multi) {
            onChange(
              selectedIds.includes(opt.id)
                ? selectedIds.filter((x) => x !== opt.id)
                : [...selectedIds, opt.id],
            );
          } else {
            onChange([opt.id]);
          }
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [locked, multi, onChange, options, selectedIds]);

  const hasSelection = selectedIds.length > 0;

  return (
    <div
      className="bq-choices-grid"
      role={multi ? 'group' : 'radiogroup'}
      aria-label={multi ? 'Select all matching options' : 'Select one option'}
    >
      {options.map((opt, idx) => {
        const isSelected = selectedIds.includes(opt.id);
        const isCorrect = locked && correctIds?.includes(opt.id);
        const isWrongChosen = locked && isSelected && correctIds && !correctIds.includes(opt.id);
        const isDimmed = !locked && hasSelection && !isSelected && !multi;

        const cls = [
          'bq-choice-card',
          isSelected ? 'is-selected' : '',
          isDimmed ? 'is-dimmed' : '',
          isCorrect ? 'is-correct' : '',
          isWrongChosen ? 'is-incorrect' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <button
            key={opt.id}
            type="button"
            disabled={locked}
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={isSelected}
            className={cls}
            onClick={() => toggleOption(opt.id)}
          >
            <span className="bq-choice-key">{idx + 1}</span>
            <span>
              <strong className="bq-mono" style={{ marginRight: '0.4rem' }}>
                {opt.id}.
              </strong>
              <SafeRichText text={opt.text} />
            </span>
          </button>
        );
      })}
    </div>
  );
};
