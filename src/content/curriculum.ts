// Chapters and lessons. See docs/CURRICULUM.md §2.
// Titles and instructions live in src/i18n/*.json.

export type LessonKind = 'guide' | 'keys' | 'caps' | 'words' | 'review' | 'text';

/** Text sources for 'text' lessons (CURRICULUM §2–3). */
export type TextVariant =
  | 'sentencesBasic'
  | 'numbers'
  | 'top100'
  | 'top300'
  | 'top1000'
  | 'groups'
  | 'easy'
  | 'daily'
  | 'questions'
  | 'long'
  | 'paragraph'
  | 'rhythm'
  | 'accuracy'
  | 'sprints'
  | 'endurance'
  | 'final';

export interface LessonDef {
  id: string; // "1.2"
  chapter: number;
  kind: LessonKind;
  newKeys: string[]; // characters introduced in this lesson
  hand?: 'left' | 'right' | 'both'; // caps lessons: which hand's capitals
  variant?: TextVariant;
}

export interface ChapterDef {
  id: number;
  goalWpm: number; // ⭐⭐⭐ speed goal
  available: boolean; // false = "coming soon"
  reward?: { skin: string; sound: string };
  badge?: string; // badge for finishing the chapter
  lessons: LessonDef[];
}

export const LEFT_LETTERS = 'qwertasdfgzxcvb';
export const RIGHT_LETTERS = 'yuiophjklnm';

const k = (id: string, chapter: number, keys: string): LessonDef => ({ id, chapter, kind: 'keys', newKeys: [...keys] });
const w = (id: string, chapter: number): LessonDef => ({ id, chapter, kind: 'words', newKeys: [] });
const r = (id: string, chapter: number): LessonDef => ({ id, chapter, kind: 'review', newKeys: [] });
const g = (id: string): LessonDef => ({ id, chapter: 0, kind: 'guide', newKeys: [] });
const t = (id: string, chapter: number, variant: TextVariant): LessonDef => ({
  id,
  chapter,
  kind: 'text',
  newKeys: [],
  variant,
});
const caps = (id: string, hand: 'left' | 'right' | 'both'): LessonDef => ({
  id,
  chapter: 5,
  kind: 'caps',
  hand,
  newKeys: hand === 'left' ? [...LEFT_LETTERS.toUpperCase()] : hand === 'right' ? [...RIGHT_LETTERS.toUpperCase()] : [],
});

