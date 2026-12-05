import { canonicalJson } from './safeJson';
import type {
  LevelKey,
  LevelProgress,
  MasteryRecord,
  PlayerProfile,
  RevisionRecord,
} from '../engine/types';

export interface IntegrityPayload {
  profile: PlayerProfile;
  progress: Record<LevelKey, LevelProgress>;
  mastery: Record<string, MasteryRecord>;
  revision: Record<string, RevisionRecord>;
  codex: Record<string, string>;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const arr = Array.from(new Uint8Array(digest));
  return arr.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeSaveIntegrity(
  payload: IntegrityPayload,
  saveCounter: number,
): Promise<string> {
  const canonical = canonicalJson(payload) + String(saveCounter);
  const hex = await sha256Hex(canonical);
  return `sha256-${hex}`;
}
