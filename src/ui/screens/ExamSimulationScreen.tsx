import type React from 'react';
import { useEffect, useState } from 'react';
import { CONFIG } from '../../engine/config';
import { KINGDOMS } from '../../engine/kingdoms';
import type { ChallengeView, ExamPaperRecord, ExamPreset, KingdomId, PlayerInput } from '../../engine/types';
import { Button } from '../primitives/Button';
import { ChoiceCards } from '../primitives/ChoiceCards';
import { Field } from '../primitives/Field';
import { FractionField } from '../primitives/FractionField';
import { IconArrowLeft, IconShield } from '../primitives/Icons';
import { NumberField } from '../primitives/NumberField';
import { SafeRichText } from '../primitives/SafeRichText';

interface ExamSimulationScreenProps {
  kingdom: KingdomId;
  history: ExamPaperRecord[];
  onStartExam: (
    kingdom: KingdomId,
    preset: ExamPreset,
  ) => Promise<{
    examId: string;
    durationMinutes: number;
    challengeViews: ChallengeView[];
  }>;
  onSubmitExam: (
    examId: string,
    inputsByIndex: Record<number, PlayerInput | null>,
    totalSeconds: number,
  ) => Promise<ExamPaperRecord>;
  onBack: () => void;
}

export const ExamSimulationScreen: React.FC<ExamSimulationScreenProps> = ({
  kingdom,
  history,
  onStartExam,
  onSubmitExam,
  onBack,
}) => {
  const meta = KINGDOMS[kingdom];
  const [activePaper, setActivePaper] = useState<{
    examId: string;
    views: ChallengeView[];
    durationSec: number;
  } | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, PlayerInput | null>>({});
  const [reviewMarks, setReviewMarks] = useState<Set<number>>(new Set());
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState<ExamPaperRecord | null>(null);

  const finishExam = async () => {
    if (!activePaper) return;
    const elapsed = Math.max(1, activePaper.durationSec - secondsLeft);
    const res = await onSubmitExam(activePaper.examId, answers, elapsed);
    setResult(res);
    setActivePaper(null);
  };

  useEffect(() => {
    if (!activePaper) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          void finishExam();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePaper?.examId]);

  const beginPreset = async (preset: ExamPreset) => {
    setResult(null);
    const started = await onStartExam(kingdom, preset);
    setActivePaper({
      examId: started.examId,
      views: started.challengeViews,
      durationSec: started.durationMinutes * 60,
    });
    setCurrentIdx(0);
    setAnswers({});
    setReviewMarks(new Set());
    setSecondsLeft(started.durationMinutes * 60);
  };

  if (activePaper) {
    const view = activePaper.views[currentIdx];
    const currentInput = answers[currentIdx] ?? null;
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;

    return (
      <div className="bq-shell">
        <header className="bq-topbar">
          <strong className="bq-display" style={{ color: meta.energyColor }}>
            Exam Simulation — {meta.shortName}
          </strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="bq-badge-chip bq-mono" style={{ borderColor: 'var(--bq-gold)' }}>
              ⏱ {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
            <Button variant="primary" onClick={() => void finishExam()}>
              Submit Paper
            </Button>
          </div>
        </header>

        <main className="bq-container" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
          {view ? (
            <section className="bq-panel" style={{ padding: '1.25rem', display: 'grid', gap: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="bq-mono">
                  Question {currentIdx + 1} / {activePaper.views.length} ({view.format})
                </span>
                <Button
                  variant="secondary"
                  onClick={() =>
                    setReviewMarks((prev) => {
                      const next = new Set(prev);
                      if (next.has(currentIdx)) next.delete(currentIdx);
                      else next.add(currentIdx);
                      return next;
                    })
                  }
                >
                  {reviewMarks.has(currentIdx) ? 'Unmark Review' : 'Mark for Review'}
                </Button>
              </div>

              {view.passageText ? (
                <div className="bq-panel-ink" style={{ padding: '0.8rem' }}>
                  <SafeRichText text={view.passageText} />
                </div>
              ) : null}

              <div style={{ fontSize: '1.1rem' }}>
                <SafeRichText text={view.prompt} />
              </div>

              {view.options ? (
                <ChoiceCards
                  options={view.options}
                  multi={view.format === 'MULTI'}
                  selectedIds={
                    currentInput?.kind === 'mcq'
                      ? [currentInput.optionId]
                      : currentInput?.kind === 'multi'
                        ? currentInput.optionIds
                        : []
                  }
                  onChange={(ids) => {
                    if (view.format === 'MULTI') {
                      setAnswers((p) => ({ ...p, [currentIdx]: { kind: 'multi', optionIds: ids } }));
                    } else {
                      setAnswers((p) => ({
                        ...p,
                        [currentIdx]: { kind: 'mcq', optionId: ids[0] ?? '' },
                      }));
                    }
                  }}
                />
              ) : view.format === 'FRACTION' ? (
                <FractionField
                  label="Fraction Answer"
                  numerator={currentInput?.kind === 'fraction' ? currentInput.numerator : ''}
                  denominator={currentInput?.kind === 'fraction' ? currentInput.denominator : ''}
                  onChange={(n, d) =>
                    setAnswers((p) => ({
                      ...p,
                      [currentIdx]: { kind: 'fraction', numerator: n, denominator: d },
                    }))
                  }
                />
              ) : view.format === 'TEXT' ? (
                <Field
                  label="Answer"
                  value={currentInput?.kind === 'text' ? currentInput.value : ''}
                  onChange={(v) =>
                    setAnswers((p) => ({ ...p, [currentIdx]: { kind: 'text', value: v } }))
                  }
                />
              ) : (
                <NumberField
                  label="Numerical Value"
                  value={currentInput?.kind === 'numeric' ? currentInput.value : ''}
                  unit={view.unit ?? ''}
                  allowDecimal={view.format !== 'INTEGER'}
                  onChange={(v) =>
                    setAnswers((p) => ({ ...p, [currentIdx]: { kind: 'numeric', value: v } }))
                  }
                  showKeypad={false}
                />
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
                <Button
                  variant="secondary"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => i - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setAnswers((p) => ({ ...p, [currentIdx]: null }))}
                >
                  Clear Response
                </Button>
                <Button
                  variant="primary"
                  disabled={currentIdx + 1 >= activePaper.views.length}
                  onClick={() => setCurrentIdx((i) => i + 1)}
                >
                  Save & Next
                </Button>
              </div>
            </section>
          ) : null}

          <aside className="bq-panel" style={{ padding: '1rem', alignSelf: 'start' }}>
            <h2 className="bq-display" style={{ marginTop: 0, fontSize: '1.1rem' }}>
              Question Palette
            </h2>
            <div className="bq-exam-palette">
              {activePaper.views.map((_, idx) => {
                const isAnswered = answers[idx] !== undefined && answers[idx] !== null;
                const isReview = reviewMarks.has(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    className={[
                      'bq-palette-btn',
                      isAnswered ? 'is-answered' : '',
                      isReview ? 'is-review' : '',
                      idx === currentIdx ? 'is-active' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => setCurrentIdx(idx)}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </aside>
        </main>
      </div>
    );
  }

  return (
    <div className="bq-shell">
      <header className="bq-topbar">
        <Button variant="secondary" onClick={onBack}>
          <IconArrowLeft size={18} /> Back to Kingdom
        </Button>
        <h1 className="bq-display" style={{ margin: 0, fontSize: '1.35rem', color: meta.energyColor }}>
          <IconShield size={20} /> Exam Simulation Mode — {meta.shortName}
        </h1>
        <span />
      </header>

      <main className="bq-container" style={{ display: 'grid', gap: '1.25rem' }}>
        <section className="bq-panel" style={{ padding: '1.25rem' }}>
          <p style={{ marginTop: 0 }}>
            Timed offline mock papers with competitive-exam negative marking (+3/−1 MCQ, +4/−2
            partial MULTI, +4/0 INTEGER/DECIMAL2, +2/−0.66 UPSC). Exam scores never affect game
            stars, unlocks, or pass gates.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {(['sprint', 'section', 'full'] as ExamPreset[]).map((preset) => {
              const [qCount, mins] = CONFIG.EXAM_PRESETS[preset];
              return (
                <Button key={preset} variant="primary" onClick={() => void beginPreset(preset)}>
                  {preset.toUpperCase()}: {qCount} Qs · {mins} min
                </Button>
              );
            })}
          </div>
        </section>

        {result ? (
          <section className="bq-panel" style={{ padding: '1.25rem', borderColor: 'var(--bq-gold)' }}>
            <h2 className="bq-display" style={{ marginTop: 0 }}>
              Mock Paper Analytics ({result.preset.toUpperCase()})
            </h2>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <span className="bq-badge-chip bq-mono">
                Exam Score: {result.examScore} / {result.maxExamScore}
              </span>
              <span className="bq-badge-chip bq-mono">Correct: {result.correctCount}</span>
              <span className="bq-badge-chip bq-mono">Wrong: {result.wrongCount}</span>
              <span className="bq-badge-chip bq-mono">Skipped: {result.skippedCount}</span>
              <span className="bq-badge-chip bq-mono">
                Negative Marks Lost: {result.negativeMarksLost}
              </span>
            </div>
          </section>
        ) : null}

        <section className="bq-panel" style={{ padding: '1.25rem' }}>
          <h2 className="bq-display" style={{ marginTop: 0 }}>
            Recent Mock Papers
          </h2>
          {history.filter((h) => h.kingdom === kingdom).length === 0 ? (
            <p style={{ color: 'var(--bq-ink-soft)' }}>No exam simulations recorded in this Kingdom yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {history
                .filter((h) => h.kingdom === kingdom)
                .map((h) => (
                  <div key={h.examId} className="bq-panel-ink" style={{ padding: '0.75rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    <span className="bq-mono">
                      {h.preset.toUpperCase()} · {h.completedAt.slice(0, 10)}
                    </span>
                    <span className="bq-mono">
                      Score: {h.examScore}/{h.maxExamScore} · {h.correctCount}✓ {h.wrongCount}✗ {h.skippedCount}–
                    </span>
                  </div>
                ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
