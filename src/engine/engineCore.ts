import { sanitizeAndValidateCallsign } from './callsign';
import { gradeChallenge, gradeExamItem } from './checker';
import { CONFIG } from './config';
import { STAGE_ORDER } from './kingdoms';
import {
  advanceLeitnerBox,
  computeFloorPercentTimes10,
  computeHintCostPoints,
  computeNewMastery,
  computeStars,
  formatLevelKey,
  getRequiredPercent,
  isLevelPassed,
  parseLevelKey,
} from './scoring';
import { buildChallengeSet, buildExamPaperItems, getAllCuratedItems, toChallengeView } from './selector';
import type {
  AttemptRecord,
  BootState,
  ChallengeOutcome,
  ChallengeView,
  ExamPaperRecord,
  ExamPreset,
  InProgressAttempt,
  KingdomId,
  LevelKey,
  LevelProgress,
  LevelResult,
  MasteryRecord,
  PlayerInput,
  PlayerProfile,
  PlayerSettings,
  QuestionItem,
  RevisionRecord,
  Stage,
} from './types';
import { SaveManager } from '../storage/db';

interface ActiveAttemptState {
  attemptId: string;
  levelKey: LevelKey;
  seed: number;
  items: QuestionItem[];
  views: ChallengeView[];
  currentIndex: number;
  outcomes: ChallengeOutcome[];
  hintsRevealedByIndex: Record<number, number>;
  startedAt: string;
  elapsedSeconds: number;
}

interface ActiveExamState {
  examId: string;
  kingdom: KingdomId;
  preset: ExamPreset;
  items: QuestionItem[];
}

export class BrainQuestEngine {
  private readonly storage: SaveManager;
  private readonly nowIso: () => string;
  private readonly todayDay: () => number;
  private readonly randomSeed: () => number;

  private state: BootState | null = null;
  private activeAttempt: ActiveAttemptState | null = null;
  private activeExam: ActiveExamState | null = null;

  constructor(
    storage = new SaveManager(),
    clock: { nowIso: () => string; todayDay: () => number; randomSeed: () => number } = {
      nowIso: () => new Date().toISOString(),
      todayDay: () => Math.floor(new Date().getTime() / 86_400_000),
      randomSeed: () => {
        const buf = new Uint32Array(1);
        globalThis.crypto.getRandomValues(buf);
        return buf[0] ?? 1;
      },
    },
  ) {
    this.storage = storage;
    this.nowIso = clock.nowIso;
    this.todayDay = clock.todayDay;
    this.randomSeed = clock.randomSeed;
  }

  async boot(): Promise<BootState> {
    this.state = await this.storage.boot(this.nowIso(), this.randomSeed());
    return this.state;
  }

  private requireReadyState(): BootState {
    if (!this.state || this.state.status !== 'READY') {
      throw new Error('Engine is not ready');
    }
    return this.state;
  }

  private async persistSnapshot(): Promise<void> {
    const s = this.requireReadyState();
    const nextCounter = await this.storage.getNextSaveCounter();
    await this.storage.writeFullSnapshot(
      {
        profile: s.profile,
        settings: s.settings,
        progress: s.progress,
        mastery: s.mastery,
        revision: s.revision,
        codex: s.codex,
      },
      nextCounter,
      this.nowIso(),
    );
  }

  async updateProfile(
    patch: Partial<Pick<PlayerProfile, 'callsign' | 'avatarId' | 'cosmeticsEquipped' | 'tutorialDone'>>,
  ): Promise<{ ok: true; profile: PlayerProfile } | { ok: false; error: string }> {
    const s = this.requireReadyState();
    const next = { ...s.profile };
    if (patch.callsign !== undefined) {
      const check = sanitizeAndValidateCallsign(patch.callsign);
      if (!check.valid) {
        return { ok: false, error: check.error ?? 'Invalid callsign' };
      }
      next.callsign = check.value;
    }
    if (patch.avatarId !== undefined) next.avatarId = patch.avatarId;
    if (patch.cosmeticsEquipped !== undefined) next.cosmeticsEquipped = patch.cosmeticsEquipped;
    if (patch.tutorialDone !== undefined) next.tutorialDone = patch.tutorialDone;

    s.profile = next;
    await this.persistSnapshot();
    return { ok: true, profile: next };
  }

