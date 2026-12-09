// Lesson text generators. Rules: docs/CURRICULUM.md §3.
// Generators never use a character the learner has not learned yet.

import { homeCharFor } from '../typing/fingerMap';
import { STEP_LENGTHS } from '../../config/game';
import type { Rng } from './rng';
import blocklistJson from '../../content/blocklist.json';
import starterWords from '../../content/words/en-starter.json';
import commonWords from '../../content/words/en-common.json';

const BLOCKLIST = new Set<string>(blocklistJson);
const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'y']);

export const WORD_POOL: string[] = [...new Set([...starterWords, ...commonWords])].filter(
  (word) => !BLOCKLIST.has(word),
);

export interface GenContext {
  rng: Rng;
  learned: string[]; // all learned characters (no space)
  focus: string[]; // new keys / keys to practise most
  weak?: Record<string, number>; // character → weakness 0..1
  words?: string[];
}

function containsBlocked(token: string): boolean {
  for (const bad of BLOCKLIST) if (bad.length >= 3 && token.includes(bad)) return true;
  return false;
}

/** Joins tokens with spaces until the target length is reached (never cuts a token). */
export function joinTokens(tokens: Iterable<string>, length: number): string {
  let out = '';
  for (const t of tokens) {
    const next = out ? `${out} ${t}` : t;
    if (next.length > length && out) break;
    out = next;
    if (out.length >= length) break;
  }
  return out;
}

function* forever<T>(make: () => T): Generator<T> {
  for (;;) yield make();
}

function maxRun(token: string): number {
  let best = 1;
  let run = 1;
  for (let i = 1; i < token.length; i++) {
    run = token[i] === token[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** Drill: the new key alone, then paired with its finger's home key. */
export function drillText(ctx: GenContext, length: number = STEP_LENGTHS.drill): string {
  const { rng, focus, learned } = ctx;
  const partnerFor = (x: string): string => {
    const home = homeCharFor(x);
    if (home && home !== x && learned.includes(home)) return home;
    return focus.find((f) => f !== x) ?? learned.find((l) => l !== x) ?? x;
  };
  const templates = ['XXX', 'XX', 'X', 'HX', 'XH', 'HXH', 'XHX', 'XXH', 'HXX'];
  const opening = focus.map((x) => x.repeat(3));
  let n = 0;
  const tokens = forever(() => {
    if (n < opening.length) return opening[n++] as string;
    const x = rng.pick(focus);
    const h = partnerFor(x);
    const tpl = rng.pick(templates);
    return [...tpl].map((c) => (c === 'X' ? x : h)).join('');
  });
  return joinTokens(tokens, length);
}

/** Mix: random groups of learned keys. New keys 40%, weak keys 30%, others 30%. */
export function mixText(ctx: GenContext, length: number = STEP_LENGTHS.mix): string {
  const { rng, learned, focus } = ctx;
  const weak = Object.entries(ctx.weak ?? {}).filter(([c, v]) => v > 0 && learned.includes(c));
  const others = learned.filter((c) => !focus.includes(c));
  const pickChar = (): string => {
    const r = rng.next();
    if (r < 0.4 || (others.length === 0 && weak.length === 0)) return rng.pick(focus.length ? focus : learned);
    if (r < 0.7 && weak.length) return rng.weighted(weak, ([, v]) => v)[0];
    return rng.pick(others.length ? others : learned);
  };
  const tokens = forever(() => {
    for (let tries = 0; tries < 20; tries++) {
      const len = rng.int(2, 5);
      const token = Array.from({ length: len }, pickChar).join('');
      if (maxRun(token) <= 3 && !containsBlocked(token)) return token;
    }
    return rng.pick(focus.length ? focus : learned).repeat(2);
  });
  return joinTokens(tokens, length);
}

/** Pronounceable made-up words when there are not enough real ones. */
function pseudoWord(rng: Rng, letters: string[]): string {
  const vowels = letters.filter((c) => VOWELS.has(c));
  const consonants = letters.filter((c) => !VOWELS.has(c));
  for (let tries = 0; tries < 20; tries++) {
    let word: string;
    if (vowels.length && consonants.length) {
      const pattern = rng.pick(['CVC', 'CVCC', 'CCVC', 'VCC', 'CVCV']);
      word = [...pattern].map((p) => rng.pick(p === 'V' ? vowels : consonants)).join('');
    } else {
      word = Array.from({ length: rng.int(3, 4) }, () => rng.pick(letters)).join('');
    }
    if (maxRun(word) <= 2 && !containsBlocked(word)) return word;
  }
  return rng.pick(letters).repeat(2);
}

export function eligibleWords(learned: string[], pool: string[] = WORD_POOL): string[] {
  const allowed = new Set(learned);
  return pool.filter((word) => [...word].every((c) => allowed.has(c)));
}

/** Words that use only learned keys, preferring words with the focus keys. */
export function wordsText(ctx: GenContext, length: number = STEP_LENGTHS.words): string {
  const { rng, learned, focus } = ctx;
  const letters = learned.filter((c) => /[a-z]/.test(c));
  const eligible = eligibleWords(learned, ctx.words ?? WORD_POOL);
  const recent: string[] = [];
  const tokens = forever(() => {
    let word: string;
    if (eligible.length >= 15 || (eligible.length > 0 && rng.next() < 0.6)) {
      word = rng.weighted(eligible, (wd) =>
        recent.includes(wd) ? 0 : [...wd].some((c) => focus.includes(c)) ? 3 : 1,
      );
    } else {
      word = pseudoWord(rng, letters.length ? letters : learned);
    }
    recent.push(word);
    if (recent.length > 5) recent.shift();
    return word;
  });
  return joinTokens(tokens, length);
}

/** Check: about one minute at the chapter goal — 60% words, 40% mixed groups. */
export function checkText(ctx: GenContext, goalWpm: number): string {
  const length = Math.min(STEP_LENGTHS.checkMax, Math.max(STEP_LENGTHS.checkMin, goalWpm * 5));
  const hasWords = eligibleWords(ctx.learned, ctx.words ?? WORD_POOL).length >= 15;
  if (!hasWords) return mixText(ctx, length);
  const tokens = [
    ...wordsText(ctx, Math.round(length * 0.6)).split(' '),
    ...mixText(ctx, Math.round(length * 0.4)).split(' '),
  ];
  return joinTokens(ctx.rng.shuffle(tokens), length);
}

/** Warm-up: earlier keys only, weak keys more often. */
export function warmupText(ctx: GenContext, previous: string[]): string {
  return mixText({ ...ctx, learned: previous, focus: [] }, STEP_LENGTHS.warmup);
}
