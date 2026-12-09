import { STEP_LENGTHS } from '../../config/game';
import { chapterOf, focusKeys, learnedKeys, previousKeys, type LessonDef } from '../../content/curriculum';
import {
  capsDrill,
  capsText,
  checkText,
  contextText,
  drillText,
  groupsText,
  mixText,
  numbersText,
  SENTENCES,
  sentenceText,
  topWordsText,
  warmupText,
  wordsText,
  type GenContext,
} from './generators';
import { createRng, type Rng } from './rng';

export type StepKind = 'warmup' | 'drill' | 'mix' | 'words' | 'text' | 'check';

export interface LessonStep {
  kind: StepKind;
  text: string;
}

const isLetterKey = (c: string) => /[a-z;,./]/.test(c);
const S = SENTENCES;

/** Main practice text for chapters 5+ (and the check for those lessons). */
function practiceText(lesson: LessonDef, ctx: GenContext, length: number): string {
  const ch = lesson.chapter;
  if (lesson.kind === 'caps') return lesson.hand === 'both' ? sentenceText(ctx, S.easy, length) : capsText(ctx, length);
  if (lesson.kind === 'keys') return contextText(ctx, length);
  switch (lesson.variant) {
    case 'sentencesBasic':
      return sentenceText(ctx, [...S.easy, ...S.medium], length);
    case 'numbers':
      return numbersText(ctx, length);
    case 'top100':
      return topWordsText(ctx, 100, length);
    case 'top300':
      return topWordsText(ctx, 300, length);
    case 'top1000':
      return topWordsText(ctx, 1000, length);
    case 'groups':
      return groupsText(ctx, length);
    case 'easy':
      return sentenceText(ctx, S.easy, length);
    case 'daily':
      return sentenceText(ctx, [...S.easy, ...S.medium], length);
    case 'questions':
      return sentenceText(ctx, [...S.easy, ...S.medium, ...S.hard].filter((s) => s.trim().endsWith('?')), length);
    case 'long':
    case 'final':
      return sentenceText(ctx, S.hard, length);
    case 'paragraph':
    case 'endurance':
      return sentenceText(ctx, S.medium, length);
    case 'rhythm':
    case 'accuracy':
    case 'sprints':
      return sentenceText(ctx, [...S.easy, ...S.medium], length);
  }
  // Review lessons of chapters 5–9.
  if (ch === 5) return capsText(ctx, length);
  if (ch === 6) return sentenceText(ctx, [...S.easy, ...S.medium], length);
  if (ch === 7) return numbersText(ctx, length);
  if (ch === 8) return contextText(ctx, length);
  if (ch === 9) return topWordsText(ctx, 1000, length);
  return checkText(ctx, chapterOf(lesson).goalWpm);
}

/** Builds the typing steps of a lesson (SPEC §5.2). Random each time. */
export function buildLessonSteps(
  lesson: LessonDef,
  weak: Record<string, number> = {},
  rng: Rng = createRng(),
): LessonStep[] {
  if (lesson.kind === 'guide') return [];
  const learned = learnedKeys(lesson.id);
  const focus = focusKeys(lesson);
  const prev = previousKeys(lesson.id);
  const ctx: GenContext = { rng, learned, focus: focus.length ? focus : learned, weak };
  const goal = chapterOf(lesson).goalWpm;
  const checkLen = Math.min(STEP_LENGTHS.checkMax, Math.max(STEP_LENGTHS.checkMin, goal * 5));
  const steps: LessonStep[] = [];
  const add = (kind: StepKind, text: string) => steps.push({ kind, text });

  // Warm-up: earlier keys, weak and due keys more often (only with at least 4 earlier keys).
  if (prev.length >= 4 && (lesson.kind === 'keys' || lesson.kind === 'caps')) {
    add('warmup', warmupText(ctx, prev.filter((c) => !/[A-Z]/.test(c))));
  }

  const letters = lesson.chapter <= 4;
  if (lesson.kind === 'keys' && letters && focus.every(isLetterKey)) {
    add('drill', drillText(ctx));
    add('mix', mixText(ctx));
    add('words', wordsText(ctx));
    add('check', checkText(ctx, goal));
  } else if (lesson.kind === 'keys') {
    add('drill', drillText(ctx));
    add('mix', mixText({ ...ctx, learned: [...new Set([...focus, ...learned.filter((c) => /[a-z]/.test(c))])] }));
    add('text', contextText(ctx, STEP_LENGTHS.wordsLesson));
    add('check', contextText(ctx, checkLen));
  } else if (lesson.kind === 'caps' && lesson.hand !== 'both') {
    add('drill', capsDrill(ctx));
    add('words', capsText(ctx, STEP_LENGTHS.wordsLesson));
    add('check', capsText(ctx, checkLen));
  } else if (lesson.kind === 'words') {
    add('words', wordsText(ctx, STEP_LENGTHS.wordsLesson));
    add('check', checkText(ctx, goal));
  } else if (lesson.kind === 'review' && letters) {
    add('mix', mixText(ctx));
    add('words', wordsText(ctx));
    add('check', checkText(ctx, goal));
  } else if (lesson.variant === 'sprints') {
    for (let i = 0; i < 3; i++) add('text', practiceText(lesson, ctx, 60));
    add('check', practiceText(lesson, ctx, checkLen));
  } else if (lesson.variant === 'endurance') {
    add('text', practiceText(lesson, ctx, goal * 5 * 3)); // about 3 minutes at the goal speed
    add('check', practiceText(lesson, ctx, checkLen));
  } else if (lesson.variant === 'final') {
    add('check', practiceText(lesson, ctx, 200));
  } else {
    if (lesson.kind === 'caps') add('words', capsText(ctx, STEP_LENGTHS.words));
    add('text', practiceText(lesson, ctx, STEP_LENGTHS.wordsLesson));
    add('text', practiceText(lesson, ctx, STEP_LENGTHS.wordsLesson));
    add('check', practiceText(lesson, ctx, checkLen));
  }
  return steps;
}

/** Text for timed practice and tests: keeps adding chunks as the learner types. */
export function practiceChunk(
  source: 'weak' | 'review' | 'words' | 'sentences' | 'custom',
  opts: { learned: string[]; focus: string[]; level?: 'easy' | 'medium' | 'hard'; top?: number; custom?: string },
  rng: Rng = createRng(),
  length = 200,
): string {
  const ctx: GenContext = { rng, learned: opts.learned, focus: opts.focus.length ? opts.focus : opts.learned };
  switch (source) {
    case 'weak':
    case 'review': {
      const half = Math.round(length / 2);
      return `${mixText(ctx, half)} ${wordsText(ctx, half)}`;
    }
    case 'words':
      return opts.top ? topWordsText(ctx, opts.top, length) : wordsText(ctx, length);
    case 'sentences':
      return sentenceText(ctx, S[opts.level ?? 'easy'], length);
    case 'custom':
      return opts.custom ?? '';
  }
}
