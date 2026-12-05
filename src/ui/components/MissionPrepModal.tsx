import type React from 'react';
import { useState } from 'react';
import { CONFIG } from '../../engine/config';
import { isCalculatorAllowed, KINGDOMS, getChaptersForStage } from '../../engine/kingdoms';
import type { KingdomId, Stage } from '../../engine/types';
import { t } from '../../i18n/t';
import { Button } from '../primitives/Button';
import { IconCalculator, IconCalculatorOff, IconNotebook, IconPen, IconShield } from '../primitives/Icons';
import { Modal } from '../primitives/Modal';

interface MissionPrepModalProps {
  open: boolean;
  kingdom: KingdomId;
  stage: Stage;
  level: number;
  onStart: (dontShowAgainForKingdom: boolean) => void;
  onCancel: () => void;
}

export const MissionPrepModal: React.FC<MissionPrepModalProps> = ({
  open,
  kingdom,
  stage,
  level,
  onStart,
  onCancel,
}) => {
  const [skipChecked, setSkipChecked] = useState(false);
  const meta = KINGDOMS[kingdom];
  const calcAllowed = isCalculatorAllowed(kingdom, stage);
  const chapterIdx = Math.ceil(level / 10);
  const chapterName = getChaptersForStage(kingdom, stage)[chapterIdx - 1] ?? `Chapter ${chapterIdx}`;
  const isGuardian = level === CONFIG.GUARDIAN_LEVEL;
  const isBoss = !isGuardian && (CONFIG.MILESTONE_LEVELS as readonly number[]).includes(level);
  const requiredPct = isGuardian ? CONFIG.PASS_PERCENT_GUARDIAN : CONFIG.PASS_PERCENT_STANDARD;
  const challengeCount = CONFIG.CHALLENGES[stage];
  const notice = stage === 'nightmare' ? meta.prepNotice.nightmare : meta.prepNotice.default;

  return (
    <Modal open={open} title={t('prep.title')} onClose={onCancel}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="bq-panel-ink" style={{ padding: '0.9rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong className="bq-display" style={{ fontSize: '1.15rem', color: meta.energyColor }}>
              {meta.shortName} · {stage.toUpperCase()} · Level {level}
            </strong>
            <span className="bq-badge-chip">
              <IconShield size={14} /> Pass ≥ {requiredPct}% ({challengeCount} challenges)
            </span>
          </div>
          <div style={{ fontSize: '0.92rem', color: 'var(--bq-ink-soft)', marginTop: '0.35rem' }}>
            Chapter {chapterIdx}: {chapterName}
            {isGuardian ? ` — Final Guardian: ${meta.guardianName}` : ''}
            {isBoss ? ' — Milestone Boss Encounter' : ''}
          </div>
        </div>

        <div className="bq-panel-ink" style={{ padding: '1rem', borderColor: 'var(--bq-gold)' }}>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '0.5rem' }}>
            <span className="bq-badge-chip">
              <IconNotebook size={16} /> Notebook
            </span>
            <span className="bq-badge-chip">
              <IconPen size={16} /> Pen
            </span>
            <span className="bq-badge-chip" data-testid="prep-calculator-badge">
              {calcAllowed ? (
                <>
                  <IconCalculator size={16} /> Calculator allowed
                </>
              ) : (
                <>
                  <IconCalculatorOff size={16} /> No calculator
                </>
              )}
            </span>
          </div>
          <p style={{ margin: 0 }}>{notice}</p>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={skipChecked}
            onChange={(e) => setSkipChecked(e.target.checked)}
          />
          <span style={{ fontSize: '0.92rem', color: 'var(--bq-ink-soft)' }}>
            {t('prep.skipKingdom')}
          </span>
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onCancel}>
            Back
          </Button>
          <Button variant="primary" onClick={() => onStart(skipChecked)}>
            {t('prep.ready')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
