import { CONFIG } from '../engine/config';
import type { BrainQuestEngine } from '../engine/engineCore';
import { createSameOriginScriptUrl } from '../security/trustedTypes';
import engineWorkerUrl from './engine.worker.ts?worker&url';

type AsyncMethod<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => Promise<Awaited<R>>
  : never;

export type EngineClient = {
  [K in keyof BrainQuestEngine]: AsyncMethod<BrainQuestEngine[K]>;
};

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export function createEngineClient(): EngineClient {
  let worker: Worker | null = null;
  let seq = 1;
  const pending = new Map<number, PendingCall>();

  const spawnWorker = (): Worker => {
    const trusted = createSameOriginScriptUrl(engineWorkerUrl);
    const w = new Worker(trusted as unknown as string, { type: 'module' });
    w.addEventListener('message', (ev: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const msg = ev.data;
      const call = pending.get(msg.id);
      if (!call) return;
      clearTimeout(call.timer);
      pending.delete(msg.id);
      if (msg.ok) {
        call.resolve(msg.result);
      } else {
        call.reject(new Error(msg.error ?? 'Engine error'));
      }
    });
    w.addEventListener('error', () => {
      // Reject pending calls on fatal worker crash
      for (const [id, call] of pending.entries()) {
        clearTimeout(call.timer);
        call.reject(new Error('Engine worker crashed'));
        pending.delete(id);
      }
      worker = null;
    });
    return w;
  };

  const invoke = (method: string, args: unknown[]): Promise<unknown> => {
    if (!worker) {
      worker = spawnWorker();
    }
    const id = seq++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        // Watchdog kills wedged worker (§13.2) and spawns fresh one next call
        worker?.terminate();
        worker = null;
        reject(new Error(`Engine watchdog timeout after ${CONFIG.WORKER_WATCHDOG_MS}ms`));
      }, CONFIG.WORKER_WATCHDOG_MS);

      pending.set(id, { resolve, reject, timer });
      worker?.postMessage({ id, method, args });
    });
  };

  const methods: (keyof BrainQuestEngine)[] = [
    'boot',
    'updateProfile',
    'purchaseCosmetic',
    'updateSettings',
    'startLevel',
    'saveInProgressAttempt',
    'abandonInProgress',
    'requestHint',
    'submitAnswer',
    'completeLevel',
    'startExam',
    'submitExam',
    'getExamHistory',
    'getLevelHistory',
    'getCodexEntries',
    'exportSave',
    'importSave',
    'restoreBackup',
    'eraseAll',
  ];

  const client = {} as Record<string, (...args: unknown[]) => Promise<unknown>>;
  for (const m of methods) {
    client[m] = (...args: unknown[]) => invoke(m, args);
  }
  return client as unknown as EngineClient;
}
