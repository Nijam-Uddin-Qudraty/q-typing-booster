// Finding and checking rooms (ARCHITECTURE §5.3, SPEC §11.2).
import { z } from 'zod';
import { isTauri } from '../platform';
import { detectPlatform } from '../platform/keyboard';
import { tauriBridge, type Bridge } from './bridge';

export const DEFAULT_PORT = 7420;

export interface FoundRoom {
  ip: string;
  port: number;
  room: string;
  host: string;
  players: number;
  max: number;
  proto: number;
}

export const hostInfoSchema = z.object({
  app: z.literal('qtb'),
  protocol: z.number(),
  appVersion: z.string(),
  roomName: z.string(),
  hostName: z.string(),
  players: z.number(),
  maxPlayers: z.number(),
  state: z.string(),
});
export type HostInfo = z.infer<typeof hostInfoSchema>;

/** Rooms the app has found (mDNS + UDP beacon). The first call starts looking. */
/** Rooms seen on the network. iPhones/iPads also ask Bonjour in the Swift plugin (ARCHITECTURE §5.3). */
export async function listRooms(bridge: Bridge = tauriBridge, bonjour = detectPlatform() === 'ios'): Promise<FoundRoom[]> {
  if (!bonjour) return bridge.invoke<FoundRoom[]>('discovery_list');
  const fromRust = bridge.invoke<FoundRoom[]>('discovery_list').catch(() => [] as FoundRoom[]);
  const fromBonjour = bridge
    .invoke<{ rooms: FoundRoom[] }>('plugin:hotspot|browse')
    .then((r) => r.rooms)
    .catch(() => [] as FoundRoom[]);
  return mergeRooms([...(await fromRust), ...(await fromBonjour)]);
}

/** One entry per host address and port. */
export function mergeRooms(rooms: FoundRoom[]): FoundRoom[] {
  const seen = new Map<string, FoundRoom>();
  for (const r of rooms) if (!seen.has(`${r.ip}:${r.port}`)) seen.set(`${r.ip}:${r.port}`, r);
  return [...seen.values()];
}

export function stopDiscovery(bridge: Bridge = tauriBridge, bonjour = detectPlatform() === 'ios'): Promise<void> {
  if (bonjour) void bridge.invoke('plugin:hotspot|unbrowse').catch(() => {});
  return bridge.invoke<void>('discovery_stop').catch(() => {});
}

/** Reads "192.168.1.25", "192.168.1.25:7421" or a pasted game link. Returns null if it is not an address. */
export function parseAddress(input: string): { host: string; port: number } | null {
  let s = input.trim();
  if (!s) return null;
  s = s.replace(/^[a-z]+:\/\//i, '').split(/[/?#]/)[0]!;
  const m = /^([a-z0-9.-]+)(?::(\d{1,5}))?$/i.exec(s);
  if (!m) return null;
  const host = m[1]!.toLowerCase();
  const port = m[2] ? Number(m[2]) : DEFAULT_PORT;
  if (port < 1 || port > 65535) return null;
  if (/^\d+(\.\d+)*$/.test(host)) {
    const parts = host.split('.');
    if (parts.length !== 4 || parts.some((p) => Number(p) > 255)) return null;
  }
  return { host, port };
}

export const joinUrl = (host: string, port: number) => `http://${host}:${port}/?join=1`;
export const wsUrl = (host: string, port: number) => `ws://${host}:${port}/ws`;

/** Asks a host for its room info ("Test connection"). Throws when it does not answer. */
export async function fetchInfo(host: string, port: number, timeoutMs = 3000): Promise<HostInfo> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`http://${host}:${port}/api/info`, { signal: ctrl.signal, cache: 'no-store' });
    return hostInfoSchema.parse(await res.json());
  } finally {
    clearTimeout(timer);
  }
}

/** True when this page was opened from a host app (http://<ip>:7420), not from the website. */
export function servedByHost(loc: Pick<Location, 'protocol' | 'port'> = window.location): boolean {
  if (isTauri() || loc.protocol !== 'http:') return false;
  const port = Number(loc.port);
  return port >= 7420 && port <= 7430;
}

/** A per-device id, so a player who reconnects gets their slot back (ARCHITECTURE §5.4). */
export function deviceClientId(): string {
  const KEY = 'qtb.clientId';
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `c${Date.now()}${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return `c${Date.now()}${Math.random().toString(36).slice(2)}`;
  }
}
