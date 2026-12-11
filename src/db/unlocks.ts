// Which rewards a profile has earned (SPEC §10). Unlocks are saved in the `unlocks` table.
import { DEV_UNLOCK } from '../config/dev';
import { useLiveQuery } from 'dexie-react-hooks';
import { WPM_CLUBS } from '../config/game';
import { chapterOf, type LessonDef } from '../content/curriculum';
import { SKINS, SOUND_PACKS } from '../content/rewards';
import { db, type UnlockKind, type UnlockRow } from './db';
import { unlock } from './learning';

export interface NewUnlock {
  itemId: string;
  kind: UnlockKind;
}

/** Checks and saves badges and chapter rewards after a lesson. Returns only the new ones. */
export async function unlocksAfterLesson(
  profileId: string,
  o: { lesson: LessonDef; passed: boolean; acc: number; wpm: number; checkWrongShift: number; chapterDone: boolean },
): Promise<NewUnlock[]> {
  const out: NewUnlock[] = [];
  const give = async (itemId: string, kind: UnlockKind) => {
    if (await unlock(profileId, itemId, kind)) out.push({ itemId, kind });
  };
  if (!o.passed) return out;
  await give('badge:firstLesson', 'badge');
  if (o.acc === 100 && o.lesson.kind !== 'guide') await give('badge:perfect', 'badge');
  for (const club of WPM_CLUBS) if (o.wpm >= club) await give(`badge:wpm${club}`, 'badge');
  const p = await db.profiles.get(profileId);
  if (p && p.streakDays >= 7) await give('badge:streak7', 'badge');
  if (p && p.streakDays >= 30) await give('badge:streak30', 'badge');
  if (o.chapterDone) {
    const ch = chapterOf(o.lesson);
    if (ch.reward) {
      await give(`skin:${ch.reward.skin}`, 'skin');
      await give(`sound:${ch.reward.sound}`, 'sound');
    }
    if (ch.badge && (ch.badge !== 'shiftMaster' || o.checkWrongShift === 0)) await give(`badge:${ch.badge}`, 'badge');
  }
  return out;
}

export function useUnlocks(profileId: string | undefined): UnlockRow[] | undefined {
  return useLiveQuery(
    async () => (profileId ? db.unlocks.where('profileId').equals(profileId).toArray() : []),
    [profileId],
  );
}

export function unlockedSkins(rows: UnlockRow[] = []): string[] {
  return SKINS.filter((s) => DEV_UNLOCK || s.chapter === 0 || rows.some((r) => r.itemId === `skin:${s.id}`)).map((s) => s.id);
}

export function unlockedPacks(rows: UnlockRow[] = []): string[] {
  return SOUND_PACKS.filter((s) => DEV_UNLOCK || s.chapter === 0 || rows.some((r) => r.itemId === `sound:${s.id}`)).map((s) => s.id);
}
