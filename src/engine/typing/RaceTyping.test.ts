import { describe, expect, it } from 'vitest';
import { MAX_WRONG, RaceTyping } from './RaceTyping';

const typeAll = (r: RaceTyping, s: string) => [...s].map((c, k) => r.key(c, k * 100));

describe('RaceTyping', () => {
  it('a wrong letter stops progress until it is removed with Backspace', () => {
    const r = new RaceTyping('cat dog');
    r.key('c', 0);
    expect(r.key('x', 10)).toBe('wrong');
    expect(r.key('a', 20)).toBe('wrong'); // even the right letter waits behind the mistake
    expect(r.i).toBe(1);
    expect(r.wrong).toEqual(['x', 'a']);
    r.backspace();
    r.backspace();
    expect(r.backspace()).toBe(false); // correct text is locked
    expect(r.i).toBe(1);
    expect(r.key('a', 30)).toBe('correct');
    expect(r.i).toBe(2);
    expect(r.accuracy).toBe(50);
  });

  it(`ignores keys after ${MAX_WRONG} wrong letters`, () => {
    const r = new RaceTyping('abc');
    for (let k = 0; k < MAX_WRONG; k++) r.key('z', k);
    expect(r.key('a', 99)).toBe('blocked');
    expect(r.typed).toBe(MAX_WRONG);
  });

  it('finishes on the last correct character and records times', () => {
    const r = new RaceTyping('ab');
    expect(typeAll(r, 'ab')).toEqual(['correct', 'done']);
    expect(r.times).toEqual([0, 100]);
  });

  it('fills nitro with 10 clean words; a mistake empties it', () => {
    const r = new RaceTyping('a '.repeat(12) + 'a');
    const res = typeAll(r, 'a '.repeat(10));
    expect(res.at(-1)).toBe('nitro');
    r.key('a', 0);
    r.key('x', 0);
    expect(r.nitro).toBe(0);
  });
});
