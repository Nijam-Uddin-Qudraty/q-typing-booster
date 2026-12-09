import { describe, expect, it } from 'vitest';
import { qtbSchema } from '../../db/backup';
import { cleanCustom } from './Practice';
import { placementLevel } from './save';

describe('placement', () => {
  it('uses the SPEC thresholds', () => {
    expect(placementLevel(10, 99)).toBe(0);
    expect(placementLevel(15, 90)).toBe(1);
    expect(placementLevel(29, 95)).toBe(1);
    expect(placementLevel(30, 92)).toBe(2);
    expect(placementLevel(40, 89)).toBe(0);
  });
});

describe('custom text', () => {
  it('keeps typeable characters and fixes curly quotes', () => {
    expect(cleanCustom('  It’s  “fine” — ok  ').text).toBe('It\'s "fine" - ok');
    const r = cleanCustom('Hello বাংলা world');
    expect(r.text).toBe('Hello world');
    expect(r.removed).toBe(true);
  });
});

describe('.qtb files', () => {
  const good = {
    format: 'qtb',
    version: 1,
    exportedAt: 1,
    profiles: [
      {
        profile: { id: 'a', name: 'Mim', avatar: 1, createdAt: 1, xp: 0, streakDays: 0, settings: {} },
        lessonProgress: [{ profileId: 'a', lessonId: '1.1', stars: 3 }],
      },
    ],
  };
  it('accepts a valid file', () => {
    expect(qtbSchema.safeParse(good).success).toBe(true);
  });
  it('rejects broken files', () => {
    expect(qtbSchema.safeParse({ ...good, format: 'zip' }).success).toBe(false);
    expect(qtbSchema.safeParse({ ...good, profiles: [] }).success).toBe(false);
    const longName = structuredClone(good);
    longName.profiles[0]!.profile.name = 'x'.repeat(200);
    expect(qtbSchema.safeParse(longName).success).toBe(false);
  });
});
