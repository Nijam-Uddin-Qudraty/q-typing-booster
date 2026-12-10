// Race texts by type and length (SPEC §8.2).
import { ALL_KEYS } from '../../content/curriculum';
import { contextText, numbersText, sentenceText, SENTENCES, topWordsText } from '../../engine/curriculum/generators';
import { createRng } from '../../engine/curriculum/rng';
import { LENGTH_CHARS, type RoomSettings } from '../../engine/race/protocol';
import { cleanCustom } from '../practice/Practice';

const ALL = [...ALL_KEYS];

export function makeRaceText(s: RoomSettings): string {
  const rng = createRng();
  const n = LENGTH_CHARS[s.length];
  const ctx = { rng, learned: ALL, focus: ALL };
  switch (s.textType) {
    case 'words':
      return topWordsText(ctx, 300, n);
    case 'sentences':
      return sentenceText(ctx, [...SENTENCES.easy, ...SENTENCES.medium, ...(s.length === 'long' ? SENTENCES.hard : [])], n);
    case 'numbers': {
      const half = Math.round(n / 2);
      return `${numbersText(ctx, half)} ${contextText({ ...ctx, focus: [...'0123456789-=()@#$%&*+'] }, n - half)}`;
    }
    case 'custom': {
      const c = cleanCustom(s.customText ?? '').text;
      return c.length >= 10 ? c.slice(0, 600) : topWordsText(ctx, 100, n);
    }
  }
}
