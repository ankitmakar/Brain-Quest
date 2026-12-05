import { z } from 'zod';
import type { ChallengeView, KingdomId, LevelKey, LevelResult, PlayerInput } from '../engine/types';

export type GameEvent =
  | { type: 'LEVEL_START'; levelKey: LevelKey; kingdom: KingdomId; challengeCount: number; isBoss: boolean; isGuardian: boolean }
  | { type: 'CHALLENGE_OPEN'; index: number; view: ChallengeView }
  | { type: 'CHALLENGE_INPUT'; index: number; input: PlayerInput }
  | { type: 'CHALLENGE_RESULT'; index: number; correct: boolean; points: number }
  | { type: 'HINT_REQUEST'; index: number }
  | { type: 'HINT_SHOW'; index: number; hint: string; hintsLeft: number }
  | { type: 'LEVEL_COMPLETE'; result: LevelResult }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'RETURN_TO_MAP' };

const EventTypeSchema = z.enum([
  'LEVEL_START',
  'CHALLENGE_OPEN',
  'CHALLENGE_INPUT',
  'CHALLENGE_RESULT',
  'HINT_REQUEST',
  'HINT_SHOW',
  'LEVEL_COMPLETE',
  'PAUSE',
  'RESUME',
  'RETURN_TO_MAP',
]);

type Listener = (event: GameEvent) => void;

export class GameBus {
  private listeners = new Set<Listener>();
  private readonly debugLog: string[] = [];

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: GameEvent): void {
    const check = EventTypeSchema.safeParse(event.type);
    if (!check.success) {
      this.debugLog.push(`Dropped unknown event: ${String((event as { type?: unknown }).type)}`);
      return;
    }
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  getDebugLog(): readonly string[] {
    return this.debugLog;
  }
}

export const gameBus = new GameBus();