export const CHAPTERS: ChapterDef[] = [
  { id: 0, goalWpm: 0, available: true, lessons: [g('0.1'), g('0.2'), g('0.3')] },
  {
    id: 1,
    goalWpm: 8,
    available: true,
    reward: { skin: 'midnight', sound: 'linear' },
    badge: 'homeRowHero',
    lessons: [k('1.1', 1, 'fj'), k('1.2', 1, 'dk'), k('1.3', 1, 'sl'), k('1.4', 1, 'a;'), w('1.5', 1), r('1.6', 1)],
  },
  {
    id: 2,
    goalWpm: 10,
    available: true,
    reward: { skin: 'retroBeige', sound: 'tactile' },
    lessons: [k('2.1', 2, 'gh'), w('2.2', 2), r('2.3', 2)],
  },
  {
    id: 3,
    goalWpm: 12,
    available: true,
    reward: { skin: 'ocean', sound: 'clicky' },
    lessons: [k('3.1', 3, 'ei'), k('3.2', 3, 'ru'), k('3.3', 3, 'ty'), k('3.4', 3, 'wo'), k('3.5', 3, 'qp'), w('3.6', 3), r('3.7', 3)],
  },
  {
    id: 4,
    goalWpm: 14,
    available: true,
    reward: { skin: 'wooden', sound: 'thock' },
    lessons: [k('4.1', 4, 'c,'), k('4.2', 4, 'vm'), k('4.3', 4, 'bn'), k('4.4', 4, 'x.'), k('4.5', 4, 'z/'), w('4.6', 4), r('4.7', 4)],
  },
  {
    id: 5,
    goalWpm: 15,
    available: true,
    reward: { skin: 'typewriter', sound: 'typewriter' },
    badge: 'shiftMaster',
    lessons: [caps('5.1', 'left'), caps('5.2', 'right'), caps('5.3', 'both'), r('5.4', 5)],
  },
  {
    id: 6,
    goalWpm: 16,
    available: true,
    reward: { skin: 'sakura', sound: 'bubble' },
    lessons: [t('6.1', 6, 'sentencesBasic'), k('6.2', 6, `'"`), k('6.3', 6, '?!'), k('6.4', 6, ':;'), r('6.5', 6)],
  },
  {
    id: 7,
    goalWpm: 16,
    available: true,
    reward: { skin: 'neonGrid', sound: 'arcade' },
    badge: 'numberNinja',
    lessons: [k('7.1', 7, '4567'), k('7.2', 7, '38'), k('7.3', 7, '29'), k('7.4', 7, '10'), t('7.5', 7, 'numbers'), r('7.6', 7)],
  },
  {
    id: 8,
    goalWpm: 15,
    available: true,
    reward: { skin: 'transparent', sound: 'deepThock' },
    badge: 'symbolSage',
    lessons: [
      k('8.1', 8, '-='),
      k('8.2', 8, '()'),
      k('8.3', 8, '@#$%'),
      k('8.4', 8, '&*+_'),
      k('8.5', 8, '[]{}\\|<>~^`'),
      r('8.6', 8),
    ],
  },
  {
    id: 9,
    goalWpm: 20,
    available: true,
    reward: { skin: 'rgbWave', sound: 'crystal' },
    lessons: [t('9.1', 9, 'top100'), t('9.2', 9, 'top300'), t('9.3', 9, 'top1000'), t('9.4', 9, 'groups'), r('9.5', 9)],
  },
  {
    id: 10,
    goalWpm: 25,
    available: true,
    reward: { skin: 'gold', sound: 'golden' },
    lessons: [
      t('10.1', 10, 'easy'),
      t('10.2', 10, 'daily'),
      t('10.3', 10, 'questions'),
      t('10.4', 10, 'long'),
      t('10.5', 10, 'paragraph'),
    ],
  },
  {
    id: 11,
    goalWpm: 30,
    available: true,
    reward: { skin: 'qSignature', sound: 'qSignature' },
    lessons: [
      t('11.1', 11, 'rhythm'),
      t('11.2', 11, 'accuracy'),
      t('11.3', 11, 'sprints'),
      t('11.4', 11, 'endurance'),
      t('11.5', 11, 'final'),
    ],
  },
];

export const ALL_LESSONS: LessonDef[] = CHAPTERS.flatMap((c) => c.lessons);

export function findLesson(id: string): LessonDef | undefined {
  return ALL_LESSONS.find((l) => l.id === id);
}

export function chapterOf(lesson: LessonDef): ChapterDef {
  return CHAPTERS[lesson.chapter] as ChapterDef;
}

function collect(lessonId: string, inclusive: boolean): string[] {
  const out = new Set<string>();
  for (const l of ALL_LESSONS) {
    if (!inclusive && l.id === lessonId) break;
    l.newKeys.forEach((c) => out.add(c));
    // 5.3 mixes capitals from both hands, so every capital counts as learned from there on.
    if (l.id === '5.3') LEFT_LETTERS.concat(RIGHT_LETTERS).toUpperCase().split('').forEach((c) => out.add(c));
    if (l.id === lessonId) break;
  }
  return [...out];
}

/** Every character learned up to and including this lesson (no space). */
export function learnedKeys(lessonId: string): string[] {
  return collect(lessonId, true);
}

/** Characters learned before this lesson. */
export function previousKeys(lessonId: string): string[] {
  return collect(lessonId, false);
}

/** Everything learned once the whole course is done. */
export const ALL_KEYS: string[] = learnedKeys(ALL_LESSONS[ALL_LESSONS.length - 1]!.id);

/** The keys a words/review lesson should focus on: every key introduced in its chapter. */
export function focusKeys(lesson: LessonDef): string[] {
  if (lesson.newKeys.length) return lesson.newKeys;
  return [...new Set(chapterOf(lesson).lessons.flatMap((l) => l.newKeys))];
}

export function nextLesson(id: string): LessonDef | undefined {
  const i = ALL_LESSONS.findIndex((l) => l.id === id);
  const next = ALL_LESSONS[i + 1];
  if (!next || !CHAPTERS[next.chapter]?.available) return undefined;
  return next;
}

/** Keys learned once the learner has finished the given chapter. */
export function keysAfterChapter(chapterId: number): string[] {
  const ch = CHAPTERS[chapterId];
  const last = ch?.lessons[ch.lessons.length - 1];
  return last ? learnedKeys(last.id) : [];
}
