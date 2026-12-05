import type React from 'react';
import { CONFIG } from '../../engine/config';
import { getChaptersForStage, KINGDOMS, STAGE_ORDER } from '../../engine/kingdoms';
import { formatLevelKey } from '../../engine/scoring';
import type { KingdomId, LevelKey, LevelProgress, Stage } from '../../engine/types';
import { Button } from '../primitives/Button';
import { IconArrowLeft, IconCrown, IconLock, IconShield, IconStar } from '../primitives/Icons';

interface KingdomAndLevelScreenProps {
  kingdom: KingdomId;
  activeStage: Stage;
  progress: Record<LevelKey, LevelProgress>;
  onChangeStage: (stage: Stage) => void;
  onSelectLevel: (levelKey: LevelKey) => void;
  onOpenExamMode: () => void;
  onBackToAtlas: () => void;
}

const STAGE_LABELS: Record<Stage, { label: string; benchmark: string }> = {
  easy: { label: 'Easy', benchmark: 'School Basics (Cl. 5–8)' },
  hard: { label: 'Hard', benchmark: 'Boards & NTSE (Cl. 9–12)' },
  hell: { label: 'Hell', benchmark: 'JEE Main / NEET / College' },
  nightmare: { label: 'Nightmare', benchmark: 'JEE Adv / GATE / CAT / UPSC' },
};

export const KingdomAndLevelScreen: React.FC<KingdomAndLevelScreenProps> = ({
  kingdom,
  activeStage,
  progress,
  onChangeStage,
  onSelectLevel,
  onOpenExamMode,
  onBackToAtlas,
}) => {
  const meta = KINGDOMS[kingdom];
  const chapters = getChaptersForStage(kingdom, activeStage);
  const hellUnlocked = Boolean(progress[formatLevelKey(kingdom, 'hell', 1)]?.unlocked);

  const isStageUnlocked = (stage: Stage): boolean => {
    if (stage === 'easy') return true;
    return Boolean(progress[formatLevelKey(kingdom, stage, 1)]?.unlocked);
  };

  return (
    <div className="bq-shell">
      <header className="bq-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={onBackToAtlas}>
            <IconArrowLeft size={18} /> Atlas
          </Button>
          <div>
            <h1 className="bq-display" style={{ margin: 0, fontSize: '1.45rem', color: meta.energyColor }}>
              {meta.name}
            </h1>
            <div style={{ fontSize: '0.84rem', color: 'var(--bq-ink-soft)' }}>
              {meta.worldIdentity} · Guardian: {meta.guardianName}
            </div>
          </div>
        </div>

        <Button
          variant={hellUnlocked ? 'primary' : 'secondary'}
          disabled={!hellUnlocked}
          onClick={onOpenExamMode}
        >
          <IconShield size={18} />{' '}
          {hellUnlocked ? 'Exam Simulation Mode' : 'Exam Mode (Unlock Hell)'}
        </Button>
      </header>

      <main className="bq-container">
        <div className="bq-stage-tabs" role="tablist" aria-label="Difficulty stages">
          {STAGE_ORDER.map((stage) => {
            const unlocked = isStageUnlocked(stage);
            const active = activeStage === stage;
            return (
              <button
                key={stage}
                type="button"
                role="tab"
                aria-selected={active}
                className={`bq-stage-tab ${active ? 'is-active' : ''}`}
                onClick={() => onChangeStage(stage)}
              >
                {!unlocked ? <IconLock size={15} /> : null}
                <span>{STAGE_LABELS[stage].label}</span>
              </button>
            );
          })}
        </div>

        <div className="bq-panel-ink" style={{ padding: '0.85rem 1rem', marginBottom: '1rem' }}>
          <strong>{STAGE_LABELS[activeStage].label} Track: </strong>
          <span style={{ color: 'var(--bq-ink-soft)' }}>
            {STAGE_LABELS[activeStage].benchmark} · {CONFIG.CHALLENGES[activeStage]} challenges ×{' '}
            {CONFIG.BASE_POINTS[activeStage]} base pts · Pass ≥ 80% (Guardian Lv 100 ≥ 90%)
          </span>
          {!isStageUnlocked(activeStage) ? (
            <div style={{ marginTop: '0.4rem', color: 'var(--bq-warn)', fontWeight: 700 }}>
              Wax Seal Locked — Defeat the previous stage’s Level 100 Final Guardian to open Level 1 here.
            </div>
          ) : null}
        </div>

        <div className="bq-chapters-grid">
          {chapters.map((chapTitle, cIdx) => {
            const chapterNum = cIdx + 1;
            const startLv = cIdx * 10 + 1;
            const levels = Array.from({ length: 10 }, (_, i) => startLv + i);

            return (
              <section key={chapterNum} className="bq-panel bq-chapter-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h2 className="bq-display" style={{ margin: 0, fontSize: '1.15rem' }}>
                    Chapter {chapterNum}: {chapTitle}
                  </h2>
                  <span className="bq-mono" style={{ fontSize: '0.82rem', color: 'var(--bq-ink-soft)' }}>
                    Levels {startLv}–{startLv + 9}
                  </span>
                </div>

                <div className="bq-level-nodes">
                  {levels.map((lv) => {
                    const lKey = formatLevelKey(kingdom, activeStage, lv);
                    const rec = progress[lKey];
                    const unlocked = Boolean(rec?.unlocked);
                    const stars = rec?.stars ?? 0;
                    const isGuardian = lv === CONFIG.GUARDIAN_LEVEL;
                    const isBoss = !isGuardian && lv % 10 === 0;

                    return (
                      <button
                        key={lKey}
                        type="button"
                        disabled={!unlocked}
                        aria-label={`Level ${lv}${isGuardian ? ' Final Guardian' : isBoss ? ' Milestone Boss' : ''}${
                          unlocked ? `, ${stars} stars` : ', locked'
                        }`}
                        className={[
                          'bq-level-node',
                          isGuardian ? 'is-guardian' : isBoss ? 'is-boss' : '',
                          !unlocked ? 'is-locked' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => onSelectLevel(lKey)}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                          {!unlocked ? <IconLock size={12} /> : isGuardian ? <IconCrown size={13} /> : isBoss ? <IconShield size={12} /> : null}
                          {lv}
                        </span>
                        <span style={{ display: 'inline-flex', gap: '1px', color: 'var(--bq-gold)' }}>
                          {[1, 2, 3].map((s) => (
                            <IconStar key={s} size={11} filled={stars >= s} />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
};