  async purchaseCosmetic(
    cosmeticId: string,
    cost: number,
  ): Promise<{ ok: true; profile: PlayerProfile } | { ok: false; error: string }> {
    const s = this.requireReadyState();
    if (s.profile.cosmeticsOwned.includes(cosmeticId)) {
      s.profile = {
        ...s.profile,
        cosmeticsEquipped: [cosmeticId],
      };
      await this.persistSnapshot();
      return { ok: true, profile: s.profile };
    }
    if (s.profile.coins < cost) {
      return { ok: false, error: 'Not enough coins yet.' };
    }
    s.profile = {
      ...s.profile,
      coins: s.profile.coins - cost,
      cosmeticsOwned: [...s.profile.cosmeticsOwned, cosmeticId],
      cosmeticsEquipped: [cosmeticId],
    };
    await this.persistSnapshot();
    return { ok: true, profile: s.profile };
  }

  async updateSettings(patch: Partial<PlayerSettings>): Promise<PlayerSettings> {
    const s = this.requireReadyState();
    const textScale =
      patch.textScalePercent !== undefined
        ? Math.max(90, Math.min(150, Math.round(patch.textScalePercent)))
        : s.settings.textScalePercent;
    s.settings = {
      ...s.settings,
      ...patch,
      textScalePercent: textScale,
    };
    await this.persistSnapshot();
    return s.settings;
  }

  async startLevel(
    levelKey: LevelKey,
    resume = false,
  ): Promise<
    | {
        status: 'OK';
        attemptId: string;
        levelKey: LevelKey;
        challengeViews: ChallengeView[];
        currentIndex: number;
        outcomes: ChallengeOutcome[];
        hintsRevealedByIndex: Record<number, number>;
        elapsedSeconds: number;
      }
    | { status: 'LOCKED'; message: string }
  > {
    const s = this.requireReadyState();
    const prog = s.progress[levelKey];
    if (!prog?.unlocked) {
      const { level } = parseLevelKey(levelKey);
      return {
        status: 'LOCKED',
        message: level > 1 ? `Clear Level ${level - 1} first.` : 'Clear the previous stage Final Guardian first.',
      };
    }

    if (resume && s.inProgress && s.inProgress.levelKey === levelKey) {
      const ip = s.inProgress;
      const { stage } = parseLevelKey(levelKey);
      const items = buildChallengeSet(
        levelKey,
        s.mastery,
        s.revision,
        new Set<string>(),
        ip.seed,
        this.todayDay(),
      );
      const views = items.map((item, idx) => toChallengeView(item, idx, items.length, stage, ip.seed));
      this.activeAttempt = {
        attemptId: ip.attemptId,
        levelKey,
        seed: ip.seed,
        items,
        views,
        currentIndex: ip.currentIndex,
        outcomes: ip.outcomes,
        hintsRevealedByIndex: ip.hintsRevealedByIndex,
        startedAt: ip.startedAt,
        elapsedSeconds: ip.elapsedSeconds,
      };
      return {
        status: 'OK',
        attemptId: ip.attemptId,
        levelKey,
        challengeViews: views,
        currentIndex: ip.currentIndex,
        outcomes: ip.outcomes,
        hintsRevealedByIndex: ip.hintsRevealedByIndex,
        elapsedSeconds: ip.elapsedSeconds,
      };
    }

    const { stage } = parseLevelKey(levelKey);
    const seed = this.randomSeed();
    const recentIds = await this.storage.getRecentAttemptItemIds(
      levelKey,
      CONFIG.AVOID_REPEAT_LAST_ATTEMPTS,
    );
    const items = buildChallengeSet(
      levelKey,
      s.mastery,
      s.revision,
      new Set(recentIds),
      seed,
      this.todayDay(),
    );
    const views = items.map((item, idx) => toChallengeView(item, idx, items.length, stage, seed));
    const attemptId = `att-${seed}-${this.todayDay()}`;

    this.activeAttempt = {
      attemptId,
      levelKey,
      seed,
      items,
      views,
      currentIndex: 0,
      outcomes: [],
      hintsRevealedByIndex: {},
      startedAt: this.nowIso(),
      elapsedSeconds: 0,
    };
    await this.saveInProgressAttempt(0);

    return {
      status: 'OK',
      attemptId,
      levelKey,
      challengeViews: views,
      currentIndex: 0,
      outcomes: [],
      hintsRevealedByIndex: {},
      elapsedSeconds: 0,
    };
  }

