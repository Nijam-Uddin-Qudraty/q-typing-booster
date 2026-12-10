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
      return { platform, physical: 'unknown' };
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
  void getKeyboardStatus().then((s) => live && store.set(s));
  const platform = detectPlatform();

  if (isMobileApp(platform)) {
    // Ask the phone again every 1.5 s and when the app comes back to the front.
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      void getKeyboardStatus().then((s) => {
        const cur = useKeyboard.getState().status;
        if (live && JSON.stringify(cur) !== JSON.stringify(s)) useKeyboard.getState().set(s);
      });
    };
    const id = window.setInterval(check, 1500);
    document.addEventListener('visibilitychange', check);
    cleanups.push(() => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', check);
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
