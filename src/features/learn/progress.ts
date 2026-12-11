import { DEV_UNLOCK } from '../../config/dev';
import { useLiveQuery } from 'dexie-react-hooks';
import { ALL_LESSONS, CHAPTERS, learnedKeys, type LessonDef } from '../../content/curriculum';
import { db, type LessonProgress } from '../../db/db';

export type ProgressMap = Map<string, LessonProgress>;

export function useLessonProgress(profileId: string | undefined): ProgressMap | undefined {
  return useLiveQuery(async () => {
    if (!profileId) return new Map();
    const rows = await db.lessonProgress.where('profileId').equals(profileId).toArray();
    return new Map(rows.map((r) => [r.lessonId, r]));
  }, [profileId]);
}

export function isFinished(p: LessonProgress | undefined): boolean {
  return p?.status === 'passed' || p?.status === 'review' || p?.status === 'skipped';
}

export function isUnlocked(lesson: LessonDef, map: ProgressMap): boolean {
  if (!CHAPTERS[lesson.chapter]?.available) return false;
  if (DEV_UNLOCK) return true;
  if (isFinished(map.get(lesson.id))) return true; // never lock a lesson the learner already did
  const i = ALL_LESSONS.findIndex((l) => l.id === lesson.id);
  if (i <= 0) return true;
  return isFinished(map.get(ALL_LESSONS[i - 1]!.id));
}

/** The lesson the learner should do next, or undefined when everything ready is done. */
export function currentLesson(map: ProgressMap): LessonDef | undefined {
  return (
    ALL_LESSONS.find((l) => isUnlocked(l, map) && !isFinished(map.get(l.id))) ??
    ALL_LESSONS.find((l) => map.get(l.id)?.status === 'review')
  );
}

export function chapterComplete(chapterId: number, map: ProgressMap): boolean {
  const ch = CHAPTERS[chapterId];
  return !!ch && ch.lessons.every((l) => isFinished(map.get(l.id)));
}

/** Every character the learner has learned so far (from the last finished lesson). Home row at the start. */
export function learnedSoFar(map: ProgressMap): string[] {
  let last: LessonDef | undefined;
  for (const l of ALL_LESSONS) if (l.kind !== 'guide' && isFinished(map.get(l.id))) last = l;
  return learnedKeys(last?.id ?? '1.4');
}