  async saveInProgressAttempt(elapsedSeconds: number): Promise<void> {
    if (!this.activeAttempt || !this.state) return;
    this.activeAttempt.elapsedSeconds = elapsedSeconds;
    const ip: InProgressAttempt = {
      attemptId: this.activeAttempt.attemptId,
      levelKey: this.activeAttempt.levelKey,
      seed: this.activeAttempt.seed,
      currentIndex: this.activeAttempt.currentIndex,
      itemIds: this.activeAttempt.items.map((i) => i.id),
      outcomes: this.activeAttempt.outcomes,
      hintsRevealedByIndex: this.activeAttempt.hintsRevealedByIndex,
      startedAt: this.activeAttempt.startedAt,
      elapsedSeconds,
    };
    this.state.inProgress = ip;
    await this.storage.saveInProgress(ip);
  }

  async abandonInProgress(): Promise<void> {
    this.activeAttempt = null;
    if (this.state) {
      delete this.state.inProgress;
    }
    await this.storage.saveInProgress(null);
  }

  async requestHint(
    attemptId: string,
    index: number,
  ): Promise<{
    hint: string;
    hintsRevealed: number;
    hintsLeft: number;
    paidCostPoints: number;
  }> {
    const att = this.activeAttempt;
    if (!att || att.attemptId !== attemptId || index !== att.currentIndex) {
      throw new Error('No active challenge matches hint request');
    }
    const item = att.items[index];
    const view = att.views[index];
    if (!item || !view) throw new Error('Invalid challenge index');

    const already = att.hintsRevealedByIndex[index] ?? 0;
    if (already >= view.totalHints) {
      throw new Error('No hints remaining for this challenge');
    }

    const nextNumber = already + 1;
    const hint = item.hints[already] ?? '';
    const paidCostPoints = computeHintCostPoints(view.maxPoints, nextNumber);

    att.hintsRevealedByIndex[index] = nextNumber;
    await this.saveInProgressAttempt(att.elapsedSeconds);

    return {
      hint,
      hintsRevealed: nextNumber,
      hintsLeft: view.totalHints - nextNumber,
      paidCostPoints,
    };
  }

  async submitAnswer(
    attemptId: string,
    index: number,
    input: PlayerInput,
  ): Promise<{
    outcome: ChallengeOutcome;
    nextIndex: number;
    isLevelFinished: boolean;
  }> {
    const att = this.activeAttempt;
    if (!att || att.attemptId !== attemptId) {
      throw new Error('No active attempt');
    }
    if (index !== att.currentIndex) {
      throw new Error(`Out-of-order submission: expected ${att.currentIndex}, got ${index}`);
    }
    const item = att.items[index];
    const view = att.views[index];
    if (!item || !view) {
      throw new Error('Invalid challenge index');
    }

    const hintsUsed = att.hintsRevealedByIndex[index] ?? 0;
    const graded = gradeChallenge(item, input, view.maxPoints, hintsUsed);

    const outcome: ChallengeOutcome = {
      index,
      questionId: item.id,
      topic: item.topic,
      correct: graded.correct,
      partial: graded.partial,
      earnedPoints: graded.earnedPoints,
      maxPoints: view.maxPoints,
      hintsUsed,
      paidHintPenalty: graded.paidHintPenalty,
      explanation: item.explanation,
      ...(item.trap !== undefined ? { trap: item.trap } : {}),
      correctDisplay: graded.correctDisplay,
      playerDisplay: graded.playerDisplay,
    };

    att.outcomes.push(outcome);
    att.currentIndex = index + 1;
    const isLevelFinished = att.currentIndex >= att.items.length;

    await this.saveInProgressAttempt(att.elapsedSeconds);

    return {
      outcome,
      nextIndex: att.currentIndex,
      isLevelFinished,
    };
  }

