// Phone keyboard watching: the phone's answer plus real key presses (SPEC §2.1–2.2).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const native = { physical: 'none' as string, fail: false };
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => {
    if (native.fail) throw new Error('no plugin');
    return { physical: native.physical, otgSupported: true };
  }),
}));

type Listener = (e: KeyboardEvent) => void;
let keyListener: Listener | undefined;
let tick: (() => void) | undefined;

beforeEach(() => {
  native.physical = 'none';
  native.fail = false;
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Linux; Android 14)' });
  vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal('window', {
    __TAURI_INTERNALS__: {},
    setInterval: (fn: () => void) => ((tick = fn), 1),
    clearInterval: () => {},
    addEventListener: (_: string, fn: Listener) => (keyListener = fn),
    removeEventListener: () => {},
  });
});
afterEach(() => vi.unstubAllGlobals());

const flush = () => new Promise((r) => setTimeout(r, 0));
const key = (code: string, keyCode = 65) => keyListener?.({ code, keyCode } as KeyboardEvent);

describe('phone keyboard watching', () => {
  it('shows "none", unlocks on a real key press, and still notices unplugging', async () => {
    const { watchKeyboard, useKeyboard } = await import('./keyboard');
    const stop = watchKeyboard();
    await flush();
    expect(useKeyboard.getState().status.physical).toBe('none');

    // The phone wrongly says "none", but a real key arrives: keep it unlocked.
    key('KeyA');
    expect(useKeyboard.getState().status.physical).toBe('connected');
    tick?.();
    await flush();
    expect(useKeyboard.getState().status.physical).toBe('connected');

    // The phone sees it, then sees it go away: lock again.
    native.physical = 'connected';
    tick?.();
    await flush();
    native.physical = 'none';
    tick?.();
    await flush();
    expect(useKeyboard.getState().status.physical).toBe('none');

    // An on-screen keyboard key never unlocks.
    key('', 229);
    expect(useKeyboard.getState().status.physical).toBe('none');
    stop();
  });

  it('treats a failed check as no keyboard', async () => {
    native.fail = true;
    const { getKeyboardStatus } = await import('./keyboard');
    expect((await getKeyboardStatus()).physical).toBe('none');
  });
});
