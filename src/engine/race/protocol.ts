// Race protocol, version 1 (ARCHITECTURE §5.4). Every message is validated with zod on both sides.
import { z } from 'zod';

export const PROTOCOL = 1;

export const TEXT_TYPES = ['words', 'sentences', 'numbers', 'custom'] as const;
export const LENGTHS = ['short', 'medium', 'long'] as const;
export const TRACKS = ['neon', 'desert', 'snow'] as const;
export const LENGTH_CHARS: Record<RaceLength, number> = { short: 100, medium: 200, long: 400 };
/** Championship points for places 1–8 (SPEC §8.6). */
export const POINTS = [10, 8, 6, 5, 4, 3, 2, 1] as const;

export type TextType = (typeof TEXT_TYPES)[number];
export type RaceLength = (typeof LENGTHS)[number];
export type TrackId = (typeof TRACKS)[number];
export type Device = 'desktop' | 'phone' | 'web';

const name = z.string().trim().min(1).max(16);
const paint = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const roomSettingsSchema = z.object({
  roomName: z.string().max(40),
  maxPlayers: z.number().int().min(2).max(40),
  textType: z.enum(TEXT_TYPES),
  length: z.enum(LENGTHS),
  trackId: z.enum(TRACKS),
  rounds: z.union([z.literal(0), z.literal(3), z.literal(5), z.literal(7)]),
  customText: z.string().max(600).optional(),
  teacher: z.boolean().optional(),
  locked: z.boolean().optional(),
  testMode: z.boolean().optional(),
  /** Teacher rooms: the teacher races too (SPEC §8.8, off by default). */
  hostRaces: z.boolean().optional(),
});
export type RoomSettings = z.infer<typeof roomSettingsSchema>;

export const playerSchema = z.object({
  id: z.string(),
  name: z.string(),
  carId: z.string(),
  paint,
  mk: z.number().int().min(1).max(3),
  device: z.enum(['desktop', 'phone', 'web']),
  ready: z.boolean(),
  connected: z.boolean(),
  isHost: z.boolean(),
  isBot: z.boolean().optional(),
  isGhost: z.boolean().optional(),
  spectator: z.boolean().optional(),
  kbd: z.boolean().optional(),
});
export type PlayerInfo = z.infer<typeof playerSchema>;

export const standingSchema = z.object({
  id: z.string(),
  points: z.number(),
  totalWpm: z.number(),
  rank: z.number(),
  prevRank: z.number().optional(),
});
export type Standing = z.infer<typeof standingSchema>;

export const roomStateSchema = z.object({
  settings: roomSettingsSchema,
  players: z.array(playerSchema),
  state: z.enum(['lobby', 'countdown', 'racing', 'results']),
  round: z.number().int(),
  standings: z.array(standingSchema).optional(),
});
export type RoomState = z.infer<typeof roomStateSchema>;

// ---------- Client → Host ----------
export const clientMsgSchema = z.discriminatedUnion('t', [
  z.object({
    t: z.literal('hello'),
    protocol: z.number(),
    appVersion: z.string().max(20),
    clientId: z.string().min(1).max(64),
    name,
    carId: z.string().max(32),
    paint,
    version: z.number().int().min(1).max(3),
    device: z.enum(['desktop', 'phone', 'web']),
    bot: z.boolean().optional(),
    ghost: z.boolean().optional(),
  }),
  z.object({ t: z.literal('ping'), id: z.number(), clientTime: z.number() }),
  z.object({ t: z.literal('ready'), ready: z.boolean() }),
  z.object({
    t: z.literal('progress'),
    i: z.number().int().min(0),
    typed: z.number().int().min(0),
    errors: z.number().int().min(0),
    ms: z.number().min(0).optional(), // ms since GO (named "t" in ARCHITECTURE, which clashes with the type field)
  }),
  z.object({ t: z.literal('finish'), ms: z.number().min(0), typed: z.number().int().min(0), errors: z.number().int().min(0) }),
  z.object({ t: z.literal('kbd'), connected: z.boolean() }),
  z.object({ t: z.literal('leave') }),
]);
export type ClientMsg = z.infer<typeof clientMsgSchema>;

// ---------- Host → Client ----------
export const tickPlayerSchema = z.object({
  id: z.string(),
  i: z.number(),
  wpm: z.number(),
  acc: z.number(),
  finished: z.boolean(),
  place: z.number().optional(),
  kbd: z.boolean().optional(),
});
export type TickPlayer = z.infer<typeof tickPlayerSchema>;

export const resultRowSchema = z.object({
  id: z.string(),
  place: z.number(), // 0 = DNF
  wpm: z.number(),
  acc: z.number(),
  timeMs: z.number(),
  mistakes: z.number(),
  dnf: z.boolean(),
  progress: z.number(),
});
export type ResultRow = z.infer<typeof resultRowSchema>;

export const hostMsgSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('welcome'), playerId: z.string(), hostTime: z.number(), room: roomStateSchema }),
  z.object({ t: z.literal('pong'), id: z.number(), clientTime: z.number(), hostTime: z.number() }),
  z.object({ t: z.literal('room'), room: roomStateSchema }),
  z.object({
    t: z.literal('countdown'),
    goAt: z.number(),
    text: z.string(),
    trackId: z.enum(TRACKS),
    textType: z.enum(TEXT_TYPES),
    length: z.enum(LENGTHS),
    round: z.number(),
  }),
  z.object({ t: z.literal('tick'), at: z.number(), endsAt: z.number().optional(), players: z.array(tickPlayerSchema) }),
  z.object({
    t: z.literal('results'),
    rows: z.array(resultRowSchema),
    round: z.number(),
    final: z.boolean(),
    standings: z.array(standingSchema).optional(),
  }),
  z.object({ t: z.literal('kicked'), reason: z.string() }),
  z.object({
    t: z.literal('error'),
    code: z.enum(['VERSION_MISMATCH', 'ROOM_FULL', 'ROOM_LOCKED', 'BAD_MESSAGE', 'HOST_LEFT']),
    message: z.string(),
  }),
]);
export type HostMsg = z.infer<typeof hostMsgSchema>;
