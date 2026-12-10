// Race rules (SPEC §8.4–8.6). Transport‑agnostic: the same class runs Solo races in memory
// and LAN rooms through the Rust server (ARCHITECTURE §5.1).
import {
  clientMsgSchema,
  POINTS,
  PROTOCOL,
  type ClientMsg,
  type HostMsg,
  type PlayerInfo,
  type ResultRow,
  type RoomSettings,
  type RoomState,
  type Standing,
} from './protocol';

export interface HostTransport {
  send(connId: string, msg: HostMsg): void;
  broadcast(msg: HostMsg): void;
}

export interface HostOptions {
  settings: RoomSettings;
  makeText: (s: RoomSettings) => string;
  /** Host clock in ms. Defaults to Date.now. */
  now?: () => number;
  countdownMs?: number;
  /** Solo races may start with one human player. */
  solo?: boolean;
  onLog?: (msg: string) => void;
}

export const TIMEOUT_AFTER_FIRST_MS = 60_000;
export const RECONNECT_MS = 30_000;
export const MAX_WPM = 250;
const TICK_MS = 100;

interface RacePlayer {
  info: PlayerInfo;
  clientId: string;
  connId: string | null;
  i: number;
  typed: number;
  errors: number;
  finishMs: number | null;
  place: number | null;
  history: { at: number; i: number }[];
  goneTimer?: ReturnType<typeof setTimeout>;
  gone: boolean; // disconnected for longer than RECONNECT_MS
}

export class RoomHost {
  private settings: RoomSettings;
  private readonly opts: HostOptions;
  private readonly transport: HostTransport;
  private readonly now: () => number;
  private players = new Map<string, RacePlayer>();
  private conns = new Map<string, string>(); // connId → playerId
  private state: RoomState['state'] = 'lobby';
  private text = '';
  private goAt = 0;
  private endsAt: number | undefined;
  private nextPlaceNo = 1;
  private round = 0;
  private standings = new Map<string, Standing>();
  private timers: ReturnType<typeof setTimeout>[] = [];
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private idCounter = 0;
  lastResults: ResultRow[] = [];

  constructor(transport: HostTransport, opts: HostOptions) {
    this.transport = transport;
    this.opts = opts;
    this.settings = opts.settings;
    this.now = opts.now ?? Date.now;
  }

  // ---------- connections ----------

  onConnect(connId: string): void {
    this.conns.delete(connId);
  }

  onMessage(connId: string, raw: unknown): void {
    const parsed = clientMsgSchema.safeParse(raw);
    if (!parsed.success) {
      this.transport.send(connId, { t: 'error', code: 'BAD_MESSAGE', message: 'Invalid message' });
      return;
    }
    const msg = parsed.data;
    if (msg.t === 'hello') return this.hello(connId, msg);
    if (msg.t === 'ping') {
      this.transport.send(connId, { t: 'pong', id: msg.id, clientTime: msg.clientTime, hostTime: this.now() });
      return;
    }
    const p = this.playerOf(connId);
    if (!p) return;
    switch (msg.t) {
      case 'ready':
        p.info.ready = msg.ready;
        this.broadcastRoom();
        break;
      case 'kbd':
        p.info.kbd = msg.connected;
        break;
      case 'progress':
        this.progress(p, msg.i, msg.typed, msg.errors);
        break;
      case 'finish':
        this.progress(p, this.text.length, msg.typed, msg.errors, msg.ms);
        break;
      case 'leave':
        this.drop(p, true);
        break;
    }
  }

  onDisconnect(connId: string): void {
    const p = this.playerOf(connId);
    this.conns.delete(connId);
    if (!p) return;
    p.connId = null;
    p.info.connected = false;
    if (this.state === 'lobby' || this.state === 'results') {
      // In the lobby a seat is kept for 30 s, so a reconnect gets the same slot.
      p.goneTimer = setTimeout(() => this.drop(p, true), RECONNECT_MS);
    } else {
      p.goneTimer = setTimeout(() => {
        p.gone = true;
        this.checkAllDone();
      }, RECONNECT_MS);
    }
    this.broadcastRoom();
  }

