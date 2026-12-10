// The player side of a race (ARCHITECTURE §5.1). Used by humans, bots and ghosts alike.
import {
  hostMsgSchema,
  PROTOCOL,
  type ClientMsg,
  type HostMsg,
  type ResultRow,
  type RoomState,
  type RaceLength,
  type Standing,
  type TextType,
  type TickPlayer,
  type TrackId,
} from './protocol';
import type { RoomHost } from './RoomHost';

export interface ClientTransport {
  send(msg: ClientMsg): void;
  onMessage(cb: (msg: unknown) => void): void;
  onClose(cb: () => void): void;
  close(): void;
}

export interface RaceStart {
  goAtLocal: number; // in the local Date.now clock
  text: string;
  trackId: TrackId;
  textType: TextType;
  length: RaceLength;
  round: number;
}

export interface ClientState {
  playerId?: string;
  room?: RoomState;
  race?: RaceStart;
  tick?: { at: number; endsAtLocal?: number; players: TickPlayer[] };
  results?: { rows: ResultRow[]; round: number; final: boolean; standings?: Standing[] };
  error?: string;
  kicked?: boolean;
  closed?: boolean;
}

export interface HelloInfo {
  clientId: string;
  name: string;
  carId: string;
  paint: string;
  mk: number;
  device: 'desktop' | 'phone' | 'web';
  appVersion: string;
  bot?: boolean;
  ghost?: boolean;
}

export class RaceClient {
  state: ClientState = {};
  /** hostTime − localTime, from the median of 3 pings. */
  offset = 0;
  private readonly transport: ClientTransport;
  private listeners = new Set<(s: ClientState) => void>();
  private pings: number[] = [];
  private pingId = 0;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private lastSentI = -1;
  private lastSentAt = 0;
  private pendingProgress: ClientMsg | null = null;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(transport: ClientTransport, hello: HelloInfo) {
    this.transport = transport;
    transport.onMessage((raw) => this.receive(raw));
    transport.onClose(() => this.set({ closed: true }));
    transport.send({
      t: 'hello',
      protocol: PROTOCOL,
      appVersion: hello.appVersion,
      clientId: hello.clientId,
      name: hello.name,
      carId: hello.carId,
      paint: hello.paint,
      version: hello.mk,
      device: hello.device,
      bot: hello.bot,
      ghost: hello.ghost,
    });
  }

  subscribe(cb: (s: ClientState) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  ready(ready: boolean): void {
    this.transport.send({ t: 'ready', ready });
  }

  /** Sends progress when `i` changes, at most 20 times a second (the last one is never lost). */
  progress(i: number, typed: number, errors: number, ms: number): void {
    if (i === this.lastSentI) return;
    const msg: ClientMsg = { t: 'progress', i, typed, errors, ms };
    const wait = 50 - (Date.now() - this.lastSentAt);
    if (wait <= 0) {
      this.flush(msg);
    } else {
      this.pendingProgress = msg;
      this.pendingTimer ??= setTimeout(() => {
        this.pendingTimer = null;
        if (this.pendingProgress) this.flush(this.pendingProgress);
      }, wait);
    }
  }

  finish(ms: number, typed: number, errors: number): void {
    this.pendingProgress = null;
    this.transport.send({ t: 'finish', ms, typed, errors });
  }

  keyboard(connected: boolean): void {
    this.transport.send({ t: 'kbd', connected });
  }

  leave(): void {
    try {
      this.transport.send({ t: 'leave' });
    } finally {
      this.dispose();
      this.transport.close();
    }
  }

  dispose(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.pendingTimer) clearTimeout(this.pendingTimer);
    this.listeners.clear();
  }

  private flush(msg: ClientMsg): void {
    this.pendingProgress = null;
    this.lastSentAt = Date.now();
    if (msg.t === 'progress') this.lastSentI = msg.i;
    this.transport.send(msg);
  }

  private set(changes: Partial<ClientState>): void {
    this.state = { ...this.state, ...changes };
    for (const cb of this.listeners) cb(this.state);
  }

  private ping(): void {
    this.transport.send({ t: 'ping', id: ++this.pingId, clientTime: Date.now() });
  }

  private receive(raw: unknown): void {
    const parsed = hostMsgSchema.safeParse(raw);
    if (!parsed.success) return;
    const m = parsed.data;
    switch (m.t) {
      case 'welcome':
        this.offset = m.hostTime - Date.now();
        this.set({ playerId: m.playerId, room: m.room, error: undefined });
        // 3 pings for the clock offset, then one every 5 s.
        for (let k = 0; k < 3; k++) setTimeout(() => this.ping(), k * 150);
        this.pingTimer ??= setInterval(() => this.ping(), 5000);
        break;
      case 'pong': {
        const now = Date.now();
        const rtt = now - m.clientTime;
        this.pings.push(m.hostTime + rtt / 2 - now);
        this.pings = this.pings.slice(-3);
        const sorted = [...this.pings].sort((a, b) => a - b);
        this.offset = sorted[Math.floor(sorted.length / 2)]!;
        break;
      }
      case 'room':
        this.set({ room: m.room });
        break;
      case 'countdown':
        // After a reconnect the host sends the same countdown again: keep the race going.
        if (this.state.race && this.state.race.round === m.round && this.state.race.text === m.text) break;
        this.lastSentI = -1;
        this.set({
          race: {
            goAtLocal: m.goAt - this.offset,
            text: m.text,
            trackId: m.trackId,
            textType: m.textType,
            length: m.length,
            round: m.round,
          },
          tick: undefined,
          results: undefined,
        });
        break;
      case 'tick':
        this.set({
          tick: { at: m.at, endsAtLocal: m.endsAt !== undefined ? m.endsAt - this.offset : undefined, players: m.players },
        });
        break;
      case 'results':
        this.set({ results: { rows: m.rows, round: m.round, final: m.final, standings: m.standings } });
        break;
      case 'kicked':
        this.set({ kicked: true });
        break;
      case 'error':
        this.set({ error: m.code });
        break;
    }
  }
}

/** In‑memory transports: Solo races and the host's own player (ARCHITECTURE §5.1). */
export class LocalNetwork {
  private host: RoomHost | null = null;
  private clients = new Map<string, { onMsg?: (m: unknown) => void; onClose?: () => void }>();
  private n = 0;

  /** Call once the RoomHost exists (it needs `hostTransport` first). */
  attach(host: RoomHost): void {
    this.host = host;
  }

  /** The HostTransport side. Messages are delivered asynchronously, like a real socket. */
  readonly hostTransport = {
    send: (connId: string, msg: HostMsg) => {
      const c = this.clients.get(connId);
      if (c?.onMsg) queueMicrotask(() => c.onMsg?.(structuredClone(msg)));
    },
    broadcast: (msg: HostMsg) => {
      for (const c of this.clients.values()) {
        if (c.onMsg) queueMicrotask(() => c.onMsg?.(structuredClone(msg)));
      }
    },
  };

  connect(): ClientTransport {
    const connId = `local${++this.n}`;
    const entry: { onMsg?: (m: unknown) => void; onClose?: () => void } = {};
    this.clients.set(connId, entry);
    const host = this.host;
    if (!host) throw new Error('LocalNetwork: attach a RoomHost first');
    host.onConnect(connId);
    return {
      send: (msg) => queueMicrotask(() => this.clients.has(connId) && host.onMessage(connId, structuredClone(msg))),
      onMessage: (cb) => (entry.onMsg = cb),
      onClose: (cb) => (entry.onClose = cb),
      close: () => {
        if (!this.clients.delete(connId)) return;
        host.onDisconnect(connId);
      },
    };
  }
}
