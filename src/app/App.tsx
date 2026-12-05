import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { synthAudio } from '../audio/synthAudio';
import { KINGDOMS } from '../engine/kingdoms';
import { parseLevelKey } from '../engine/scoring';
import type {
  BootState,
  ChallengeOutcome,
  ChallengeView,
  ExamPaperRecord,
  KingdomId,
  LevelKey,
  LevelResult,
  PlayerInput,
  Stage,
} from '../engine/types';
import { t } from '../i18n/t';
import { initServiceWorker, requestPersistentStorage, type SwController } from '../pwa/registerSw';
import { AtlasGrain } from '../ui/fx/AtlasGrain';
import { MissionPrepModal } from '../ui/components/MissionPrepModal';
import { Button } from '../ui/primitives/Button';
import { Modal } from '../ui/primitives/Modal';
import { Toast } from '../ui/primitives/Toast';
import { BootScreen, TitleScreen } from '../ui/screens/BootAndTitleScreen';
import {
  CodexScreen,
  ProfileScreen,
  RecoveryScreen,
  SettingsScreen,
} from '../ui/screens/CodexProfileSettingsScreens';
import { ExamSimulationScreen } from '../ui/screens/ExamSimulationScreen';
import { KingdomAndLevelScreen } from '../ui/screens/KingdomAndLevelScreen';
import { MissionScreen } from '../ui/screens/MissionScreen';
import { ResultsScreen } from '../ui/screens/ResultsScreen';
import { WorldMapScreen } from '../ui/screens/WorldMapScreen';
import { createEngineClient } from '../workers/rpc';

