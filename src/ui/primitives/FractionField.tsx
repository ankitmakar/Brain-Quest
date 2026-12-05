import type React from 'react';
import { useId, useRef, useState } from 'react';
import { IconCheck, IconWarn } from './Icons';
import type { FieldSubmissionState } from './Field';

interface FractionFieldProps {
  label: string;
  numerator: string;
  denominator: string;
  onChange: (num: string, den: string) => void;
  onSubmit?: () => void;
  submissionState?: FieldSubmissionState;
  correctAnswerDisplay?: string | undefined;
  disabled?: boolean;
}

export const FractionField: React.FC<FractionFieldProps> = ({
  label,
  numerator,
  denominator,
  onChange,
  onSubmit,
  submissionState = 'idle',
  correctAnswerDisplay,
  disabled = false,
}) => {
  const id = useId();
  const denRef = useRef<HTMLInputElement>(null);
  const [nudge, setNudge] = useState<string | null>(null);
  const locked = submissionState !== 'idle';

  const handleNum = (val: string) => {
    if (!/^-?\d*$/.test(val)) {
      setNudge('Integers only');
      return;
    }
    setNudge(null);
    onChange(val, denominator);
  };

  const handleDen = (val: string) => {
    if (!/^\d*$/.test(val)) {
      setNudge('Positive whole numbers in denominator');
      return;
    }
    setNudge(null);
    onChange(numerator, val);
  };

  return (
    <div className="bq-field-wrap">
      <span className="bq-field-label">{label}</span>
      <div className={`bq-fraction-wrap ${nudge ? 'bq-nudge' : ''}`}>
        <label htmlFor={`${id}-num`} className="sr-only">
          Numerator
        </label>
        <input
          id={`${id}-num`}
          type="text"
          inputMode="numeric"
          value={numerator}
          disabled={disabled || locked}
          aria-label="Numerator"
          className="bq-fraction-input"
          onChange={(e) => handleNum(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === '/') {
              e.preventDefault();
              denRef.current?.focus();
            } else if (e.key === 'Enter' && onSubmit && !locked) {
              e.preventDefault();
              onSubmit();
            }
          }}
        />
        <div className="bq-fraction-bar" aria-hidden="true" />
        <label htmlFor={`${id}-den`} className="sr-only">
          Denominator
        </label>
        <input
          ref={denRef}
          id={`${id}-den`}
          type="text"
          inputMode="numeric"
          value={denominator}
          disabled={disabled || locked}
          aria-label="Denominator"
          className="bq-fraction-input"
          onChange={(e) => handleDen(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onSubmit && !locked) {
              e.preventDefault();
              onSubmit();
            }
          }}
        />
      </div>
      <div className="bq-field-status" aria-live="polite">
        {nudge ? (
          <span className="bq-status-warn">
            <IconWarn size={16} /> {nudge}
          </span>
        ) : null}
        {submissionState === 'correct' ? (
          <span className="bq-status-correct">
            <IconCheck size={16} /> Simplified fraction verified
          </span>
        ) : null}
        {submissionState === 'incorrect' ? (
          <span className="bq-status-warn">
            <IconWarn size={16} /> Expected: {correctAnswerDisplay}
          </span>
        ) : null}
      </div>
    </div>
  );
};
