// Saving practice, review and test results (SPEC §6).
import { PLACEMENT, XP } from '../../config/game';
import { ALL_LESSONS } from '../../content/curriculum';
import { db, type SessionMode } from '../../db/db';
import { applyReview, grantPracticeXp, grantXp } from '../../db/learning';
import { addKeyStats, addSession } from '../../db/profiles';
import { dayKey, nextStreak } from '../../engine/progress/levels';
import { mergeKeyStats } from '../../engine/typing/TypingSession';
import type { RunResult } from './TypingRun';

export interface PracticeSaved {
  xp: number;
  newBest: boolean;
}

/** Saves stats, a session row, XP and the streak. Review runs also move keys between review boxes. */
export async function savePractice(
  profileId: string,
  mode: SessionMode,
  refId: string,
  r: RunResult,
  reviewKeys: string[] = [],
): Promise<PracticeSaved> {
  const stats = mergeKeyStats(r.sessions);
  await addKeyStats(profileId, stats);
  let xp = 0;
  if (mode === 'review') {
    await applyReview(profileId, stats, reviewKeys);
    const today = dayKey();
    const done = await db.sessions
      .where('profileId')
      .equals(profileId)
      .filter((s) => s.mode === 'review' && dayKey(new Date(s.startedAt)) === today)
      .count();
    if (done === 0) {
      xp = XP.dailyReview;
      await grantXp(profileId, xp);
    }
  } else if (mode !== 'test' || refId.startsWith('timed')) {
    xp = await grantPracticeXp(profileId, r.durationMs);
  }
  const best = await bestFor(profileId, mode, refId);
  await addSession({
    profileId,
    mode,
    refId,
    startedAt: Date.now() - r.durationMs,
    durationMs: r.durationMs,
    wpm: r.wpm,
    acc: r.acc,
    wrongShiftPct: r.wrongShiftPct,
    xpGained: xp,
  });
  const p = await db.profiles.get(profileId);
  if (p) {
    const today = dayKey();
    await db.profiles.update(profileId, {
      streakDays: nextStreak(p.lastPracticeDate, p.streakDays, today),
      lastPracticeDate: today,
    });
  }
  return { xp, newBest: !best || r.wpm > best.wpm };
}

export async function bestFor(profileId: string, mode: SessionMode, refId: string) {
  const rows = await db.sessions
    .where('profileId')
    .equals(profileId)
    .filter((s) => s.mode === mode && s.refId === refId && s.acc >= 90)
    .toArray();
  return rows.sort((a, b) => b.wpm - a.wpm)[0];
}

/** Placement result (SPEC §5.8): which chapters can be skipped. 0 = none. */
export function placementLevel(wpm: number, acc: number): 0 | 1 | 2 {
  if (wpm >= PLACEMENT.level2.wpm && acc >= PLACEMENT.level2.acc) return 2;
  if (wpm >= PLACEMENT.level1.wpm && acc >= PLACEMENT.level1.acc) return 1;
  return 0;
}

/** Marks every lesson up to the last skipped chapter as "skipped" (keeps lessons already passed). */
export async function applyPlacement(profileId: string, level: 1 | 2): Promise<void> {
  const last = level === 2 ? PLACEMENT.level2.lastChapter : PLACEMENT.level1.lastChapter;
  await db.transaction('rw', db.lessonProgress, async () => {
    for (const l of ALL_LESSONS.filter((x) => x.chapter <= last)) {
      const old = await db.lessonProgress.get([profileId, l.id]);
      if (old?.status === 'passed' || old?.status === 'review') continue;
      await db.lessonProgress.put({
        profileId,
        lessonId: l.id,
        stars: 0,
        bestAcc: 0,
        bestWpm: 0,
        attempts: 0,
        failsInRow: 0,
        status: 'skipped',
        updatedAt: Date.now(),
      });
    }
  });
}
