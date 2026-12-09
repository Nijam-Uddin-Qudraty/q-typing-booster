import Dexie, { type EntityTable } from 'dexie';
import type { KeyStat } from '../engine/typing/TypingSession';

export type Language = 'en' | 'bn';
export type ThemeChoice = 'system' | 'dark' | 'light';
export type HintMode = 'auto' | 'always' | 'never';
export type KeySoundPack = 'normal' | 'silent';

export interface Settings {
  language: Language;
  theme: ThemeChoice;
  textScale: number; // 100–200 (%)
  readableFont: boolean;
  reduceMotion: boolean;
  hints: HintMode;
  keySound: KeySoundPack;
  volume: { keys: number; effects: number; music: number; voice: number }; // 0–100
  muteAll: boolean;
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
}

export interface SessionRow {
  id: string;
  profileId: string;
  mode: 'lesson' | 'practice' | 'race' | 'test';
  refId: string;
  startedAt: number;
  durationMs: number;
  wpm: number;
  acc: number;
  wrongShiftPct: number;
  xpGained: number;
}

export class QtbDatabase extends Dexie {
  profiles!: EntityTable<Profile, 'id'>;
  lessonProgress!: Dexie.Table<LessonProgress, [string, string]>;
  keyStats!: Dexie.Table<KeyStatRow, [string, string]>;
  sessions!: EntityTable<SessionRow, 'id'>;

  constructor() {
    super('qtb');
    this.version(1).stores({
      profiles: 'id, name, deletedAt, isGuest',
      lessonProgress: '[profileId+lessonId], profileId',
      keyStats: '[profileId+char], profileId',
      sessions: 'id, profileId, startedAt',
    });
  }
}

export const db = new QtbDatabase();

export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // crypto.randomUUID needs a secure context; fall back on plain-HTTP LAN pages.
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
