import type React from 'react';
import { useRef, useState } from 'react';
import { CONFIG } from '../../engine/config';
import { KINGDOM_ORDER, KINGDOMS } from '../../engine/kingdoms';
import type { BootState, KingdomId, MasteryRecord, PlayerProfile, PlayerSettings } from '../../engine/types';
import { t } from '../../i18n/t';
import { Button } from '../primitives/Button';
import { Field } from '../primitives/Field';
import { IconArrowLeft, IconBook, IconCrown, IconDownload, IconShield, IconUpload } from '../primitives/Icons';
import { Modal } from '../primitives/Modal';
import { SafeRichText } from '../primitives/SafeRichText';
import { Slider } from '../primitives/Slider';
import { Toggle } from '../primitives/Toggle';

// ---- KNOWLEDGE CODEX SCREEN ----
interface CodexScreenProps {
  unlockedTopics: Record<string, string>;
  entries: { topic: string; kingdom: KingdomId; samplePrompt: string; explanation: string }[];
  onBack: () => void;
}

export const CodexScreen: React.FC<CodexScreenProps> = ({ unlockedTopics, entries, onBack }) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'entries' | 'formulas'>('entries');

  const filtered = entries.filter(
    (e) =>
      e.topic.toLowerCase().includes(query.toLowerCase()) ||
      e.explanation.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="bq-shell">
      <header className="bq-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Button variant="secondary" onClick={onBack}>
            <IconArrowLeft size={18} /> Atlas
          </Button>
          <h1 className="bq-display" style={{ margin: 0, fontSize: '1.45rem' }}>
            <IconBook size={22} /> Knowledge Codex
          </h1>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Button variant={tab === 'entries' ? 'primary' : 'secondary'} onClick={() => setTab('entries')}>
            Topic Cards ({Object.keys(unlockedTopics).length})
          </Button>
          <Button variant={tab === 'formulas' ? 'primary' : 'secondary'} onClick={() => setTab('formulas')}>
            Formula Sheets
          </Button>
        </div>
      </header>

      <main className="bq-container">
        {tab === 'entries' ? (
          <>
            <div style={{ maxWidth: 420, marginBottom: '1rem' }}>
              <Field label="Search topics or explanations" value={query} onChange={setQuery} />
            </div>
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              {filtered.map((entry) => {
                const isUnlocked = unlockedTopics[entry.topic] !== undefined;
                const meta = KINGDOMS[entry.kingdom];
                return (
                  <article key={entry.topic} className="bq-panel" style={{ padding: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <strong className="bq-mono" style={{ color: meta.energyColor }}>
                        {meta.shortName} · {entry.topic}
                      </strong>
                      <span className="bq-badge-chip">
                        {isUnlocked ? 'Unlocked' : 'Solve once to unlock'}
                      </span>
                    </div>
                    {isUnlocked ? (
                      <p style={{ margin: '0.5rem 0 0' }}>
                        <SafeRichText text={entry.explanation} />
                      </p>
                    ) : (
                      <p style={{ margin: '0.5rem 0 0', color: 'var(--bq-ink-soft)' }}>
                        Answer a challenge on this topic correctly to record its worked card in your Codex.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {KINGDOM_ORDER.map((kId) => {
              const meta = KINGDOMS[kId];
              return (
                <section key={kId} className="bq-panel" style={{ padding: '1rem' }}>
                  <h2 className="bq-display" style={{ margin: '0 0 0.5rem', color: meta.energyColor }}>
                    {meta.name}
                  </h2>
                  {meta.formulas.map((f) => (
                    <div key={f.title} className="bq-panel-ink" style={{ padding: '0.65rem 0.85rem', marginBottom: '0.45rem' }}>
                      <strong>{f.title}: </strong>
                      <SafeRichText text={f.formula} />
                      <div style={{ fontSize: '0.85rem', color: 'var(--bq-ink-soft)' }}>{f.note}</div>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

// ---- PROFILE SCREEN ----
const COSMETIC_SHOP = [
  { id: 'quill-pennant', name: 'Quill Pennant', cost: 0 },
  { id: 'emerald-astrolabe', name: 'Emerald Astrolabe Cloak', cost: 30 },
  { id: 'quantum-halo', name: 'Quantum Halo Crest', cost: 60 },
  { id: 'sovereign-sigil', name: 'Sovereign Ink Sigil', cost: 100 },
] as const;

interface ProfileScreenProps {
  profile: PlayerProfile;
  mastery: Record<string, MasteryRecord>;
  onPurchaseCosmetic: (id: string, cost: number) => Promise<{ ok: boolean; error?: string }>;
  onBack: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  mastery,
  onPurchaseCosmetic,
  onBack,
}) => {
  const [shopMsg, setShopMsg] = useState<string | null>(null);
  const masteryList = Object.values(mastery);

  return (
    <div className="bq-shell">
      <header className="bq-topbar">
        <Button variant="secondary" onClick={onBack}>
          <IconArrowLeft size={18} /> Atlas
        </Button>
        <strong className="bq-display" style={{ fontSize: '1.35rem' }}>
          Explorer Pedestal: {profile.callsign}
        </strong>
        <span className="bq-badge-chip bq-mono">{profile.coins} coins</span>
      </header>

      <main className="bq-container" style={{ display: 'grid', gap: '1.25rem' }}>
        <section className="bq-panel" style={{ padding: '1.25rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <span className="bq-badge-chip bq-mono">XP: {profile.xp}</span>
          <span className="bq-badge-chip">
            <IconShield size={15} /> Boss Badges: {profile.badges.length}
          </span>
          <span className="bq-badge-chip">
            <IconCrown size={15} /> Guardian Crowns: {profile.crowns.length}
          </span>
          <span className="bq-badge-chip">Exam Seals: {profile.examSeals.length}</span>
        </section>

        <section className="bq-panel" style={{ padding: '1.25rem' }}>
          <h2 className="bq-display" style={{ marginTop: 0 }}>
            Mastery Constellation
          </h2>
          {masteryList.length === 0 ? (
            <p style={{ color: 'var(--bq-ink-soft)' }}>
              Complete your first mission to light up topic stars in your constellation.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.65rem' }}>
              {masteryList.map((m) => {
                const band =
                  m.mastery >= CONFIG.MASTERED_THRESHOLD
                    ? 'Mastered'
                    : m.mastery >= CONFIG.WEAK_TOPIC_THRESHOLD
                      ? 'Developing'
                      : 'Needs Practice';
                return (
                  <div key={m.topic} className="bq-panel-ink" style={{ padding: '0.75rem' }}>
                    <div className="bq-mono" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                      {m.topic}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--bq-ink-soft)' }}>
                      {m.mastery}% · {band}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bq-panel" style={{ padding: '1.25rem' }}>
          <h2 className="bq-display" style={{ marginTop: 0 }}>
            Cosmetic Atelier (No Gameplay Advantage)
          </h2>
          {shopMsg ? <p style={{ color: 'var(--bq-gold)' }}>{shopMsg}</p> : null}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.75rem' }}>
            {COSMETIC_SHOP.map((c) => {
              const owned = profile.cosmeticsOwned.includes(c.id);
              const equipped = profile.cosmeticsEquipped.includes(c.id);
              return (
                <div key={c.id} className="bq-panel-ink" style={{ padding: '0.9rem', display: 'grid', gap: '0.5rem' }}>
                  <strong>{c.name}</strong>
                  <span className="bq-mono" style={{ fontSize: '0.85rem', color: 'var(--bq-ink-soft)' }}>
                    {owned ? (equipped ? 'Equipped' : 'Owned') : `${c.cost} coins`}
                  </span>
                  <Button
                    variant={equipped ? 'secondary' : 'primary'}
                    onClick={async () => {
                      const res = await onPurchaseCosmetic(c.id, c.cost);
                      setShopMsg(res.ok ? `${c.name} equipped.` : res.error ?? 'Unable to equip.');
                    }}
                  >
                    {equipped ? 'Equipped' : owned ? 'Equip' : 'Unlock'}
                  </Button>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};

// ---- SETTINGS & DATA SCREEN ----
interface SettingsScreenProps {
  profile: PlayerProfile;
  settings: PlayerSettings;
  onUpdateSettings: (patch: Partial<PlayerSettings>) => Promise<void>;
  onUpdateCallsign: (callsign: string) => Promise<{ ok: boolean; error?: string }>;
  onExportSave: () => Promise<{ filename: string; json: string }>;
  onImportSave: (rawText: string) => Promise<{ ok: true; hashWarn: boolean } | { ok: false; error: string }>;
  onEraseAll: () => Promise<void>;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  profile,
  settings,
  onUpdateSettings,
  onUpdateCallsign,
  onExportSave,
  onImportSave,
  onEraseAll,
  onBack,
}) => {
  const [callsignDraft, setCallsignDraft] = useState(profile.callsign);
  const [callsignErr, setCallsignErr] = useState<string | undefined>();
  const [dataStatus, setDataStatus] = useState<string | null>(null);
  const [pendingImportText, setPendingImportText] = useState<string | null>(null);
  const [eraseModal, setEraseModal] = useState(false);
  const [eraseText, setEraseText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDownload = async () => {
    const { filename, json } = await onExportSave();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDataStatus(`Exported ${filename}`);
  };

  const handleFileChosen = async (file: File) => {
    if (file.size > CONFIG.IMPORT_MAX_BYTES) {
      setDataStatus('File rejected: exceeds 2 MB limit.');
      return;
    }
    const text = await file.text();
    setPendingImportText(text);
  };

  return (
    <div className="bq-shell">
      <header className="bq-topbar">
        <Button variant="secondary" onClick={onBack}>
          <IconArrowLeft size={18} /> Atlas
        </Button>
        <h1 className="bq-display" style={{ margin: 0, fontSize: '1.4rem' }}>
          {t('settings.title')}
        </h1>
        <span className="bq-mono" style={{ fontSize: '0.85rem' }}>
          v3.2.0
        </span>
      </header>

      <main className="bq-container" style={{ display: 'grid', gap: '1.25rem', maxWidth: 820 }}>
        <section className="bq-panel" style={{ padding: '1.25rem', display: 'grid', gap: '0.75rem' }}>
          <h2 className="bq-display" style={{ margin: 0 }}>
            Identity (Local Only)
          </h2>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <Field
                label="Callsign"
                value={callsignDraft}
                maxLength={24}
                helperError={callsignErr}
                onChange={(v) => {
                  setCallsignDraft(v);
                  setCallsignErr(undefined);
                }}
              />
            </div>
            <Button
              variant="secondary"
              onClick={async () => {
                const res = await onUpdateCallsign(callsignDraft);
                if (!res.ok) setCallsignErr(res.error);
                else setDataStatus('Callsign updated locally.');
              }}
            >
              Save Callsign
            </Button>
          </div>
        </section>

        <section className="bq-panel" style={{ padding: '1.25rem', display: 'grid', gap: '0.65rem' }}>
          <h2 className="bq-display" style={{ margin: 0 }}>
            Audio, Display & Accessibility
          </h2>
          <Toggle
            label="Sound Effects (Synthesized Offline)"
            checked={settings.audioEnabled}
            onChange={(v) => void onUpdateSettings({ audioEnabled: v })}
          />
          <Toggle
            label="Night Atlas Dark Theme"
            checked={settings.theme === 'dark'}
            onChange={(v) => void onUpdateSettings({ theme: v ? 'dark' : 'light' })}
          />
          <Toggle
            label="Reduce Motion"
            description="Replaces parallax, particles, and camera movement with calm cross-fades"
            checked={settings.reducedMotion}
            onChange={(v) => void onUpdateSettings({ reducedMotion: v })}
          />
          <Toggle
            label="High Contrast Palette"
            checked={settings.highContrast}
            onChange={(v) => void onUpdateSettings({ highContrast: v })}
          />
          <Toggle
            label="Dyslexia-Friendly Spacing"
            checked={settings.dyslexiaFont}
            onChange={(v) => void onUpdateSettings({ dyslexiaFont: v })}
          />
          <Slider
            label="Text Size Scale"
            value={settings.textScalePercent}
            min={90}
            max={150}
            step={5}
            unit="%"
            onChange={(v) => void onUpdateSettings({ textScalePercent: v })}
          />
        </section>

        <section className="bq-panel" style={{ padding: '1.25rem', display: 'grid', gap: '0.85rem' }}>
          <h2 className="bq-display" style={{ margin: 0 }}>
            Your Data
          </h2>
          {dataStatus ? (
            <div className="bq-panel-ink" style={{ padding: '0.65rem 0.85rem' }} role="status">
              {dataStatus}
            </div>
          ) : null}
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={() => void handleDownload()}>
              <IconDownload size={17} /> {t('settings.export')}
            </Button>
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              <IconUpload size={17} /> {t('settings.import')}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".bqsave,.json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileChosen(file);
                e.target.value = '';
              }}
            />
            <Button variant="primary" onClick={() => setEraseModal(true)}>
              {t('settings.erase')}
            </Button>
          </div>
        </section>

        <section className="bq-panel" style={{ padding: '1.25rem' }}>
          <h2 className="bq-display" style={{ marginTop: 0 }}>
            About & Zero-Data Privacy
          </h2>
          <p>{t('privacy.banner')}</p>
          <p style={{ fontSize: '0.9rem', color: 'var(--bq-ink-soft)', marginBottom: 0 }}>
            {t('privacy.disclaimer')}
          </p>
        </section>
      </main>

      <Modal
        open={pendingImportText !== null}
        title="Replace my progress with this file?"
        onClose={() => setPendingImportText(null)}
      >
        <p>
          Your current save will be backed up first. The file is verified for schema, ranges, and
          logical consistency before loading.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <Button variant="secondary" onClick={() => setPendingImportText(null)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              if (!pendingImportText) return;
              const res = await onImportSave(pendingImportText);
              setPendingImportText(null);
              if (res.ok) {
                setDataStatus(
                  res.hashWarn
                    ? 'Progress imported (checksum differed; schema & progression verified).'
                    : 'Progress imported successfully.',
                );
              } else {
                setDataStatus(`Import rejected: ${res.error}`);
              }
            }}
          >
            Replace Progress
          </Button>
        </div>
      </Modal>

      <Modal open={eraseModal} title="Erase All Local Progress" onClose={() => setEraseModal(false)}>
        <p>{t('settings.eraseConfirmPrompt')}</p>
        <Field label="Confirmation word" value={eraseText} onChange={setEraseText} mono />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.75rem' }}>
          <Button variant="secondary" onClick={() => setEraseModal(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={eraseText.trim() !== 'ERASE'}
            onClick={async () => {
              setEraseModal(false);
              setEraseText('');
              await onEraseAll();
            }}
          >
            Confirm Erase
          </Button>
        </div>
      </Modal>
    </div>
  );
};

// ---- RECOVERY SCREEN (AT-18) ----
interface RecoveryScreenProps {
  bootState: BootState;
  onRestoreBackup: () => Promise<void>;
  onExportDamaged: () => Promise<void>;
  onStartFresh: () => Promise<void>;
}

export const RecoveryScreen: React.FC<RecoveryScreenProps> = ({
  bootState,
  onRestoreBackup,
  onExportDamaged,
  onStartFresh,
}) => (
  <main className="bq-container" style={{ maxWidth: 620, display: 'grid', placeItems: 'center', minHeight: '90vh' }}>
    <section className="bq-panel" style={{ padding: '2rem', borderColor: 'var(--bq-warn)', display: 'grid', gap: '1rem' }}>
      <h1 className="bq-display" style={{ margin: 0 }}>
        {t('recovery.title')}
      </h1>
      <p style={{ margin: 0 }}>{bootState.recoveryReason ?? t('recovery.body')}</p>
      <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
        <Button variant="primary" onClick={() => void onRestoreBackup()}>
          {t('recovery.restore')}
        </Button>
        <Button variant="secondary" onClick={() => void onExportDamaged()}>
          {t('recovery.exportDamaged')}
        </Button>
        <Button variant="ghost" onClick={() => void onStartFresh()}>
          {t('recovery.fresh')}
        </Button>
      </div>
    </section>
  </main>
);
