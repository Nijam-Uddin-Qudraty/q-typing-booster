import { STEP_LENGTHS } from '../../config/game';
import {
  chapterOf,
  focusKeys,
  learnedKeys,
  previousKeys,
  type LessonDef,
} from '../../content/curriculum';
import { checkText, drillText, mixText, warmupText, wordsText } from './generators';
import { createRng, type Rng } from './rng';

export type StepKind = 'warmup' | 'drill' | 'mix' | 'words' | 'check';

export interface LessonStep {
  kind: StepKind;
  text: string;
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
  const ctx = { rng, learned, focus, weak };
  const goal = chapterOf(lesson).goalWpm;
  const steps: LessonStep[] = [];

  // Warm-up only when there are at least 4 earlier keys to warm up with.
  if (prev.length >= 4 && lesson.kind === 'keys') steps.push({ kind: 'warmup', text: warmupText(ctx, prev) });

  if (lesson.kind === 'keys') {
    steps.push({ kind: 'drill', text: drillText(ctx) });
    steps.push({ kind: 'mix', text: mixText(ctx) });
    steps.push({ kind: 'words', text: wordsText(ctx) });
  } else if (lesson.kind === 'words') {
    steps.push({ kind: 'words', text: wordsText(ctx, STEP_LENGTHS.wordsLesson) });
  } else {
    steps.push({ kind: 'mix', text: mixText(ctx) });
    steps.push({ kind: 'words', text: wordsText(ctx) });
  }
  steps.push({ kind: 'check', text: checkText(ctx, goal) });
  return steps;
}
