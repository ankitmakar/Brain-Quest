import React, { Suspense, useEffect, useRef, useState } from 'react';
import { synthAudio } from '../../audio/synthAudio';
import { gameBus } from '../../bus/gameBus';
import { CONFIG } from '../../engine/config';
import { isCalculatorAllowed, KINGDOMS } from '../../engine/kingdoms';
import { computeHintCostPoints, parseLevelKey } from '../../engine/scoring';
import type { ChallengeOutcome, ChallengeView, LevelKey, PlayerInput } from '../../engine/types';
import { t } from '../../i18n/t';
import { ChallengeTerminal } from '../components/ChallengeTerminal';
import { OfflineCalculator } from '../components/OfflineCalculator';
import { RoughSheet } from '../components/RoughSheet';
import { Button } from '../primitives/Button';
import { IconBook, IconCalculator, IconHintLamp, IconPause, IconPen } from '../primitives/Icons';
import { Modal } from '../primitives/Modal';
import { SafeRichText } from '../primitives/SafeRichText';

const ArenaCanvas = React.lazy(() => import('../../game/ArenaCanvas'));

interface MissionScreenProps {
  attemptId: string;
  levelKey: LevelKey;
  views: ChallengeView[];
  initialIndex: number;
  initialOutcomes: ChallengeOutcome[];
  initialHintsRevealed: Record<number, number>;
  initialElapsedSeconds: number;
  reducedMotion: boolean;
  onRequestHint: (attemptId: string, index: number) => Promise<{
    hint: string;
    hintsRevealed: number;
    hintsLeft: number;
    paidCostPoints: number;
  }>;
  onSubmitAnswer: (
    attemptId: string,
    index: number,
    input: PlayerInput,
  ) => Promise<{ outcome: ChallengeOutcome; nextIndex: number; isLevelFinished: boolean }>;
  onCompleteLevel: (attemptId: string) => Promise<void>;
  onAutosave: (elapsedSeconds: number) => Promise<void>;
  onAbandonToMap: () => void;
}

