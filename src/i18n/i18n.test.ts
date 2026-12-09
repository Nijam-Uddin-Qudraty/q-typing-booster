import { describe, expect, it } from 'vitest';
import en from './en.json';
import bn from './bn.json';

function keys(o: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('translations', () => {
  it('English and Bangla have the same keys', () => {
    const a = keys(en).sort();
    const b = keys(bn).sort();
    expect(a.filter((k) => !b.includes(k))).toEqual([]);
    expect(b.filter((k) => !a.includes(k))).toEqual([]);
  });
  it('no empty texts', () => {
    const flat = (o: Record<string, unknown>): unknown[] =>
      Object.values(o).flatMap((v) => (v && typeof v === 'object' ? flat(v as Record<string, unknown>) : [v]));
    for (const v of [...flat(en), ...flat(bn)]) expect(String(v).trim()).not.toBe('');
  });
});
