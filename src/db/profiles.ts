import { RECENTLY_DELETED_DAYS, XP } from '../config/game';
import { dayKey, nextStreak } from '../engine/progress/levels';
import type { KeyStat } from '../engine/typing/TypingSession';
import { hashPin, randomSalt } from '../engine/util/sha256';
import { db, newId, PROFILE_TABLES, type LessonProgress, type Profile, type SessionRow, type Settings } from './db';
import { defaultSettings } from './settings';

const DAY = 24 * 60 * 60 * 1000;

export async function createProfile(input: {
  name: string;
  avatar: number;
  pin?: string;
  isGuest?: boolean;
}): Promise<Profile> {
  const profile: Profile = {
    id: newId(),
    name: input.name.trim(),
    avatar: input.avatar,
    createdAt: Date.now(),
    isGuest: input.isGuest || undefined,
    xp: 0,
    streakDays: 0,
    settings: defaultSettings(),
  };
  if (input.pin) Object.assign(profile, pinFields(input.pin));
  await db.profiles.add(profile);
  return profile;
}

export function pinFields(pin: string): { pinHash: string; pinSalt: string } {
  const pinSalt = randomSalt();
  return { pinSalt, pinHash: hashPin(pin, pinSalt) };
}

export function checkPin(profile: Profile, pin: string): boolean {
  if (!profile.pinHash || !profile.pinSalt) return true;
  return hashPin(pin, profile.pinSalt) === profile.pinHash;
}

export async function updateProfile(id: string, changes: Partial<Profile>): Promise<void> {
  await db.profiles.update(id, changes);
}

export async function updateSettings(id: string, changes: Partial<Settings>): Promise<void> {
  const p = await db.profiles.get(id);
  if (!p) return;
  await db.profiles.update(id, { settings: { ...p.settings, ...changes } });
}

/** Moves a profile to "Recently deleted" (SPEC §4). */
export async function softDeleteProfile(id: string): Promise<void> {
  await db.profiles.update(id, { deletedAt: Date.now() });
}

export async function restoreProfile(id: string): Promise<void> {
  const p = await db.profiles.get(id);
  if (p) await db.profiles.put({ ...p, deletedAt: undefined });
}

export async function hardDeleteProfile(id: string): Promise<void> {
  const tables = PROFILE_TABLES.map((name) => db.table(name));
  await db.transaction('rw', [db.profiles, ...tables], async () => {
    for (const t of tables) await t.where('profileId').equals(id).delete();
    await db.profiles.delete(id);
  });
}

/** Clears a profile's learning progress but keeps the profile and its settings (SPEC §15). */
export async function resetProgress(id: string): Promise<void> {
  const tables = PROFILE_TABLES.map((name) => db.table(name));
  await db.transaction('rw', [db.profiles, ...tables], async () => {
    for (const t of tables) await t.where('profileId').equals(id).delete();
    await db.profiles.update(id, { xp: 0, streakDays: 0, lastPracticeDate: undefined });
  });
}

/** Removes guest profiles and profiles deleted more than 30 days ago. Runs at start-up. */
export async function cleanUpProfiles(): Promise<void> {
  const cutoff = Date.now() - RECENTLY_DELETED_DAYS * DAY;
  const all = await db.profiles.toArray();
  for (const p of all) {
    if (p.isGuest || (p.deletedAt && p.deletedAt < cutoff)) await hardDeleteProfile(p.id);
  }
}

