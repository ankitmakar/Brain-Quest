export type KingdomId =
  | 'math'
  | 'phys'
  | 'chem'
  | 'bio'
  | 'eng'
  | 'geo'
  | 'cyber'
  | 'hist'
  | 'logic';

export type Stage = 'easy' | 'hard' | 'hell' | 'nightmare';

export type Difficulty = 'simple' | 'moderate' | 'confusing' | 'hard';

export type Format =
  | 'MCQ'
  | 'MULTI'
  | 'NUMERIC'
  | 'FRACTION'
  | 'TEXT'
  | 'ORDER'
  | 'MATCH'
  | 'HOTSPOT'
  | 'SIM'
  | 'INTEGER'
  | 'DECIMAL2'
  | 'MATRIX_MATCH'
  | 'PARAGRAPH'
  | 'ASSERTION_REASON'
  | 'STATEMENTS'
  | 'TEXT_COMPLETION';

export type RichText = string;

export type LevelKey = `${KingdomId}:${Stage}:${string}`;

export type NeedItem = 'paper' | 'calculator';

export type ExamStyle =
  | 'JEE_MAIN'
  | 'JEE_ADV'
  | 'NEET'
  | 'OLYMPIAD'
  | 'GATE'
  | 'CAT'
  | 'GRE'
  | 'UPSC'
  | 'UNIVERSITY';

export type AnswerSpec =
  | { kind: 'mcq'; correct: string }
  | { kind: 'multi'; correct: string[] }
  | { kind: 'numeric'; value: number; tolerance: number; unit: string }
  | { kind: 'integer'; value: number; unit: string }
  | { kind: 'decimal2'; value: number; tolerance: number; unit: string }
  | { kind: 'fraction'; value: string; mustSimplify: boolean }
  | { kind: 'text'; accepted: string[]; display: string }
  | { kind: 'order'; sequence: string[] }
  | { kind: 'match'; pairs: Record<string, string> }
  | { kind: 'text_completion'; correct: Record<string, string> }
  | { kind: 'sim'; target: number; tolerance: number; unit: string };

export interface QuestionOption {
  id: string;
  text: RichText;
}

export interface BlankSpec {
  id: string;
  options: string[];
}

export interface SimConfig {
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  initial: number;
  formulaHint?: string;
}

export interface QuestionItem {
  id: string;
  kingdom: KingdomId;
  stage: Stage;
  chapter: number;
  topic: string;
  tier: number;
  format: Format;
  difficulty: Difficulty;
  prompt: RichText;
  passageText?: RichText;
  passageId?: string;
  statements?: QuestionOption[];
  options?: QuestionOption[];
  items?: QuestionOption[];
  left?: QuestionOption[];
  right?: QuestionOption[];
  list1?: QuestionOption[];
  list2?: QuestionOption[];
  blanks?: BlankSpec[];
  sim?: SimConfig;
  answer: AnswerSpec;
  hints: RichText[];
  explanation: RichText;
  needs: NeedItem[];
  trap?: RichText;
  syllabusRef?: string;
  examStyle?: ExamStyle;
  verifiedOn?: string;
  source?: { reviewedBy: string[]; reviewedOn: string };
}

/**
 * ChallengeView is sent to the React UI and Phaser Canvas.
 * Per PRD §7.2 & S09: it NEVER contains answer keys or full hints array.
 */
export interface ChallengeView {
  index: number;
  id: string;
  kingdom: KingdomId;
  stage: Stage;
  chapter: number;
  topic: string;
  format: Format;
  difficulty: Difficulty;
  prompt: RichText;
  passageText?: RichText;
  passageId?: string;
  statements?: QuestionOption[];
  options?: QuestionOption[];
  items?: QuestionOption[];
  left?: QuestionOption[];
  right?: QuestionOption[];
  list1?: QuestionOption[];
  list2?: QuestionOption[];
  blanks?: BlankSpec[];
  sim?: SimConfig;
  unit?: string;
  maxPoints: number;
  isSynthesisFinal: boolean;
  totalHints: number;
  freeHintsTotal: number;
  needs: NeedItem[];
  syllabusRef?: string;
}

