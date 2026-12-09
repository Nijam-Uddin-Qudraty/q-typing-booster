// Keyboard skins, key-sound packs and badges (SPEC §10, CURRICULUM §2).
// All of them are made in code: colours and synthesised sounds (self-made, see CREDITS.md).

export interface Skin {
  id: string;
  chapter: number; // 0 = free from the start
  key: string;
  edge: string;
  text: string;
  glow?: string;
}

export const SKINS: Skin[] = [
  { id: 'classic', chapter: 0, key: '', edge: '', text: '' }, // theme colours
  { id: 'midnight', chapter: 1, key: '#141a33', edge: '#070a17', text: '#9fb4ff', glow: '#5b7cff' },
  { id: 'retroBeige', chapter: 2, key: '#e8dcc0', edge: '#b9a882', text: '#4a3f2c' },
  { id: 'ocean', chapter: 3, key: '#0f4c5c', edge: '#08303a', text: '#bff6ff', glow: '#3fd0e8' },
  { id: 'wooden', chapter: 4, key: '#9a6b3f', edge: '#6b4524', text: '#fff1dc' },
  { id: 'typewriter', chapter: 5, key: '#2b2b2b', edge: '#111', text: '#f3e9d2' },
  { id: 'sakura', chapter: 6, key: '#ffd7e4', edge: '#e79bb5', text: '#7a2d4a' },
  { id: 'neonGrid', chapter: 7, key: '#0b0b1e', edge: '#ff2bd6', text: '#39ffea', glow: '#ff2bd6' },
  { id: 'transparent', chapter: 8, key: 'rgba(255,255,255,0.10)', edge: 'rgba(255,255,255,0.25)', text: '#e6f0ff' },
  { id: 'rgbWave', chapter: 9, key: '#151520', edge: '#2a2a3a', text: '#ffffff', glow: '#7cff6b' },
  { id: 'gold', chapter: 10, key: '#d4a72c', edge: '#8c6a10', text: '#2b1d00' },
  { id: 'qSignature', chapter: 11, key: '#1b1240', edge: '#0b0620', text: '#e7d9ff', glow: '#b48cff' },
];

export interface SoundPack {
  id: string;
  chapter: number;
  thump: number; // Hz of the low body sound
  clickMs: number; // length of the click noise
  body: number; // 0..1 loudness of the low body
  bright: number; // 0..1 high-pass strength of the click
  ring?: number; // Hz of a short bell ring (crystal, golden)
  durMs: number;
}

export const SOUND_PACKS: SoundPack[] = [
  { id: 'normal', chapter: 0, thump: 210, clickMs: 3.5, body: 0.45, bright: 0.85, durMs: 45 },
  { id: 'silent', chapter: 0, thump: 0, clickMs: 0, body: 0, bright: 0, durMs: 0 },
  { id: 'linear', chapter: 1, thump: 160, clickMs: 2.5, body: 0.6, bright: 0.6, durMs: 50 },
  { id: 'tactile', chapter: 2, thump: 190, clickMs: 5, body: 0.5, bright: 0.8, durMs: 55 },
  { id: 'clicky', chapter: 3, thump: 260, clickMs: 7, body: 0.25, bright: 0.97, durMs: 50 },
  { id: 'thock', chapter: 4, thump: 110, clickMs: 2, body: 0.85, bright: 0.4, durMs: 70 },
  { id: 'typewriter', chapter: 5, thump: 140, clickMs: 9, body: 0.55, bright: 0.95, ring: 2400, durMs: 90 },
  { id: 'bubble', chapter: 6, thump: 420, clickMs: 1.5, body: 0.7, bright: 0.3, durMs: 60 },
  { id: 'arcade', chapter: 7, thump: 660, clickMs: 1, body: 0.5, bright: 0.2, durMs: 45 },
  { id: 'deepThock', chapter: 8, thump: 85, clickMs: 2, body: 1, bright: 0.35, durMs: 80 },
  { id: 'crystal', chapter: 9, thump: 300, clickMs: 2, body: 0.2, bright: 0.9, ring: 3200, durMs: 120 },
  { id: 'golden', chapter: 10, thump: 180, clickMs: 3, body: 0.45, bright: 0.8, ring: 1800, durMs: 110 },
  { id: 'qSignature', chapter: 11, thump: 140, clickMs: 4, body: 0.7, bright: 0.75, ring: 2600, durMs: 85 },
];

export const findSkin = (id: string) => SKINS.find((s) => s.id === id) ?? SKINS[0]!;
export const findPack = (id: string) => SOUND_PACKS.find((p) => p.id === id) ?? SOUND_PACKS[0]!;

export interface BadgeDef {
  id: string;
  icon: string;
}

export const BADGES: BadgeDef[] = [
  { id: 'firstLesson', icon: '🎓' },
  { id: 'homeRowHero', icon: '🏠' },
  { id: 'shiftMaster', icon: '⇧' },
  { id: 'numberNinja', icon: '🔢' },
  { id: 'symbolSage', icon: '🔣' },
  { id: 'streak7', icon: '🔥' },
  { id: 'streak30', icon: '🌋' },
  { id: 'wpm20', icon: '🚲' },
  { id: 'wpm40', icon: '🛵' },
  { id: 'wpm60', icon: '🚗' },
  { id: 'wpm80', icon: '🏎️' },
  { id: 'wpm100', icon: '🚀' },
  { id: 'perfect', icon: '💯' },
  { id: 'firstWin', icon: '🥇' },
  { id: 'podiums10', icon: '🏆' },
  { id: 'champion', icon: '👑' },
  { id: 'teachersStar', icon: '🌟' },
];
