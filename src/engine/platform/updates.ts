// Update check (ARCHITECTURE §8.5, SPEC §15): once a day the apps ask GitHub for the newest release.
// It is the only internet call, it sends nothing about the person, and Settings can turn it off.
// The website updates itself through its offline support instead.
import { invoke } from '@tauri-apps/api/core';
import { isTauri } from '.';
import { APP_VERSION } from '../../config/version';

const LATEST_URL = 'https://api.github.com/repos/Nijam-Uddin-Qudraty/q-typing-booster/releases/latest';
export const DOWNLOAD_PAGE = 'https://github.com/Nijam-Uddin-Qudraty/q-typing-booster/releases/latest';
const DAY = 24 * 60 * 60 * 1000;
const KEY_AT = 'qtb.updateCheckedAt';
const KEY_LATEST = 'qtb.latestVersion';
const KEY_DISMISSED = 'qtb.updateDismissed';

/** True when version `a` (like "v1.2.0" or "1.2.0") is newer than `b`. */
export function isNewer(a: string, b: string): boolean {
  const parts = (v: string) =>
    v
      .trim()
      .replace(/^v/i, '')
      .split(/[.+-]/)
      .slice(0, 3)
      .map((n) => Number.parseInt(n, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

/** Returns the newer version to show, or null. Asks GitHub at most once a day. */
export async function checkForUpdate(opts: { now?: number; fetcher?: typeof fetch; storage?: Storage } = {}): Promise<string | null> {
  const now = opts.now ?? Date.now();
  const store = opts.storage ?? localStorage;
  const fetcher = opts.fetcher ?? fetch;
  let latest = store.getItem(KEY_LATEST) ?? '';
  const at = Number(store.getItem(KEY_AT) ?? 0);
  if (!latest || now - at > DAY) {
    try {
      const res = await fetcher(LATEST_URL, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (res.ok) {
        const body = (await res.json()) as { tag_name?: unknown };
        if (typeof body.tag_name === 'string') latest = body.tag_name.replace(/^v/i, '');
      }
      store.setItem(KEY_AT, String(now));
      if (latest) store.setItem(KEY_LATEST, latest);
    } catch {
      return null;
    }
  }
  if (!latest || !isNewer(latest, APP_VERSION)) return null;
  if (store.getItem(KEY_DISMISSED) === latest) return null;
  return latest;
}

export function dismissUpdate(version: string): void {
  localStorage.setItem(KEY_DISMISSED, version);
}

export const updateCheckAvailable = () => isTauri();

/** Desktop apps open the page in the browser; phones show the address instead. */
export function openDownloadPage(): Promise<boolean> {
  return invoke('open_download_page')
    .then(() => true)
    .catch(() => false);
}
