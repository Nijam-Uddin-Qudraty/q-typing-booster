import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../curriculum/rng';
import { botSchedule } from './bots';
import type { HostMsg, RoomSettings } from './protocol';
import { rankResults, rankStandings, RoomHost, TIMEOUT_AFTER_FIRST_MS } from './RoomHost';

const TEXT = 'the cat sat on the mat';
const settings = (over: Partial<RoomSettings> = {}): RoomSettings => ({
  roomName: 'Test',
  maxPlayers: 8,
  textType: 'words',
  length: 'short',
  trackId: 'neon',
  rounds: 0,
  ...over,
});

function setup(over: Partial<RoomSettings> = {}) {
  const sent: { to: string; msg: HostMsg }[] = [];
  const host = new RoomHost(
    { send: (to, msg) => sent.push({ to, msg }), broadcast: (msg) => sent.push({ to: '*', msg }) },
    { settings: settings(over), makeText: () => TEXT, countdownMs: 3000 },
  );
  const join = (conn: string, name: string) => {
    host.onConnect(conn);
    host.onMessage(conn, {
      t: 'hello',
      protocol: 1,
      appVersion: '0.3.0',
      clientId: `c-${conn}`,
      name,
      carId: 'bimo',
      paint: '#ff0000',
      version: 1,
      device: 'desktop',
    });
    host.onMessage(conn, { t: 'ready', ready: true });
  };
  const last = <T extends HostMsg['t']>(t: T) =>
    [...sent].reverse().find((s) => s.msg.t === t)?.msg as Extract<HostMsg, { t: T }> | undefined;
  const go = () => {
    expect(host.start()).toBe(true);
    vi.advanceTimersByTime(3000);
  };
  // Types `chars` characters in `ms` milliseconds, in small steps (stays under 250 WPM).
  const type = (conn: string, to: number) => host.onMessage(conn, { t: 'progress', i: to, typed: to, errors: 0 });
  return { host, sent, join, last, go, type };
}

