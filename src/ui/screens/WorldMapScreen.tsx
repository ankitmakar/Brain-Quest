import type React from 'react';
import { KINGDOM_ORDER, KINGDOMS, STAGE_ORDER } from '../../engine/kingdoms';
import { formatLevelKey } from '../../engine/scoring';
import type { KingdomId, LevelKey, LevelProgress, PlayerProfile } from '../../engine/types';
import { t } from '../../i18n/t';
import { Button } from '../primitives/Button';
import { IconBook, IconCompass, IconCrown, IconSettings, IconStar, IconUser } from '../primitives/Icons';

interface WorldMapScreenProps {
  profile: PlayerProfile;
  progress: Record<LevelKey, LevelProgress>;
  isOnline: boolean;
  showOfflineChip: boolean;
  showInstallBanner: boolean;
  canNativeInstall: boolean;
  onNativeInstall: () => void;
  onDismissInstall: () => void;
  onSelectKingdom: (kingdom: KingdomId) => void;
  onOpenCodex: () => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
}

export const WorldMapScreen: React.FC<WorldMapScreenProps> = ({
  profile,
  progress,
  isOnline,
  showOfflineChip,
  showInstallBanner,
  canNativeInstall,
  onNativeInstall,
  onDismissInstall,
  onSelectKingdom,
  onOpenCodex,
  onOpenProfile,
  onOpenSettings,
}) => {
  const getKingdomSummary = (kingdom: KingdomId) => {
    let stars = 0;
    let passedLevels = 0;
    for (const stage of STAGE_ORDER) {
      for (let lv = 1; lv <= 100; lv++) {
        const rec = progress[formatLevelKey(kingdom, stage, lv)];
        if (rec) {
          stars += rec.stars;
          if (rec.stars > 0) passedLevels++;
        }
      }
    }
    return { stars, passedLevels };
  };

  return (
    <div className="bq-shell">
      <header className="bq-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <IconCompass size={26} />
          <div>
            <strong className="bq-display" style={{ fontSize: '1.25rem' }}>
              {t('map.worldTitle')}
            </strong>
            <div style={{ fontSize: '0.82rem', color: 'var(--bq-ink-soft)' }}>
              {profile.callsign} · <span className="bq-mono">{profile.xp} XP</span> ·{' '}
              <span className="bq-mono">{profile.coins} coins</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {!isOnline || showOfflineChip ? (
            <span className="bq-badge-chip" style={{ borderColor: 'var(--bq-success)', color: 'var(--bq-success)' }}>
              {t('map.offlineChip')}
            </span>
          ) : null}
          <Button variant="secondary" onClick={onOpenCodex}>
            <IconBook size={18} /> Codex
          </Button>
          <Button variant="secondary" onClick={onOpenProfile}>
            <IconUser size={18} /> Profile
          </Button>
          <Button variant="secondary" onClick={onOpenSettings}>
            <IconSettings size={18} /> Settings
          </Button>
        </div>
      </header>

      <main className="bq-container">
        <div style={{ marginBottom: '1.25rem' }}>
          <h1 className="bq-display" style={{ margin: '0 0 0.25rem', fontSize: '1.9rem' }}>
            Nine Knowledge Kingdoms
          </h1>
          <p style={{ margin: 0, color: 'var(--bq-ink-soft)' }}>{t('map.worldSubtitle')}</p>
        </div>

        {showInstallBanner ? (
          <div
            className="bq-panel"
            style={{
              padding: '1rem 1.25rem',
              marginBottom: '1.25rem',
              borderColor: 'var(--bq-gold)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div>
              <strong>{t('map.installTitle')}</strong>
              {!canNativeInstall ? (
                <div style={{ fontSize: '0.88rem', color: 'var(--bq-ink-soft)' }}>
                  {t('map.installIos')}
                </div>
              ) : null}
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {canNativeInstall ? (
                <Button variant="primary" onClick={onNativeInstall}>
                  {t('map.installAction')}
                </Button>
              ) : null}
              <Button variant="ghost" onClick={onDismissInstall}>
                Dismiss
              </Button>
            </div>
          </div>
        ) : null}

        <div className="bq-islands-grid">
          {KINGDOM_ORDER.map((kId, idx) => {
            const meta = KINGDOMS[kId];
            const summary = getKingdomSummary(kId);
            const hasCrown = profile.crowns.some((c) => c.startsWith(`${kId}:`));
            return (
              <button
                key={kId}
                type="button"
                className={`bq-panel bq-island-card ${idx % 2 === 0 ? 'bq-bob' : ''}`}
                style={{ borderColor: meta.energyColor }}
                onClick={() => onSelectKingdom(kId)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    className="bq-mono"
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: meta.energyColor,
                      textTransform: 'uppercase',
                    }}
                  >
                    {meta.subject}
                  </span>
                  <span className="bq-badge-chip bq-mono">
                    <IconStar size={14} filled={summary.stars > 0} /> {summary.stars}
                    {hasCrown ? <IconCrown size={14} /> : null}
                  </span>
                </div>

                <h2 className="bq-display" style={{ margin: 0, fontSize: '1.35rem' }}>
                  {meta.shortName}
                </h2>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--bq-ink-soft)' }}>
                  {meta.worldIdentity}
                </p>

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: '0.5rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.84rem',
                    color: 'var(--bq-ink-soft)',
                  }}
                >
                  <span>Mechanic: {meta.mechanicTitle}</span>
                  <span className="bq-mono">{summary.passedLevels}/400</span>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
};