export type PlayerInput =
  | { kind: 'mcq'; optionId: string }
  | { kind: 'multi'; optionIds: string[] }
  | { kind: 'numeric'; value: string }
  | { kind: 'fraction'; numerator: string; denominator: string }
  | { kind: 'text'; value: string }
  | { kind: 'order'; sequence: string[] }
  | { kind: 'match'; pairs: Record<string, string> }
  | { kind: 'text_completion'; values: Record<string, string> }
  | { kind: 'sim'; value: number };

export interface ChallengeOutcome {
  index: number;
  questionId: string;
  topic: string;
  correct: boolean;
  partial: boolean;
  earnedPoints: number;
  maxPoints: number;
  hintsUsed: number;
  paidHintPenalty: number;
  explanation: RichText;
  trap?: RichText;
  correctDisplay: string;
  playerDisplay: string;
}

export interface LevelProgress {
  key: LevelKey;
  unlocked: boolean;
  bestPercentTimes10: number;
  bestEarned: number;
  maxPoints: number;
  stars: 0 | 1 | 2 | 3;
  attempts: number;
  firstPassedAt?: string;
}

export interface PlayerProfile {
  callsign: string;
  avatarId: string;
  cosmeticsOwned: string[];
  cosmeticsEquipped: string[];
  coins: number;
  xp: number;
  badges: string[];
  crowns: string[];
  examSeals: string[];
  tutorialDone: boolean;
}

export interface MasteryRecord {
  topic: string;
  kingdom: KingdomId;
  mastery: number; // 0..100
  lastUpdated: string;
}

export interface RevisionRecord {
  id: string; // item id or topic key
  kingdom: KingdomId;
  topic: string;
  box: 1 | 2 | 3 | 4 | 5;
  dueDay: number;
}

export interface PlayerSettings {
  audioEnabled: boolean;
  reducedMotion: boolean;
  theme: 'light' | 'dark';
  highContrast: boolean;
  dyslexiaFont: boolean;
  textScalePercent: number; // 90..150
  skipPrepKingdoms: KingdomId[];
  language: 'en';
}

export interface SaveMeta {
  schemaVersion: 3;
  createdAt: string;
  lastSavedAt: string;
  appVersion: string;
  saveCounter: number;
  integrity: string;
}

export interface AttemptRecord {
  id?: number;
  attemptId: string;
  levelKey: LevelKey;
  seed: number;
  itemIds: string[];
  outcomes: ChallengeOutcome[];
  earnedPoints: number;
  maxPoints: number;
  percentTimes10: number;
  passed: boolean;
  stars: 0 | 1 | 2 | 3;
  completedAt: string;
}

export interface InProgressAttempt {
  attemptId: string;
  levelKey: LevelKey;
  seed: number;
  currentIndex: number;
  itemIds: string[];
  outcomes: ChallengeOutcome[];
  hintsRevealedByIndex: Record<number, number>;
  startedAt: string;
  elapsedSeconds: number;
}

export type ExamPreset = 'sprint' | 'section' | 'full';

export interface ExamPaperRecord {
  id?: number;
  examId: string;
  kingdom: KingdomId;
  preset: ExamPreset;
  itemIds: string[];
  examScore: number;
  maxExamScore: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  negativeMarksLost: number;
  totalSeconds: number;
  completedAt: string;
}

export interface LevelResult {
  attemptId: string;
  levelKey: LevelKey;
  passed: boolean;
  earnedPoints: number;
  maxPoints: number;
  percentTimes10: number;
  requiredPercent: number;
  stars: 0 | 1 | 2 | 3;
  xpGained: number;
  coinsGained: number;
  unlockedNextLevelKey?: LevelKey;
  unlockedNextStage?: Stage;
  earnedBossBadge?: string;
  earnedCrown?: string;
  newCodexTopics: string[];
  outcomes: ChallengeOutcome[];
}

export interface BootState {
  status: 'READY' | 'RECOVERY_NEEDED';
  profile: PlayerProfile;
  settings: PlayerSettings;
  progress: Record<LevelKey, LevelProgress>;
  mastery: Record<string, MasteryRecord>;
  revision: Record<string, RevisionRecord>;
  codex: Record<string, string>;
  inProgress?: InProgressAttempt;
  recoveryReason?: string;
}
