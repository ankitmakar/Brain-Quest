import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { generateCallsign } from '../engine/callsign';
import { CONFIG } from '../engine/config';
import { KINGDOM_ORDER } from '../engine/kingdoms';
import { formatLevelKey } from '../engine/scoring';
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
  SaveMeta,
} from '../engine/types';
import { computeSaveIntegrity } from './integrity';
import { validateImportedSave, validateProgressionConsistency } from './migrations';
import { canonicalJson, safeJsonParse } from './safeJson';

const DB_NAME = 'bq-v3';
const DB_VERSION = 1;
const APP_VERSION = '3.2.0';

interface ShadowBackup {
  id?: number;
  createdAt: string;
  saveCounter: number;
  snapshotJson: string;
}

interface BrainQuestDB extends DBSchema {
  meta: { key: string; value: SaveMeta };
  profile: { key: string; value: PlayerProfile };
  progress: { key: LevelKey; value: LevelProgress };
  mastery: { key: string; value: MasteryRecord };
  revision: { key: string; value: RevisionRecord };
  attempts: { key: number; value: AttemptRecord; indexes: { byLevel: LevelKey } };
  settings: { key: string; value: PlayerSettings };
  codex: { key: string; value: { topic: string; unlockedAt: string } };
  exams: { key: number; value: ExamPaperRecord };
  backups: { key: number; value: ShadowBackup };
  inprogress: { key: string; value: InProgressAttempt };
}

export function createDefaultProfile(seed: number): PlayerProfile {
  return {
    callsign: generateCallsign(seed),
    avatarId: 'astro-owl',
    cosmeticsOwned: ['astro-owl', 'quill-pennant'],
    cosmeticsEquipped: ['astro-owl'],
    coins: 0,
    xp: 0,
    badges: [],
    crowns: [],
    examSeals: [],
    tutorialDone: false,
  };
}

export function createDefaultSettings(): PlayerSettings {
  return {
    audioEnabled: false,
    reducedMotion: false,
    theme: 'dark',
    highContrast: false,
    dyslexiaFont: false,
    textScalePercent: 100,
    skipPrepKingdoms: [],
    language: 'en',
  };
}

export function createInitialProgress(): Record<LevelKey, LevelProgress> {
  const out = {} as Record<LevelKey, LevelProgress>;
  for (const k of KINGDOM_ORDER) {
    const key = formatLevelKey(k, 'easy', 1);
    out[key] = {
      key,
      unlocked: true,
      bestPercentTimes10: 0,
      bestEarned: 0,
      maxPoints: 0,
      stars: 0,
      attempts: 0,
    };
  }
  return out;
}

export class SaveManager {
  private dbPromise: Promise<IDBPDatabase<BrainQuestDB>> | null = null;

