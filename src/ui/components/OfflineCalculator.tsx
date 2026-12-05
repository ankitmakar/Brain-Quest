import type React from 'react';
import { useState } from 'react';
import { Button } from '../primitives/Button';

/**
 * Offline basic arithmetic calculator (no eval/Function!).
 * Shown ONLY when Mission Prep allows a calculator (§4.7, AT-29, AT-30).
 */
export const OfflineCalculator: React.FC = () => {
  const [display, setDisplay] = useState('0');
  const [stored, setStored] = useState<number | null>(null);
  const [op, setOp] = useState<'+' | '-' | '*' | '/' | null>(null);
  const [fresh, setFresh] = useState(true);

  const pressDigit = (d: string) => {
    if (fresh) {
      setDisplay(d === '.' ? '0.' : d);
      setFresh(false);
    } else if (d === '.' && display.includes('.')) {
      return;
    } else {
      setDisplay((prev) => (prev === '0' && d !== '.' ? d : prev + d));
    }
  };

  const applyOp = (a: number, b: number, operator: '+' | '-' | '*' | '/'): number => {
    switch (operator) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        return b === 0 ? NaN : a / b;
    }
  };

  const pressOperator = (nextOp: '+' | '-' | '*' | '/') => {
    const val = Number(display);
    if (stored !== null && op && !fresh) {
      const res = applyOp(stored, val, op);
      setStored(res);
      setDisplay(Number.isFinite(res) ? String(Math.round(res * 1e6) / 1e6) : 'Error');
    } else {
      setStored(val);
    }
    setOp(nextOp);
    setFresh(true);
  };

  const pressEquals = () => {
    if (stored === null || !op) return;
    const val = Number(display);
    const res = applyOp(stored, val, op);
    setDisplay(Number.isFinite(res) ? String(Math.round(res * 1e6) / 1e6) : 'Error');
    setStored(null);
    setOp(null);
    setFresh(true);
  };

  const pressClear = () => {
    setDisplay('0');
    setStored(null);
    setOp(null);
    setFresh(true);
  };

  const pressSqrt = () => {
    const val = Number(display);
    if (val < 0) {
      setDisplay('Error');
    } else {
      setDisplay(String(Math.round(Math.sqrt(val) * 1e6) / 1e6));
    }
    setFresh(true);
  };

  return (
    <div className="bq-panel" style={{ padding: '0.85rem', maxWidth: 280 }}>
      <div
        className="bq-panel-ink bq-mono"
        style={{
          padding: '0.6rem 0.75rem',
          fontSize: '1.25rem',
          textAlign: 'right',
          marginBottom: '0.6rem',
          overflowX: 'auto',
        }}
        aria-label="Calculator display"
      >
        {display}
      </div>
      <div className="bq-calc-grid">
        <Button variant="secondary" onClick={pressClear}>
          C
        </Button>
        <Button variant="secondary" onClick={pressSqrt}>
          √
        </Button>
        <Button variant="secondary" onClick={() => pressOperator('/')}>
          ÷
        </Button>
        <Button variant="secondary" onClick={() => pressOperator('*')}>
          ×
        </Button>

        {['7', '8', '9'].map((d) => (
          <Button key={d} variant="secondary" onClick={() => pressDigit(d)}>
            {d}
          </Button>
        ))}
        <Button variant="secondary" onClick={() => pressOperator('-')}>
          −
        </Button>

        {['4', '5', '6'].map((d) => (
          <Button key={d} variant="secondary" onClick={() => pressDigit(d)}>
            {d}
          </Button>
        ))}
        <Button variant="secondary" onClick={() => pressOperator('+')}>
          +
        </Button>

        {['1', '2', '3'].map((d) => (
          <Button key={d} variant="secondary" onClick={() => pressDigit(d)}>
            {d}
          </Button>
        ))}
        <Button variant="primary" onClick={pressEquals}>
          =
        </Button>

        <Button variant="secondary" onClick={() => pressDigit('0')} style={{ gridColumn: 'span 2' }}>
          0
        </Button>
        <Button variant="secondary" onClick={() => pressDigit('.')}>
          .
        </Button>
      </div>
    </div>
  );
};
