import { afterEach, describe, expect, it, vi } from 'vitest';
import { RaceClient } from '../race/RaceClient';
import type { RoomSettings } from '../race/protocol';
import { resultsCsv, formatTime } from '../../features/race/lan/csv';
import type { Bridge } from './bridge';
import { parseAddress, servedByHost } from './discovery';
import { LanHost } from './LanHost';
import { WebSocketClientTransport } from './WebSocketClientTransport';

const settings: RoomSettings = { roomName: 'Class 5', maxPlayers: 8, textType: 'words', length: 'short', trackId: 'neon', rounds: 0 };
const flush = () => new Promise((r) => setTimeout(r, 0));

function fakeBridge() {
  const listeners = new Map<string, (p: unknown) => void>();
  const calls: { cmd: string; args?: Record<string, unknown> }[] = [];
  const bridge: Bridge = {
    invoke: async <T,>(cmd: string, args?: Record<string, unknown>) => {
      calls.push({ cmd, args });
      if (cmd === 'net_start') return { port: 7420, addresses: [{ name: 'Wi-Fi', ip: '192.168.1.25', kind: 'wifi' }] } as T;
      return undefined as T;
    },
    listen: async <T,>(event: string, cb: (p: T) => void) => {
      listeners.set(event, cb as (p: unknown) => void);
      return () => listeners.delete(event);
    },
  };
  const emit = (event: string, payload: unknown) => listeners.get(event)?.(payload);
  const sentTo = (connId: string) =>
    calls.filter((c) => c.cmd === 'net_send' && c.args?.connId === connId).map((c) => JSON.parse(String(c.args?.text)));
  return { bridge, calls, emit, sentTo, listeners };
}

const hello = (clientId: string, name: string) => ({
  t: 'hello',
  protocol: 1,
  appVersion: '0.4.0',
  clientId,
  name,
  carId: 'bimo',
  paint: '#ff0000',
  version: 1,
  device: 'web',
});