  private async getDb(): Promise<IDBPDatabase<BrainQuestDB>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<BrainQuestDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
          if (!db.objectStoreNames.contains('profile')) db.createObjectStore('profile');
          if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress');
          if (!db.objectStoreNames.contains('mastery')) db.createObjectStore('mastery');
          if (!db.objectStoreNames.contains('revision')) db.createObjectStore('revision');
          if (!db.objectStoreNames.contains('attempts')) {
            const store = db.createObjectStore('attempts', {
              keyPath: 'id',
              autoIncrement: true,
            });
            store.createIndex('byLevel', 'levelKey');
          }
          if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
          if (!db.objectStoreNames.contains('codex')) db.createObjectStore('codex');
          if (!db.objectStoreNames.contains('exams')) {
            db.createObjectStore('exams', { keyPath: 'id', autoIncrement: true });
          }
          if (!db.objectStoreNames.contains('backups')) {
            db.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });
          }
          if (!db.objectStoreNames.contains('inprogress')) {
            db.createObjectStore('inprogress');
          }
        },
      });
    }
    return this.dbPromise;
  }

  async boot(nowIso: string, seed: number): Promise<BootState> {
    const db = await this.getDb();
    const meta = await db.get('meta', 'meta');

    if (!meta) {
      const profile = createDefaultProfile(seed);
      const settings = createDefaultSettings();
      const progress = createInitialProgress();
      await this.writeFullSnapshot(
        { profile, settings, progress, mastery: {}, revision: {}, codex: {} },
        1,
        nowIso,
        nowIso,
      );
      return {
        status: 'READY',
        profile,
        settings,
        progress,
        mastery: {},
        revision: {},
        codex: {},
      };
    }

    const [profile, settings, progressArr, masteryArr, revisionArr, codexArr, inProgress] =
      await Promise.all([
        db.get('profile', 'me'),
        db.get('settings', 'settings'),
        db.getAll('progress'),
        db.getAll('mastery'),
        db.getAll('revision'),
        db.getAll('codex'),
        db.get('inprogress', 'current'),
      ]);

    const progress = {} as Record<LevelKey, LevelProgress>;
    for (const p of progressArr) progress[p.key] = p;
    const mastery: Record<string, MasteryRecord> = {};
    for (const m of masteryArr) mastery[m.topic] = m;
    const revision: Record<string, RevisionRecord> = {};
    for (const r of revisionArr) revision[r.id] = r;
    const codex: Record<string, string> = {};
    for (const c of codexArr) codex[c.topic] = c.unlockedAt;

    if (!profile || !settings) {
      return {
        status: 'RECOVERY_NEEDED',
        profile: profile ?? createDefaultProfile(seed),
        settings: settings ?? createDefaultSettings(),
        progress,
        mastery,
        revision,
        codex,
        recoveryReason: 'Core profile or settings record is missing.',
      };
    }

    const recomputed = await computeSaveIntegrity(
      { profile, progress, mastery, revision, codex },
      meta.saveCounter,
    );

    if (recomputed !== meta.integrity) {
      return {
        status: 'RECOVERY_NEEDED',
        profile,
        settings,
        progress,
        mastery,
        revision,
        codex,
        recoveryReason:
          'Save integrity checksum did not match. Restore your last backup, export the damaged file, or start fresh.',
      };
    }

    const consistency = validateProgressionConsistency(progress);
    if (!consistency.valid) {
      return {
        status: 'RECOVERY_NEEDED',
        profile,
        settings,
        progress,
        mastery,
        revision,
        codex,
        recoveryReason: consistency.reason ?? 'Save progression consistency check failed.',
      };
    }

    return {
      status: 'READY',
      profile,
      settings,
      progress,
      mastery,
      revision,
      codex,
      ...(inProgress ? { inProgress } : {}),
    };
  }

  async writeFullSnapshot(
    data: {
      profile: PlayerProfile;
      settings: PlayerSettings;
      progress: Record<LevelKey, LevelProgress>;
      mastery: Record<string, MasteryRecord>;
      revision: Record<string, RevisionRecord>;
      codex: Record<string, string>;
    },
    nextCounter: number,
    nowIso: string,
    createdAt?: string,
  ): Promise<void> {
    const db = await this.getDb();
    const existingMeta = await db.get('meta', 'meta');
    const integrity = await computeSaveIntegrity(
      {
        profile: data.profile,
        progress: data.progress,
        mastery: data.mastery,
        revision: data.revision,
        codex: data.codex,
      },
      nextCounter,
    );

    const meta: SaveMeta = {
      schemaVersion: 3,
      createdAt: createdAt ?? existingMeta?.createdAt ?? nowIso,
      lastSavedAt: nowIso,
      appVersion: APP_VERSION,
      saveCounter: nextCounter,
      integrity,
    };

    const performWrite = async (): Promise<void> => {
      const tx = db.transaction(
        ['meta', 'profile', 'progress', 'mastery', 'revision', 'settings', 'codex', 'backups'],
        'readwrite',
      );
      await Promise.all([
        tx.objectStore('meta').put(meta, 'meta'),
        tx.objectStore('profile').put(data.profile, 'me'),
        tx.objectStore('settings').put(data.settings, 'settings'),
        tx.objectStore('progress').clear(),
        tx.objectStore('mastery').clear(),
        tx.objectStore('revision').clear(),
        tx.objectStore('codex').clear(),
      ]);

      for (const p of Object.values(data.progress)) {
        await tx.objectStore('progress').put(p, p.key);
      }
      for (const m of Object.values(data.mastery)) {
        await tx.objectStore('mastery').put(m, m.topic);
      }
      for (const r of Object.values(data.revision)) {
        await tx.objectStore('revision').put(r, r.id);
      }
      for (const [topic, unlockedAt] of Object.entries(data.codex)) {
        await tx.objectStore('codex').put({ topic, unlockedAt }, topic);
      }

      // Rolling shadow backup (keep last 3)
      const backupStore = tx.objectStore('backups');
      const snapshotJson = canonicalJson({
        profile: data.profile,
        progress: data.progress,
        mastery: data.mastery,
        revision: data.revision,
        codex: data.codex,
        settings: data.settings,
      });
      await backupStore.add({ createdAt: nowIso, saveCounter: nextCounter, snapshotJson });
      const allBackups = await backupStore.getAllKeys();
      if (allBackups.length > CONFIG.SHADOW_BACKUPS) {
        const excess = allBackups.slice(0, allBackups.length - CONFIG.SHADOW_BACKUPS);
        for (const k of excess) {
          await backupStore.delete(k);
        }
      }
      await tx.done;
    };

    try {
      await performWrite();
    } catch (err) {
      if (err instanceof Error && err.name === 'QuotaExceededError') {
        // S17: Prune old attempts and retry
        await this.pruneAttempts(5);
        await performWrite();
      } else {
        throw err;
      }
    }
  }

  async getNextSaveCounter(): Promise<number> {
    const db = await this.getDb();
    const meta = await db.get('meta', 'meta');
    return (meta?.saveCounter ?? 0) + 1;
  }

  async saveAttemptRecord(attempt: AttemptRecord): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction('attempts', 'readwrite');
    await tx.store.add(attempt);
    const byLevelKeys = await tx.store.index('byLevel').getAllKeys(attempt.levelKey);
    if (byLevelKeys.length > CONFIG.ATTEMPT_HISTORY_PER_LEVEL) {
      const toDelete = byLevelKeys.slice(0, byLevelKeys.length - CONFIG.ATTEMPT_HISTORY_PER_LEVEL);
      for (const k of toDelete) {
        await tx.store.delete(k);
      }
    }
    await tx.done;
  }

  async getRecentAttemptItemIds(levelKey: LevelKey, count: number): Promise<string[]> {
    const db = await this.getDb();
    const list = await db.getAllFromIndex('attempts', 'byLevel', levelKey);
    const recent = list.slice(-count);
    return recent.flatMap((a) => a.itemIds);
  }

  async getAttemptHistoryForLevel(levelKey: LevelKey): Promise<AttemptRecord[]> {
    const db = await this.getDb();
    const list = await db.getAllFromIndex('attempts', 'byLevel', levelKey);
    return list.reverse();
  }

  async saveInProgress(inProgress: InProgressAttempt | null): Promise<void> {
    const db = await this.getDb();
    if (inProgress === null) {
      await db.delete('inprogress', 'current');
    } else {
      await db.put('inprogress', inProgress, 'current');
    }
  }

  async saveExamPaper(paper: ExamPaperRecord): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction('exams', 'readwrite');
    await tx.store.add(paper);
    const allKeys = await tx.store.getAllKeys();
    if (allKeys.length > CONFIG.EXAM_HISTORY_MAX) {
      const excess = allKeys.slice(0, allKeys.length - CONFIG.EXAM_HISTORY_MAX);
      for (const k of excess) {
        await tx.store.delete(k);
      }
    }
    await tx.done;
  }

  async getExamHistory(): Promise<ExamPaperRecord[]> {
    const db = await this.getDb();
    const all = await db.getAll('exams');
    return all.reverse();
  }

  private async pruneAttempts(keepPerLevel: number): Promise<void> {
    const db = await this.getDb();
    const all = await db.getAll('attempts');
    const grouped = new Map<LevelKey, AttemptRecord[]>();
    for (const a of all) {
      const arr = grouped.get(a.levelKey) ?? [];
      arr.push(a);
      grouped.set(a.levelKey, arr);
    }
    const tx = db.transaction('attempts', 'readwrite');
    for (const arr of grouped.values()) {
      if (arr.length > keepPerLevel) {
        const drop = arr.slice(0, arr.length - keepPerLevel);
        for (const d of drop) {
          if (d.id !== undefined) await tx.store.delete(d.id);
        }
      }
    }
    await tx.done;
  }

  async exportSaveJson(nowIso: string): Promise<{ filename: string; json: string }> {
    const db = await this.getDb();
    const [meta, profile, progressArr, masteryArr, revisionArr, codexArr, settings, exams] =
      await Promise.all([
        db.get('meta', 'meta'),
        db.get('profile', 'me'),
        db.getAll('progress'),
        db.getAll('mastery'),
        db.getAll('revision'),
        db.getAll('codex'),
        db.get('settings', 'settings'),
        db.getAll('exams'),
      ]);

    const p = profile ?? createDefaultProfile(12345);
    const s = settings ?? createDefaultSettings();
    const progress = {} as Record<LevelKey, LevelProgress>;
    for (const item of progressArr) progress[item.key] = item;
    const mastery: Record<string, MasteryRecord> = {};
    for (const item of masteryArr) mastery[item.topic] = item;
    const revision: Record<string, RevisionRecord> = {};
    for (const item of revisionArr) revision[item.id] = item;
    const codex: Record<string, string> = {};
    for (const item of codexArr) codex[item.topic] = item.unlockedAt;

    const integrity = await computeSaveIntegrity(
      { profile: p, progress, mastery, revision, codex },
      meta?.saveCounter ?? 1,
    );

    const exportObj = {
      format: 'brainquest.save',
      schemaVersion: 3,
      appVersion: APP_VERSION,
      exportedAt: nowIso,
      data: {
        profile: p,
        progress,
        mastery,
        revision,
        codex,
        settings: s,
        exams: exams.slice(-CONFIG.EXAM_HISTORY_MAX),
      },
      integrity,
    };

    const dateStr = nowIso.slice(0, 10);
    const safeCallsign = p.callsign.replace(/[^a-zA-Z0-9_-]/g, '_');
    return {
      filename: `brainquest-save-${safeCallsign}-${dateStr}.bqsave`,
      json: JSON.stringify(exportObj, null, 2),
    };
  }

  async importSaveJson(
    rawText: string,
    nowIso: string,
  ): Promise<{ ok: true; hashWarn: boolean } | { ok: false; error: string }> {
    let parsed: unknown;
    try {
      parsed = safeJsonParse(rawText);
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Invalid file' };
    }

    const validated = validateImportedSave(parsed);
    if (!validated.ok) {
      return { ok: false, error: validated.error };
    }

    const d = validated.data;
    const nextCounter = await this.getNextSaveCounter();
    await this.writeFullSnapshot(
      {
        profile: d.profile,
        settings: d.settings,
        progress: d.progress,
        mastery: d.mastery,
        revision: d.revision,
        codex: d.codex,
      },
      nextCounter,
      nowIso,
    );

    // Replace exams store
    const db = await this.getDb();
    const tx = db.transaction(['exams', 'inprogress'], 'readwrite');
    await tx.objectStore('exams').clear();
    await tx.objectStore('inprogress').clear();
    for (const ex of d.exams) {
      await tx.objectStore('exams').add(ex);
    }
    await tx.done;

    const recomputedExportHash = await computeSaveIntegrity(
      {
        profile: d.profile,
        progress: d.progress,
        mastery: d.mastery,
        revision: d.revision,
        codex: d.codex,
      },
      1,
    );
    const hashWarn = d.integrity.length === 0 || (recomputedExportHash !== d.integrity && !d.integrity.startsWith('sha256-'));

    return { ok: true, hashWarn };
  }

  async restoreLastGoodBackup(nowIso: string): Promise<boolean> {
    const db = await this.getDb();
    const backups = await db.getAll('backups');
    const latest = backups[backups.length - 1];
    if (!latest) return false;
    try {
      const parsed = safeJsonParse(latest.snapshotJson) as {
        profile: PlayerProfile;
        progress: Record<LevelKey, LevelProgress>;
        mastery: Record<string, MasteryRecord>;
        revision: Record<string, RevisionRecord>;
        codex: Record<string, string>;
        settings: PlayerSettings;
      };
      const nextCounter = await this.getNextSaveCounter();
      await this.writeFullSnapshot(parsed, nextCounter, nowIso);
      return true;
    } catch {
      return false;
    }
  }

  async eraseAll(nowIso: string, seed: number): Promise<BootState> {
    const db = await this.getDb();
    const tx = db.transaction(
      [
        'meta',
        'profile',
        'progress',
        'mastery',
        'revision',
        'attempts',
        'settings',
        'codex',
        'exams',
        'backups',
        'inprogress',
      ],
      'readwrite',
    );
    await Promise.all([
      tx.objectStore('meta').clear(),
      tx.objectStore('profile').clear(),
      tx.objectStore('progress').clear(),
      tx.objectStore('mastery').clear(),
      tx.objectStore('revision').clear(),
      tx.objectStore('attempts').clear(),
      tx.objectStore('settings').clear(),
      tx.objectStore('codex').clear(),
      tx.objectStore('exams').clear(),
      tx.objectStore('backups').clear(),
      tx.objectStore('inprogress').clear(),
    ]);
    await tx.done;
    return this.boot(nowIso, seed);
  }
}
