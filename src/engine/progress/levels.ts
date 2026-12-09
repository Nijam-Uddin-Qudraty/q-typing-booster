import { XP } from '../../config/game';

/** XP needed to go from level n to n + 1 (SPEC §10). */
export function xpToNext(level: number): number {
  return 100 + 25 * (level - 1);
}

export interface LevelInfo {
  level: number;
  intoLevel: number; // XP earned inside the current level
  needed: number; // XP needed for the next level (0 at max)
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (level < XP.maxLevel && rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  return { level, intoLevel: level >= XP.maxLevel ? 0 : rest, needed: level >= XP.maxLevel ? 0 : xpToNext(level) };
}

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** New streak length after practising today. */
export function nextStreak(lastDay: string | undefined, streak: number, today: string = dayKey()): number {
  if (lastDay === today) return Math.max(1, streak);
  const y = new Date(`${today}T12:00:00`);
  y.setDate(y.getDate() - 1);
  return lastDay === dayKey(y) ? streak + 1 : 1;
}
