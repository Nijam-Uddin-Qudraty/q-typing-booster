// Chapters and lessons. See docs/CURRICULUM.md §2.
// Titles and instructions live in src/i18n/*.json.

export type LessonKind = 'guide' | 'keys' | 'words' | 'review';

export interface LessonDef {
  id: string; // "1.2"
  chapter: number;
  kind: LessonKind;
  newKeys: string[]; // characters introduced in this lesson
}

export interface ChapterDef {
  id: number;
  goalWpm: number; // ⭐⭐⭐ speed goal
  available: boolean; // false = "coming soon"
  reward?: { skin: string; sound: string };
  lessons: LessonDef[];
}

const k = (id: string, chapter: number, keys: string): LessonDef => ({
  id,
  chapter,
  kind: 'keys',
  newKeys: keys.split(''),
});
const w = (id: string, chapter: number): LessonDef => ({ id, chapter, kind: 'words', newKeys: [] });
const r = (id: string, chapter: number): LessonDef => ({ id, chapter, kind: 'review', newKeys: [] });
const g = (id: string): LessonDef => ({ id, chapter: 0, kind: 'guide', newKeys: [] });

export const CHAPTERS: ChapterDef[] = [
  { id: 0, goalWpm: 0, available: true, lessons: [g('0.1'), g('0.2'), g('0.3')] },
  {
    id: 1,
    goalWpm: 8,
    available: true,
    reward: { skin: 'midnight', sound: 'linear' },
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
    lessons: [
      k('3.1', 3, 'ei'),
      k('3.2', 3, 'ru'),
      k('3.3', 3, 'ty'),
      k('3.4', 3, 'wo'),
      k('3.5', 3, 'qp'),
      w('3.6', 3),
      r('3.7', 3),
    ],
  },
  {
    id: 4,
    goalWpm: 14,
    available: true,
    reward: { skin: 'wooden', sound: 'thock' },
    lessons: [
      k('4.1', 4, 'c,'),
      k('4.2', 4, 'vm'),
      k('4.3', 4, 'bn'),
      k('4.4', 4, 'x.'),
      k('4.5', 4, 'z/'),
      w('4.6', 4),
      r('4.7', 4),
    ],
  },
  // Chapters 5–11 are built in Phase 2 (Shift hold animation, punctuation, numbers, symbols).
  ...[
    [5, 15, 4, 'typewriter', 'typewriter'],
    [6, 16, 5, 'sakura', 'bubble'],
    [7, 16, 6, 'neonGrid', 'arcade'],
    [8, 15, 6, 'transparent', 'deepThock'],
    [9, 20, 5, 'rgbWave', 'crystal'],
    [10, 25, 5, 'gold', 'golden'],
    [11, 30, 5, 'qSignature', 'qSignature'],
  ].map(
    ([id, goal, count, skin, sound]): ChapterDef => ({
      id: id as number,
      goalWpm: goal as number,
      available: false,
      reward: { skin: skin as string, sound: sound as string },
      lessons: Array.from({ length: count as number }, (_, i) => w(`${id}.${i + 1}`, id as number)),
    }),
  ),
];

export const ALL_LESSONS: LessonDef[] = CHAPTERS.flatMap((c) => c.lessons);

export function findLesson(id: string): LessonDef | undefined {
  return ALL_LESSONS.find((l) => l.id === id);
}

export function chapterOf(lesson: LessonDef): ChapterDef {
  return CHAPTERS[lesson.chapter] as ChapterDef;
}

/** Every character learned up to and including this lesson (lowercase, no space). */
export function learnedKeys(lessonId: string): string[] {
  const out: string[] = [];
  for (const l of ALL_LESSONS) {
    out.push(...l.newKeys);
    if (l.id === lessonId) break;
  }
  return out;
}

/** Characters learned before this lesson. */
export function previousKeys(lessonId: string): string[] {
  const out: string[] = [];
  for (const l of ALL_LESSONS) {
    if (l.id === lessonId) break;
    out.push(...l.newKeys);
  }
  return out;
}

/** The keys a words/review lesson should focus on: every key introduced in its chapter. */
export function focusKeys(lesson: LessonDef): string[] {
  if (lesson.newKeys.length) return lesson.newKeys;
  return chapterOf(lesson).lessons.flatMap((l) => l.newKeys);
}

export function nextLesson(id: string): LessonDef | undefined {
  const i = ALL_LESSONS.findIndex((l) => l.id === id);
  const next = ALL_LESSONS[i + 1];
  if (!next || !CHAPTERS[next.chapter]?.available) return undefined;
  return next;
}
