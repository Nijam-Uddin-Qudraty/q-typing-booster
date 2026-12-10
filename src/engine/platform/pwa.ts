// Website extras (PHASES §6): offline support, the "Install app" prompt and persistent storage.
// Nothing here runs in the desktop/phone apps or on a host's plain-HTTP page.
import { create } from 'zustand';
import { isTauri } from '.';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  /** The browser offered to install the website as an app. */
  installEvent: InstallPromptEvent | null;
  installed: boolean;
  /** A new version is downloaded and waits for a reload. */
  updateReady: boolean;
}

export const usePwa = create<PwaState>(() => ({ installEvent: null, installed: false, updateReady: false }));

let waiting: ServiceWorker | null = null;

/** Only the HTTPS website (or localhost previews) gets offline support. */
export function pwaAllowed(): boolean {
  return typeof window !== 'undefined' && !isTauri() && window.isSecureContext && 'serviceWorker' in navigator;
}

export function isStandalone(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true)
  );
}

/** iPhone/iPad Safari has no install prompt: people use Share → Add to Home Screen. */
export function isIosSafari(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /iP(hone|ad|od)/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

export function startPwa(): void {
  if (isTauri() || typeof window === 'undefined') return;
  usePwa.setState({ installed: isStandalone() });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    usePwa.setState({ installEvent: e as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => usePwa.setState({ installEvent: null, installed: true }));

  // Ask the browser not to clear progress when the disk is low (ARCHITECTURE §3).
  void navigator.storage?.persisted?.().then((yes) => (yes ? undefined : navigator.storage.persist?.())).catch(() => {});

  if (!import.meta.env.PROD || !pwaAllowed()) return;
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        const watch = (sw: ServiceWorker | null) => {
          if (!sw) return;
          const check = () => {
            // An old version is still running this page: offer a reload.
            if (sw.state === 'installed' && navigator.serviceWorker.controller) {
              waiting = sw;
              usePwa.setState({ updateReady: true });
            }
          };
          check();
          sw.addEventListener('statechange', check);
        };
        watch(reg.waiting);
        reg.addEventListener('updatefound', () => watch(reg.installing));
      })
      .catch(() => {});
  });
}

export async function installApp(): Promise<void> {
  const e = usePwa.getState().installEvent;
  if (!e) return;
  await e.prompt();
  await e.userChoice.catch(() => undefined);
  usePwa.setState({ installEvent: null });
}

export function applyUpdate(): void {
  if (!waiting) return location.reload();
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage('qtb-update');
}
