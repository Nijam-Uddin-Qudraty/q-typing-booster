// Lesson text generators. Rules: docs/CURRICULUM.md §3.
// Generators never use a character the learner has not learned yet.

import { homeCharFor } from '../typing/fingerMap';
import { STEP_LENGTHS } from '../../config/game';
import type { Rng } from './rng';
import blocklistJson from '../../content/blocklist.json';
import starterWords from '../../content/words/en-starter.json';
import commonWords from '../../content/words/en-common.json';
import easySentences from '../../content/sentences/en-easy.json';
import mediumSentences from '../../content/sentences/en-medium.json';
import hardSentences from '../../content/sentences/en-hard.json';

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

// ---------- Chapter 5+ generators ----------

export const SENTENCES = { easy: easySentences, medium: mediumSentences, hard: hardSentences };
export const NAMES = ['Rafi', 'Mim', 'Anika', 'Tanvir', 'Sara', 'John', 'Priya', 'Omar'];
export const LETTER_GROUPS = ['th', 'ing', 'tion', 'er', 'ou'];

/** True when every character of the text (except spaces) has been learned. */
export function fits(text: string, learned: string[]): boolean {
  const allowed = new Set(learned);
  for (const c of text) if (c !== ' ' && !allowed.has(c)) return false;
  return true;
}

const cap = (w: string): string => (w ? w[0]!.toUpperCase() + w.slice(1) : w);

function capsAllowed(learned: string[]): boolean {
  return learned.some((c) => /[A-Z]/.test(c));
}

/** Sentences that use only learned characters, joined up to the length. Falls back to words. */
export function sentenceText(ctx: GenContext, pool: string[], length: number): string {
  const ok = pool.filter((s) => fits(s, ctx.learned) && !BLOCKLIST.has(s));
  if (ok.length === 0) return wordsText(ctx, length);
  const order = ctx.rng.shuffle([...ok]);
  let i = 0;
  return joinTokens(
    forever(() => order[i++ % order.length] as string),
    length,
  );
}

/** Capitals drill (5.1/5.2): "f F f F", then short capitalised words. */
export function capsDrill(ctx: GenContext, length: number = STEP_LENGTHS.drill): string {
  const { rng, focus } = ctx;
  const capsList = focus.filter((c) => /[A-Z]/.test(c));
  let n = 0;
  const opening = capsList.slice(0, 3).flatMap((X) => [X.toLowerCase(), X, X.toLowerCase(), X]);
  const tokens = forever(() => {
    if (n < opening.length) return opening[n++] as string;
    const X = rng.pick(capsList);
    return rng.next() < 0.5 ? X : X.toLowerCase();
  });
  return joinTokens(tokens, length);
}

/** Words where some start with a capital from the allowed set; names when all capitals are learned. */
export function capsText(ctx: GenContext, length: number): string {
  const { rng, learned } = ctx;
  const capsSet = learned.filter((c) => /[A-Z]/.test(c));
  const lower = learned.filter((c) => !/[A-Z]/.test(c));
  const eligible = eligibleWords(lower, ctx.words ?? WORD_POOL).filter((wd) => capsSet.includes(wd[0]!.toUpperCase()));
  const names = NAMES.filter((nm) => fits(nm, learned));
  const plain = eligibleWords(lower, ctx.words ?? WORD_POOL);
  const tokens = forever(() => {
    const r = rng.next();
    if (names.length && r < 0.2) return rng.pick(names);
    if (eligible.length && r < 0.65) return cap(rng.pick(eligible));
    return plain.length ? rng.pick(plain) : pseudoWord(rng, lower.filter((c) => /[a-z]/.test(c)));
  });
  return joinTokens(tokens, length);
}

type Tpl = (w: string, w2: string, n: string) => string;
const SYMBOL_TEMPLATES: Record<string, Tpl[]> = {
  '.': [(w) => `${w}.`],
  ',': [(w) => `${w},`],
  '?': [(w) => `${w}?`],
  '!': [(w) => `${w}!`],
  ':': [(w) => `${w}:`],
  ';': [(w) => `${w};`],
  "'": [(w) => `${w}'s`, () => "it's", () => "don't", () => "can't", () => "let's", () => "we're"],
  '"': [(w) => `"${w}"`, (w, w2) => `"${w} ${w2}"`],
  '-': [(w, w2) => `${w}-${w2}`, (_w, _w2, n) => `${n}-${n}`],
  '=': [(w, w2) => `${w}=${w2}`, (_w, _w2, n) => `x=${n}`],
  '(': [(w) => `(${w})`, (w, w2) => `(${w} ${w2})`],
  ')': [(w) => `(${w})`],
  '@': [(w, w2) => `${w}@${w2}`],
  '#': [(_w, _w2, n) => `#${n}`, (w) => `#${w}`],
  '$': [(_w, _w2, n) => `$${n}`],
  '%': [(_w, _w2, n) => `${n}%`],
  '&': [(w, w2) => `${w} & ${w2}`],
  '*': [(_w, _w2, n) => `${n}*${n}`, (w) => `*${w}*`],
  '+': [(_w, _w2, n) => `${n}+${n}`, (w, w2) => `${w}+${w2}`],
  _: [(w, w2) => `${w}_${w2}`],
  '[': [(w) => `[${w}]`],
  ']': [(w) => `[${w}]`],
  '{': [(w) => `{${w}}`],
  '}': [(w) => `{${w}}`],
  '\\': [(w, w2) => `${w}\\${w2}`],
  '|': [(w, w2) => `${w}|${w2}`],
  '<': [(w) => `<${w}>`],
  '>': [(w) => `<${w}>`, (w, w2) => `${w}>${w2}`],
  '~': [(w) => `~${w}`],
  '^': [(_w, _w2, n) => `${n}^${n}`],
  '`': [(w) => `\`${w}\``],
};