describe('RoomHost', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('rejects a different protocol and a full room', () => {
    const { host, sent, join } = setup({ maxPlayers: 2 });
    host.onMessage('x', { t: 'hello', protocol: 99, appVersion: '1', clientId: 'x', name: 'X', carId: 'a', paint: '#000000', version: 1, device: 'web' });
    expect(sent.at(-1)?.msg).toMatchObject({ t: 'error', code: 'VERSION_MISMATCH' });
    join('a', 'A');
    join('b', 'B');
    join('c', 'C');
    expect(sent.filter((s) => s.to === 'c').at(-1)?.msg).toMatchObject({ t: 'error', code: 'ROOM_FULL' });
  });

  it('renames duplicate names', () => {
    const { join, last } = setup();
    join('a', 'Mim');
    join('b', 'Mim');
    expect(last('room')!.room.players.map((p) => p.name)).toEqual(['Mim', 'Mim (2)']);
  });

  it('needs 2 ready players, and ignores keys before GO', () => {
    const { host, join, type, last } = setup();
    join('a', 'A');
    expect(host.canStart()).toBe(false);
    join('b', 'B');
    expect(host.start()).toBe(true);
    type('a', 3); // before GO
    vi.advanceTimersByTime(3000);
    vi.advanceTimersByTime(100);
    expect(last('tick')!.players.find((p) => p.id === 'p1')!.i).toBe(0);
  });

  it('decides finish order and ends when everyone is done', () => {
    const { join, go, type, last } = setup();
    join('a', 'A');
    join('b', 'B');
    go();
    for (let i = 1; i <= TEXT.length; i++) {
      vi.advanceTimersByTime(250);
      type('b', i);
      if (i % 2 === 0) type('a', i / 2);
    }
    for (let i = TEXT.length / 2 + 1; i <= TEXT.length; i++) {
      vi.advanceTimersByTime(250);
      type('a', i);
    }
    const res = last('results')!;
    expect(res.rows.map((r) => [r.id, r.place, r.dnf])).toEqual([
      ['p2', 1, false],
      ['p1', 2, false],
    ]);
  });

  it('blocks impossible progress (backwards, past the end, over 250 WPM)', () => {
    const { join, go, type, last } = setup();
    join('a', 'A');
    join('b', 'B');
    go();
    vi.advanceTimersByTime(500);
    type('a', TEXT.length); // 22 chars in 0.5 s = 528 WPM: too fast
    vi.advanceTimersByTime(100);
    expect(last('tick')!.players[0]!.i).toBe(0);
    vi.advanceTimersByTime(400);
    type('a', 15); // 15 chars in 1 s = 180 WPM: fine
    type('a', 10); // backwards: ignored
    vi.advanceTimersByTime(100);
    expect(last('tick')!.players[0]!.i).toBe(15);
    type('a', 999); // past the end
    vi.advanceTimersByTime(100);
    expect(last('tick')!.players[0]!.i).toBe(15);
  });

  it('ends 60 s after the first finisher; the rest are DNF ranked by progress', () => {
    const { join, go, type, last } = setup();
    join('a', 'A');
    join('b', 'B');
    join('c', 'C');
    go();
    for (let i = 1; i <= TEXT.length; i++) {
      vi.advanceTimersByTime(250);
      type('a', i);
      if (i <= 5) type('b', i);
      if (i <= 9) type('c', i);
    }
    expect(last('results')).toBeUndefined();
    vi.advanceTimersByTime(TIMEOUT_AFTER_FIRST_MS);
    const res = last('results')!;
    expect(res.rows.map((r) => [r.id, r.place, r.dnf])).toEqual([
      ['p1', 1, false],
      ['p3', 0, true],
      ['p2', 0, true],
    ]);
  });

  it('a reconnect within 30 s keeps the slot; later the player is DNF', () => {
    const { host, join, go, type, last } = setup();
    join('a', 'A');
    join('b', 'B');
    go();
    host.onDisconnect('b');
    vi.advanceTimersByTime(10_000);
    host.onConnect('b2');
    host.onMessage('b2', { t: 'hello', protocol: 1, appVersion: '1', clientId: 'c-b', name: 'B', carId: 'a', paint: '#000000', version: 1, device: 'web' });
    expect(last('room')!.room.players.find((p) => p.id === 'p2')!.connected).toBe(true);
    host.onDisconnect('b2');
    vi.advanceTimersByTime(31_000);
    for (let i = 1; i <= TEXT.length; i++) {
      vi.advanceTimersByTime(250);
      type('a', i);
    }
    // B is gone for good, so the race ends as soon as A finishes.
    const res = last('results')!;
    expect(res.rows.map((r) => [r.id, r.dnf])).toEqual([
      ['p1', false],
      ['p2', true],
    ]);
  });

  it('championship points add up; ties are broken by total WPM', () => {
    const { host, join, go, type, last } = setup({ rounds: 3 });
    join('a', 'A');
    join('b', 'B');
    const race = (first: 'a' | 'b') => {
      host.onMessage('a', { t: 'ready', ready: true });
      host.onMessage('b', { t: 'ready', ready: true });
      go();
      const second = first === 'a' ? 'b' : 'a';
      for (let i = 1; i <= TEXT.length; i++) {
        vi.advanceTimersByTime(250);
        type(first, i);
      }
      for (let i = 1; i <= TEXT.length; i++) {
        vi.advanceTimersByTime(250);
        type(second, i);
      }
    };
    race('a');
    race('b');
    race('a');
    const res = last('results')!;
    expect(res.final).toBe(true);
    expect(res.standings!.map((s) => [s.id, s.points, s.rank])).toEqual([
      ['p1', 28, 1],
      ['p2', 26, 2],
    ]);
  });
});

describe('ranking helpers', () => {
  it('DNF players sort by progress, then accuracy', () => {
    const row = (id: string, dnf: boolean, place: number, progress: number, acc: number) => ({
      id,
      place,
      wpm: 30,
      acc,
      timeMs: 1,
      mistakes: 0,
      dnf,
      progress,
    });
    const out = rankResults([row('x', true, 0, 0.5, 90), row('y', false, 1, 1, 80), row('z', true, 0, 0.5, 95)]);
    expect(out.map((r) => r.id)).toEqual(['y', 'z', 'x']);
  });
  it('standings tie-break by total WPM', () => {
    const out = rankStandings([
      { id: 'a', points: 10, totalWpm: 50, rank: 0 },
      { id: 'b', points: 10, totalWpm: 70, rank: 0 },
    ]);
    expect(out.map((s) => [s.id, s.rank])).toEqual([
      ['b', 1],
      ['a', 2],
    ]);
  });
});

describe('bots', () => {
  it('type at roughly their level', () => {
    const text = 'the quick brown fox jumps over the lazy dog '.repeat(10).trim();
    const { times } = botSchedule(text, 40, createRng(3));
    const wpm = text.length / 5 / (times.at(-1)! / 60000);
    expect(wpm).toBeGreaterThan(30);
    expect(wpm).toBeLessThan(45);
    expect(times).toHaveLength(text.length);
    for (let k = 1; k < times.length; k++) expect(times[k]!).toBeGreaterThanOrEqual(times[k - 1]!);
  });
});
