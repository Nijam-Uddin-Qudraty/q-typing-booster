// A player's connection to a LAN host (ARCHITECTURE §5.4). If the network drops, it keeps
// trying for 30 s and sends `hello` again with the same clientId, so the player keeps their slot.
import type { ClientTransport } from '../race/RaceClient';
import type { ClientMsg } from '../race/protocol';

export type WsStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

const FATAL_ERRORS = new Set(['VERSION_MISMATCH', 'ROOM_FULL', 'ROOM_LOCKED', 'HOST_LEFT']);

interface Options {
  /** How long to keep trying after the connection drops. */
  reconnectMs?: number;
  /** How long to keep trying when the first connection fails. */
  firstConnectMs?: number;
  retryEveryMs?: number;
  WebSocketImpl?: typeof WebSocket;
}

export class WebSocketClientTransport implements ClientTransport {
  status: WsStatus = 'connecting';
  private ws: WebSocket | null = null;
  private hello: ClientMsg | null = null;
  private queue: ClientMsg[] = [];
  private msgCb: ((m: unknown) => void) | null = null;
  private closeCb: (() => void) | null = null;
  private statusCbs = new Set<(s: WsStatus) => void>();
  private everOpened = false;
  private giveUpAt = 0;
  private stopped = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly opts: Required<Omit<Options, 'WebSocketImpl'>> & { WebSocketImpl?: typeof WebSocket };

  constructor(
    readonly url: string,
    opts: Options = {},
  ) {
    this.opts = { reconnectMs: 30_000, firstConnectMs: 5_000, retryEveryMs: 1_000, ...opts };
    this.connect();
  }

  private connect(): void {
    const Impl = this.opts.WebSocketImpl ?? WebSocket;
    const ws = new Impl(this.url);
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.everOpened = true;
      this.giveUpAt = 0;
      this.setStatus('open');
      if (this.hello) ws.send(JSON.stringify(this.hello));
      for (const m of this.queue.splice(0)) ws.send(JSON.stringify(m));
    };
    ws.onmessage = (e: MessageEvent) => {
      if (this.ws !== ws || typeof e.data !== 'string') return;
      let msg: unknown;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      const m = msg as { t?: string; code?: string };
      // Kicked or refused: do not reconnect.
      if (m.t === 'kicked' || (m.t === 'error' && m.code && FATAL_ERRORS.has(m.code))) this.stopped = true;
      this.msgCb?.(msg);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.stopped) return this.finish();
      const now = Date.now();
      if (!this.giveUpAt) this.giveUpAt = now + (this.everOpened ? this.opts.reconnectMs : this.opts.firstConnectMs);
      if (now >= this.giveUpAt) return this.finish();
      if (this.everOpened) this.setStatus('reconnecting');
      this.retryTimer = setTimeout(() => this.connect(), this.opts.retryEveryMs);
    };
    ws.onerror = () => {
      /* onclose follows */
    };
  }

  private finish(): void {
    if (this.status === 'closed') return;
    this.setStatus('closed');
    this.closeCb?.();
  }

  private setStatus(s: WsStatus): void {
    this.status = s;
    for (const cb of this.statusCbs) cb(s);
  }

  send(msg: ClientMsg): void {
    if (msg.t === 'hello') this.hello = msg;
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(msg));
      return;
    }
    if (msg.t === 'hello' || msg.t === 'ping') return;
    // While reconnecting, keep only the newest progress message.
    if (msg.t === 'progress') this.queue = this.queue.filter((q) => q.t !== 'progress');
    this.queue.push(msg);
    if (this.queue.length > 100) this.queue.shift();
  }

  onMessage(cb: (m: unknown) => void): void {
    this.msgCb = cb;
  }

  onClose(cb: () => void): void {
    this.closeCb = cb;
  }

  onStatus(cb: (s: WsStatus) => void): () => void {
    this.statusCbs.add(cb);
    return () => this.statusCbs.delete(cb);
  }

  close(): void {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    this.finish();
  }
}
