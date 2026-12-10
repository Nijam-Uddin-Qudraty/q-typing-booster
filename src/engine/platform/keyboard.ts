// Is a physical keyboard connected? (SPEC §2.1–2.2, ARCHITECTURE §6)
// Android/iOS apps ask the native `keyboard-detect` plugin. Desktop apps always have one.
// On the website, touch devices are checked at the first key press.
import { invoke } from '@tauri-apps/api/core';
import { create } from 'zustand';
import { isTauri } from './index';

export type Platform = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'web';

export interface KeyboardStatus {
  platform: Platform;
  physical: 'connected' | 'none' | 'unknown';
  name?: string;
  connection?: 'usb' | 'bluetooth' | 'unknown';
  /** Android only. */
  otgSupported?: boolean;
  /** Android only; undefined if we may not check. */
  bluetoothOn?: boolean;
}

export function detectPlatform(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent, tauri = isTauri()): Platform {
  if (!tauri) return 'web';
  if (/android/i.test(ua)) return 'android';
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios';
  if (/mac os x/i.test(ua)) return 'macos';
  if (/windows/i.test(ua)) return 'windows';
  return 'linux';
}

export const isMobileApp = (p: Platform = detectPlatform()) => p === 'android' || p === 'ios';

/** A virtual (on-screen) keyboard sends no real `code` (SPEC §2.2). */
export function looksVirtual(e: Pick<KeyboardEvent, 'code' | 'keyCode'>): boolean {
  return !e.code || e.code === 'Unidentified' || e.keyCode === 229;
}

function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

interface KeyboardState {
  status: KeyboardStatus;
  set: (s: KeyboardStatus) => void;
}

export const useKeyboard = create<KeyboardState>((set) => ({
  status: { platform: detectPlatform(), physical: 'unknown' },
  set: (status) => set({ status }),
}));

const PLUGIN = 'keyboard-detect';

/** Asks the platform once. */
export async function getKeyboardStatus(): Promise<KeyboardStatus> {
  const platform = detectPlatform();
  if (isMobileApp(platform)) {
    try {
      const s = await invoke<Omit<KeyboardStatus, 'platform'>>(`plugin:${PLUGIN}|status`);
      return { ...s, platform };
    } catch {
      // Keyboards are required, so assume none. A real key press still unlocks (watchKeyboard).
      return { platform, physical: 'none' };
    }
  }
  if (platform !== 'web') return { platform, physical: 'connected' };
  return { platform, physical: isTouchDevice() ? 'unknown' : 'connected' };
}

/** Starts watching: native change events on phones, the first key press on touch browsers. */
export function watchKeyboard(): () => void {
  const store = useKeyboard.getState();
  let live = true;
  const cleanups: (() => void)[] = [];
  const platform = detectPlatform();
  if (!isMobileApp(platform)) void getKeyboardStatus().then((s) => live && store.set(s));

  if (isMobileApp(platform)) {
    // The phone's answer can be wrong both ways, so key presses count too:
    // a real key press means a keyboard is there; an on-screen key means it isn't.
    // A "none" from the phone that was already "none" at the last real key press is ignored;
    // a change to "none" (keyboard unplugged) always wins.
    let nativeNow: KeyboardStatus['physical'] = 'unknown';
    let nativeAtKey: KeyboardStatus['physical'] | null = null;
    const apply = (s: KeyboardStatus) => {
      const changed = s.physical !== nativeNow;
      nativeNow = s.physical;
      if (changed) nativeAtKey = null;
      const next = nativeAtKey !== null && s.physical !== 'connected' ? { ...s, physical: 'connected' as const } : s;
      if (live && JSON.stringify(useKeyboard.getState().status) !== JSON.stringify(next)) useKeyboard.getState().set(next);
    };
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      void getKeyboardStatus().then(apply);
    };
    const onKey = (e: KeyboardEvent) => {
      const cur = useKeyboard.getState().status;
      if (looksVirtual(e)) {
        nativeAtKey = null;
        if (cur.physical !== 'none') useKeyboard.getState().set({ ...cur, physical: 'none' });
        return;
      }
      nativeAtKey = nativeNow;
      if (cur.physical !== 'connected') useKeyboard.getState().set({ ...cur, physical: 'connected' });
    };
    check();
    const id = window.setInterval(check, 1500);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('keydown', onKey, true);
    cleanups.push(() => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('keydown', onKey, true);
    });
  } else if (platform === 'web' && isTouchDevice()) {
    const onKey = (e: KeyboardEvent) => {
      const cur = useKeyboard.getState().status;
      const physical = looksVirtual(e) ? 'none' : 'connected';
      if (cur.physical !== physical) useKeyboard.getState().set({ ...cur, physical });
    };
    window.addEventListener('keydown', onKey, true);
    cleanups.push(() => window.removeEventListener('keydown', onKey, true));
  }
  return () => {
    live = false;
    cleanups.forEach((c) => c());
  };
}

/** Android: Bluetooth settings. iOS: the app's settings page. */
export async function openBluetoothSettings(): Promise<void> {
  if (!isMobileApp()) return;
  await invoke(`plugin:${PLUGIN}|bluetooth`).catch(() => {});
}