describe('LanHost', () => {
  it('the host player connects in memory and a remote player joins through Rust events', async () => {
    const f = fakeBridge();
    const lan = new LanHost({ settings, makeText: () => 'a b c', bridge: f.bridge });
    const me = new RaceClient(lan.connectLocal(), { clientId: 'host', name: 'Teacher', carId: 'bimo', paint: '#00ff00', mk: 1, device: 'desktop', appVersion: '0.4.0' });
    await lan.start({ roomName: 'Class 5', hostName: 'Teacher', players: 1, maxPlayers: 8, state: 'lobby', appVersion: '0.4.0' });
    expect(lan.port).toBe(7420);
    expect(lan.addresses[0]?.ip).toBe('192.168.1.25');

    f.emit('net://open', { connId: 'c1' });
    f.emit('net://msg', { connId: 'c1', text: JSON.stringify(hello('dev1', 'Mina')) });
    f.emit('net://msg', { connId: 'c1', text: 'not json' });
    await flush();
    const toMina = f.sentTo('c1');
    expect(toMina[0]).toMatchObject({ t: 'welcome' });
    expect(toMina.some((m) => m.t === 'error' && m.code === 'BAD_MESSAGE')).toBe(true);
    expect(me.state.room?.players.map((p) => p.name)).toEqual(['Teacher', 'Mina']);
    expect(me.state.room?.players[0]?.isHost).toBe(true);

    // Broadcasts reach remote players through net_broadcast.
    const before = f.calls.filter((c) => c.cmd === 'net_broadcast').length;
    lan.host.updateSettings({ trackId: 'snow' });
    expect(f.calls.filter((c) => c.cmd === 'net_broadcast').length).toBe(before + 1);

    // Player count updates are sent only when something changed.
    lan.updateInfo({ roomName: 'Class 5', hostName: 'Teacher', players: 2, maxPlayers: 8, state: 'lobby', appVersion: '0.4.0' });
    lan.updateInfo({ roomName: 'Class 5', hostName: 'Teacher', players: 2, maxPlayers: 8, state: 'lobby', appVersion: '0.4.0' });
    expect(f.calls.filter((c) => c.cmd === 'net_update_info')).toHaveLength(1);

    f.emit('net://close', { connId: 'c1' });
    await flush();
    expect(me.state.room?.players.find((p) => p.name === 'Mina')?.connected).toBe(false);

    await lan.close();
    const last = f.calls.filter((c) => c.cmd === 'net_broadcast').at(-1);
    expect(JSON.parse(String(last?.args?.text))).toMatchObject({ t: 'error', code: 'HOST_LEFT' });
    expect(f.calls.at(-1)?.cmd).toBe('net_stop');
    expect(f.listeners.size).toBe(0);
  });

  it('a teacher who does not race is not counted as a racer', async () => {
    const f = fakeBridge();
    const lan = new LanHost({ settings: { ...settings, teacher: true }, makeText: () => 'a b', bridge: f.bridge });
    const teacher = new RaceClient(lan.connectLocal(), { clientId: 't', name: 'Teacher', carId: 'bimo', paint: '#00ff00', mk: 1, device: 'desktop', appVersion: '0.4.0' });
    await lan.start({ roomName: 'Class 5', hostName: 'Teacher', players: 1, maxPlayers: 8, state: 'lobby', appVersion: '0.4.0' });
    await flush();
    teacher.ready(true);
    for (const [c, name] of [['c1', 'Mina'], ['c2', 'Rafi']] as const) {
      f.emit('net://open', { connId: c });
      f.emit('net://msg', { connId: c, text: JSON.stringify(hello(c, name)) });
      await flush();
    }
    expect(lan.host.canStart()).toBe(false);
    f.emit('net://msg', { connId: 'c1', text: JSON.stringify({ t: 'ready', ready: true }) });
    f.emit('net://msg', { connId: 'c2', text: JSON.stringify({ t: 'ready', ready: true }) });
    await flush();
    expect(lan.host.canStart()).toBe(true);
    expect(lan.host.start()).toBe(true);
    expect(lan.host.room.players.find((p) => p.name === 'Teacher')?.spectator).toBe(true);
    await lan.close();
  });
});

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(s: string) {
    this.sent.push(s);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  drop() {
    this.readyState = 3;
    this.onclose?.();
  }
  receive(m: unknown) {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
}

describe('WebSocketClientTransport', () => {
  afterEach(() => {
    vi.useRealTimers();
    FakeSocket.all = [];
  });

  it('sends hello on open, queues while away and says hello again after a reconnect', () => {
    vi.useFakeTimers();
    const ws = new WebSocketClientTransport('ws://192.168.1.25:7420/ws', { WebSocketImpl: FakeSocket as unknown as typeof WebSocket });
    const statuses: string[] = [];
    ws.onStatus((s) => statuses.push(s));
    let closed = false;
    ws.onClose(() => (closed = true));
    ws.send(hello('dev1', 'Mina') as never);
    const s1 = FakeSocket.all[0]!;
    s1.open();
    expect(JSON.parse(s1.sent[0]!).t).toBe('hello');

    s1.drop();
    expect(statuses).toContain('reconnecting');
    ws.send({ t: 'progress', i: 3, typed: 3, errors: 0 });
    ws.send({ t: 'progress', i: 5, typed: 5, errors: 0 });
    vi.advanceTimersByTime(1000);
    const s2 = FakeSocket.all[1]!;
    s2.open();
    const types = s2.sent.map((x) => JSON.parse(x));
    expect(types[0].t).toBe('hello');
    expect(types.filter((m) => m.t === 'progress')).toEqual([{ t: 'progress', i: 5, typed: 5, errors: 0 }]);
    expect(closed).toBe(false);
  });

  it('gives up after 30 s and never reconnects after being kicked', () => {
    vi.useFakeTimers();
    const ws = new WebSocketClientTransport('ws://h/ws', { WebSocketImpl: FakeSocket as unknown as typeof WebSocket });
    let closed = false;
    ws.onClose(() => (closed = true));
    FakeSocket.all[0]!.open();
    for (let k = 0; k < 40 && !closed; k++) {
      FakeSocket.all.at(-1)!.drop();
      vi.advanceTimersByTime(1000);
    }
    expect(closed).toBe(true);
    expect(FakeSocket.all.length).toBeGreaterThan(20);

    FakeSocket.all = [];
    const ws2 = new WebSocketClientTransport('ws://h/ws', { WebSocketImpl: FakeSocket as unknown as typeof WebSocket });
    let closed2 = false;
    ws2.onClose(() => (closed2 = true));
    FakeSocket.all[0]!.open();
    FakeSocket.all[0]!.receive({ t: 'kicked', reason: 'kicked' });
    FakeSocket.all[0]!.drop();
    vi.advanceTimersByTime(5000);
    expect(closed2).toBe(true);
    expect(FakeSocket.all).toHaveLength(1);
  });
});

describe('addresses', () => {
  it('reads typed addresses and game links', () => {
    expect(parseAddress('192.168.1.25')).toEqual({ host: '192.168.1.25', port: 7420 });
    expect(parseAddress(' 192.168.1.25:7421 ')).toEqual({ host: '192.168.1.25', port: 7421 });
    expect(parseAddress('http://192.168.1.25:7420/?join=1')).toEqual({ host: '192.168.1.25', port: 7420 });
    expect(parseAddress('my-pc.local')).toEqual({ host: 'my-pc.local', port: 7420 });
    expect(parseAddress('999.1.1.1')).toBeNull();
    expect(parseAddress('192.168.1')).toBeNull();
    expect(parseAddress('hello world')).toBeNull();
    expect(parseAddress('')).toBeNull();
  });

  it('knows when the page came from a host app', () => {
    expect(servedByHost({ protocol: 'http:', port: '7420' })).toBe(true);
    expect(servedByHost({ protocol: 'https:', port: '' })).toBe(false);
    expect(servedByHost({ protocol: 'http:', port: '5173' })).toBe(false);
  });
});

describe('teacher CSV', () => {
  it('has one row per student per round, quotes commas and marks DNF', () => {
    const labels = { date: 'Date', round: 'Round', name: 'Name', place: 'Place', wpm: 'WPM', acc: 'Accuracy %', time: 'Time', mistakes: 'Mistakes', dnf: 'DNF' };
    const csv = resultsCsv(
      [
        { date: '2026-12-10', round: 1, name: 'Mina, R', place: 1, wpm: 32, acc: 97, timeMs: 65_400, mistakes: 2 },
        { date: '2026-12-10', round: 1, name: '=cmd', place: null, wpm: 12, acc: 88, timeMs: null, mistakes: 9 },
      ],
      labels,
    );
    const lines = csv.replace('﻿', '').trim().split('\r\n');
    expect(csv.startsWith('﻿')).toBe(true);
    expect(lines[0]).toBe('Date,Round,Name,Place,WPM,Accuracy %,Time,Mistakes');
    expect(lines[1]).toBe('2026-12-10,1,"Mina, R",1,32,97,1:05.4,2');
    expect(lines[2]).toBe("2026-12-10,1,'=cmd,DNF,12,88,DNF,9");
    expect(formatTime(9_050)).toBe('0:09.1');
  });
});

describe('iPhone/iPad discovery with Bonjour (ARCHITECTURE §5.3)', () => {
  it('merges Bonjour rooms with the Rust list, one per address', async () => {
    const { listRooms } = await import('./discovery');
    const room = { ip: '192.168.1.5', port: 7420, room: 'Class', host: 'Ms A', players: 1, max: 8, proto: 1 };
    const bridge = {
      invoke: async (cmd: string) => {
        if (cmd === 'discovery_list') return [room];
        if (cmd === 'plugin:hotspot|browse') return { rooms: [room, { ...room, ip: '192.168.1.9', room: 'Other' }] };
        return null;
      },
      listen: async () => () => {},
    } as unknown as import('./bridge').Bridge;
    const rooms = await listRooms(bridge, true);
    expect(rooms.map((r) => r.ip)).toEqual(['192.168.1.5', '192.168.1.9']);
  });

  it('a host on iOS announces and withdraws the room', async () => {
    const { LanHost } = await import('./LanHost');
    const calls: string[] = [];
    const bridge = {
      invoke: async (cmd: string) => {
        calls.push(cmd);
        if (cmd === 'net_start') return { port: 7420, addresses: [] };
        return null;
      },
      listen: async () => () => {},
    } as unknown as import('./bridge').Bridge;
    const lan = new LanHost({ settings: {} as never, makeText: () => 'abc', bridge, bonjour: true });
    await lan.start({ roomName: 'Room', hostName: 'Me', players: 1, maxPlayers: 8, state: 'lobby', appVersion: '0.4.0' });
    await lan.close();
    expect(calls).toContain('plugin:hotspot|publish');
    expect(calls).toContain('plugin:hotspot|unpublish');
  });
});