type Screen =
  | { name: 'boot' }
  | { name: 'title' }
  | { name: 'world' }
  | { name: 'kingdom'; kingdom: KingdomId; stage: Stage }
  | {
      name: 'mission';
      attemptId: string;
      levelKey: LevelKey;
      views: ChallengeView[];
      initialIndex: number;
      initialOutcomes: ChallengeOutcome[];
      initialHintsRevealed: Record<number, number>;
      initialElapsedSeconds: number;
    }
  | { name: 'results'; result: LevelResult }
  | { name: 'codex' }
  | { name: 'profile' }
  | { name: 'settings' }
  | { name: 'exam'; kingdom: KingdomId };

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const App: React.FC = () => {
  const engine = useMemo(() => createEngineClient(), []);
  const swRef = useRef<SwController | null>(null);

  const [bootState, setBootState] = useState<BootState | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'boot' });
  const [codexEntries, setCodexEntries] = useState<
    { topic: string; kingdom: KingdomId; samplePrompt: string; explanation: string }[]
  >([]);
  const [examHistory, setExamHistory] = useState<ExamPaperRecord[]>([]);
  const [prepTarget, setPrepTarget] = useState<LevelKey | null>(null);
  const [resumePromptOpen, setResumePromptOpen] = useState(false);

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [showOfflineChip, setShowOfflineChip] = useState(false);
  const [updateToastVisible, setUpdateToastVisible] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [installDismissed, setInstallDismissed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const refreshBootState = async () => {
    const state = await engine.boot();
    setBootState(state);
    return state;
  };

  useEffect(() => {
    let active = true;
    const minDelay = new Promise((r) => setTimeout(r, 650));

    void (async () => {
      const [state, entries] = await Promise.all([
        engine.boot(),
        engine.getCodexEntries(),
        minDelay,
      ]);
      if (!active) return;
      setBootState(state);
      setCodexEntries(entries);
      if (state.status === 'READY') {
        setScreen(state.profile.tutorialDone ? { name: 'world' } : { name: 'title' });
        if (state.inProgress) {
          setResumePromptOpen(true);
        }
      }
    })();

    swRef.current = initServiceWorker(() => {
      setUpdateToastVisible(true);
    });

    const onOffline = () => {
      setIsOnline(false);
      setShowOfflineChip(true);
      setTimeout(() => setShowOfflineChip(false), 3000);
    };
    const onOnline = () => setIsOnline(true);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    return () => {
      active = false;
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, [engine]);

  // Sync theme, accessibility attributes & audio setting to document root
  useEffect(() => {
    if (!bootState) return;
    const s = bootState.settings;
    const root = document.documentElement;
    root.setAttribute('data-theme', s.theme);
    root.setAttribute('data-contrast', s.highContrast ? 'high' : 'normal');
    root.setAttribute('data-dyslexia', s.dyslexiaFont ? 'true' : 'false');
    root.setAttribute('data-reduced-motion', s.reducedMotion ? 'true' : 'false');
    root.style.setProperty('--bq-text-scale', String(s.textScalePercent / 100));
    synthAudio.setEnabled(s.audioEnabled);
  }, [bootState]);

  const launchMission = async (levelKey: LevelKey, resume = false) => {
    const started = await engine.startLevel(levelKey, resume);
    if (started.status === 'LOCKED') {
      setToastMsg(started.message);
      return;
    }
    setScreen({
      name: 'mission',
      attemptId: started.attemptId,
      levelKey: started.levelKey,
      views: started.challengeViews,
      initialIndex: started.currentIndex,
      initialOutcomes: started.outcomes,
      initialHintsRevealed: started.hintsRevealedByIndex,
      initialElapsedSeconds: started.elapsedSeconds,
    });
  };

  const handleSelectLevelNode = (levelKey: LevelKey) => {
    if (!bootState) return;
    const { kingdom } = parseLevelKey(levelKey);
    if (bootState.settings.skipPrepKingdoms.includes(kingdom)) {
      void launchMission(levelKey, false);
    } else {
      setPrepTarget(levelKey);
    }
  };

  if (!bootState || screen.name === 'boot') {
    return (
      <>
        <AtlasGrain />
        <BootScreen
          onSkip={() => {
            if (bootState?.status === 'READY') {
              setScreen(bootState.profile.tutorialDone ? { name: 'world' } : { name: 'title' });
            }
          }}
        />
      </>
    );
  }

  if (bootState.status === 'RECOVERY_NEEDED') {
    return (
      <>
        <AtlasGrain />
        <RecoveryScreen
          bootState={bootState}
          onRestoreBackup={async () => {
            const ok = await engine.restoreBackup();
            if (ok) {
              const s = await refreshBootState();
              setScreen(s.profile.tutorialDone ? { name: 'world' } : { name: 'title' });
            } else {
              setToastMsg('No clean shadow backup was found.');
            }
          }}
          onExportDamaged={async () => {
            const { filename, json } = await engine.exportSave();
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `damaged-${filename}`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }}
          onStartFresh={async () => {
            const s = await engine.eraseAll();
            setBootState(s);
            setScreen({ name: 'title' });
          }}
        />
      </>
    );
  }

  const passedLevelsCount = Object.values(bootState.progress).filter((p) => p.stars > 0).length;
  const isMapScreen = screen.name === 'world' || screen.name === 'kingdom';
  const prepParsed = prepTarget ? parseLevelKey(prepTarget) : null;

  return (
    <>
      <AtlasGrain />

      {screen.name === 'title' ? (
        <TitleScreen
          profile={bootState.profile}
          onUpdateProfile={async (patch) => {
            const res = await engine.updateProfile(patch);
            if (res.ok) {
              setBootState((prev) => (prev ? { ...prev, profile: res.profile } : prev));
              return { ok: true };
            }
            return { ok: false, error: res.error };
          }}
          onEnterAtlas={() => setScreen({ name: 'world' })}
        />
      ) : null}

      {screen.name === 'world' ? (
        <WorldMapScreen
          profile={bootState.profile}
          progress={bootState.progress}
          isOnline={isOnline}
          showOfflineChip={showOfflineChip}
          showInstallBanner={passedLevelsCount >= 3 && !installDismissed}
          canNativeInstall={installPromptEvent !== null}
          onNativeInstall={() => {
            if (!installPromptEvent) return;
            void installPromptEvent.prompt().then(() => setInstallPromptEvent(null));
          }}
          onDismissInstall={() => setInstallDismissed(true)}
          onSelectKingdom={(k) => setScreen({ name: 'kingdom', kingdom: k, stage: 'easy' })}
          onOpenCodex={() => setScreen({ name: 'codex' })}
          onOpenProfile={() => setScreen({ name: 'profile' })}
          onOpenSettings={() => setScreen({ name: 'settings' })}
        />
      ) : null}

      {screen.name === 'kingdom' ? (
        <KingdomAndLevelScreen
          kingdom={screen.kingdom}
          activeStage={screen.stage}
          progress={bootState.progress}
          onChangeStage={(stage) =>
            setScreen({ name: 'kingdom', kingdom: screen.kingdom, stage })
          }
          onSelectLevel={handleSelectLevelNode}
          onOpenExamMode={async () => {
            const hist = await engine.getExamHistory();
            setExamHistory(hist);
            setScreen({ name: 'exam', kingdom: screen.kingdom });
          }}
          onBackToAtlas={() => setScreen({ name: 'world' })}
        />
      ) : null}

      {screen.name === 'mission' ? (
        <MissionScreen
          attemptId={screen.attemptId}
          levelKey={screen.levelKey}
          views={screen.views}
          initialIndex={screen.initialIndex}
          initialOutcomes={screen.initialOutcomes}
          initialHintsRevealed={screen.initialHintsRevealed}
          initialElapsedSeconds={screen.initialElapsedSeconds}
          reducedMotion={bootState.settings.reducedMotion}
          onRequestHint={(attId, idx) => engine.requestHint(attId, idx)}
          onSubmitAnswer={(attId, idx, inp: PlayerInput) =>
            engine.submitAnswer(attId, idx, inp)
          }
          onCompleteLevel={async (attId) => {
            const result = await engine.completeLevel(attId);
            await refreshBootState();
            if (result.passed) {
              void requestPersistentStorage();
            }
            setScreen({ name: 'results', result });
          }}
          onAutosave={(sec) => engine.saveInProgressAttempt(sec)}
          onAbandonToMap={() => {
            const { kingdom, stage } = parseLevelKey(screen.levelKey);
            setScreen({ name: 'kingdom', kingdom, stage });
          }}
        />
      ) : null}

      {screen.name === 'results' ? (
        <ResultsScreen
          result={screen.result}
          onRetry={(lKey) => void launchMission(lKey, false)}
          onNextLevel={(nextKey) => handleSelectLevelNode(nextKey)}
          onBackToMap={() => {
            const { kingdom, stage } = parseLevelKey(screen.result.levelKey);
            setScreen({ name: 'kingdom', kingdom, stage });
          }}
        />
      ) : null}

      {screen.name === 'codex' ? (
        <CodexScreen
          unlockedTopics={bootState.codex}
          entries={codexEntries}
          onBack={() => setScreen({ name: 'world' })}
        />
      ) : null}

      {screen.name === 'profile' ? (
        <ProfileScreen
          profile={bootState.profile}
          mastery={bootState.mastery}
          onPurchaseCosmetic={async (id, cost) => {
            const res = await engine.purchaseCosmetic(id, cost);
            if (res.ok) {
              setBootState((prev) => (prev ? { ...prev, profile: res.profile } : prev));
              return { ok: true };
            }
            return { ok: false, error: res.error };
          }}
          onBack={() => setScreen({ name: 'world' })}
        />
      ) : null}

      {screen.name === 'settings' ? (
        <SettingsScreen
          profile={bootState.profile}
          settings={bootState.settings}
          onUpdateSettings={async (patch) => {
            const nextSettings = await engine.updateSettings(patch);
            setBootState((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
          }}
          onUpdateCallsign={async (callsign) => {
            const res = await engine.updateProfile({ callsign });
            if (res.ok) {
              setBootState((prev) => (prev ? { ...prev, profile: res.profile } : prev));
              return { ok: true };
            }
            return { ok: false, error: res.error };
          }}
          onExportSave={() => engine.exportSave()}
          onImportSave={async (rawText) => {
            const res = await engine.importSave(rawText);
            if (res.ok) {
              await refreshBootState();
            }
            return res;
          }}
          onEraseAll={async () => {
            const fresh = await engine.eraseAll();
            setBootState(fresh);
            setScreen({ name: 'title' });
          }}
          onBack={() => setScreen({ name: 'world' })}
        />
      ) : null}

      {screen.name === 'exam' ? (
        <ExamSimulationScreen
          kingdom={screen.kingdom}
          history={examHistory}
          onStartExam={(k, preset) => engine.startExam(k, preset)}
          onSubmitExam={async (exId, inputs, sec) => {
            const rec = await engine.submitExam(exId, inputs, sec);
            const [hist] = await Promise.all([engine.getExamHistory(), refreshBootState()]);
            setExamHistory(hist);
            return rec;
          }}
          onBack={() =>
            setScreen({ name: 'kingdom', kingdom: screen.kingdom, stage: 'hell' })
          }
        />
      ) : null}

      {/* Mission Prep Notice (§4.7) */}
      {prepTarget && prepParsed ? (
        <MissionPrepModal
          open
          kingdom={prepParsed.kingdom}
          stage={prepParsed.stage}
          level={prepParsed.level}
          onCancel={() => setPrepTarget(null)}
          onStart={async (skipAgain) => {
            const target = prepTarget;
            setPrepTarget(null);
            if (skipAgain && !bootState.settings.skipPrepKingdoms.includes(prepParsed.kingdom)) {
              const nextSettings = await engine.updateSettings({
                skipPrepKingdoms: [...bootState.settings.skipPrepKingdoms, prepParsed.kingdom],
              });
              setBootState((prev) => (prev ? { ...prev, settings: nextSettings } : prev));
            }
            void launchMission(target, false);
          }}
        />
      ) : null}

      {/* Crash / In-progress Resume Modal (AT-13) */}
      <Modal
        open={resumePromptOpen && bootState.inProgress !== undefined}
        title="Resume Interrupted Mission?"
      >
        {bootState.inProgress ? (
          <>
            <p>
              You have an active expedition in{' '}
              <strong>
                {KINGDOMS[parseLevelKey(bootState.inProgress.levelKey).kingdom].shortName} Level{' '}
                {parseLevelKey(bootState.inProgress.levelKey).level}
              </strong>{' '}
              (challenge {bootState.inProgress.currentIndex + 1}).
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <Button
                variant="secondary"
                onClick={async () => {
                  await engine.abandonInProgress();
                  setResumePromptOpen(false);
                  await refreshBootState();
                }}
              >
                Abandon
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const key = bootState.inProgress?.levelKey;
                  setResumePromptOpen(false);
                  if (key) void launchMission(key, true);
                }}
              >
                Continue Mission
              </Button>
            </div>
          </>
        ) : null}
      </Modal>

      {/* SW update toast ONLY on map screens (§9.6, AT-17) */}
      {updateToastVisible && isMapScreen ? (
        <Toast
          message={t('map.updateReady')}
          actionLabel={t('map.updateNow')}
          onAction={() => void swRef.current?.applyUpdate()}
          onDismiss={() => setUpdateToastVisible(false)}
        />
      ) : null}

      {toastMsg ? (
        <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
      ) : null}
    </>
  );
};