  async completeLevel(attemptId: string): Promise<LevelResult> {
    const s = this.requireReadyState();
    const att = this.activeAttempt;
    if (!att || att.attemptId !== attemptId) {
      throw new Error('No active attempt to complete');
    }

    const { kingdom, stage, level } = parseLevelKey(att.levelKey);
    const requiredPercent = getRequiredPercent(level);
    const earnedPoints = att.outcomes.reduce((acc, o) => acc + o.earnedPoints, 0);
    const maxPoints = att.views.reduce((acc, v) => acc + v.maxPoints, 0);
    const passed = isLevelPassed(earnedPoints, maxPoints, requiredPercent);
    const percentTimes10 = computeFloorPercentTimes10(earnedPoints, maxPoints);
    const paidHintsTotal = att.outcomes.filter((o) => o.hintsUsed > CONFIG.FREE_HINTS).length;
    const stars = computeStars(passed, earnedPoints, maxPoints, paidHintsTotal);

    const prevProg = s.progress[att.levelKey] ?? {
      key: att.levelKey,
      unlocked: true,
      bestPercentTimes10: 0,
      bestEarned: 0,
      maxPoints,
      stars: 0,
      attempts: 0,
    };

    const starGain = Math.max(0, stars - prevProg.stars);
    const isFirstPass = passed && prevProg.firstPassedAt === undefined;
    const now = this.nowIso();
    const today = this.todayDay();

    const updatedProg: LevelProgress = {
      key: att.levelKey,
      unlocked: true,
      bestPercentTimes10: Math.max(prevProg.bestPercentTimes10, percentTimes10),
      bestEarned: Math.max(prevProg.bestEarned, earnedPoints),
      maxPoints: Math.max(prevProg.maxPoints, maxPoints),
      stars: Math.max(prevProg.stars, stars) as 0 | 1 | 2 | 3,
      attempts: prevProg.attempts + 1,
      ...(isFirstPass ? { firstPassedAt: now } : prevProg.firstPassedAt ? { firstPassedAt: prevProg.firstPassedAt } : {}),
    };
    s.progress[att.levelKey] = updatedProg;

    // Unlock next level / stage / badges / crowns on pass only (Rule B5: never penalize on fail)
    let unlockedNextLevelKey: LevelKey | undefined;
    let unlockedNextStage: Stage | undefined;
    let earnedBossBadge: string | undefined;
    let earnedCrown: string | undefined;

    if (passed) {
      if (level < CONFIG.GUARDIAN_LEVEL) {
        const nextKey = formatLevelKey(kingdom, stage, level + 1);
        const existingNext = s.progress[nextKey];
        if (!existingNext || !existingNext.unlocked) {
          s.progress[nextKey] = {
            key: nextKey,
            unlocked: true,
            bestPercentTimes10: existingNext?.bestPercentTimes10 ?? 0,
            bestEarned: existingNext?.bestEarned ?? 0,
            maxPoints: existingNext?.maxPoints ?? 0,
            stars: existingNext?.stars ?? 0,
            attempts: existingNext?.attempts ?? 0,
          };
          unlockedNextLevelKey = nextKey;
        }
      }

      if ((CONFIG.MILESTONE_LEVELS as readonly number[]).includes(level)) {
        const badgeId = `${kingdom}:${stage}:ch${level / 10}`;
        if (!s.profile.badges.includes(badgeId)) {
          s.profile.badges = [...s.profile.badges, badgeId];
          earnedBossBadge = badgeId;
        }
      }

      if (level === CONFIG.GUARDIAN_LEVEL) {
        const crownId = `${kingdom}:${stage}:crown`;
        if (!s.profile.crowns.includes(crownId)) {
          s.profile.crowns = [...s.profile.crowns, crownId];
          earnedCrown = crownId;
        }
        const stageIdx = STAGE_ORDER.indexOf(stage);
        if (stageIdx >= 0 && stageIdx < STAGE_ORDER.length - 1) {
          const nextStage = STAGE_ORDER[stageIdx + 1] as Stage;
          const nextStageKey = formatLevelKey(kingdom, nextStage, 1);
          const existingNextStage = s.progress[nextStageKey];
          if (!existingNextStage || !existingNextStage.unlocked) {
            s.progress[nextStageKey] = {
              key: nextStageKey,
              unlocked: true,
              bestPercentTimes10: 0,
              bestEarned: 0,
              maxPoints: 0,
              stars: 0,
              attempts: 0,
            };
            unlockedNextStage = nextStage;
            unlockedNextLevelKey = nextStageKey;
          }
        }
      }
    }

    // Rewards: XP awarded only on first pass or star improvements (PRD §4.4)
    const xpGained =
      isFirstPass || starGain > 0 ? earnedPoints * CONFIG.XP_MULTIPLIER[stage] : 0;
    const coinsGained = starGain * CONFIG.COINS_PER_STAR;
    s.profile = {
      ...s.profile,
      xp: s.profile.xp + xpGained,
      coins: s.profile.coins + coinsGained,
    };

    // Update mastery per topic touched + Leitner revision + Knowledge Codex
    const topicScores = new Map<string, { earned: number; max: number }>();
    const newCodexTopics: string[] = [];

    for (const outcome of att.outcomes) {
      const prev = topicScores.get(outcome.topic) ?? { earned: 0, max: 0 };
      topicScores.set(outcome.topic, {
        earned: prev.earned + outcome.earnedPoints,
        max: prev.max + outcome.maxPoints,
      });

      if (outcome.correct && s.codex[outcome.topic] === undefined) {
        s.codex[outcome.topic] = now;
        newCodexTopics.push(outcome.topic);
      }

      // Leitner box update
      const revId = outcome.questionId.startsWith('GEN:') ? outcome.topic : outcome.questionId;
      const prevRev = s.revision[revId];
      if (!outcome.correct || prevRev) {
        const nextBox = advanceLeitnerBox(prevRev?.box, outcome.correct, today);
        if (nextBox.retired) {
          Reflect.deleteProperty(s.revision, revId);
        } else {
          const rec: RevisionRecord = {
            id: revId,
            kingdom,
            topic: outcome.topic,
            box: nextBox.box,
            dueDay: nextBox.dueDay,
          };
          s.revision[revId] = rec;
        }
      }
    }

    for (const [topic, agg] of topicScores.entries()) {
      const latestAcc = agg.max > 0 ? Math.round((agg.earned * 100) / agg.max) : 0;
      const prevMastery = s.mastery[topic]?.mastery ?? 0;
      const updatedMastery: MasteryRecord = {
        topic,
        kingdom,
        mastery: computeNewMastery(prevMastery, latestAcc),
        lastUpdated: now,
      };
      s.mastery[topic] = updatedMastery;
    }

    const attemptRecord: AttemptRecord = {
      attemptId: att.attemptId,
      levelKey: att.levelKey,
      seed: att.seed,
      itemIds: att.items.map((i) => i.id),
      outcomes: att.outcomes,
      earnedPoints,
      maxPoints,
      percentTimes10,
      passed,
      stars,
      completedAt: now,
    };

    this.activeAttempt = null;
    delete s.inProgress;

    await Promise.all([
      this.persistSnapshot(),
      this.storage.saveAttemptRecord(attemptRecord),
      this.storage.saveInProgress(null),
    ]);

    return {
      attemptId: att.attemptId,
      levelKey: att.levelKey,
      passed,
      earnedPoints,
      maxPoints,
      percentTimes10,
      requiredPercent,
      stars,
      xpGained,
      coinsGained,
      ...(unlockedNextLevelKey ? { unlockedNextLevelKey } : {}),
      ...(unlockedNextStage ? { unlockedNextStage } : {}),
      ...(earnedBossBadge ? { earnedBossBadge } : {}),
      ...(earnedCrown ? { earnedCrown } : {}),
      newCodexTopics,
      outcomes: att.outcomes,
    };
  }

