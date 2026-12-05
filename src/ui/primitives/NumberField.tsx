import type React from 'react';
import { useId, useState } from 'react';
import { IconCheck, IconWarn } from './Icons';
import type { FieldSubmissionState } from './Field';

interface NumberFieldProps {
  label: string;
  value: string;
  unit?: string;
  allowDecimal?: boolean;
  allowNegative?: boolean;
  onChange: (next: string) => void;
  onSubmit?: () => void;
  submissionState?: FieldSubmissionState;
  correctAnswerDisplay?: string | undefined;
  disabled?: boolean;
  showKeypad?: boolean;
}

export const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  unit = '',
  allowDecimal = true,
  allowNegative = true,
  onChange,
  onSubmit,
  submissionState = 'idle',
  correctAnswerDisplay,
  disabled = false,
  showKeypad = true,
}) => {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [nudgeError, setNudgeError] = useState<string | null>(null);
  const locked = submissionState !== 'idle';

  const applyCandidate = (raw: string) => {
    if (raw.length > 12) {
      setNudgeError('Max 12 characters');
      return;
    }
    const regex = allowDecimal
      ? allowNegative
        ? /^-?\d*(\.\d*)?$/
        : /^\d*(\.\d*)?$/
      : allowNegative
        ? /^-?\d*$/
        : /^\d*$/;
    if (!regex.test(raw)) {
      setNudgeError(allowDecimal ? 'Numbers only' : 'Whole numbers only');
      return;
    }
    setNudgeError(null);
    onChange(raw);
  };

  const handleKeypad = (key: string) => {
    if (locked || disabled) return;
    if (key === '⌫') {
      applyCandidate(value.slice(0, -1));
      return;
    }
    if (key === 'OK') {
      onSubmit?.();
      return;
    }
    if (key === '±') {
      if (!allowNegative) return;
      applyCandidate(value.startsWith('-') ? value.slice(1) : `-${value}`);
      return;
    }
    applyCandidate(value + key);
  };

  const boxClasses = [
    'bq-field-box',
    focused && !locked ? 'is-focused' : '',
    disabled ? 'is-disabled' : '',
    locked ? 'is-locked' : '',
    submissionState === 'correct' ? 'is-correct' : '',
    submissionState === 'incorrect' ? 'is-incorrect' : '',
    nudgeError ? 'bq-nudge' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="bq-field-wrap">
      <label htmlFor={id} className="bq-field-label">
        {label} {unit ? <span className="bq-mono">({unit})</span> : null}
      </label>
      <div className={boxClasses}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <input
            id={id}
            type="text"
            inputMode={allowDecimal ? 'decimal' : 'numeric'}
            value={value}
            disabled={disabled || locked}
            aria-invalid={Boolean(nudgeError)}
            aria-describedby={`${id}-msg`}
            className="bq-field-input is-mono"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => applyCandidate(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && onSubmit && !locked && !disabled) {
                e.preventDefault();
                onSubmit();
              }
            }}
          />
          {unit ? (
            <span className="bq-mono" style={{ color: 'var(--bq-ink-soft)' }}>
              {unit}
            </span>
          ) : null}
        </div>
        <svg className="bq-underline-svg" viewBox="0 0 400 4" preserveAspectRatio="none" aria-hidden="true">
          <path d="M 0 2 Q 100 1, 200 2.5 T 400 2" className="bq-underline-base" />
          <path d="M 0 2 Q 100 1, 200 2.5 T 400 2" className="bq-underline-active" />
        </svg>
      </div>

      <div id={`${id}-msg`} className="bq-field-status" aria-live="polite">
        {nudgeError ? (
          <span className="bq-status-warn">
            <IconWarn size={16} /> {nudgeError}
          </span>
        ) : null}
        {submissionState === 'correct' ? (
          <span className="bq-status-correct">
            <IconCheck size={16} /> Accepted
          </span>
        ) : null}
        {submissionState === 'incorrect' ? (
          <span className="bq-status-warn">
            <IconWarn size={16} /> Answer: {correctAnswerDisplay}
          </span>
        ) : null}
      </div>

      {showKeypad && !locked ? (
        <div className="bq-keypad" role="group" aria-label="Numeric keypad">
          {['7', '8', '9', '⌫', '4', '5', '6', allowNegative ? '±' : '0', '1', '2', '3', allowDecimal ? '.' : 'OK'].map(
            (k, idx) => (
              <button
                key={`${k}-${idx}`}
                type="button"
                className="bq-keypad-btn"
                onClick={() => handleKeypad(k)}
              >
                {k}
              </button>
            ),
          )}
          {allowDecimal ? (
            <button type="button" className="bq-keypad-btn" onClick={() => handleKeypad('0')}>
              0
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
