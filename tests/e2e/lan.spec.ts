import { expect, test, type WebSocketRoute } from '@playwright/test';
import { RoomHost } from '../../src/engine/race/RoomHost';

const SETTINGS = { roomName: 'Class 5', maxPlayers: 8, textType: 'words', length: 'short', trackId: 'neon', rounds: 0 } as const;
const hello = (clientId: string, name: string, device = 'web') => ({
  t: 'hello',
  protocol: 1,
  appVersion: '0.4.0',
  clientId,
  name,
  carId: 'bimo',
  paint: '#e53935',
  version: 1,
  device,
});

test('a browser opens the host page, joins, races and sees the results', async ({ page }) => {
  test.setTimeout(120_000);
  // The real game rules run here, in place of the host app's WebView.
  const sockets = new Map<string, WebSocketRoute>();
  const host = new RoomHost(
    {
      send: (id, msg) => sockets.get(id)?.send(JSON.stringify(msg)),
      broadcast: (msg) => {
        for (const ws of sockets.values()) ws.send(JSON.stringify(msg));
      },
    },
    { settings: { ...SETTINGS }, makeText: () => 'the cat sat on a mat' },
  );
  host.onConnect('host');
  host.onMessage('host', hello('teacher', 'Host', 'desktop'));
  host.onMessage('host', { t: 'ready', ready: true });

  await page.route('**/api/info', (r) =>
    r.fulfill({ json: { app: 'qtb', protocol: 1, appVersion: '0.4.0', roomName: 'Class 5', hostName: 'Host', players: 1, maxPlayers: 8, state: 'lobby' } }),
  );
  let n = 0;
  await page.routeWebSocket(/\/ws$/, (ws) => {
    const id = `c${++n}`;
    sockets.set(id, ws);
    host.onConnect(id);
    ws.onMessage((m) => host.onMessage(id, JSON.parse(String(m))));
    ws.onClose(() => {
      sockets.delete(id);
      host.onDisconnect(id);
    });
  });

  // The QR code link opens the join page straight away.
  await page.goto('http://localhost:7420/?join=1');
  await expect(page.getByTestId('browser-join')).toBeVisible();
  await expect(page.getByText('Room: Class 5')).toBeVisible();
  await page.getByRole('textbox').fill('Mina');
  await page.getByTestId('browser-join-btn').click();

  await expect(page.getByTestId('client-lobby')).toBeVisible();
  await expect(page.getByTestId('player-list')).toContainText('Host');
  await expect(page.getByTestId('player-list')).toContainText('Mina');
  await page.getByTestId('lan-ready').click();
  await expect.poll(() => host.canStart()).toBe(true);
  expect(host.start()).toBe(true);

  const box = page.getByTestId('race-text');
  await expect(box).toBeVisible();
  await page.waitForTimeout(3300);
  const text = (await box.getAttribute('data-text')) ?? '';
  await page.keyboard.type(text, { delay: 50 });
  await expect(box).toHaveAttribute('data-index', String(text.length));
  await page.waitForTimeout(500);
  host.end();

  const results = page.getByTestId('race-results');
  await expect(results).toBeVisible({ timeout: 15_000 });
  await expect(results).toContainText('YOU');
  await expect(results).toContainText('Host');
  await page.getByTestId('race-again').click();
  await expect(page.getByTestId('race-again')).toContainText('waiting for the host');
  host.dispose();
});

test('a teacher hosts a room, students join, race, and the dashboard shows them', async ({ page }) => {
  test.setTimeout(120_000);
  // A stand-in for the Tauri IPC and the Rust server.
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const callbacks = new Map<number, (x: unknown) => void>();
    const listeners = new Map<string, number[]>();
    const sent: { text: string }[] = [];
    let next = 1;
    w.__qtbSent = sent;
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
    w.__TAURI_INTERNALS__ = {
      transformCallback: (cb: (x: unknown) => void) => {
        const id = next++;
        callbacks.set(id, cb);
        return id;
      },
      unregisterCallback: (id: number) => callbacks.delete(id),
      invoke: async (cmd: string, args: Record<string, unknown>) => {
        const addresses = [{ name: 'Wi-Fi', ip: '192.168.1.25', kind: 'wifi' }];
        if (cmd === 'plugin:event|listen') {
          const ids = listeners.get(String(args.event)) ?? [];
          ids.push(Number(args.handler));
          listeners.set(String(args.event), ids);
          return Number(args.handler);
        }
        if (cmd === 'net_addresses') return addresses;
        if (cmd === 'net_start') return { port: 7420, addresses };
        if (cmd === 'net_send' || cmd === 'net_broadcast') sent.push(args as { text: string });
        return null;
      },
      metadata: { currentWindow: { label: 'main' }, currentWebview: { windowLabel: 'main', label: 'main' } },
    };
    w.__qtbEmit = (event: string, payload: unknown) => {
      for (const id of listeners.get(event) ?? []) callbacks.get(id)?.({ event, id: 0, payload });
    };
  });
  const emit = (event: string, payload: unknown) => page.evaluate(([e, p]) => (window as unknown as { __qtbEmit: (a: unknown, b: unknown) => void }).__qtbEmit(e, p), [event, payload] as const);
  const say = (connId: string, msg: unknown) => emit('net://msg', { connId, text: JSON.stringify(msg) });

  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill('Teacher');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Teacher!' })).toBeVisible();

  await page.goto('/#/race/host');
  await expect(page.getByTestId('host-guide')).toBeVisible();
  for (let k = 0; k < 2; k++) await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.getByRole('radio', { name: /Teacher room/ }).click();
  await page.getByTestId('open-room').click();

  await expect(page.getByTestId('room-address')).toHaveText('http://192.168.1.25:7420');
  await expect(page.getByText('No students yet')).toBeVisible();
  for (const [c, name] of [
    ['c1', 'Mina'],
    ['c2', 'Rafi'],
  ] as const) {
    await emit('net://open', { connId: c });
    await say(c, hello(c, name));
  }
  const table = page.getByTestId('teacher-table');
  await expect(table).toContainText('Mina');
  await expect(table).toContainText('Rafi');
  await expect(page.getByTestId('lan-start')).toBeDisabled();
  await say('c1', { t: 'ready', ready: true });
  await say('c2', { t: 'ready', ready: true });
  await expect(page.getByTestId('lan-start')).toBeEnabled();
  await page.getByTestId('lan-start').click();

  // The countdown went out to the students.
  const countdown = await page.waitForFunction(() => {
    const sent = (window as unknown as { __qtbSent: { text: string }[] }).__qtbSent;
    return sent.map((s) => JSON.parse(s.text)).find((m) => m.t === 'countdown') ?? null;
  });
  const { text } = (await countdown.jsonValue()) as { text: string };
  await page.waitForTimeout(3300);
  // Students type at about 200 WPM (the host ignores anything faster than 250 WPM).
  for (let i = 20; i < text.length; i += 20) {
    await say('c1', { t: 'progress', i, typed: i, errors: 0 });
    await say('c2', { t: 'progress', i: i - 10, typed: i - 10, errors: 0 });
    await page.waitForTimeout(1200);
  }
  await expect(table).toContainText('Typing');
  await say('c1', { t: 'finish', ms: 9000, typed: text.length, errors: 1 });
  await page.waitForTimeout(1200);
  await say('c2', { t: 'finish', ms: 12000, typed: text.length, errors: 0 });
  await expect(page.getByText('Races so far: 1')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('save-csv')).toBeEnabled();
  await expect(page.getByText('Last race')).toBeVisible();
});
