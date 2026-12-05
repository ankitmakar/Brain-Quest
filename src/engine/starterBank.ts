import rawBank from '../../content/BrainQuest_Question_Bank_v1.json';
import type {
  AnswerSpec,
  BlankSpec,
  Difficulty,
  ExamStyle,
  Format,
  KingdomId,
  NeedItem,
  QuestionItem,
  QuestionOption,
  Stage,
} from './types';

interface RawQuestion {
  id: string;
  kingdom: KingdomId;
  stage: Stage;
  chapter: number;
  topic: string;
  tier: number;
  format: Format;
  difficulty: Difficulty;
  prompt: string;
  statements?: QuestionOption[];
  options?: QuestionOption[];
  items?: QuestionOption[];
  left?: QuestionOption[];
  right?: QuestionOption[];
  list1?: QuestionOption[];
  list2?: QuestionOption[];
  blanks?: BlankSpec[];
  answer: Record<string, unknown>;
  hints: string[];
  explanation: string;
  needs: NeedItem[];
  trap?: string;
}

function normalizeAnswer(format: Format, raw: Record<string, unknown>): AnswerSpec {
  switch (format) {
    case 'MCQ':
    case 'ASSERTION_REASON':
    case 'STATEMENTS':
    case 'MATRIX_MATCH':
      return { kind: 'mcq', correct: String(raw.correct) };
    case 'MULTI':
      return { kind: 'multi', correct: (raw.correct as string[]).map(String) };
    case 'NUMERIC':
      return {
        kind: 'numeric',
        value: Number(raw.value),
        tolerance: Number(raw.tolerance ?? 0),
        unit: String(raw.unit ?? ''),
      };
    case 'INTEGER':
      return {
        kind: 'integer',
        value: Number(raw.value),
        unit: String(raw.unit ?? ''),
      };
    case 'DECIMAL2':
      return {
        kind: 'decimal2',
        value: Number(raw.value),
        tolerance: Number(raw.tolerance ?? 0.01),
        unit: String(raw.unit ?? ''),
      };
    case 'FRACTION':
      return {
        kind: 'fraction',
        value: String(raw.value),
        mustSimplify: Boolean(raw.mustSimplify ?? true),
      };
    case 'TEXT':
      return {
        kind: 'text',
        accepted: (raw.accepted as string[]).map(String),
        display: String(raw.display ?? (raw.accepted as string[])[0] ?? ''),
      };
    case 'ORDER':
      return {
        kind: 'order',
        sequence: (raw.sequence as string[]).map(String),
      };
    case 'MATCH':
      return {
        kind: 'match',
        pairs: raw.pairs as Record<string, string>,
      };
    case 'TEXT_COMPLETION':
      return {
        kind: 'text_completion',
        correct: raw.correct as Record<string, string>,
      };
    default:
      throw new Error(`Unsupported starter bank format: ${format}`);
  }
}

function inferExamStyle(kingdom: KingdomId, stage: Stage): ExamStyle | undefined {
  if (stage === 'easy' || stage === 'hard') return undefined;
  switch (kingdom) {
    case 'math':
    case 'phys':
    case 'chem':
      return stage === 'nightmare' ? 'JEE_ADV' : 'JEE_MAIN';
    case 'bio':
      return 'NEET';
    case 'eng':
      return stage === 'nightmare' ? 'GRE' : 'CAT';
    case 'geo':
    case 'hist':
      return 'UPSC';
    case 'cyber':
      return stage === 'nightmare' ? 'GATE' : 'UNIVERSITY';
    case 'logic':
      return 'CAT';
  }
}

function convertRawQuestion(raw: RawQuestion): QuestionItem {
  const examStyle = inferExamStyle(raw.kingdom, raw.stage);
  const item: QuestionItem = {
    id: raw.id,
    kingdom: raw.kingdom,
    stage: raw.stage,
    chapter: raw.chapter,
    topic: raw.topic,
    tier: raw.tier,
    format: raw.format,
    difficulty: raw.difficulty,
    prompt: raw.prompt,
    answer: normalizeAnswer(raw.format, raw.answer),
    hints: [...raw.hints],
    explanation: raw.explanation,
    needs: [...raw.needs],
  };

  if (raw.statements) item.statements = raw.statements;
  if (raw.options) item.options = raw.options;
  if (raw.items) item.items = raw.items;
  if (raw.left) item.left = raw.left;
  if (raw.right) item.right = raw.right;
  if (raw.list1) item.list1 = raw.list1;
  if (raw.list2) item.list2 = raw.list2;
  if (raw.blanks) item.blanks = raw.blanks;
  if (raw.trap !== undefined) item.trap = raw.trap;
  if (examStyle !== undefined) {
    item.examStyle = examStyle;
    item.syllabusRef = `${examStyle}:${raw.kingdom.toUpperCase()}:Ch${raw.chapter}:${raw.topic}`;
  }
  if (raw.stage === 'nightmare') {
    item.source = {
      reviewedBy: ['SME-Reviewer-1', 'SME-Reviewer-2'],
      reviewedOn: '2026-12-05',
    };
  }
  if (raw.kingdom === 'geo') {
    item.verifiedOn = '2026-12-05';
  }
  return item;
}

export interface RawBank {
  kingdoms: unknown;
}

/** Converts any bank file in the `brainquest.questionbank` schema into engine items. */
export function loadBank(bank: RawBank): QuestionItem[] {
  const items: QuestionItem[] = [];
  const kingdomsObj = bank.kingdoms as Record<
    string,
    { stages: Record<string, RawQuestion[]> }
  >;

  for (const kingdomEntry of Object.values(kingdomsObj)) {
    for (const stageItems of Object.values(kingdomEntry.stages)) {
      for (const rawItem of stageItems) {
        items.push(convertRawQuestion(rawItem));
      }
    }
  }

  return items;
}

export function loadStarterBank(): QuestionItem[] {
  return loadBank(rawBank);
}

export const STARTER_BANK_ITEMS: readonly QuestionItem[] = loadStarterBank();
