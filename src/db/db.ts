import Dexie, { type EntityTable } from 'dexie';
import type { KeyStat } from '../engine/typing/TypingSession';

export type Language = 'en' | 'bn';
export type ThemeChoice = 'system' | 'dark' | 'light';
export type HintMode = 'auto' | 'always' | 'never';
/** Sound pack id: 'normal', 'silent' or a chapter reward (see content/rewards.ts). */
export type KeySoundPack = string;
export type VoiceLang = 'app' | 'en' | 'bn';

export interface Settings {
  language: Language;
  theme: ThemeChoice;
  textScale: number; // 100–200 (%)
  readableFont: boolean;
  reduceMotion: boolean;
  hints: HintMode;
  keySound: KeySoundPack;
  skin: string; // keyboard skin id
  volume: { keys: number; effects: number; music: number; voice: number }; // 0–100
  muteAll: boolean;
  voiceOn: boolean;
  voiceLang: VoiceLang;
  raceFingerHint: boolean;
  engineSound: boolean;
  lessonMusic: boolean;
  roomName: string;
  port: number;
  updateCheck: boolean;
}

export interface Profile {
  id: string;
  name: string;
  avatar: number;
  pinHash?: string;
  pinSalt?: string;
  createdAt: number;
  deletedAt?: number;
  isGuest?: boolean;
  xp: number;
  streakDays: number;
  lastPracticeDate?: string; // YYYY-MM-DD
  settings: Settings;
  equippedCarId?: string;
  carPaint?: CarLook;
  practiceXpDay?: string; // day the practice XP counter belongs to
  practiceXpToday?: number;
}

export interface CarLook {
  version: number; // 1–3 (Mk I–III)
  paint: string;
  finish: 'gloss' | 'matte' | 'metallic' | 'chrome' | 'neon';
  decal: string; // '' or a badge id
  underglow: string; // '' or a colour
}

export type LessonStatus = 'passed' | 'review' | 'skipped';

export interface LessonProgress {
  profileId: string;
  lessonId: string;
  stars: number;
  bestAcc: number;
  bestWpm: number;
  attempts: number;
  failsInRow: number;
  status?: LessonStatus; // undefined = not finished yet
  updatedAt: number;
}

export interface KeyStatRow extends KeyStat {
  profileId: string;
  char: string;
  /** Days (YYYY-MM-DD) on which this key had ≥ 90% accuracy (key mastery, SPEC §5.7). */
  masteryDays?: string[];
  day?: string; // the day the running day counters belong to
  dayAttempts?: number;
  dayErrors?: number;
  leitnerBox?: number; // 1–5, undefined = not in review yet
  nextReviewAt?: number; // ms timestamp
}

export type SessionMode = 'lesson' | 'practice' | 'review' | 'race' | 'test';

export interface SessionRow {
  id: string;
  profileId: string;
  mode: SessionMode;
  refId: string;
  startedAt: number;
  durationMs: number;
  wpm: number;
  acc: number;
  wordAcc?: number;
  wrongShiftPct: number;
  xpGained: number;
}

export interface RaceRow {
  id: string;
  profileId: string;
  roomType: 'solo' | 'lan' | 'teacher';
  textType: string;
  length: string;
  place: number; // 0 = DNF
  players: number;
  wpm: number;
  acc: number;
  timeMs: number;
  mistakes: number;
  carId: string;
  championshipId?: string;
  date: number;
}

export interface GhostRow {
  profileId: string;
  textType: string;
  length: string;
  text: string;
  keystrokeTimes: number[]; // ms from start for each correct character
  wpm: number;
}

export type UnlockKind = 'car' | 'version' | 'paint' | 'decal' | 'skin' | 'sound' | 'badge' | 'title';

export interface UnlockRow {
  profileId: string;
  itemId: string; // e.g. "skin:midnight", "badge:shiftMaster"
  kind: UnlockKind;
  unlockedAt: number;
  seen: boolean;
}

export interface HallOfFameRow {
  id: string;
  textType: string;
  length: string;
  profileId: string;
  name: string;
  wpm: number;
  acc: number;
  date: number;
}

export class QtbDatabase extends Dexie {
  profiles!: EntityTable<Profile, 'id'>;
  lessonProgress!: Dexie.Table<LessonProgress, [string, string]>;
  keyStats!: Dexie.Table<KeyStatRow, [string, string]>;
  sessions!: EntityTable<SessionRow, 'id'>;
  races!: EntityTable<RaceRow, 'id'>;
  ghosts!: Dexie.Table<GhostRow, [string, string, string]>;
  unlocks!: Dexie.Table<UnlockRow, [string, string]>;
  hallOfFame!: EntityTable<HallOfFameRow, 'id'>;

  constructor() {
    super('qtb');
    this.version(1).stores({
      profiles: 'id, name, deletedAt, isGuest',
      lessonProgress: '[profileId+lessonId], profileId',
      keyStats: '[profileId+char], profileId',
      sessions: 'id, profileId, startedAt',
    });
    this.version(2).stores({
      races: 'id, profileId, date',
      ghosts: '[profileId+textType+length], profileId',
      unlocks: '[profileId+itemId], profileId',
      hallOfFame: 'id, [textType+length], profileId',
    });
  }
}

export const db = new QtbDatabase();

/** Every table that belongs to one profile (for delete, export and import). */
export const PROFILE_TABLES = ['lessonProgress', 'keyStats', 'sessions', 'races', 'ghosts', 'unlocks'] as const;

export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // crypto.randomUUID needs a secure context; fall back on plain-HTTP LAN pages.
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
