import rawExpansion1 from '../../content/BrainQuest_Question_Bank_Expansion_1.json';
import rawExpansion2 from '../../content/BrainQuest_Question_Bank_Expansion_2.json';
import rawExpansion3 from '../../content/BrainQuest_Question_Bank_Expansion_3.json';
import { loadBank } from './starterBank';
import type { QuestionItem } from './types';

/**
 * Expansion packs: extra verified questions in the same JSON schema as the
 * v1 starter bank. Kept in separate files so the golden 144-question starter
 * bank stays unchanged.
 */
export const EXPANSION_ITEMS: readonly QuestionItem[] = [
  ...loadBank(rawExpansion1),
  ...loadBank(rawExpansion2),
  ...loadBank(rawExpansion3),
];
