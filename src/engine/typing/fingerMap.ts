// US QWERTY layout, finger assignments and the opposite-hand Shift rule.
// See docs/CURRICULUM.md §1.

export type Hand = 'left' | 'right';
export type FingerKind = 'pinky' | 'ring' | 'middle' | 'index' | 'thumb';
export type Finger =
  | 'left-pinky'
  | 'left-ring'
  | 'left-middle'
  | 'left-index'
  | 'right-index'
  | 'right-middle'
  | 'right-ring'
  | 'right-pinky'
  | 'thumb';

export interface KeyDef {
  code: string; // KeyboardEvent.code
  base: string; // character without Shift ('' for control keys)
  shift?: string; // character with Shift
  label?: string; // label for control keys
  finger: Finger;
  row: number; // 0 = number row, 4 = space row
  x: number; // left edge in key units
  w: number; // width in key units
}

const F = {
  lp: 'left-pinky',
  lr: 'left-ring',
  lm: 'left-middle',
  li: 'left-index',
  ri: 'right-index',
  rm: 'right-middle',
  rr: 'right-ring',
  rp: 'right-pinky',
  th: 'thumb',
} as const;

function row(
  rowIndex: number,
  startX: number,
  keys: [code: string, base: string, shift: string | undefined, finger: Finger, w?: number][],
): KeyDef[] {
  let x = startX;
  return keys.map(([code, base, shift, finger, w = 1]) => {
    const def: KeyDef = { code, base, shift, finger, row: rowIndex, x, w };
    x += w;
    return def;
  });
}

export const KEYS: KeyDef[] = [
  ...row(0, 0, [
    ['Backquote', '`', '~', F.lp],
    ['Digit1', '1', '!', F.lp],
    ['Digit2', '2', '@', F.lr],
    ['Digit3', '3', '#', F.lm],
    ['Digit4', '4', '$', F.li],
    ['Digit5', '5', '%', F.li],
    ['Digit6', '6', '^', F.ri],
    ['Digit7', '7', '&', F.ri],
    ['Digit8', '8', '*', F.rm],
    ['Digit9', '9', '(', F.rr],
    ['Digit0', '0', ')', F.rp],
    ['Minus', '-', '_', F.rp],
    ['Equal', '=', '+', F.rp],
    ['Backspace', '', undefined, F.rp, 2],
  ]),
  ...row(1, 0, [
    ['Tab', '', undefined, F.lp, 1.5],
    ['KeyQ', 'q', 'Q', F.lp],
    ['KeyW', 'w', 'W', F.lr],
    ['KeyE', 'e', 'E', F.lm],
    ['KeyR', 'r', 'R', F.li],
    ['KeyT', 't', 'T', F.li],
    ['KeyY', 'y', 'Y', F.ri],
    ['KeyU', 'u', 'U', F.ri],
    ['KeyI', 'i', 'I', F.rm],
    ['KeyO', 'o', 'O', F.rr],
    ['KeyP', 'p', 'P', F.rp],
    ['BracketLeft', '[', '{', F.rp],
    ['BracketRight', ']', '}', F.rp],
    ['Backslash', '\\', '|', F.rp, 1.5],
  ]),
  ...row(2, 0, [
    ['CapsLock', '', undefined, F.lp, 1.75],
    ['KeyA', 'a', 'A', F.lp],
    ['KeyS', 's', 'S', F.lr],
    ['KeyD', 'd', 'D', F.lm],
    ['KeyF', 'f', 'F', F.li],
    ['KeyG', 'g', 'G', F.li],
    ['KeyH', 'h', 'H', F.ri],
    ['KeyJ', 'j', 'J', F.ri],
    ['KeyK', 'k', 'K', F.rm],
    ['KeyL', 'l', 'L', F.rr],
    ['Semicolon', ';', ':', F.rp],
    ['Quote', "'", '"', F.rp],
    ['Enter', '', undefined, F.rp, 2.25],
  ]),
  ...row(3, 0, [
    ['ShiftLeft', '', undefined, F.lp, 2.25],
    ['KeyZ', 'z', 'Z', F.lp],
    ['KeyX', 'x', 'X', F.lr],
    ['KeyC', 'c', 'C', F.lm],
    ['KeyV', 'v', 'V', F.li],
    ['KeyB', 'b', 'B', F.li],
    ['KeyN', 'n', 'N', F.ri],
    ['KeyM', 'm', 'M', F.ri],
    ['Comma', ',', '<', F.rm],
    ['Period', '.', '>', F.rr],
    ['Slash', '/', '?', F.rp],
    ['ShiftRight', '', undefined, F.rp, 2.75],
  ]),
  ...row(4, 3.75, [['Space', ' ', undefined, F.th, 6.25]]),
];

export const KEY_LABELS: Record<string, string> = {
  Backspace: '⌫',
  Tab: 'Tab',
  CapsLock: 'Caps',
  Enter: 'Enter',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  Space: '',
};

export const KEY_BY_CODE: Record<string, KeyDef> = Object.fromEntries(KEYS.map((k) => [k.code, k]));

export interface CharInfo {
  key: KeyDef;
  shifted: boolean;
}

const CHAR_MAP = new Map<string, CharInfo>();
for (const key of KEYS) {
  if (key.base) CHAR_MAP.set(key.base, { key, shifted: false });
  if (key.shift) CHAR_MAP.set(key.shift, { key, shifted: true });
}

export function charInfo(ch: string): CharInfo | undefined {
  return CHAR_MAP.get(ch);
}

export function handOf(finger: Finger): Hand | 'both' {
  if (finger === 'thumb') return 'both';
  return finger.startsWith('left') ? 'left' : 'right';
}

export function fingerKind(finger: Finger): FingerKind {
  return finger === 'thumb' ? 'thumb' : (finger.split('-')[1] as FingerKind);
}

/** Which Shift key a character needs: the one on the OTHER hand, or null if no Shift. */
export function requiredShift(ch: string): 'left' | 'right' | null {
  const info = charInfo(ch);
  if (!info || !info.shifted) return null;
  return handOf(info.key.finger) === 'left' ? 'right' : 'left';
}

export const HOME_KEY: Record<Finger, string> = {
  'left-pinky': 'KeyA',
  'left-ring': 'KeyS',
  'left-middle': 'KeyD',
  'left-index': 'KeyF',
  'right-index': 'KeyJ',
  'right-middle': 'KeyK',
  'right-ring': 'KeyL',
  'right-pinky': 'Semicolon',
  thumb: 'Space',
};

/** The home-row character of the finger that types `ch` (e.g. 'g' → 'f'). */
export function homeCharFor(ch: string): string | undefined {
  const info = charInfo(ch.toLowerCase());
  if (!info) return undefined;
  return KEY_BY_CODE[HOME_KEY[info.key.finger]]?.base;
}

export const FINGER_COLORS: Record<FingerKind, string> = {
  pinky: '#A78BFA',
  ring: '#60A5FA',
  middle: '#34D399',
  index: '#FBBF24',
  thumb: '#94A3B8',
};

/** Shape drawn next to the colour so colour is never the only clue. */
export const FINGER_SHAPES: Record<FingerKind, 'circle' | 'square' | 'triangle' | 'diamond' | 'bar'> = {
  index: 'circle',
  middle: 'square',
  ring: 'triangle',
  pinky: 'diamond',
  thumb: 'bar',
};
