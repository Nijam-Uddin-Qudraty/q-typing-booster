import { describe, expect, it } from 'vitest';
import { ALL_LESSONS, learnedKeys } from '../../content/curriculum';
import { buildLessonSteps } from './lessonPlan';
import { createRng } from './rng';

describe('lesson steps for every chapter', () => {
  for (const lesson of ALL_LESSONS.filter((l) => l.kind !== 'guide')) {
    it(`${lesson.id} uses only learned characters`, () => {
      const allowed = new Set([...learnedKeys(lesson.id), ' ']);
      for (let seed = 1; seed <= 4; seed++) {
        const steps = buildLessonSteps(lesson, {}, createRng(seed * 101));
        expect(steps.length).toBeGreaterThan(0);
        for (const s of steps) {
          expect(s.text.length).toBeGreaterThan(10);
          const bad = [...s.text].filter((c) => !allowed.has(c));
          expect(bad, `${lesson.id} ${s.kind}: "${s.text}"`).toEqual([]);
          expect(s.text).not.toMatch(/ {2}/);
          expect(s.text).toBe(s.text.trim());
        }
      }
    });
  }

  it('new keys of a lesson appear in its practice text', () => {
    for (const id of ['6.2', '6.3', '7.1', '7.4', '8.1', '8.3']) {
      const lesson = ALL_LESSONS.find((l) => l.id === id)!;
      const all = buildLessonSteps(lesson, {}, createRng(7))
        .map((s) => s.text)
        .join(' ');
      for (const k of lesson.newKeys) expect(all, `${id} has ${k}`).toContain(k);
    }
  });
});
