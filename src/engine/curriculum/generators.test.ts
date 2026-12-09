import { describe, expect, it } from 'vitest';
import { createRng } from './rng';
import { checkText, drillText, mixText, wordsText } from './generators';
import { buildLessonSteps } from './lessonPlan';
import { ALL_LESSONS, CHAPTERS, learnedKeys } from '../../content/curriculum';
import { levelFromXp, nextStreak, xpToNext } from '../progress/levels';
import { hashPin, sha256Hex } from '../util/sha256';

const onlyUses = (text: string, keys: string[]) => [...text].every((c) => c === ' ' || keys.includes(c));

describe('text generators', () => {
  it('only uses learned keys in every lesson step', () => {
    for (const lesson of ALL_LESSONS) {
      if (!CHAPTERS[lesson.chapter]?.available || lesson.kind === 'guide') continue;
      const learned = learnedKeys(lesson.id);
      for (let seed = 1; seed <= 5; seed++) {
        for (const step of buildLessonSteps(lesson, {}, createRng(seed))) {
          expect(step.text.length).toBeGreaterThan(5);
          expect(onlyUses(step.text, learned), `${lesson.id} ${step.kind}: ${step.text}`).toBe(true);
        }
      }
    }
  });

  it('starts a drill with the new keys and pairs them with home keys', () => {
    const text = drillText({ rng: createRng(1), learned: ['f', 'j', 'g'], focus: ['g'] }, 60);
    expect(text.startsWith('ggg')).toBe(true);
    expect(onlyUses(text, ['f', 'g'])).toBe(true);
  });

  it('never repeats a character more than 3 times in a row in mix groups', () => {
    const text = mixText({ rng: createRng(7), learned: ['f', 'j'], focus: ['f', 'j'] }, 400);
    for (const group of text.split(' ')) expect(/(.)\1\1\1/.test(group), group).toBe(false);
  });

  it('shows weak keys more often in mix steps', () => {
    const learned = ['a', 's', 'd', 'f', 'j', 'k', 'l'];
    const text = mixText(
      { rng: createRng(3), learned, focus: ['j'], weak: { s: 1 } },
      2000,
    );
    const count = (c: string) => [...text].filter((x) => x === c).length;
    expect(count('s')).toBeGreaterThan(count('d') * 2);
  });

  it('uses real words when enough are available', () => {
    const learned = learnedKeys('2.2');
    const text = wordsText({ rng: createRng(2), learned, focus: ['g', 'h'] }, 120);
    expect(text.split(' ').some((w) => ['has', 'had', 'glad', 'flag', 'half'].includes(w))).toBe(true);
  });

  it('makes check texts about one minute long at the goal speed', () => {
    const text = checkText({ rng: createRng(4), learned: learnedKeys('3.7'), focus: [] }, 12);
    expect(text.length).toBeGreaterThanOrEqual(50);
    expect(text.length).toBeLessThanOrEqual(65);
  });
});

describe('levels and streaks', () => {
  it('needs 100 + 25 × (n − 1) XP per level', () => {
    expect(xpToNext(1)).toBe(100);
    expect(xpToNext(3)).toBe(150);
    expect(levelFromXp(0)).toEqual({ level: 1, intoLevel: 0, needed: 100 });
    expect(levelFromXp(230)).toEqual({ level: 3, intoLevel: 5, needed: 150 });
  });
  it('grows the streak only on consecutive days', () => {
    expect(nextStreak('2026-12-08', 4, '2026-12-09')).toBe(5);
    expect(nextStreak('2026-12-09', 4, '2026-12-09')).toBe(4);
    expect(nextStreak('2026-12-01', 4, '2026-12-09')).toBe(1);
    expect(nextStreak(undefined, 0, '2026-12-09')).toBe(1);
  });
});

describe('sha256', () => {
  it('matches known hashes', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hashPin('1234', 's')).toBe(sha256Hex('s:1234'));
  });
});