/** Saves the per-character stats of a finished lesson. */
export async function addKeyStats(profileId: string, stats: Record<string, KeyStat>): Promise<void> {
  await db.transaction('rw', db.keyStats, async () => {
    for (const [char, s] of Object.entries(stats)) {
      const old = await db.keyStats.get([profileId, char]);
      const confusions = { ...(old?.confusions ?? {}) };
      for (const [k, v] of Object.entries(s.confusions)) confusions[k] = (confusions[k] ?? 0) + v;
      // Key mastery: count each day on which the key reached 90% (at least 5 tries that day).
      const today = dayKey();
      const sameDay = old?.day === today;
      const dayAttempts = (sameDay ? (old?.dayAttempts ?? 0) : 0) + s.attempts;
      const dayErrors = (sameDay ? (old?.dayErrors ?? 0) : 0) + s.errors;
      const masteryDays = [...(old?.masteryDays ?? [])];
      if (dayAttempts >= 5 && (dayAttempts - dayErrors) / dayAttempts >= 0.9 && !masteryDays.includes(today)) {
        masteryDays.push(today);
      }
      await db.keyStats.put({
        ...old,
        profileId,
        char,
        attempts: (old?.attempts ?? 0) + s.attempts,
        errors: (old?.errors ?? 0) + s.errors,
        reactionMs: (old?.reactionMs ?? 0) + s.reactionMs,
        reactions: (old?.reactions ?? 0) + s.reactions,
        confusions,
        day: today,
        dayAttempts,
        dayErrors,
        masteryDays: masteryDays.slice(-10),
      });
    }
  });
}

/** Weakness 0..1 per character, used to show weak keys more often. */
export async function weakKeys(profileId: string): Promise<Record<string, number>> {
  const rows = await db.keyStats.where('profileId').equals(profileId).toArray();
  const out: Record<string, number> = {};
  for (const r of rows) {
    if (r.attempts < 10) continue;
    const errorRate = r.errors / r.attempts;
    if (errorRate > 0.05) out[r.char] = Math.min(1, errorRate * 4);
  }
  return out;
}

export interface LessonOutcome {
  lessonId: string;
  stars: number;
  acc: number;
  wpm: number;
  passed: boolean;
  continueAnyway?: boolean;
}

export interface SavedOutcome {
  progress: LessonProgress;
  xpGained: number;
  newStars: number;
}

/** Saves a lesson result, gives XP, and updates the daily streak. */
export async function saveLessonOutcome(profile: Profile, o: LessonOutcome): Promise<SavedOutcome> {
  return db.transaction('rw', [db.profiles, db.lessonProgress], async () => {
    const old = await db.lessonProgress.get([profile.id, o.lessonId]);
    const wasPassed = old?.status === 'passed' || old?.status === 'review';
    const prevStars = old?.stars ?? 0;
    const newStars = Math.max(0, o.stars - prevStars);
    const status = o.passed ? 'passed' : o.continueAnyway ? 'review' : old?.status;
    const progress: LessonProgress = {
      profileId: profile.id,
      lessonId: o.lessonId,
      stars: Math.max(prevStars, o.stars),
      bestAcc: Math.max(old?.bestAcc ?? 0, o.acc),
      bestWpm: Math.max(old?.bestWpm ?? 0, o.wpm),
      attempts: (old?.attempts ?? 0) + (o.continueAnyway ? 0 : 1),
      failsInRow: o.passed ? 0 : o.continueAnyway ? 0 : (old?.failsInRow ?? 0) + 1,
      status,
      updatedAt: Date.now(),
    };
    await db.lessonProgress.put(progress);

    let xpGained = newStars * XP.perStar;
    if (o.passed && !wasPassed) xpGained += XP.firstPass;

    const today = dayKey();
    const fresh = await db.profiles.get(profile.id);
    if (fresh) {
      const firstToday = fresh.lastPracticeDate !== today;
      const streak = nextStreak(fresh.lastPracticeDate, fresh.streakDays, today);
      if (firstToday && !o.continueAnyway) {
        xpGained += Math.min(XP.streakBonusMax, XP.streakBonusPerDay * streak);
      }
      await db.profiles.update(profile.id, {
        xp: fresh.xp + xpGained,
        streakDays: o.continueAnyway ? fresh.streakDays : streak,
        lastPracticeDate: o.continueAnyway ? fresh.lastPracticeDate : today,
      });
    }
    return { progress, xpGained, newStars };
  });
}

export async function addSession(row: Omit<SessionRow, 'id'>): Promise<void> {
  await db.sessions.add({ ...row, id: newId() });
}
