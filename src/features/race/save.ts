// Saving a race for the player's profile (SPEC §8.5, §10).
import { XP } from '../../config/game';
import { db, newId, type Profile, type RaceRow } from '../../db/db';
import { grantXp } from '../../db/learning';
import { unlock } from '../../db/learning';
import type { NewUnlock } from '../../db/unlocks';
import { dayKey, nextStreak } from '../../engine/progress/levels';
import type { ResultRow } from '../../engine/race/protocol';

export interface RaceSaveInput {
  profile: Profile;
  roomType: RaceRow['roomType'];
  textType: string;
  length: string;
  players: number;
  mine: ResultRow;
  carId: string;
  text: string;
  times: number[];
  championshipWon?: boolean;
  championshipId?: string;
}

export interface RaceSaved {
  xp: number;
  personalBest: boolean;
  gifts: NewUnlock[];
}

export async function saveRace(o: RaceSaveInput): Promise<RaceSaved> {
  const p = o.profile;
  if (p.isGuest) return { xp: 0, personalBest: false, gifts: [] };
  const prev = await db.races
    .where('profileId')
    .equals(p.id)
    .filter((r) => r.textType === o.textType && r.length === o.length && r.place > 0)
    .toArray();
  const best = prev.reduce((m, r) => Math.max(m, r.wpm), 0);
  const finished = !o.mine.dnf;
  const personalBest = finished && o.mine.wpm > best && prev.length > 0;

  let xp = 0;
  if (finished) xp += XP.raceFinished;
  if (finished && o.players > 1 && o.mine.place <= 3) xp += XP.racePlace[o.mine.place - 1] ?? 0;
  if (personalBest) xp += XP.personalBest;
  if (o.championshipWon) xp += XP.championshipWin;

  await db.races.add({
    id: newId(),
    profileId: p.id,
    roomType: o.roomType,
    textType: o.textType,
    length: o.length,
    place: o.mine.dnf ? 0 : o.mine.place,
    players: o.players,
    wpm: o.mine.wpm,
    acc: o.mine.acc,
    timeMs: o.mine.timeMs,
    mistakes: o.mine.mistakes,
    carId: o.carId,
    championshipId: o.championshipId,
    date: Date.now(),
  });

  // Ghost: the best finished run on this text type and length (not custom texts).
  if (finished && o.textType !== 'custom' && o.times.length === o.text.length) {
    const ghost = await db.ghosts.get([p.id, o.textType, o.length]);
    if (!ghost || o.mine.wpm > ghost.wpm) {
      await db.ghosts.put({ profileId: p.id, textType: o.textType, length: o.length, text: o.text, keystrokeTimes: o.times, wpm: o.mine.wpm });
    }
  }

  // Hall of Fame (per device): top 10 per text type and length.
  if (finished && o.mine.acc >= 90) {
    await db.hallOfFame.add({ id: newId(), textType: o.textType, length: o.length, profileId: p.id, name: p.name, wpm: o.mine.wpm, acc: o.mine.acc, date: Date.now() });
    const all = await db.hallOfFame.where('[textType+length]').equals([o.textType, o.length]).toArray();
    const drop = all.sort((a, b) => b.wpm - a.wpm).slice(10);
    if (drop.length) await db.hallOfFame.bulkDelete(drop.map((r) => r.id));
  }

  await grantXp(p.id, xp);
  const fresh = await db.profiles.get(p.id);
  if (fresh) {
    const today = dayKey();
    await db.profiles.update(p.id, { streakDays: nextStreak(fresh.lastPracticeDate, fresh.streakDays, today), lastPracticeDate: today });
  }

  const gifts: NewUnlock[] = [];
  const give = async (itemId: string) => {
    if (await unlock(p.id, itemId, 'badge')) gifts.push({ itemId, kind: 'badge' });
  };
  if (finished && o.players > 1 && o.mine.place === 1) await give('badge:firstWin');
  const podiums = prev.filter((r) => r.players > 1 && r.place >= 1 && r.place <= 3).length + (finished && o.players > 1 && o.mine.place <= 3 ? 1 : 0);
  if (podiums >= 10) await give('badge:podiums10');
  if (o.championshipWon) await give('badge:champion');
  if (o.roomType === 'teacher' && finished && o.mine.place <= 3) await give('badge:teachersStar');
  return { xp, personalBest, gifts };
}

export async function averageWpm(profileId: string): Promise<number> {
  const rows = (await db.sessions.where('profileId').equals(profileId).toArray())
    .filter((s) => s.acc >= 80 && s.wpm <= 200 && s.durationMs >= 10_000)
    .slice(-15);
  if (!rows.length) return 20;
  return Math.round(rows.reduce((s, r) => s + r.wpm, 0) / rows.length);
}
