import { z } from 'zod';
import { sanitizeAndValidateCallsign } from '../engine/callsign';
import { CONFIG } from '../engine/config';
import { KINGDOM_ORDER, STAGE_ORDER } from '../engine/kingdoms';
import { formatLevelKey, parseLevelKey } from '../engine/scoring';
import type {
  ExamPaperRecord,
  KingdomId,
  LevelKey,
  LevelProgress,
  MasteryRecord,
  PlayerProfile,
  PlayerSettings,
  RevisionRecord,
  Stage,
} from '../engine/types';

const KingdomEnum = z.enum(['math', 'phys', 'chem', 'bio', 'eng', 'geo', 'cyber', 'hist', 'logic']);
const StageEnum = z.enum(['easy', 'hard', 'hell', 'nightmare']);

const LevelKeySchema = z.string().refine(
  (val): val is LevelKey => {
    const parts = val.split(':');
    if (parts.length !== 3) return false;
    const [k, s, l] = parts;
    if (!KingdomEnum.safeParse(k).success || !StageEnum.safeParse(s).success) return false;
    if (!/^\d{3}$/.test(l ?? '')) return false;
    const n = Number.parseInt(l ?? '0', 10);
    return n >= 1 && n <= 100;
  },
  { message: 'Invalid LevelKey format' },
);

export const ProfileSchema = z.object({
  callsign: z
    .string()
    .min(1)
    .max(CONFIG.CALLSIGN_MAX)
    .refine((c) => sanitizeAndValidateCallsign(c).valid, 'Invalid callsign characters'),
  avatarId: z.string().min(1).max(40),
  cosmeticsOwned: z.array(z.string().max(60)).max(200),
  cosmeticsEquipped: z.array(z.string().max(60)).max(20),
  coins: z.number().int().min(0).max(500_000),
  xp: z.number().int().min(0).max(5_000_000),
  badges: z.array(z.string().max(60)).max(500),
  crowns: z.array(z.string().max(60)).max(100),
  examSeals: z.array(z.string().max(60)).max(100).default([]),
  tutorialDone: z.boolean(),
});

export const LevelProgressSchema = z.object({
  key: LevelKeySchema,
  unlocked: z.boolean(),
  bestPercentTimes10: z.number().int().min(0).max(1000),
  bestEarned: z.number().int().min(0).max(1000),
  maxPoints: z.number().int().min(0).max(1000),
  stars: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  attempts: z.number().int().min(0).max(100_000),
  firstPassedAt: z.string().max(40).optional(),
});

export const MasterySchema = z.object({
  topic: z.string().min(1).max(100),
  kingdom: KingdomEnum,
  mastery: z.number().int().min(0).max(100),
  lastUpdated: z.string().max(40),
});

export const RevisionSchema = z.object({
  id: z.string().min(1).max(120),
  kingdom: KingdomEnum,
  topic: z.string().min(1).max(100),
  box: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  dueDay: z.number().int().min(0).max(100_000),
});

export const SettingsSchema = z.object({
  audioEnabled: z.boolean(),
  reducedMotion: z.boolean(),
  theme: z.enum(['light', 'dark']),
  highContrast: z.boolean(),
  dyslexiaFont: z.boolean(),
  textScalePercent: z.number().int().min(90).max(150),
  skipPrepKingdoms: z.array(KingdomEnum).max(9),
  language: z.literal('en'),
});

export const ExamPaperSchema = z.object({
  examId: z.string().min(1).max(80),
  kingdom: KingdomEnum,
  preset: z.enum(['sprint', 'section', 'full']),
  itemIds: z.array(z.string().max(100)).max(50),
  examScore: z.number().min(-200).max(500),
  maxExamScore: z.number().min(1).max(500),
  correctCount: z.number().int().min(0).max(50),
  wrongCount: z.number().int().min(0).max(50),
  skippedCount: z.number().int().min(0).max(50),
  negativeMarksLost: z.number().min(0).max(200),
  totalSeconds: z.number().int().min(0).max(86400),
  completedAt: z.string().max(40),
});

export const ExportFileSchema = z.object({
  format: z.literal('brainquest.save'),
  schemaVersion: z.number().int().min(2).max(3),
  appVersion: z.string().max(30),
  exportedAt: z.string().max(40),
  data: z.object({
    profile: ProfileSchema,
    progress: z.record(LevelKeySchema, LevelProgressSchema),
    mastery: z.record(z.string().max(120), MasterySchema),
    revision: z.record(z.string().max(120), RevisionSchema),
    codex: z.record(z.string().max(120), z.string().max(40)),
    settings: SettingsSchema,
    exams: z.array(ExamPaperSchema).max(CONFIG.EXAM_HISTORY_MAX).optional().default([]),
  }),
  integrity: z.string().max(128),
});

