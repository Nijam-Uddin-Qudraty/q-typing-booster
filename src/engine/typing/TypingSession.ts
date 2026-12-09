import { requiredShift } from './fingerMap';
import { accuracy, wpm } from './metrics';

export interface ShiftState {
  left: boolean;
  right: boolean;
}

export interface KeyStat {
  attempts: number; // keystrokes while this character was the target
  errors: number;
  reactionMs: number; // total time from the previous correct key
  reactions: number;
  confusions: Record<string, number>; // typed instead → count
}

export type WrongReason = 'key' | 'noShift' | 'extraShift' | 'wrongShift';

export type InputResult =
  | { kind: 'correct'; done: boolean; wrongShiftTip: boolean }
  | { kind: 'wrong'; expected: string; typed: string; reason: WrongReason; wrongInRow: number }
  | { kind: 'ignored' };

export interface SessionOptions {
  /** Shift chapters: a wrong-side Shift counts as an error. Elsewhere it is accepted with a tip. */
  strictShift: boolean;
}

/**
 * Stop-on-error typing session used by lessons and practice (SPEC §5.3).
 * A wrong key never advances the cursor. Time is measured with the `now` values passed in.
 */
export class TypingSession {
  readonly text: string;
  readonly options: SessionOptions;
  index = 0;
  keystrokes = 0;
  correct = 0;
  errors = 0;
  wrongInRow = 0;
  shiftedTotal = 0;
  wrongShift = 0;
  startedAt: number | null = null;
  lastCorrectAt: number | null = null;
  readonly keyStats: Record<string, KeyStat> = {};
  private pausedAt: number | null = null;

  constructor(text: string, options: SessionOptions = { strictShift: false }) {
    this.text = text;
    this.options = options;
  }

  get done(): boolean {
    return this.index >= this.text.length;
  }

  get expected(): string | undefined {
    return this.text[this.index];
  }

  get paused(): boolean {
    return this.pausedAt !== null;
  }

  private stat(ch: string): KeyStat {
    return (this.keyStats[ch] ??= {
      attempts: 0,
      errors: 0,
      reactionMs: 0,
      reactions: 0,
      confusions: {},
    });
  }

  input(typed: string, shift: ShiftState, now: number): InputResult {
    const expected = this.expected;
    if (expected === undefined || this.paused || typed.length !== 1) return { kind: 'ignored' };

    this.startedAt ??= now;
    this.keystrokes++;
    const stat = this.stat(expected);
    stat.attempts++;

    if (typed !== expected) {
      let reason: WrongReason = 'key';
      if (typed.toLowerCase() === expected.toLowerCase()) {
        reason = expected === expected.toUpperCase() ? 'noShift' : 'extraShift';
      }
      return this.wrong(stat, expected, typed, reason);
    }

    let wrongShiftTip = false;
    const need = requiredShift(expected);
    if (need) {
      const used = shift.left && shift.right ? 'both' : shift.left ? 'left' : shift.right ? 'right' : 'none';
      if (used !== need) {
        this.wrongShift++;
        if (this.options.strictShift) return this.wrong(stat, expected, typed, 'wrongShift');
        wrongShiftTip = true;
      }
      this.shiftedTotal++;
    }

    if (this.lastCorrectAt !== null) {
      stat.reactionMs += now - this.lastCorrectAt;
      stat.reactions++;
    }
    this.index++;
    this.correct++;
    this.wrongInRow = 0;
    this.lastCorrectAt = now;
    return { kind: 'correct', done: this.done, wrongShiftTip };
  }

  private wrong(stat: KeyStat, expected: string, typed: string, reason: WrongReason): InputResult {
    this.errors++;
    this.wrongInRow++;
    stat.errors++;
    stat.confusions[typed] = (stat.confusions[typed] ?? 0) + 1;
    return { kind: 'wrong', expected, typed, reason, wrongInRow: this.wrongInRow };
  }

  pause(now: number): void {
    if (this.pausedAt === null) this.pausedAt = now;
  }

  resume(now: number): void {
    if (this.pausedAt === null) return;
    const gap = now - this.pausedAt;
    if (this.startedAt !== null) this.startedAt += gap;
    if (this.lastCorrectAt !== null) this.lastCorrectAt += gap;
    this.pausedAt = null;
  }

  /** Milliseconds from the first keystroke to the last correct character. */
  get elapsedMs(): number {
    if (this.startedAt === null || this.lastCorrectAt === null) return 0;
    return this.lastCorrectAt - this.startedAt;
  }

  get wpm(): number | null {
    return wpm(this.index, this.elapsedMs);
  }

  get accuracy(): number | null {
    return accuracy(this.correct, this.keystrokes);
  }
}

/** Adds the stats of several sessions together (per character). */
export function mergeKeyStats(sessions: TypingSession[]): Record<string, KeyStat> {
  const out: Record<string, KeyStat> = {};
  for (const s of sessions) {
    for (const [ch, st] of Object.entries(s.keyStats)) {
      const o = (out[ch] ??= { attempts: 0, errors: 0, reactionMs: 0, reactions: 0, confusions: {} });
      o.attempts += st.attempts;
      o.errors += st.errors;
      o.reactionMs += st.reactionMs;
      o.reactions += st.reactions;
      for (const [k, v] of Object.entries(st.confusions)) o.confusions[k] = (o.confusions[k] ?? 0) + v;
    }
  }
  return out;
}