export const MissionScreen: React.FC<MissionScreenProps> = ({
  attemptId,
  levelKey,
  views,
  initialIndex,
  initialOutcomes,
  initialHintsRevealed,
  initialElapsedSeconds,
  reducedMotion,
  onRequestHint,
  onSubmitAnswer,
  onCompleteLevel,
  onAutosave,
  onAbandonToMap,
}) => {
  const { kingdom, stage, level } = parseLevelKey(levelKey);
  const meta = KINGDOMS[kingdom];
  const calcAllowed = isCalculatorAllowed(kingdom, stage);
  const isGuardian = level === CONFIG.GUARDIAN_LEVEL;
  const isBoss = !isGuardian && level % 10 === 0;

  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [outcomes, setOutcomes] = useState<ChallengeOutcome[]>(initialOutcomes);
  const [currentOutcome, setCurrentOutcome] = useState<ChallengeOutcome | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [hintsShown, setHintsShown] = useState<Record<number, string[]>>({});
  const [hintsCount, setHintsCount] = useState<Record<number, number>>(initialHintsRevealed);
  const [confirmPaidHint, setConfirmPaidHint] = useState<{ nextNum: number; cost: number } | null>(
    null,
  );

  const [showRough, setShowRough] = useState(false);
  const [showCalc, setShowCalc] = useState(false);
  const [showFormula, setShowFormula] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(initialElapsedSeconds);
  const elapsedRef = useRef(elapsedSeconds);
  elapsedRef.current = elapsedSeconds;

  const currentView = views[currentIndex];
  const earnedSoFar =
    outcomes.reduce((acc, o) => acc + o.earnedPoints, 0) +
    (currentOutcome ? currentOutcome.earnedPoints : 0);
  const maxTotal = views.reduce((acc, v) => acc + v.maxPoints, 0);

  // Emit LEVEL_START & CHALLENGE_OPEN to Phaser via GameBus
  useEffect(() => {
    gameBus.emit({
      type: 'LEVEL_START',
      levelKey,
      kingdom,
      challengeCount: views.length,
      isBoss,
      isGuardian,
    });
  }, [levelKey, kingdom, views.length, isBoss, isGuardian]);

  useEffect(() => {
    if (currentView) {
      gameBus.emit({ type: 'CHALLENGE_OPEN', index: currentIndex, view: currentView });
    }
  }, [currentIndex, currentView]);

  // Timer + 30s autosave + visibilitychange autosave (§9.4)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!paused) {
        setElapsedSeconds((s) => s + 1);
      }
    }, 1000);
    const saveTimer = setInterval(() => {
      void onAutosave(elapsedRef.current);
    }, CONFIG.AUTOSAVE_SECONDS * 1000);
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        void onAutosave(elapsedRef.current);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(timer);
      clearInterval(saveTimer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [paused, onAutosave]);

  if (!currentView) return null;

  const revealedCount = hintsCount[currentIndex] ?? 0;
  const totalHints = currentView.totalHints;
  const hintsLeft = Math.max(0, totalHints - revealedCount);
  const freeLeft = Math.max(0, currentView.freeHintsTotal - revealedCount);
  const paidLeft = Math.max(0, hintsLeft - freeLeft);

  const handleHintClick = async () => {
    if (hintsLeft <= 0 || currentOutcome !== null) return;
    const nextNum = revealedCount + 1;
    const cost = computeHintCostPoints(currentView.maxPoints, nextNum);
    if (cost > 0 && !confirmPaidHint) {
      setConfirmPaidHint({ nextNum, cost });
      return;
    }
    setConfirmPaidHint(null);
    const res = await onRequestHint(attemptId, currentIndex);
    setHintsCount((prev) => ({ ...prev, [currentIndex]: res.hintsRevealed }));
    setHintsShown((prev) => ({
      ...prev,
      [currentIndex]: [...(prev[currentIndex] ?? []), res.hint],
    }));
    gameBus.emit({
      type: 'HINT_SHOW',
      index: currentIndex,
      hint: res.hint,
      hintsLeft: res.hintsLeft,
    });
  };

  const handleSubmit = async (input: PlayerInput) => {
    setSubmitting(true);
    try {
      const res = await onSubmitAnswer(attemptId, currentIndex, input);
      setCurrentOutcome(res.outcome);
      if (res.outcome.correct) {
        synthAudio.playSuccess();
      } else {
        synthAudio.playWarn();
      }
      gameBus.emit({
        type: 'CHALLENGE_RESULT',
        index: currentIndex,
        correct: res.outcome.correct,
        points: res.outcome.earnedPoints,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleContinue = async () => {
    if (!currentOutcome) return;
    const updatedOutcomes = [...outcomes, currentOutcome];
    setOutcomes(updatedOutcomes);
    setCurrentOutcome(null);
    setConfirmPaidHint(null);

    if (currentIndex + 1 >= views.length) {
      await onCompleteLevel(attemptId);
    } else {
      setCurrentIndex((i) => i + 1);
    }
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="bq-mission-layout">
      <header className="bq-mission-hud">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
          <strong className="bq-display" style={{ color: meta.energyColor }}>
            {meta.shortName} · {stage.toUpperCase()} Lv {level}
          </strong>
          <div className="bq-pip-row" aria-label={`Challenge ${currentIndex + 1} of ${views.length}`}>
            {views.map((v, idx) => {
              const out = outcomes[idx] ?? (idx === currentIndex ? currentOutcome : null);
              const cls = [
                'bq-pip',
                idx === currentIndex && !out ? 'is-current' : '',
                out?.correct ? 'is-correct' : out ? 'is-wrong' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return <span key={v.id} className={cls} />;
            })}
          </div>
          <span className="bq-mono" style={{ fontWeight: 700 }}>
            {earnedSoFar} / {maxTotal} pts
          </span>
          {(stage === 'hell' || stage === 'nightmare') ? (
            <span className="bq-mono" style={{ color: 'var(--bq-ink-soft)', fontSize: '0.88rem' }}>
              ⏱ {formatClock(elapsedSeconds)}
            </span>
          ) : null}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {/* §4.6: Hide Hint Lamp completely when question has 0 hints */}
          {totalHints > 0 ? (
            <Button
              variant="secondary"
              disabled={hintsLeft === 0 || currentOutcome !== null}
              onClick={() => void handleHintClick()}
              data-testid="hint-lamp-btn"
            >
              <IconHintLamp size={17} />
              <span>
                {hintsLeft > 0 ? `${freeLeft} free · ${paidLeft} paid` : 'No hints left'}
              </span>
            </Button>
          ) : null}

          <Button
            variant={showRough ? 'primary' : 'secondary'}
            onClick={() => setShowRough((v) => !v)}
          >
            <IconPen size={17} /> Rough Sheet
          </Button>

          {calcAllowed ? (
            <Button
              variant={showCalc ? 'primary' : 'secondary'}
              onClick={() => setShowCalc((v) => !v)}
              data-testid="in-game-calc-btn"
            >
              <IconCalculator size={17} /> Calc
            </Button>
          ) : null}

          {stage === 'hell' ? (
            <Button
              variant={showFormula ? 'primary' : 'secondary'}
              onClick={() => setShowFormula((v) => !v)}
            >
              <IconBook size={17} /> Formulas
            </Button>
          ) : null}

          <Button
            variant="secondary"
            aria-label="Pause mission"
            onClick={() => {
              setPaused(true);
              gameBus.emit({ type: 'PAUSE' });
            }}
          >
            <IconPause size={17} /> Pause
          </Button>
        </div>
      </header>

      <main className="bq-mission-stage-area">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <Suspense
            fallback={
              <div className="bq-phaser-host" style={{ display: 'grid', placeItems: 'center' }}>
                Loading arena…
              </div>
            }
          >
            <ArenaCanvas
              kingdom={kingdom}
              challengeCount={views.length}
              isBoss={isBoss}
              isGuardian={isGuardian}
              reducedMotion={reducedMotion}
              currentIndex={currentIndex}
              solvedCount={outcomes.filter((o) => o.correct).length + (currentOutcome?.correct ? 1 : 0)}
            />
          </Suspense>

          {showRough ? <RoughSheet challengeKey={`${attemptId}-${currentIndex}`} /> : null}
          {showCalc && calcAllowed ? <OfflineCalculator /> : null}
          {showFormula && stage === 'hell' ? (
            <div className="bq-panel" style={{ padding: '0.9rem' }}>
              <strong style={{ color: 'var(--bq-gold)' }}>Formula Codex — {meta.shortName}</strong>
              <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.2rem' }}>
                {meta.formulas.map((f) => (
                  <li key={f.title} style={{ marginBottom: '0.35rem' }}>
                    <strong>{f.title}:</strong> <SafeRichText text={f.formula} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {confirmPaidHint ? (
            <div
              className="bq-panel-ink"
              style={{
                padding: '0.8rem 1rem',
                borderColor: 'var(--bq-gold)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <span>
                {t('mission.hintPaidConfirm', {
                  n: confirmPaidHint.nextNum,
                  pts: confirmPaidHint.cost,
                })}
              </span>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <Button variant="secondary" onClick={() => setConfirmPaidHint(null)}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={() => void handleHintClick()}>
                  Reveal Hint
                </Button>
              </div>
            </div>
          ) : null}

          {(hintsShown[currentIndex]?.length ?? 0) > 0 ? (
            <div className="bq-panel-ink" style={{ padding: '0.85rem', borderColor: 'var(--bq-energy)' }}>
              <strong style={{ color: 'var(--bq-energy)' }}>Revealed Hints</strong>
              <ol style={{ margin: '0.4rem 0 0', paddingLeft: '1.25rem' }}>
                {hintsShown[currentIndex]?.map((h, i) => (
                  <li key={i}>
                    <SafeRichText text={h} />
                  </li>
                ))}
              </ol>
            </div>
          ) : null}

          <ChallengeTerminal
            view={currentView}
            outcome={currentOutcome}
            submitting={submitting}
            onSubmit={(inp) => void handleSubmit(inp)}
            onContinue={() => void handleContinue()}
            isLastChallenge={currentIndex + 1 >= views.length}
          />
        </div>
      </main>

      <Modal
        open={paused}
        title="Mission Paused"
        onClose={() => {
          setPaused(false);
          gameBus.emit({ type: 'RESUME' });
        }}
      >
        <p>Your in-progress mission is saved automatically on this device.</p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onAbandonToMap}>
            Save & Return to Map
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setPaused(false);
              gameBus.emit({ type: 'RESUME' });
            }}
          >
            Resume
          </Button>
        </div>
      </Modal>
    </div>
  );
};
