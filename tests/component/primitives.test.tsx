import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MissionPrepModal } from '../../src/ui/components/MissionPrepModal';
import { ChoiceCards } from '../../src/ui/primitives/ChoiceCards';
import { Field } from '../../src/ui/primitives/Field';
import { NumberField } from '../../src/ui/primitives/NumberField';
import { SafeRichText } from '../../src/ui/primitives/SafeRichText';

describe('UI Primitives, SafeRichText MathML & Mission Prep', () => {
  it('AT-24: SafeRichText renders MathML elements without HTML strings or script execution', () => {
    const { container } = render(
      <SafeRichText text="int{0}{π}{frac{x sin x}{1 + cos^{2}x} dx} + <script>alert(1)</script>" />,
    );
    expect(container.querySelector('math')).not.toBeNull();
    expect(container.querySelector('mfrac')).not.toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>alert(1)</script>');
  });

  it('Field renders idle, invalid nudge, correct, and incorrect states', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <Field label="Answer" value="" onChange={onChange} helperError="Numbers only" />,
    );
    expect(screen.getByText('Numbers only')).toBeInTheDocument();

    rerender(
      <Field
        label="Answer"
        value="42"
        onChange={onChange}
        submissionState="incorrect"
        correctAnswerDisplay="43"
      />,
    );
    expect(screen.getByText(/Expected: 43/)).toBeInTheDocument();
  });

  it('NumberField blocks non-numeric input and announces via aria-live', () => {
    const onChange = vi.fn();
    render(<NumberField label="Speed" value="" onChange={onChange} />);
    const input = screen.getByLabelText(/Speed/);
    fireEvent.change(input, { target: { value: 'abc' } });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText('Numbers only')).toBeInTheDocument();
  });

  it('ChoiceCards supports keyboard shortcut 1-4 selection', () => {
    const onChange = vi.fn();
    render(
      <ChoiceCards
        multi={false}
        selectedIds={[]}
        onChange={onChange}
        options={[
          { id: 'A', text: 'First' },
          { id: 'B', text: 'Second' },
        ]}
      />,
    );
    fireEvent.keyDown(window, { key: '2' });
    expect(onChange).toHaveBeenCalledWith(['B']);
  });

  it('AT-29 & AT-30: MissionPrepModal shows Calculator allowed in Physics Easy, No calculator in Math / Nightmare', () => {
    const noop = () => undefined;
    const { rerender } = render(
      <MissionPrepModal open kingdom="phys" stage="easy" level={1} onStart={noop} onCancel={noop} />,
    );
    expect(screen.getByTestId('prep-calculator-badge')).toHaveTextContent('Calculator allowed');

    rerender(
      <MissionPrepModal open kingdom="math" stage="easy" level={1} onStart={noop} onCancel={noop} />,
    );
    expect(screen.getByTestId('prep-calculator-badge')).toHaveTextContent('No calculator');

    rerender(
      <MissionPrepModal open kingdom="phys" stage="nightmare" level={1} onStart={noop} onCancel={noop} />,
    );
    expect(screen.getByTestId('prep-calculator-badge')).toHaveTextContent('No calculator');
  });
});