  private hello(connId: string, m: Extract<ClientMsg, { t: 'hello' }>): void {
    if (m.protocol !== PROTOCOL) {
      this.transport.send(connId, { t: 'error', code: 'VERSION_MISMATCH', message: `Protocol ${PROTOCOL} needed` });
      return;
    }
    // Reconnect: the same clientId takes back its slot.
    const back = [...this.players.values()].find((x) => x.clientId === m.clientId && !x.info.isBot);
    if (back) {
      if (back.goneTimer) clearTimeout(back.goneTimer);
      if (back.connId) this.conns.delete(back.connId);
      back.connId = connId;
      back.gone = false;
      back.info.connected = true;
      this.conns.set(connId, back.info.id);
      this.welcome(connId, back);
      this.broadcastRoom();
      return;
    }
    if (this.settings.locked) {
      this.transport.send(connId, { t: 'error', code: 'ROOM_LOCKED', message: 'The room is locked' });
      return;
    }
    const racing = [...this.players.values()].filter((x) => !x.info.spectator);
    if (racing.length >= this.settings.maxPlayers + (this.settings.teacher ? 1 : 0)) {
      this.transport.send(connId, { t: 'error', code: 'ROOM_FULL', message: 'The room is full' });
      return;
    }
    const id = `p${++this.idCounter}`;
    const p: RacePlayer = {
      info: {
        id,
        name: this.uniqueName(m.name),
        carId: m.carId,
        paint: m.paint,
        mk: m.version,
        device: m.device,
        ready: !!m.bot || !!m.ghost,
        connected: true,
        isHost: this.players.size === 0,
        isBot: m.bot,
        isGhost: m.ghost,
        // Late joiners watch and join the next race (SPEC §8.4 rule 7).
        spectator: this.state === 'countdown' || this.state === 'racing' ? true : undefined,
      },
      clientId: m.clientId,
      connId,
      i: 0,
      typed: 0,
      errors: 0,
      finishMs: null,
      place: null,
      history: [],
      gone: false,
    };
    this.players.set(id, p);
    this.conns.set(connId, id);
    this.welcome(connId, p);
    this.broadcastRoom();
  }

  private welcome(connId: string, p: RacePlayer): void {
    this.transport.send(connId, { t: 'welcome', playerId: p.info.id, hostTime: this.now(), room: this.roomState() });
    if (this.state === 'countdown' || this.state === 'racing') {
      this.transport.send(connId, this.countdownMsg());
    }
  }

  private uniqueName(base: string): string {
    const names = new Set([...this.players.values()].map((p) => p.info.name));
    let name = base.trim().slice(0, 16);
    for (let n = 2; names.has(name); n++) name = `${base.trim().slice(0, 12)} (${n})`;
    return name;
  }

  private playerOf(connId: string): RacePlayer | undefined {
    const id = this.conns.get(connId);
    return id ? this.players.get(id) : undefined;
  }

  // ---------- host actions ----------

  updateSettings(changes: Partial<RoomSettings>): void {
    this.settings = { ...this.settings, ...changes };
    if (changes.rounds !== undefined) this.resetChampionship();
    this.broadcastRoom();
  }

  kick(playerId: string): void {
    const p = this.players.get(playerId);
    if (!p || p.info.isHost) return;
    if (p.connId) this.transport.send(p.connId, { t: 'kicked', reason: 'kicked' });
    this.drop(p, true);
  }

  canStart(): boolean {
    if (this.state === 'countdown' || this.state === 'racing') return false;
    const ready = [...this.players.values()].filter((p) => p.info.ready && p.info.connected && !this.isWatcher(p));
    return this.opts.solo ? ready.length >= 1 : ready.length >= 2;
  }

