import { describe, expect, it } from 'vitest';
import { voiceScore } from './voice';

describe('voiceScore', () => {
  it('prefers clear natural voices, then deep ones', () => {
    const natural = voiceScore({ name: 'Microsoft Guy Online (Natural)', localService: false });
    const plainDeep = voiceScore({ name: 'Microsoft David', localService: true });
    const plain = voiceScore({ name: 'Microsoft Zira', localService: true });
    expect(natural).toBeGreaterThan(plainDeep);
    expect(plainDeep).toBeGreaterThan(plain);
  });
});
