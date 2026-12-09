// Repetition, problem keys, XP grants and unlocks (SPEC §5.7, §7, §10).
import { XP } from '../config/game';
import { dayKey } from '../engine/progress/levels';
import type { KeyStat } from '../engine/typing/TypingSession';
import { db, type KeyStatRow, type UnlockKind } from './db';

const DAY = 24 * 60 * 60 * 1000;
/** Leitner boxes 1–5: review again after 1, 3, 7, 14 and 30 days. */
export const LEITNER_DAYS = [1, 3, 7, 14, 30] as const;

export function isMastered(row: KeyStatRow | undefined): boolean {
  return (row?.masteryDays?.length ?? 0) >= 3;
}

/** Puts newly passed keys into review box 1 (keys already in review keep their box). */
export async function addToReview(profileId: string, chars: string[], urgent = false): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.keyStats, async () => {
    for (const char of chars) {
      const old = await db.keyStats.get([profileId, char]);
      if (old?.leitnerBox && !urgent) continue;
      await db.keyStats.put({
        attempts: 0,
        errors: 0,
        reactionMs: 0,
        reactions: 0,
        confusions: {},
        ...old,
        profileId,
        char,
        leitnerBox: 1,
        nextReviewAt: urgent ? now : now + LEITNER_DAYS[0] * DAY,
      });
    }
  });
}

export async function dueKeys(profileId: string, now = Date.now()): Promise<string[]> {
  const rows = await db.keyStats.where('profileId').equals(profileId).toArray();
  return rows
    .filter((r) => r.leitnerBox && (r.nextReviewAt ?? 0) <= now)
    .sort((a, b) => (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0))
    .map((r) => r.char);
}

/** After a review: ≥ 90% on a key moves it up a box, otherwise back to box 1. */
export async function applyReview(profileId: string, stats: Record<string, KeyStat>, keys: string[]): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.keyStats, async () => {
    for (const char of keys) {
      const s = stats[char];
      const old = await db.keyStats.get([profileId, char]);
      if (!old || !s || s.attempts === 0) continue;
      const good = (s.attempts - s.errors) / s.attempts >= 0.9;
      const box = good ? Math.min(5, (old.leitnerBox ?? 1) + 1) : 1;
      await db.keyStats.put({ ...old, leitnerBox: box, nextReviewAt: now + LEITNER_DAYS[box - 1]! * DAY });
    }
  });
}

export interface ProblemKey {
  char: string;
  score: number;
  errorRate: number;
  avgMs: number;
  attempts: number;
}

/** Problem score = 0.7 × error rate + 0.3 × slowness, for keys with ≥ 20 attempts (SPEC §7). */
export function problemKeys(rows: KeyStatRow[], minAttempts = 20): ProblemKey[] {
  const timed = rows.filter((r) => r.reactions > 0);
  const totalMs = timed.reduce((s, r) => s + r.reactionMs, 0);
  const totalN = timed.reduce((s, r) => s + r.reactions, 0);
  const avgAll = totalN ? totalMs / totalN : 0;
  return rows
    .filter((r) => r.attempts >= minAttempts && r.char !== ' ')
    .map((r) => {
      const errorRate = r.errors / r.attempts;
      const avgMs = r.reactions ? r.reactionMs / r.reactions : avgAll;
      const slowness = avgAll ? Math.min(1, Math.max(0, avgMs / avgAll - 1)) : 0;
      return { char: r.char, score: 0.7 * errorRate + 0.3 * slowness, errorRate, avgMs, attempts: r.attempts };
    })
    .sort((a, b) => b.score - a.score);
}

/** The 5 worst learned keys (falls back to fewer attempts for new learners). */
export async function worstKeys(profileId: string, learned: string[], count = 5): Promise<string[]> {
  const rows = (await db.keyStats.where('profileId').equals(profileId).toArray()).filter((r) =>
    learned.includes(r.char),
  );
  let list = problemKeys(rows);
  if (list.length < count) list = problemKeys(rows, 5);
  const out = list.slice(0, count).map((p) => p.char);
  for (const c of learned) if (out.length < count && !out.includes(c) && c !== ' ') out.push(c);
  return out;
}

export async function grantXp(profileId: string, xp: number): Promise<void> {
  if (xp <= 0) return;
  const p = await db.profiles.get(profileId);
  if (p) await db.profiles.update(profileId, { xp: p.xp + xp });
}

/** Practice gives 5 XP per full minute, at most 30 XP per day. Returns the XP given. */
export async function grantPracticeXp(profileId: string, durationMs: number): Promise<number> {
  const p = await db.profiles.get(profileId);
  if (!p) return 0;
  const today = dayKey();
  const used = p.practiceXpDay === today ? (p.practiceXpToday ?? 0) : 0;
  const xp = Math.max(0, Math.min(XP.practiceMaxPerDay - used, Math.floor(durationMs / 60000) * XP.practicePerMinute));
  await db.profiles.update(profileId, { xp: p.xp + xp, practiceXpDay: today, practiceXpToday: used + xp });
  return xp;
}

/** Saves an unlock. Returns true when it is new. */
export async function unlock(profileId: string, itemId: string, kind: UnlockKind): Promise<boolean> {
  const old = await db.unlocks.get([profileId, itemId]);
  if (old) return false;
  await db.unlocks.put({ profileId, itemId, kind, unlockedAt: Date.now(), seen: false });
  return true;
}

export async function markSeen(profileId: string, itemIds: string[]): Promise<void> {
  for (const itemId of itemIds) await db.unlocks.update([profileId, itemId], { seen: true });
}
