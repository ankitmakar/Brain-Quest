import { z } from 'zod';
import { BrainQuestEngine } from '../engine/engineCore';

const engine = new BrainQuestEngine();

const RpcRequestSchema = z.object({
  id: z.number().int(),
  method: z.enum([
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
  ]),
  args: z.array(z.unknown()),
});

type EngineMethod = z.infer<typeof RpcRequestSchema>['method'];

self.addEventListener('message', (event: MessageEvent<unknown>) => {
  const parsed = RpcRequestSchema.safeParse(event.data);
  if (!parsed.success) {
    self.postMessage({
      id: -1,
      ok: false,
      error: 'S10: Invalid RPC request shape',
    });
    return;
  }

  const { id, method, args } = parsed.data;

  void (async () => {
    try {
      const fn = (engine as unknown as Record<EngineMethod, (...a: unknown[]) => unknown>)[method];
      const result = await Promise.resolve(fn.apply(engine, args));
      self.postMessage({ id, ok: true, result });
    } catch (err) {
      self.postMessage({
        id,
        ok: false,
        error: err instanceof Error ? err.message : 'Engine worker error',
      });
    }
  })();
});
