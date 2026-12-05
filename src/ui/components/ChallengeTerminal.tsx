import type React from 'react';
import { useEffect, useState } from 'react';
import type { ChallengeOutcome, ChallengeView, PlayerInput } from '../../engine/types';
import { t } from '../../i18n/t';
import { Button } from '../primitives/Button';
import { ChoiceCards } from '../primitives/ChoiceCards';
import { Field } from '../primitives/Field';
import { FractionField } from '../primitives/FractionField';
import { IconCalculator, IconCheck, IconNotebook, IconWarn } from '../primitives/Icons';
import { MatchPairs } from '../primitives/MatchPairs';
import { NumberField } from '../primitives/NumberField';
import { OrderList } from '../primitives/OrderList';
import { SafeRichText } from '../primitives/SafeRichText';
import { Slider } from '../primitives/Slider';

interface ChallengeTerminalProps {
  view: ChallengeView;
  outcome: ChallengeOutcome | null;
  submitting: boolean;
  onSubmit: (input: PlayerInput) => void;
  onContinue: () => void;
  isLastChallenge: boolean;
}

export const ChallengeTerminal: React.FC<ChallengeTerminalProps> = ({
  view,
  outcome,
  submitting,
  onSubmit,
  onContinue,
  isLastChallenge,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [numericVal, setNumericVal] = useState('');
  const [fracNum, setFracNum] = useState('');
  const [fracDen, setFracDen] = useState('');
  const [textVal, setTextVal] = useState('');
  const [orderSeq, setOrderSeq] = useState<string[]>([]);
  const [matchPairs, setMatchPairs] = useState<Record<string, string>>({});
  const [blankVals, setBlankVals] = useState<Record<string, string>>({});
  const [simVal, setSimVal] = useState<number>(view.sim?.initial ?? 0);

  useEffect(() => {
    setSelectedIds([]);
    setNumericVal('');
    setFracNum('');
    setFracDen('');
    setTextVal('');
    setOrderSeq(view.items?.map((i) => i.id) ?? []);
    setMatchPairs({});
    const initBlanks: Record<string, string> = {};
    view.blanks?.forEach((b) => {
      initBlanks[b.id] = b.options[0] ?? '';
    });
    setBlankVals(initBlanks);
    setSimVal(view.sim?.initial ?? 0);
  }, [view]);

  const locked = outcome !== null;

  const canSubmit = (): boolean => {
    if (locked || submitting) return false;
    switch (view.format) {
      case 'MCQ':
      case 'ASSERTION_REASON':
      case 'STATEMENTS':
      case 'MATRIX_MATCH':
      case 'MULTI':
        return selectedIds.length > 0;
      case 'NUMERIC':
      case 'INTEGER':
      case 'DECIMAL2':
        return numericVal.trim().length > 0;
      case 'FRACTION':
        return fracNum.trim().length > 0 && fracDen.trim().length > 0;
      case 'TEXT':
        return textVal.trim().length > 0;
      case 'ORDER':
        return orderSeq.length > 0;
      case 'MATCH':
        return (view.left?.length ?? 0) === Object.keys(matchPairs).length;
      case 'TEXT_COMPLETION':
        return (view.blanks?.length ?? 0) === Object.keys(blankVals).length;
      case 'SIM':
        return true;
      case 'PARAGRAPH':
        return view.options ? selectedIds.length > 0 : numericVal.trim().length > 0;
      default:
        return false;
    }
  };

  const handleLockIn = () => {
    if (!canSubmit()) return;
    switch (view.format) {
      case 'MCQ':
      case 'ASSERTION_REASON':
      case 'STATEMENTS':
      case 'MATRIX_MATCH':
        onSubmit({ kind: 'mcq', optionId: selectedIds[0] ?? '' });
        break;
      case 'MULTI':
        onSubmit({ kind: 'multi', optionIds: selectedIds });
        break;
      case 'NUMERIC':
      case 'INTEGER':
      case 'DECIMAL2':
        onSubmit({ kind: 'numeric', value: numericVal });
        break;
      case 'FRACTION':
        onSubmit({ kind: 'fraction', numerator: fracNum, denominator: fracDen });
        break;
      case 'TEXT':
        onSubmit({ kind: 'text', value: textVal });
        break;
      case 'ORDER':
        onSubmit({ kind: 'order', sequence: orderSeq });
        break;
      case 'MATCH':
        onSubmit({ kind: 'match', pairs: matchPairs });
        break;
      case 'TEXT_COMPLETION':
        onSubmit({ kind: 'text_completion', values: blankVals });
        break;
      case 'SIM':
        onSubmit({ kind: 'sim', value: simVal });
        break;
      case 'PARAGRAPH':
        if (view.options) {
          onSubmit({ kind: 'mcq', optionId: selectedIds[0] ?? '' });
        } else {
          onSubmit({ kind: 'numeric', value: numericVal });
        }
        break;
    }
  };

  const submissionState =
    outcome === null ? 'idle' : outcome.correct ? 'correct' : 'incorrect';

  return (
    <div className="bq-panel bq-terminal-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span className="bq-badge-chip bq-mono">
            {view.format} · {view.maxPoints} pts
          </span>
          {view.isSynthesisFinal ? (
            <span className="bq-badge-chip" style={{ borderColor: 'var(--bq-gold)', color: 'var(--bq-gold)' }}>
              2× Synthesis Final
            </span>
          ) : null}
          {view.needs.includes('paper') ? (
            <span className="bq-badge-chip" title="Paper rough work recommended">
              <IconNotebook size={14} /> Paper
            </span>
          ) : null}
          {view.needs.includes('calculator') ? (
            <span className="bq-badge-chip" title="Calculator allowed">
              <IconCalculator size={14} /> Calc
            </span>
          ) : null}
        </div>
        {view.syllabusRef ? (
          <span className="bq-mono" style={{ fontSize: '0.78rem', color: 'var(--bq-ink-soft)' }}>
            {view.syllabusRef}
          </span>
        ) : null}
      </div>

      {view.passageText ? (
        <div className="bq-panel-ink" style={{ padding: '0.9rem', fontSize: '0.96rem' }}>
          <div style={{ fontWeight: 700, color: 'var(--bq-gold)', marginBottom: '0.3rem' }}>
            Passage Reference
          </div>
          <SafeRichText text={view.passageText} />
        </div>
      ) : null}

      <div style={{ fontSize: '1.12rem', lineHeight: 1.6 }}>
        <SafeRichText text={view.prompt} />
      </div>

      {view.statements && view.statements.length > 0 ? (
        <div className="bq-panel-ink" style={{ padding: '0.85rem', display: 'grid', gap: '0.45rem' }}>
          {view.statements.map((st) => (
            <div key={st.id}>
              <strong className="bq-mono">{st.id}.</strong> <SafeRichText text={st.text} />
            </div>
          ))}
        </div>
      ) : null}

      {view.list1 && view.list2 ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <div className="bq-panel-ink" style={{ padding: '0.75rem' }}>
            <strong style={{ display: 'block', marginBottom: '0.35rem' }}>List I</strong>
            {view.list1.map((item) => (
              <div key={item.id}>
                <strong className="bq-mono">{item.id}.</strong> <SafeRichText text={item.text} />
              </div>
            ))}
          </div>
          <div className="bq-panel-ink" style={{ padding: '0.75rem' }}>
            <strong style={{ display: 'block', marginBottom: '0.35rem' }}>List II</strong>
            {view.list2.map((item) => (
              <div key={item.id}>
                <strong className="bq-mono">{item.id}.</strong> <SafeRichText text={item.text} />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Format-specific controls */}
      {view.options ? (
        <ChoiceCards
          options={view.options}
          multi={view.format === 'MULTI'}
          selectedIds={selectedIds}
          onChange={setSelectedIds}
          locked={locked}
        />
      ) : null}

      {view.format === 'NUMERIC' ||
      view.format === 'INTEGER' ||
      view.format === 'DECIMAL2' ||
      (view.format === 'PARAGRAPH' && !view.options) ? (
        <NumberField
          label={view.format === 'INTEGER' ? 'Non-negative integer answer' : 'Numerical answer'}
          value={numericVal}
          unit={view.unit ?? ''}
          allowDecimal={view.format !== 'INTEGER' && view.format !== 'PARAGRAPH'}
          allowNegative={view.format === 'NUMERIC' || view.format === 'DECIMAL2'}
          onChange={setNumericVal}
          onSubmit={handleLockIn}
          submissionState={submissionState}
          correctAnswerDisplay={outcome?.correctDisplay}
        />
      ) : null}

      {view.format === 'FRACTION' ? (
        <FractionField
          label="Enter simplified fraction (a / b)"
          numerator={fracNum}
          denominator={fracDen}
          onChange={(n, d) => {
            setFracNum(n);
            setFracDen(d);
          }}
          onSubmit={handleLockIn}
          submissionState={submissionState}
          correctAnswerDisplay={outcome?.correctDisplay}
        />
      ) : null}

      {view.format === 'TEXT' ? (
        <Field
          label="Your answer"
          value={textVal}
          onChange={setTextVal}
          onSubmit={handleLockIn}
          submissionState={submissionState}
          correctAnswerDisplay={outcome?.correctDisplay}
          mono
        />
      ) : null}

      {view.format === 'ORDER' && view.items ? (
        <OrderList items={view.items} sequence={orderSeq} onChange={setOrderSeq} locked={locked} />
      ) : null}

      {view.format === 'MATCH' && view.left && view.right ? (
        <MatchPairs
          left={view.left}
          right={view.right}
          pairs={matchPairs}
          onChange={setMatchPairs}
          locked={locked}
        />
      ) : null}

      {view.format === 'TEXT_COMPLETION' && view.blanks ? (
        <div style={{ display: 'grid', gap: '0.65rem' }}>
          {view.blanks.map((b, bIdx) => (
            <label key={b.id} style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span className="bq-mono" style={{ minWidth: 80 }}>
                Blank ({bIdx + 1}):
              </span>
              <select
                disabled={locked}
                value={blankVals[b.id] ?? ''}
                onChange={(e) => setBlankVals((prev) => ({ ...prev, [b.id]: e.target.value }))}
                style={{
                  minHeight: 44,
                  padding: '0.4rem 0.75rem',
                  background: 'var(--bq-paper-inset)',
                  color: 'var(--bq-ink)',
                  border: '1.5px solid var(--bq-border)',
                  borderRadius: 8,
                }}
              >
                {b.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}

      {view.format === 'SIM' && view.sim ? (
        <div className="bq-panel-ink" style={{ padding: '0.9rem' }}>
          <Slider
            label={view.sim.label}
            value={simVal}
            min={view.sim.min}
            max={view.sim.max}
            step={view.sim.step}
            unit={view.sim.unit}
            onChange={setSimVal}
            disabled={locked}
          />
          {view.sim.formulaHint ? (
            <div style={{ fontSize: '0.85rem', color: 'var(--bq-ink-soft)', marginTop: '0.35rem' }}>
              {view.sim.formulaHint}
            </div>
          ) : null}
        </div>
      ) : null}

      {!locked ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="primary" disabled={!canSubmit()} loading={submitting} onClick={handleLockIn}>
            {t('mission.submit')}
          </Button>
        </div>
      ) : (
        <div
          className="bq-panel-ink"
          style={{
            padding: '1rem',
            borderColor: outcome.correct ? 'var(--bq-success)' : 'var(--bq-warn)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong
              className={outcome.correct ? 'bq-status-correct' : 'bq-status-warn'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '1.05rem' }}
            >
              {outcome.correct ? <IconCheck size={18} /> : <IconWarn size={18} />}
              {outcome.correct
                ? `Conduit Locked (+${outcome.earnedPoints} pts)`
                : outcome.partial
                  ? `Partial Credit (+${outcome.earnedPoints} pts)`
                  : 'Needs Review (+0 pts)'}
            </strong>
            <span className="bq-mono" style={{ fontSize: '0.88rem', color: 'var(--bq-ink-soft)' }}>
              Answer: {outcome.correctDisplay}
            </span>
          </div>

          <div>
            <strong>Worked Solution: </strong>
            <SafeRichText text={outcome.explanation} />
          </div>

          {outcome.trap ? (
            <div style={{ fontSize: '0.9rem', color: 'var(--bq-warn)' }}>
              <strong>Common Trap: </strong>
              <SafeRichText text={outcome.trap} />
            </div>
          ) : null}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.4rem' }}>
            <Button variant="primary" onClick={onContinue}>
              {isLastChallenge ? t('mission.finish') : t('mission.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
