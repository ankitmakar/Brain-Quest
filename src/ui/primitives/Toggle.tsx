import type React from 'react';
import { useId } from 'react';

interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}

export const Toggle: React.FC<ToggleProps> = ({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}) => {
  const id = useId();
  return (
    <div className="bq-toggle-row">
      <div>
        <label htmlFor={id} style={{ fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer' }}>
          {label}
        </label>
        {description ? (
          <div style={{ fontSize: '0.85rem', color: 'var(--bq-ink-soft)' }}>{description}</div>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-pressed={checked}
        className="bq-rocker-btn"
        onClick={() => onChange(!checked)}
      >
        <span className="bq-rocker-track" aria-hidden="true">
          <span className="bq-rocker-thumb" />
        </span>
        <span className="bq-mono" style={{ fontSize: '0.85rem', minWidth: 28 }}>
          {checked ? 'On' : 'Off'}
        </span>
      </button>
    </div>
  );
};
