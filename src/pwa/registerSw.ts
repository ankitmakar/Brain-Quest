import { createSameOriginScriptUrl } from '../security/trustedTypes';

export interface SwController {
  checkForUpdates(): Promise<void>;
  applyUpdate(): Promise<void>;
}

export function initServiceWorker(onUpdateReady: () => void): SwController {
  let waitingWorker: ServiceWorker | null = null;
  let registrationRef: ServiceWorkerRegistration | null = null;

  if ('serviceWorker' in navigator) {
    const swUrl = createSameOriginScriptUrl('/sw.js');
    navigator.serviceWorker
      .register(swUrl as unknown as string, { scope: '/' })
      .then((reg) => {
        registrationRef = reg;
        if (reg.waiting) {
          waitingWorker = reg.waiting;
          onUpdateReady();
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              waitingWorker = reg.waiting ?? installing;
              onUpdateReady();
            }
          });
        });
      })
      .catch(() => {
        // SW unavailable in dev or private mode; ignore silently
      });

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    });
  }

  return {
    async checkForUpdates() {
      if (registrationRef) {
        await registrationRef.update().catch(() => undefined);
      }
    },
    async applyUpdate() {
      if (waitingWorker) {
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      }
    },
  };
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage || typeof navigator.storage.persist !== 'function') {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
