import type React from 'react';
import { useId, useState } from 'react';
import { IconCheck, IconWarn } from './Icons';

export type FieldSubmissionState = 'idle' | 'correct' | 'incorrect';

interface FieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  onSubmit?: () => void;
  submissionState?: FieldSubmissionState;
  correctAnswerDisplay?: string | undefined;
  helperError?: string | undefined;
  disabled?: boolean;
  mono?: boolean;
  maxLength?: number;
  onSeeHow?: () => void;
}

export const Field: React.FC<FieldProps> = ({
  label,
  value,
  onChange,
  onSubmit,
  submissionState = 'idle',
  correctAnswerDisplay,
  helperError,
  disabled = false,
  mono = false,
  maxLength = 120,
  onSeeHow,
}) => {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [tickKey, setTickKey] = useState(0);

  const locked = submissionState !== 'idle';
  const boxClasses = [
    'bq-field-box',
    focused && !locked ? 'is-focused' : '',
    disabled ? 'is-disabled' : '',
    locked ? 'is-locked' : '',
    submissionState === 'correct' ? 'is-correct' : '',
    submissionState === 'incorrect' ? 'is-incorrect' : '',
    helperError ? 'bq-nudge' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="bq-field-wrap">
      <label htmlFor={id} className="bq-field-label">
        {label}
      </label>
      <div className={boxClasses}>
        <input
          id={id}
          type="text"
          value={value}
          disabled={disabled || locked}
          maxLength={maxLength}
          aria-invalid={Boolean(helperError)}
          aria-describedby={`${id}-status`}
          className={`bq-field-input ${mono ? 'is-mono' : ''} ${tickKey > 0 ? 'bq-tick' : ''}`.trim()}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => {
            setTickKey((k) => k + 1);
            onChange(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onSubmit && !locked && !disabled) {
              e.preventDefault();
              onSubmit();
            }
          }}
        />
        <svg className="bq-underline-svg" viewBox="0 0 400 4" preserveAspectRatio="none" aria-hidden="true">
          <path d="M 0 2 Q 100 1, 200 2.5 T 400 2" className="bq-underline-base" />
          <path d="M 0 2 Q 100 1, 200 2.5 T 400 2" className="bq-underline-active" />
        </svg>
      </div>
      <div id={`${id}-status`} className="bq-field-status" aria-live="polite">
        {helperError ? (
          <span className="bq-status-warn">
            <IconWarn size={16} /> {helperError}
          </span>
        ) : null}
        {submissionState === 'correct' ? (
          <span className="bq-status-correct">
            <IconCheck size={16} /> Verified correct
          </span>
        ) : null}
        {submissionState === 'incorrect' ? (
          <span className="bq-status-warn">
            <IconWarn size={16} /> Expected: {correctAnswerDisplay}
            {onSeeHow ? (
              <button type="button" className="bq-btn bq-btn-ghost" onClick={onSeeHow}>
                See how
              </button>
            ) : null}
          </span>
        ) : null}
      </div>
    </div>
  );
};