  /** Starts the countdown. Every client starts at the same host time `goAt`. */
  start(): boolean {
    if (!this.canStart()) return false;
    if (this.settings.rounds && this.round >= this.settings.rounds) this.resetChampionship();
    this.round++;
    this.text = this.opts.makeText(this.settings);
    this.goAt = this.now() + (this.opts.countdownMs ?? 3000);
    this.endsAt = undefined;
    this.nextPlaceNo = 1;
    for (const p of this.players.values()) {
      p.info.spectator = p.info.ready && p.info.connected && !this.isWatcherSetting(p) ? undefined : true;
      Object.assign(p, { i: 0, typed: 0, errors: 0, finishMs: null, place: null, history: [], gone: false });
    }
    this.state = 'countdown';
    this.broadcastRoom();
    this.transport.broadcast(this.countdownMsg());
    this.later(() => {
      if (this.state !== 'countdown') return;
      this.state = 'racing';
      this.broadcastRoom();
      this.tickTimer = setInterval(() => this.tick(), TICK_MS);
    }, this.goAt - this.now());
    return true;
  }

  /** The host presses End: unfinished players are DNF. */
  end(): void {
    if (this.state === 'racing' || this.state === 'countdown') this.finishRace();
  }

  get raceText(): string {
    return this.text;
  }

  get room(): RoomState {
    return this.roomState();
  }

  dispose(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
    for (const p of this.players.values()) if (p.goneTimer) clearTimeout(p.goneTimer);
  }

  // ---------- race ----------

  private isWatcherSetting(p: RacePlayer): boolean {
    return !!(this.settings.teacher && !this.settings.hostRaces && p.info.isHost);
  }

  private isWatcher(p: RacePlayer): boolean {
    return this.isWatcherSetting(p);
  }

  private racers(): RacePlayer[] {
    return [...this.players.values()].filter((p) => !p.info.spectator);
  }

  private progress(p: RacePlayer, i: number, typed: number, errors: number, ms?: number): void {
    if (this.state !== 'racing' || p.info.spectator || p.finishMs !== null) return;
    const at = this.now();
    // Host checks (ARCHITECTURE §5.4): never backwards, never past the end, at most 250 WPM over 3 s.
    if (i < p.i || i > this.text.length) return this.log(`ignored progress ${i} from ${p.info.name}`);
    const from = p.history.find((h) => h.at >= at - 3000) ?? { at: this.goAt, i: 0 };
    const maxChars = ((Math.max(at - from.at, 200) / 60000) * MAX_WPM * 5) + 3;
    if (i - from.i > maxChars && !p.info.isGhost) return this.log(`too fast: ${p.info.name}`);
    p.i = i;
    p.typed = Math.max(p.typed, typed);
    p.errors = Math.max(p.errors, errors);
    p.history.push({ at, i });
    p.history = p.history.filter((h) => h.at >= at - 3500);
    if (i === this.text.length) {
      const hostMs = at - this.goAt;
      p.finishMs = ms !== undefined ? Math.min(Math.max(ms, 1), hostMs + 500) : hostMs;
      p.place = this.nextPlaceNo++;
      if (p.place === 1) {
        this.endsAt = at + TIMEOUT_AFTER_FIRST_MS;
        this.later(() => this.state === 'racing' && this.finishRace(), TIMEOUT_AFTER_FIRST_MS);
      }
      this.tick();
      this.checkAllDone();
    }
  }

  private checkAllDone(): void {
    if (this.state !== 'racing') return;
    const left = this.racers().filter((p) => p.finishMs === null && !p.gone);
    if (left.length === 0) this.finishRace();
  }

  private stats(p: RacePlayer, at: number) {
    const ms = p.finishMs ?? Math.max(1, at - this.goAt);
    const wpm = ms > 0 ? Math.round(p.i / 5 / (ms / 60000)) : 0;
    const acc = p.typed ? Math.round(((p.typed - p.errors) / p.typed) * 100) : 100;
    return { wpm, acc: Math.max(0, acc), ms };
  }

  private tick(): void {
    if (this.state !== 'racing') return;
    const at = this.now();
    this.transport.broadcast({
      t: 'tick',
      at,
      endsAt: this.endsAt,
      players: this.racers().map((p) => {
        const s = this.stats(p, at);
        return {
          id: p.info.id,
          i: p.i,
          wpm: s.wpm,
          acc: s.acc,
          finished: p.finishMs !== null,
          place: p.place ?? undefined,
          kbd: p.info.kbd,
        };
      }),
    });
  }