  // ---- EXAM SIMULATION MODE (§4A.6) ----
  async startExam(
    kingdom: KingdomId,
    preset: ExamPreset,
  ): Promise<{
    examId: string;
    kingdom: KingdomId;
    preset: ExamPreset;
    durationMinutes: number;
    challengeViews: ChallengeView[];
  }> {
    const s = this.requireReadyState();
    const unlockedStages: Stage[] = [];
    for (const st of STAGE_ORDER) {
      if (s.progress[formatLevelKey(kingdom, st, 1)]?.unlocked) {
        unlockedStages.push(st);
      }
    }

    const history = await this.storage.getExamHistory();
    const recentIds = new Set(
      history
        .filter((h) => h.kingdom === kingdom)
        .slice(0, CONFIG.EXAM_NO_REPEAT_PAPERS)
        .flatMap((h) => h.itemIds),
    );

    const seed = this.randomSeed();
    const items = buildExamPaperItems(kingdom, preset, unlockedStages, recentIds, seed);
    const views = items.map((item, idx) =>
      toChallengeView(item, idx, items.length, item.stage, seed),
    );
    const [, durationMinutes] = CONFIG.EXAM_PRESETS[preset];
    const examId = `exam-${seed}-${this.todayDay()}`;

    this.activeExam = { examId, kingdom, preset, items };
    return { examId, kingdom, preset, durationMinutes, challengeViews: views };
  }

