// Where is the app running? The website and the Tauri apps share one codebase.

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function isWeb(): boolean {
  return !isTauri();
}

export type KeyboardStatus = 'unknown' | 'connected' | 'none';

/** Phase 6 adds the Android/iOS native checks. Until then the status is unknown. */
export async function keyboardStatus(): Promise<KeyboardStatus> {
  return 'unknown';
}

/** Only the apps can host a race (the website cannot open a server). */
export function canHost(): boolean {
  return isTauri();
}
