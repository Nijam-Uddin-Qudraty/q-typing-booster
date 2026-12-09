import { describe, expect, it } from 'vitest';
import { TypingSession } from './TypingSession';
import { accuracy, starsFor, wpm } from './metrics';
import { homeCharFor, requiredShift } from './fingerMap';

const noShift = { left: false, right: false };
const left = { left: true, right: false };
const right = { left: false, right: true };

describe('metrics (SPEC §7)', () => {
  it('computes WPM from correct characters and minutes', () => {
    expect(wpm(50, 60_000)).toBe(10); // 50 chars = 10 words in 1 minute
    expect(wpm(9, 60_000)).toBeNull(); // fewer than 10 characters
  });
  it('computes accuracy as correct ÷ keystrokes', () => {
    expect(accuracy(8, 10)).toBe(80);
    expect(accuracy(0, 0)).toBeNull();
  });
  it('gives stars with an 80% pass mark and no speed needed to pass', () => {
    expect(starsFor(79, 50, 8)).toBe(0);
    expect(starsFor(80, 1, 8)).toBe(1);
    expect(starsFor(92, 1, 8)).toBe(2);
    expect(starsFor(96, 7, 8)).toBe(2); // 3 stars also needs the speed goal
    expect(starsFor(96, 8, 8)).toBe(3);
  });
});

describe('finger map', () => {
  it('uses the opposite-hand Shift', () => {
    expect(requiredShift('F')).toBe('right');
    expect(requiredShift('J')).toBe('left');
    expect(requiredShift('!')).toBe('right');
    expect(requiredShift('?')).toBe('left');
    expect(requiredShift('f')).toBeNull();
  });
  it('knows each key’s home key', () => {
    expect(homeCharFor('g')).toBe('f');
    expect(homeCharFor('u')).toBe('j');
    expect(homeCharFor('p')).toBe(';');
  });
});

describe('TypingSession (stop on error)', () => {
  it('never advances on a wrong key and counts each wrong press', () => {
    const s = new TypingSession('fj');
    expect(s.input('d', noShift, 0)).toMatchObject({ kind: 'wrong', wrongInRow: 1 });
    expect(s.input('d', noShift, 10)).toMatchObject({ kind: 'wrong', wrongInRow: 2 });
    expect(s.index).toBe(0);
    expect(s.input('f', noShift, 20)).toMatchObject({ kind: 'correct', done: false });
    expect(s.input('j', noShift, 30)).toMatchObject({ kind: 'correct', done: true });
    expect(s.keystrokes).toBe(4);
    expect(s.errors).toBe(2);
    expect(s.accuracy).toBe(50);
    expect(s.keyStats['f']).toMatchObject({ attempts: 3, errors: 2, confusions: { d: 2 } });
  });

  it('ignores input once done or paused', () => {
    const s = new TypingSession('a');
    s.pause(0);
    expect(s.input('a', noShift, 1).kind).toBe('ignored');
    s.resume(5);
    expect(s.input('a', noShift, 6).kind).toBe('correct');
    expect(s.input('a', noShift, 7).kind).toBe('ignored');
  });

  it('measures time from the first keystroke and removes paused time', () => {
    const s = new TypingSession('aaaaaaaaaa'); // 10 chars
    s.input('a', noShift, 1000);
    s.pause(2000);
    s.resume(32_000); // 30 s pause must not count
    for (let i = 1; i < 10; i++) s.input('a', noShift, 32_000 + i * 1000 - 1000 + 1000);
    // first at 1000, last correct at 41000 - 30000 pause = 11000 → 10 s for 10 chars
    expect(s.elapsedMs).toBe(10_000);
    expect(s.wpm).toBe(12);
  });

  it('accepts a wrong-side Shift outside Shift chapters, with a tip', () => {
    const s = new TypingSession('F');
    const r = s.input('F', left, 0);
    expect(r).toMatchObject({ kind: 'correct', wrongShiftTip: true });
    expect(s.wrongShift).toBe(1);
  });

  it('counts a wrong-side Shift as an error in Shift chapters', () => {
    const s = new TypingSession('F', { strictShift: true });
    expect(s.input('F', left, 0)).toMatchObject({ kind: 'wrong', reason: 'wrongShift' });
    expect(s.input('F', { left: true, right: true }, 5)).toMatchObject({ kind: 'wrong', reason: 'wrongShift' });
    expect(s.input('F', right, 10)).toMatchObject({ kind: 'correct', wrongShiftTip: false });
  });

  it('explains a forgotten Shift', () => {
    const s = new TypingSession('J');
    expect(s.input('j', noShift, 0)).toMatchObject({ kind: 'wrong', reason: 'noShift' });
  });
});
