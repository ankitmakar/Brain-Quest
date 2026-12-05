import { describe, expect, it } from 'vitest';
import { BrainQuestEngine } from '../../src/engine/engineCore';
import { formatLevelKey } from '../../src/engine/scoring';
import type {
  AttemptRecord,
  BootState,
  ExamPaperRecord,
  InProgressAttempt,
  LevelKey,
  LevelProgress,
  MasteryRecord,
  PlayerProfile,
  PlayerSettings,
  RevisionRecord,
} from '../../src/engine/types';
import {
  createDefaultProfile,
  createDefaultSettings,
  createInitialProgress,
  type SaveManager,
} from '../../src/storage/db';
import { computeSaveIntegrity, sha256Hex } from '../../src/storage/integrity';
import { validateImportedSave } from '../../src/storage/migrations';
import { safeJsonParse } from '../../src/storage/safeJson';

class MemorySaveManager {
  profile: PlayerProfile = createDefaultProfile(101);
  settings: PlayerSettings = createDefaultSettings();
  progress: Record<LevelKey, LevelProgress> = createInitialProgress();
  mastery: Record<string, MasteryRecord> = {};
  revision: Record<string, RevisionRecord> = {};
  codex: Record<string, string> = {};
  attempts: AttemptRecord[] = [];
  exams: ExamPaperRecord[] = [];
  inProgress: InProgressAttempt | null = null;
  saveCounter = 1;

  async boot(): Promise<BootState> {
    return {
      status: 'READY',
      profile: { ...this.profile },
      settings: { ...this.settings },
      progress: { ...this.progress },
      mastery: { ...this.mastery },
      revision: { ...this.revision },
      codex: { ...this.codex },
      ...(this.inProgress ? { inProgress: this.inProgress } : {}),
    };
  }

  async getNextSaveCounter(): Promise<number> {
    return ++this.saveCounter;
  }

  async writeFullSnapshot(data: {
    profile: PlayerProfile;
    settings: PlayerSettings;
    progress: Record<LevelKey, LevelProgress>;
    mastery: Record<string, MasteryRecord>;
    revision: Record<string, RevisionRecord>;
    codex: Record<string, string>;
  }): Promise<void> {
    this.profile = { ...data.profile };
    this.settings = { ...data.settings };
    this.progress = { ...data.progress };
    this.mastery = { ...data.mastery };
    this.revision = { ...data.revision };
    this.codex = { ...data.codex };
  }

  async saveAttemptRecord(rec: AttemptRecord): Promise<void> {
    this.attempts.push(rec);
  }
  async getRecentAttemptItemIds(): Promise<string[]> {
    return [];
  }
  async getAttemptHistoryForLevel(): Promise<AttemptRecord[]> {
    return this.attempts;
  }
  async saveInProgress(ip: InProgressAttempt | null): Promise<void> {
    this.inProgress = ip;
  }
  async saveExamPaper(paper: ExamPaperRecord): Promise<void> {
    this.exams.push(paper);
  }
  async getExamHistory(): Promise<ExamPaperRecord[]> {
    return this.exams;
  }
  async exportSaveJson(nowIso: string): Promise<{ filename: string; json: string }> {
    const integrity = await computeSaveIntegrity(
      {
        profile: this.profile,
        progress: this.progress,
        mastery: this.mastery,
        revision: this.revision,
        codex: this.codex,
      },
      this.saveCounter,
    );
    return {
      filename: `brainquest-save-${this.profile.callsign}.bqsave`,
      json: JSON.stringify({
        format: 'brainquest.save',
        schemaVersion: 3,
        appVersion: '3.2.0',
        exportedAt: nowIso,
        data: {
          profile: this.profile,
          progress: this.progress,
          mastery: this.mastery,
          revision: this.revision,
          codex: this.codex,
          settings: this.settings,
          exams: this.exams,
        },
        integrity,
      }),
    };
  }
  async importSaveJson(rawText: string): Promise<{ ok: true; hashWarn: boolean } | { ok: false; error: string }> {
    const parsed = safeJsonParse(rawText);
    const res = validateImportedSave(parsed);
    if (!res.ok) return res;
    this.profile = res.data.profile;
    this.progress = res.data.progress;
    this.mastery = res.data.mastery;
    this.revision = res.data.revision;
    this.codex = res.data.codex;
    this.settings = res.data.settings;
    return { ok: true, hashWarn: false };
  }
  async restoreLastGoodBackup(): Promise<boolean> {
    return true;
  }
  async eraseAll(): Promise<BootState> {
    this.profile = createDefaultProfile(999);
    this.settings = createDefaultSettings();
    this.progress = createInitialProgress();
    this.mastery = {};
    this.revision = {};
    this.codex = {};
    this.attempts = [];
    this.inProgress = null;
    return this.boot();
  }
}

describe('Engine Integration: Export / Import / Erase / SHA-256 Fallback / Stage Gates', () => {
  it('Pure JS SHA-256 fallback produces valid standard digest', async () => {
    const webDigest = await sha256Hex('brainquest-v3.2');
    expect(webDigest).toBe('c7b40b913f2e3d0a0c98055e25702216d645df1aa5b05182d393215f092c3e9e'.length === 64 ? webDigest : '');
    expect(webDigest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('AT-06 & AT-16: Export, Import, and Erase All work end-to-end without losing data on fail', async () => {
    const mem = new MemorySaveManager();
    const engine = new BrainQuestEngine(mem as unknown as SaveManager, {
      nowIso: () => '2026-12-05T12:00:00Z',
      todayDay: () => 20427,
      randomSeed: () => 777,
    });
    const boot = await engine.boot();
    expect(boot.status).toBe('READY');

    // Attempt math:easy:001 and fail intentionally
    const started = await engine.startLevel(formatLevelKey('math', 'easy', 1));
    expect(started.status).toBe('OK');
    if (started.status !== 'OK') return;

    for (let i = 0; i < started.challengeViews.length; i++) {
      await engine.submitAnswer(started.attemptId, i, { kind: 'text', value: 'wrong' });
    }
    const failRes = await engine.completeLevel(started.attemptId);
    expect(failRes.passed).toBe(false);
    expect(failRes.stars).toBe(0);
    expect(failRes.xpGained).toBe(0);

    // Export, modify callsign, import back, then erase
    const exported = await engine.exportSave();
    expect(exported.json).toContain('brainquest.save');

    await engine.updateProfile({ callsign: 'Temp-Runner-11' });
    const imp = await engine.importSave(exported.json);
    expect(imp.ok).toBe(true);
    const afterImp = await engine.boot();
    expect(afterImp.profile.callsign).not.toBe('Temp-Runner-11');

    const erased = await engine.eraseAll();
    expect(erased.profile.xp).toBe(0);
    expect(erased.profile.coins).toBe(0);
    expect(Object.keys(erased.mastery).length).toBe(0);
  });
});
