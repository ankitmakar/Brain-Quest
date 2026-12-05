import type React from 'react';
import { formatPercentTimes10, parseLevelKey } from '../../engine/scoring';
import { KINGDOMS } from '../../engine/kingdoms';
import type { LevelKey, LevelResult } from '../../engine/types';
import { t } from '../../i18n/t';
import { Button } from '../primitives/Button';
import { IconCheck, IconCrown, IconShield, IconStar, IconWarn } from '../primitives/Icons';
import { SafeRichText } from '../primitives/SafeRichText';

interface ResultsScreenProps {
  result: LevelResult;
  onRetry: (levelKey: LevelKey) => void;
  onNextLevel: (nextKey: LevelKey) => void;
  onBackToMap: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  result,
  onRetry,
  onNextLevel,
  onBackToMap,
}) => {
  const { kingdom, stage, level } = parseLevelKey(result.levelKey);
  const meta = KINGDOMS[kingdom];

  return (
    <main className="bq-container" style={{ maxWidth: 840 }}>
      <section
        className="bq-panel"
        style={{
          padding: '2rem',
          borderColor: result.passed ? 'var(--bq-success)' : 'var(--bq-warn)',
          display: 'grid',
          gap: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span className="bq-mono" style={{ color: meta.energyColor, fontWeight: 700 }}>
              {meta.shortName} · {stage.toUpperCase()} · Level {level}
            </span>
            <h1 className="bq-display" style={{ margin: '0.2rem 0 0', fontSize: '2rem' }}>
              {result.passed ? t('results.passTitle') : t('results.failTitle')}
            </h1>
          </div>

          <div style={{ textAlign: 'right' }}>
            <div
              className="bq-display bq-mono"
              style={{
                fontSize: '2.5rem',
                color: result.passed ? 'var(--bq-success)' : 'var(--bq-warn)',
              }}
              data-testid="results-percent"
            >
              {formatPercentTimes10(result.percentTimes10)}
            </div>
            <div className="bq-mono" style={{ fontSize: '0.9rem', color: 'var(--bq-ink-soft)' }}>
              {result.earnedPoints} / {result.maxPoints} pts (need ≥ {result.requiredPercent}%)
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', gap: '0.35rem', color: 'var(--bq-gold)' }}>
            {[1, 2, 3].map((s) => (
              <IconStar key={s} size={30} filled={result.stars >= s} />
            ))}
          </div>
          <span className="bq-badge-chip bq-mono">+{result.xpGained} XP</span>
          <span className="bq-badge-chip bq-mono">+{result.coinsGained} Coins</span>
          {result.earnedBossBadge ? (
            <span className="bq-badge-chip" style={{ borderColor: 'var(--bq-gold)' }}>
              <IconShield size={15} /> Boss Badge Earned
            </span>
          ) : null}
          {result.earnedCrown ? (
            <span className="bq-badge-chip" style={{ borderColor: 'var(--bq-gold)' }}>
              <IconCrown size={15} /> Guardian Crown!
            </span>
          ) : null}
        </div>

        {!result.passed ? (
          <div className="bq-panel-ink" style={{ padding: '0.85rem', borderColor: 'var(--bq-warn)' }}>
            {t('results.failEncouragement')}
          </div>
        ) : null}

        {result.unlockedNextStage ? (
          <div className="bq-panel-ink" style={{ padding: '0.85rem', borderColor: 'var(--bq-gold)' }}>
            <strong>Stage Unlocked:</strong> {result.unlockedNextStage.toUpperCase()} Level 1 is now open in {meta.shortName}!
          </div>
        ) : null}

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={onBackToMap}>
            Level Map
          </Button>
          <Button variant="secondary" onClick={() => onRetry(result.levelKey)}>
            Retry (Fresh Set)
          </Button>
          {result.unlockedNextLevelKey ? (
            <Button variant="primary" onClick={() => onNextLevel(result.unlockedNextLevelKey as LevelKey)}>
              Continue to Next Level
            </Button>
          ) : null}
        </div>

        <div>
          <h2 className="bq-display" style={{ fontSize: '1.25rem', marginBottom: '0.65rem' }}>
            Challenge-by-Challenge Review
          </h2>
          <div style={{ display: 'grid', gap: '0.65rem' }}>
            {result.outcomes.map((o) => (
              <div key={o.index} className="bq-panel-ink" style={{ padding: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    {o.correct ? (
                      <IconCheck size={16} className="bq-status-correct" />
                    ) : (
                      <IconWarn size={16} className="bq-status-warn" />
                    )}
                    Challenge {o.index + 1} · <span className="bq-mono">{o.topic}</span>
                  </strong>
                  <span className="bq-mono">
                    {o.earnedPoints}/{o.maxPoints} pts
                    {o.paidHintPenalty > 0 ? ` (−${o.paidHintPenalty} hint cost)` : ''}
                  </span>
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--bq-ink-soft)', marginTop: '0.35rem' }}>
                  Your answer: <span className="bq-mono">{o.playerDisplay}</span> · Key:{' '}
                  <span className="bq-mono">{o.correctDisplay}</span>
                </div>
                <div style={{ marginTop: '0.4rem' }}>
                  <SafeRichText text={o.explanation} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};
