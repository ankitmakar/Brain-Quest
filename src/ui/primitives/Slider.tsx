import type React from 'react';
import { useId } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (next: number) => void;
  disabled?: boolean;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
  disabled = false,
}) => {
  const id = useId();
  return (
    <div className="bq-field-wrap">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label htmlFor={id} className="bq-field-label">
          {label}
        </label>
        <span className="bq-mono" style={{ fontWeight: 700, color: 'var(--bq-energy)' }}>
          {value} {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onKeyDown={(e) => {
          if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowUp')) {
            e.preventDefault();
            onChange(Math.min(max, value + step * 10));
          } else if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowDown')) {
            e.preventDefault();
            onChange(Math.max(min, value - step * 10));
          }
        }}
        style={{ width: '100%', accentColor: 'var(--bq-energy)', minHeight: 36 }}
      />
      <div
        className="bq-mono"
        style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--bq-ink-soft)' }}
      >
        <span>
          {min} {unit}
        </span>
        <span>
          {max} {unit}
        </span>
      </div>
    </div>
  );
};