  private finishRace(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    const at = this.now();
    this.tick();
    this.state = 'results';
    const rows = rankResults(
      this.racers().map((p) => {
        const s = this.stats(p, at);
        return {
          id: p.info.id,
          place: p.place ?? 0,
          wpm: s.wpm,
          acc: s.acc,
          timeMs: Math.round(s.ms),
          mistakes: p.errors,
          dnf: p.finishMs === null,
          progress: this.text.length ? p.i / this.text.length : 0,
        };
      }),
    );
    this.lastResults = rows;
    let standings: Standing[] | undefined;
    const final = !this.settings.rounds || this.round >= this.settings.rounds;
    if (this.settings.rounds) standings = this.addToStandings(rows);
    for (const p of this.players.values()) if (!p.info.isBot && !p.info.isGhost) p.info.ready = false;
    this.transport.broadcast({ t: 'results', rows, round: this.round, final, standings });
    this.broadcastRoom();
  }

  private addToStandings(rows: ResultRow[]): Standing[] {
    const prev = new Map([...this.standings.values()].map((s) => [s.id, s.rank]));
    for (const r of rows) {
      const s = this.standings.get(r.id) ?? { id: r.id, points: 0, totalWpm: 0, rank: 0 };
      s.points += r.dnf ? 0 : (POINTS[r.place - 1] ?? 0);
      s.totalWpm += r.wpm;
      this.standings.set(r.id, s);
    }
    const list = rankStandings([...this.standings.values()]);
    for (const s of list) s.prevRank = prev.get(s.id);
    return list;
  }

  private resetChampionship(): void {
    this.round = 0;
    this.standings.clear();
  }

  private finishFor(p: RacePlayer): void {
    if (p.finishMs === null && this.state === 'racing') p.gone = true;
  }

  private drop(p: RacePlayer, remove: boolean): void {
    if (p.goneTimer) clearTimeout(p.goneTimer);
    if (p.connId) this.conns.delete(p.connId);
    p.connId = null;
    p.info.connected = false;
    if (this.state === 'racing' || this.state === 'countdown') {
      this.finishFor(p);
      p.gone = true;
      this.checkAllDone();
    } else if (remove) {
      this.players.delete(p.info.id);
    }
    this.broadcastRoom();
  }

  // ---------- helpers ----------

  private countdownMsg(): HostMsg {
    return {
      t: 'countdown',
      goAt: this.goAt,
      text: this.text,
      trackId: this.settings.trackId,
      textType: this.settings.textType,
      length: this.settings.length,
      round: this.round,
    };
  }

  private roomState(): RoomState {
    return {
      settings: this.settings,
      players: [...this.players.values()].map((p) => ({ ...p.info })),
      state: this.state,
      round: this.round,
      standings: this.settings.rounds ? rankStandings([...this.standings.values()]) : undefined,
    };
  }

  private broadcastRoom(): void {
    this.transport.broadcast({ t: 'room', room: this.roomState() });
  }

  private later(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
    const id = setTimeout(fn, Math.max(0, ms));
    this.timers.push(id);
    return id;
  }

  private log(msg: string): void {
    this.opts.onLog?.(msg);
  }
}

/** Finishers by place; DNF players after them by progress, then accuracy (SPEC §8.4). */
export function rankResults(rows: ResultRow[]): ResultRow[] {
  const done = rows.filter((r) => !r.dnf).sort((a, b) => a.place - b.place);
  const dnf = rows.filter((r) => r.dnf).sort((a, b) => b.progress - a.progress || b.acc - a.acc);
  return [...done, ...dnf.map((r) => ({ ...r, place: 0 }))];
}

/** Points first, ties broken by total WPM across rounds (SPEC §8.6). */
export function rankStandings(list: Standing[]): Standing[] {
  const sorted = [...list].sort((a, b) => b.points - a.points || b.totalWpm - a.totalWpm);
  sorted.forEach((s, i) => (s.rank = i + 1));
  return sorted;
}