function numberFrom(rng: Rng, digits: string[], focus: string[]): string {
  const pool = digits.length ? digits : ['1'];
  const len = rng.int(1, 4);
  const focusDigits = focus.filter((c) => /\d/.test(c));
  let out = '';
  for (let i = 0; i < len; i++) out += rng.next() < 0.5 && focusDigits.length ? rng.pick(focusDigits) : rng.pick(pool);
  return out.length > 1 && out[0] === '0' ? `1${out.slice(1)}` : out;
}

/** Words with the new punctuation, number or symbol keys used the way they are used in real text. */
export function contextText(ctx: GenContext, length: number): string {
  const { rng, learned, focus } = ctx;
  const lower = learned.filter((c) => /[a-z]/.test(c));
  const words = eligibleWords(lower, ctx.words ?? WORD_POOL);
  const digits = learned.filter((c) => /\d/.test(c));
  const useCaps = capsAllowed(learned);
  const word = () => (words.length ? rng.pick(words) : pseudoWord(rng, lower));
  const tokens = forever(() => {
    for (let tries = 0; tries < 12; tries++) {
      if (rng.next() < 0.45) {
        const wd = word();
        return useCaps && rng.next() < 0.25 ? cap(wd) : wd;
      }
      const c = rng.pick(focus);
      if (/\d/.test(c)) {
        const n = numberFrom(rng, digits, focus);
        const tok = rng.next() < 0.5 ? n : `${n} ${word()}`;
        if (fits(tok, learned)) return tok;
        continue;
      }
      const tpls = SYMBOL_TEMPLATES[c];
      if (!tpls) continue;
      const tok = rng.pick(tpls)(word(), word(), numberFrom(rng, digits, focus));
      if (fits(tok, learned) && !containsBlocked(tok)) return tok;
    }
    return word();
  });
  return joinTokens(tokens, length);
}

/** Numbers in real text: dates, times, prices and amounts (lesson 7.5). */
export function numbersText(ctx: GenContext, length: number): string {
  const { rng, learned } = ctx;
  const words = eligibleWords(learned.filter((c) => /[a-z]/.test(c)), ctx.words ?? WORD_POOL);
  const d = () => String(rng.int(1, 28));
  const m = () => String(rng.int(1, 12));
  const n = () => String(rng.int(2, 999));
  const tpls: (() => string)[] = [
    () => `${d()}/${m()}/20${rng.int(10, 30)}`,
    () => `${rng.int(1, 12)}:${rng.pick(['00', '15', '30', '45'])}`,
    () => `${n()} taka`,
    () => `room ${n()}`,
    () => `${n()} ${rng.pick(words.length ? words : ['pens'])}`,
    () => `year ${rng.int(1990, 2030)}`,
    () => `page ${n()}`,
    () => `${rng.int(2, 9)} kg`,
  ];
  const tokens = forever(() => {
    for (let tries = 0; tries < 10; tries++) {
      const tok = rng.next() < 0.3 && words.length ? rng.pick(words) : rng.pick(tpls)();
      if (fits(tok, learned)) return tok;
    }
    return n();
  });
  return joinTokens(tokens, length);
}

/** The most common words first (Chapter 9 and Words practice). */
export function topWords(n: number): string[] {
  return [...new Set(commonWords as string[])].filter((wd) => !BLOCKLIST.has(wd)).slice(0, n);
}

export function topWordsText(ctx: GenContext, n: number, length: number): string {
  return wordsText({ ...ctx, words: topWords(n), focus: [] }, length);
}

/** Common letter groups: th, ing, tion, er, ou (lesson 9.4). */
export function groupsText(ctx: GenContext, length: number): string {
  const { rng } = ctx;
  const withGroups = WORD_POOL.filter((wd) => LETTER_GROUPS.some((gr) => wd.includes(gr)) && fits(wd, ctx.learned));
  const tokens = forever(() => (rng.next() < 0.2 ? rng.pick(LETTER_GROUPS) : rng.pick(withGroups)));
  return joinTokens(tokens, length);
}
