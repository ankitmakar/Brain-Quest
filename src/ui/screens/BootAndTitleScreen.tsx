import type React from 'react';
import { useState } from 'react';
import type { PlayerProfile } from '../../engine/types';
import { t } from '../../i18n/t';
import { Button } from '../primitives/Button';
import { Field } from '../primitives/Field';
import { IconCheck, IconCrest, IconShield } from '../primitives/Icons';

export const PRESET_AVATARS = [
  { id: 'astro-owl', name: 'Astro Owl', motto: 'Sight beyond noise' },
  { id: 'solar-lynx', name: 'Solar Lynx', motto: 'Swift deduction' },
  { id: 'cipher-fox', name: 'Cipher Fox', motto: 'Pattern breaker' },
  { id: 'atlas-crane', name: 'Atlas Crane', motto: 'High-altitude view' },
  { id: 'forge-golem', name: 'Forge Golem', motto: 'Unshaken proof' },
  { id: 'quill-phoenix', name: 'Quill Phoenix', motto: 'Rise from retries' },
] as const;

interface BootScreenProps {
  onSkip: () => void;
}

export const BootScreen: React.FC<BootScreenProps> = ({ onSkip }) => (
  <main className="bq-boot-fallback" style={{ padding: '2rem' }}>
    <div style={{ display: 'grid', placeItems: 'center', gap: '1rem' }}>
      <IconCrest size={72} />
      <h1 className="bq-display bq-boot-crest" style={{ margin: 0 }}>
        {t('app.title')}
      </h1>
      <p className="bq-boot-sub" style={{ margin: 0 }}>
        {t('boot.loading')}
      </p>
      <Button variant="ghost" onClick={onSkip}>
        {t('boot.skip')}
      </Button>
    </div>
  </main>
);

interface TitleScreenProps {
  profile: PlayerProfile;
  onUpdateProfile: (patch: { callsign?: string; avatarId?: string; tutorialDone?: boolean }) => Promise<{
    ok: boolean;
    error?: string;
  }>;
  onEnterAtlas: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  onUpdateProfile,
  onEnterAtlas,
}) => {
  const [callsignDraft, setCallsignDraft] = useState(profile.callsign);
  const [callsignError, setCallsignError] = useState<string | undefined>();
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialChoice, setTutorialChoice] = useState<string | null>(null);

  const handleBegin = async () => {
    if (callsignDraft.trim() !== profile.callsign) {
      const res = await onUpdateProfile({ callsign: callsignDraft });
      if (!res.ok) {
        setCallsignError(res.error);
        return;
      }
    }
    setCallsignError(undefined);
    if (!profile.tutorialDone) {
      setShowTutorial(true);
    } else {
      onEnterAtlas();
    }
  };

  const finishTutorial = async () => {
    await onUpdateProfile({ tutorialDone: true });
    setShowTutorial(false);
    onEnterAtlas();
  };

  return (
    <main className="bq-container" style={{ display: 'grid', placeItems: 'center', minHeight: '95vh' }}>
      <section className="bq-panel" style={{ width: 'min(740px, 100%)', padding: '2rem', display: 'grid', gap: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <IconCrest size={48} />
          <div>
            <h1 className="bq-display" style={{ margin: 0, fontSize: '2.25rem', color: 'var(--bq-gold)' }}>
              {t('app.title')}
            </h1>
            <p style={{ margin: 0, color: 'var(--bq-ink-soft)' }}>{t('app.subtitle')}</p>
          </div>
        </div>

        <div className="bq-panel-ink" style={{ padding: '0.9rem', display: 'flex', gap: '0.65rem', alignItems: 'flex-start' }}>
          <IconShield size={20} />
          <p style={{ margin: 0, fontSize: '0.92rem' }}>{t('privacy.banner')}</p>
        </div>

        <Field
          label={t('title.callsignLabel')}
          value={callsignDraft}
          maxLength={24}
          onChange={(v) => {
            setCallsignDraft(v);
            setCallsignError(undefined);
          }}
          helperError={callsignError}
          onSubmit={handleBegin}
        />

        <div>
          <div className="bq-field-label" style={{ marginBottom: '0.5rem' }}>
            {t('title.avatarLabel')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.6rem' }}>
            {PRESET_AVATARS.map((av) => {
              const selected = profile.avatarId === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  className={`bq-choice-card ${selected ? 'is-selected' : ''}`}
                  onClick={() => void onUpdateProfile({ avatarId: av.id })}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{av.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--bq-ink-soft)' }}>{av.motto}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {showTutorial ? (
          <div className="bq-panel-ink" style={{ padding: '1rem', borderColor: 'var(--bq-energy)' }}>
            <h2 className="bq-display" style={{ marginTop: 0, fontSize: '1.2rem' }}>
              20-Second Orientation: Stabilise Your First Conduit
            </h2>
            <p>
              In every mission, answer challenges to build bridges across the arena. Need help? The first 2 hints are free!
              Quick practice: What is <strong>3/4 + 1/4</strong>?
            </p>
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
              {['0.5', '1', '2'].map((opt) => (
                <Button
                  key={opt}
                  variant={tutorialChoice === opt ? 'primary' : 'secondary'}
                  onClick={() => setTutorialChoice(opt)}
                >
                  {opt}
                </Button>
              ))}
            </div>
            {tutorialChoice === '1' ? (
              <div className="bq-status-correct" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
                <IconCheck size={16} /> Conduit locked! Ready for the Atlas.
              </div>
            ) : null}
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <Button variant="secondary" onClick={() => void finishTutorial()}>
                Skip & Enter Atlas
              </Button>
              <Button variant="primary" onClick={() => void finishTutorial()}>
                Enter World Map
              </Button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button variant="primary" onClick={() => void handleBegin()}>
              {profile.xp > 0 ? t('title.continue') : t('title.begin')}
            </Button>
          </div>
        )}
      </section>
    </main>
  );
};