export interface ValidatedImportData {
  profile: PlayerProfile;
  progress: Record<LevelKey, LevelProgress>;
  mastery: Record<string, MasteryRecord>;
  revision: Record<string, RevisionRecord>;
  codex: Record<string, string>;
  settings: PlayerSettings;
  exams: ExamPaperRecord[];
  integrity: string;
}

/**
 * PRD §8.4: Pure version migration v2 -> v3.
 */
export function migrate_2_to_3(raw: Record<string, unknown>): Record<string, unknown> {
  if (raw.schemaVersion === 3) return raw;
  const data = (raw.data as Record<string, unknown> | undefined) ?? raw;
  const profile = (data.profile as Record<string, unknown> | undefined) ?? {};
  return {
    ...raw,
    schemaVersion: 3,
    data: {
      ...data,
      profile: {
        ...profile,
        examSeals: Array.isArray(profile.examSeals) ? profile.examSeals : [],
      },
      exams: Array.isArray(data.exams) ? data.exams : [],
    },
  };
}

/**
 * PRD §8.5 & AT-11: Logical progression consistency checks.
 * - Level N > 1 cannot be passed or unlocked unless Level N-1 is passed.
 * - Stage S > easy cannot have unlocked/passed levels unless prior stage Level 100 Guardian is passed.
 */
export function validateProgressionConsistency(
  progress: Record<LevelKey, LevelProgress>,
): { valid: boolean; reason?: string } {
  const isPassed = (rec: LevelProgress | undefined): boolean =>
    Boolean(rec && (rec.stars > 0 || rec.firstPassedAt !== undefined));

  for (const [k, rec] of Object.entries(progress) as [LevelKey, LevelProgress][]) {
    if (rec.key !== k) {
      return { valid: false, reason: `Mismatched progress key ${k}` };
    }
    const { kingdom, stage, level } = parseLevelKey(k);
    const passed = isPassed(rec);

    if (passed && !rec.unlocked) {
      return { valid: false, reason: `Level ${k} is passed without being unlocked.` };
    }

    if (level > 1 && (passed || rec.unlocked)) {
      const prevKey = formatLevelKey(kingdom, stage, level - 1);
      const prev = progress[prevKey];
      if (!isPassed(prev)) {
        return {
          valid: false,
          reason: `Inconsistent progress: ${k} requires ${prevKey} to be passed first.`,
        };
      }
    }

    const stageIdx = STAGE_ORDER.indexOf(stage);
    if (stageIdx > 0 && (passed || rec.unlocked)) {
      const prevStage = STAGE_ORDER[stageIdx - 1] as Stage;
      const guardianKey = formatLevelKey(kingdom, prevStage, CONFIG.GUARDIAN_LEVEL);
      const guardian = progress[guardianKey];
      if (!isPassed(guardian)) {
        return {
          valid: false,
          reason: `Inconsistent stage unlock: ${k} requires ${guardianKey} Guardian victory.`,
        };
      }
    }
  }

  // Ensure every Easy Level 1 in all 9 kingdoms is allowed to be open
  void KINGDOM_ORDER;
  return { valid: true };
}

export function validateImportedSave(rawObj: unknown): {
  ok: true;
  data: ValidatedImportData;
} | {
  ok: false;
  error: string;
} {
  if (rawObj === null || typeof rawObj !== 'object' || Array.isArray(rawObj)) {
    return { ok: false, error: 'Save file root must be a JSON object.' };
  }
  const migrated = migrate_2_to_3(rawObj as Record<string, unknown>);
  const parsed = ExportFileSchema.safeParse(migrated);
  if (!parsed.success) {
    return {
      ok: false,
      error: `Save validation failed: ${parsed.error.issues[0]?.message ?? 'invalid schema'}`,
    };
  }

  const d = parsed.data.data;
  const consistency = validateProgressionConsistency(
    d.progress as Record<LevelKey, LevelProgress>,
  );
  if (!consistency.valid) {
    return { ok: false, error: consistency.reason ?? 'Inconsistent progression' };
  }

  // Normalize callsign
  const callsignCheck = sanitizeAndValidateCallsign(d.profile.callsign);
  if (!callsignCheck.valid) {
    return { ok: false, error: callsignCheck.error ?? 'Invalid callsign' };
  }

  return {
    ok: true,
    data: {
      profile: {
        ...d.profile,
        callsign: callsignCheck.value,
      },
      progress: d.progress as Record<LevelKey, LevelProgress>,
      mastery: d.mastery as Record<string, MasteryRecord>,
      revision: d.revision as Record<string, RevisionRecord>,
      codex: d.codex,
      settings: {
        ...d.settings,
        skipPrepKingdoms: d.settings.skipPrepKingdoms as KingdomId[],
      },
      exams: d.exams as ExamPaperRecord[],
      integrity: parsed.data.integrity,
    },
  };
}
