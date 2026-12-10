// A LAN room (ARCHITECTURE §5.1): RoomHost runs here, the Rust server relays the sockets.
// The host's own player connects in memory, everyone else through `net://` events.
import type { ClientTransport } from '../race/RaceClient';
import { PROTOCOL, type HostMsg, type RoomSettings } from '../race/protocol';
import { RoomHost, type HostTransport } from '../race/RoomHost';
import { detectPlatform } from '../platform/keyboard';
import { tauriBridge, type Bridge } from './bridge';

export interface LocalAddr {
  name: string;
  ip: string;
  kind: 'hotspot' | 'ethernet' | 'wifi' | 'other';
}

export interface RoomInfo {
  roomName: string;
  hostName: string;
  players: number;
  maxPlayers: number;
  state: string;
  appVersion: string;
}

interface LocalConn {
  onMsg?: (m: unknown) => void;
  onClose?: () => void;
}

export class LanHost {
  readonly host: RoomHost;
  port = 0;
  addresses: LocalAddr[] = [];
  private readonly bridge: Bridge;
  private local = new Map<string, LocalConn>();
  private unlisten: (() => void)[] = [];
  private n = 0;
  private lastInfo = '';
  private open = false;

  /** iPhones/iPads announce the room with Bonjour in the Swift plugin (ARCHITECTURE §5.3). */
  private readonly bonjour: boolean;

  constructor(o: {
    settings: RoomSettings;
    makeText: (s: RoomSettings) => string;
    bridge?: Bridge;
    onLog?: (m: string) => void;
    bonjour?: boolean;
  }) {
    this.bridge = o.bridge ?? tauriBridge;
    this.bonjour = o.bonjour ?? detectPlatform() === 'ios';
    const transport: HostTransport = {
      send: (connId, msg) => this.sendTo(connId, msg),
      broadcast: (msg) => {
        for (const id of this.local.keys()) this.sendTo(id, msg);
        if (this.open) void this.bridge.invoke('net_broadcast', { text: JSON.stringify(msg) }).catch(() => {});
      },
    };
    this.host = new RoomHost(transport, { settings: o.settings, makeText: o.makeText, onLog: o.onLog });
  }

  private sendTo(connId: string, msg: HostMsg): void {
    const l = this.local.get(connId);
    if (l) {
      queueMicrotask(() => l.onMsg?.(structuredClone(msg)));
      return;
    }
    if (this.open) void this.bridge.invoke('net_send', { connId, text: JSON.stringify(msg) }).catch(() => {});
  }

  /** The host's own player. Connect it before `start()`, so it becomes the room's host. */
  connectLocal(): ClientTransport {
    const connId = `local${++this.n}`;
    const entry: LocalConn = {};
    this.local.set(connId, entry);
    this.host.onConnect(connId);
    return {
      send: (msg) => queueMicrotask(() => this.host.onMessage(connId, structuredClone(msg))),
      onMessage: (cb) => {
        entry.onMsg = cb;
      },
      onClose: (cb) => {
        entry.onClose = cb;
      },
      close: () => {
        this.local.delete(connId);
        this.host.onDisconnect(connId);
      },
    };
  }

  /** Opens the server and starts announcing the room. Throws "PORT_BUSY" when no port is free. */
  async start(info: RoomInfo): Promise<void> {
    this.unlisten.push(
      await this.bridge.listen<{ connId: string }>('net://open', (p) => this.host.onConnect(p.connId)),
      await this.bridge.listen<{ connId: string; text: string }>('net://msg', (p) => {
        let msg: unknown = null;
        try {
          msg = JSON.parse(p.text);
        } catch {
          msg = null;
        }
        this.host.onMessage(p.connId, msg);
      }),
      await this.bridge.listen<{ connId: string }>('net://close', (p) => this.host.onDisconnect(p.connId)),
    );
    const r = await this.bridge.invoke<{ port: number; addresses: LocalAddr[] }>('net_start', { info });
    this.port = r.port;
    this.addresses = r.addresses;
    this.lastInfo = JSON.stringify(info);
    this.open = true;
    this.publish(info);
  }

  private publish(info: RoomInfo): void {
    if (!this.bonjour) return;
    const txt = { room: info.roomName, host: info.hostName, players: String(info.players), max: String(info.maxPlayers), proto: String(PROTOCOL) };
    void this.bridge.invoke('plugin:hotspot|publish', { name: info.roomName || info.hostName, port: this.port, txt }).catch(() => {});
  }

  /** Keeps /api/info, mDNS and the beacon up to date (player count, state). */
  updateInfo(info: RoomInfo): void {
    const s = JSON.stringify(info);
    if (!this.open || s === this.lastInfo) return;
    this.lastInfo = s;
    void this.bridge.invoke('net_update_info', { info }).catch(() => {});
    this.publish(info);
  }

  async refreshAddresses(): Promise<LocalAddr[]> {
    this.addresses = await this.bridge.invoke<LocalAddr[]>('net_addresses');
    return this.addresses;
  }

  async close(): Promise<void> {
    if (this.open) {
      await this.bridge
        .invoke('net_broadcast', { text: JSON.stringify({ t: 'error', code: 'HOST_LEFT', message: 'The host closed the room' }) })
        .catch(() => {});
    }
    if (this.bonjour) void this.bridge.invoke('plugin:hotspot|unpublish').catch(() => {});
    this.open = false;
    this.host.dispose();
    this.unlisten.forEach((u) => u());
    this.unlisten = [];
    for (const l of this.local.values()) l.onClose?.();
    this.local.clear();
    await this.bridge.invoke('net_stop').catch(() => {});
  }
}

/** This device's addresses, best first (ARCHITECTURE §5.2). */
export function localAddresses(bridge: Bridge = tauriBridge): Promise<LocalAddr[]> {
  return bridge.invoke<LocalAddr[]>('net_addresses');
}