  async submitExam(
    examId: string,
    inputsByIndex: Record<number, PlayerInput | null>,
    totalSeconds: number,
  ): Promise<ExamPaperRecord> {
    const s = this.requireReadyState();
    const ex = this.activeExam;
    if (!ex || ex.examId !== examId) {
      throw new Error('No active exam paper');
    }

    let examScore = 0;
    let maxExamScore = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;
    let negativeMarksLost = 0;

    ex.items.forEach((item, idx) => {
      const input = inputsByIndex[idx] ?? null;
      const g = gradeExamItem(item, input);
      examScore += g.score;
      maxExamScore += g.maxScore;
      if (g.correct) correctCount++;
      if (g.wrong) wrongCount++;
      if (g.skipped) skippedCount++;
      if (g.score < 0) negativeMarksLost += Math.abs(g.score);
    });

    const record: ExamPaperRecord = {
      examId,
      kingdom: ex.kingdom,
      preset: ex.preset,
      itemIds: ex.items.map((i) => i.id),
      examScore: Math.round(examScore * 100) / 100,
      maxExamScore,
      correctCount,
      wrongCount,
      skippedCount,
      negativeMarksLost: Math.round(negativeMarksLost * 100) / 100,
      totalSeconds,
      completedAt: this.nowIso(),
    };

    // Exam results NEVER affect stars, unlocks, or pass gates — only award Exam Seal cosmetic
    const sealId = `${ex.kingdom}:exam-${ex.preset}`;
    if (!s.profile.examSeals.includes(sealId)) {
      s.profile = { ...s.profile, examSeals: [...s.profile.examSeals, sealId] };
      await this.persistSnapshot();
    }

    await this.storage.saveExamPaper(record);
    this.activeExam = null;
    return record;
  }

  async getExamHistory(): Promise<ExamPaperRecord[]> {
    return this.storage.getExamHistory();
  }

  async getLevelHistory(levelKey: LevelKey): Promise<AttemptRecord[]> {
    return this.storage.getAttemptHistoryForLevel(levelKey);
  }

  getCodexEntries(): {
    topic: string;
    kingdom: KingdomId;
    samplePrompt: string;
    explanation: string;
  }[] {
    const map = new Map<
      string,
      { topic: string; kingdom: KingdomId; samplePrompt: string; explanation: string }
    >();
    for (const item of getAllCuratedItems()) {
      if (!map.has(item.topic)) {
        map.set(item.topic, {
          topic: item.topic,
          kingdom: item.kingdom,
          samplePrompt: item.prompt,
          explanation: item.explanation,
        });
      }
    }
    return [...map.values()];
  }

  async exportSave(): Promise<{ filename: string; json: string }> {
    return this.storage.exportSaveJson(this.nowIso());
  }

  async importSave(rawText: string): Promise<{ ok: true; hashWarn: boolean } | { ok: false; error: string }> {
    const res = await this.storage.importSaveJson(rawText, this.nowIso());
    if (res.ok) {
      await this.boot();
    }
    return res;
  }

  async restoreBackup(): Promise<boolean> {
    const restored = await this.storage.restoreLastGoodBackup(this.nowIso());
    if (restored) {
      await this.boot();
    }
    return restored;
  }

  async eraseAll(): Promise<BootState> {
    this.activeAttempt = null;
    this.activeExam = null;
    this.state = await this.storage.eraseAll(this.nowIso(), this.randomSeed());
    return this.state;
  }
}
