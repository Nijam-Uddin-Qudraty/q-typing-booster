// Race → Join (SPEC §11.2). Three cases:
//  - the app: rooms found automatically, or an address typed by hand
//  - a browser on the host's own page (http://<ip>:7420): name + car, then the lobby
//  - the website: it can't reach the local network, so it opens the host's page
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { CARS, DEFAULT_LOOK, FREE_CARS, PAINTS, carDataUrl, findCar } from '../../../content/cars';
import { APP_VERSION } from '../../../config/version';
import {
  deviceClientId,
  fetchInfo,
  joinUrl,
  listRooms,
  parseAddress,
  servedByHost,
  stopDiscovery,
  wsUrl,
  type FoundRoom,
  type HostInfo,
} from '../../../engine/net/discovery';
import { WebSocketClientTransport } from '../../../engine/net/WebSocketClientTransport';
import { isTauri } from '../../../engine/platform';
import { multicastLock } from '../../../engine/platform/hotspot';
import { isMobileApp } from '../../../engine/platform/keyboard';
import { RaceClient } from '../../../engine/race/RaceClient';
import { PROTOCOL } from '../../../engine/race/protocol';
import { levelFromXp } from '../../../engine/progress/levels';
import { useProfile } from '../../../stores/app';
import { Button, Card, Page } from '../../../ui/kit';
import { ClientRoom } from './ClientRoom';
import { versionMessage } from './parts';

interface Joined {
  client: RaceClient;
  ws: WebSocketClientTransport;
}

export default function JoinRoom() {
  if (servedByHost()) return <BrowserJoin />;
  if (isTauri()) return <AppJoin />;
  return <WebsiteJoin />;
}

/** Checks the host, then connects. Returns an error message or the connection. */
async function connect(
  host: string,
  port: number,
  hello: { name: string; carId: string; paint: string; mk: number; device: 'desktop' | 'phone' | 'web' },
  t: (k: string, o?: Record<string, unknown>) => string,
): Promise<Joined | string> {
  let info: HostInfo;
  try {
    info = await fetchInfo(host, port);
  } catch {
    return t('lan.testFail');
  }
  if (info.protocol !== PROTOCOL) return versionMessage(t, info.appVersion, APP_VERSION);
  const ws = new WebSocketClientTransport(wsUrl(host, port));
  const client = new RaceClient(ws, { clientId: deviceClientId(), appVersion: APP_VERSION, ...hello });
  return { client, ws };
}

function useAddressTest() {
  const { t } = useTranslation();
  const [msg, setMsg] = useState('');
  const test = async (text: string) => {
    const a = parseAddress(text);
    if (!a) return setMsg(`✕ ${t('lan.badAddress')}`);
    setMsg(t('lan.connecting'));
    try {
      const info = await fetchInfo(a.host, a.port);
      setMsg(t('lan.testOk', { room: info.roomName, n: info.players }));
    } catch {
      setMsg(t('lan.testFail'));
    }
  };
  return { msg, test };
}

/** The app: a list of rooms found on the network (refreshes every 2 s). */
function AppJoin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useProfile();
  const [rooms, setRooms] = useState<FoundRoom[]>([]);
  const [waited, setWaited] = useState(false);
  const [address, setAddress] = useState('');
  const [showAddress, setShowAddress] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState<Joined | null>(null);
  const { msg, test } = useAddressTest();

  useEffect(() => {
    if (joined) return;
    let live = true;
    const poll = () =>
      listRooms()
        .then((r) => live && setRooms(r))
        .catch(() => {});
    void poll();
    const id = window.setInterval(poll, 2000);
    const waitId = window.setTimeout(() => setWaited(true), 5000);
    return () => {
      live = false;
      window.clearInterval(id);
      window.clearTimeout(waitId);
    };
  }, [joined]);
  useEffect(() => {
    // Android needs the multicast lock to hear mDNS while looking for rooms.
    void multicastLock(true);
    return () => {
      void stopDiscovery();
      void multicastLock(false);
    };
  }, []);

  if (profile === null) {
    return (
      <Page title={t('lan.joinTitle')} back="/">
        <Card className="space-y-3">
          <p>{t('lan.needProfile')}</p>
          <Button variant="primary" onClick={() => navigate('/')}>
            {t('lan.chooseProfile')}
          </Button>
        </Card>
      </Page>
    );
  }
  if (!profile) return null;

  if (joined) {
    return (
      <ClientRoom
        client={joined.client}
        ws={joined.ws}
        level={levelFromXp(profile.xp).level}
        onLeave={() => {
          joined.client.leave();
          joined.ws.close();
          setJoined(null);
        }}
      />
    );
  }

  const join = async (host: string, port: number) => {
    setBusy(true);
    setError('');
    const car = findCar(profile.equippedCarId ?? 'bimo');
    const look = profile.carPaint ?? DEFAULT_LOOK;
    const r = await connect(host, port, { name: profile.name.slice(0, 16), carId: car.id, paint: look.paint, mk: look.version, device: 'desktop' }, t);
    setBusy(false);
    if (typeof r === 'string') setError(r);
    else setJoined(r);
  };

  // Phones: scan the "Join game" QR code with the app (ARCHITECTURE §5.3).
  const scanQr = async () => {
    setError('');
    try {
      const bs = await import('@tauri-apps/plugin-barcode-scanner');
      let perm = await bs.checkPermissions();
      if (perm !== 'granted') perm = await bs.requestPermissions();
      if (perm !== 'granted') return setError(t('lan.cameraNeeded'));
      const r = await bs.scan({ windowed: false, formats: [bs.Format.QRCode] });
      const a = parseAddress(r.content);
      if (!a || r.content.startsWith('WIFI:')) return setError(t('lan.badQr'));
      void join(a.host, a.port);
    } catch {
      setError(t('lan.scanFailed'));
    }
  };

  return (
    <Page title={t('lan.joinTitle')} back="/race">
      {isMobileApp() && (
        <Button variant="primary" className="mb-4 w-full text-lg" onClick={() => void scanQr()}>
          📷 {t('lan.scanButton')}
        </Button>
      )}
      <Card className="space-y-3">
        <h2 className="text-lg font-bold">{t('lan.roomsFound')}</h2>
        {rooms.length === 0 && <p className="text-muted">🔎 {t('lan.searching')}</p>}
        <ul className="space-y-2" data-testid="room-list">
          {rooms.map((r) => (
            <li key={`${r.ip}:${r.port}`} className="flex flex-wrap items-center gap-3 rounded-xl bg-surface2 px-3 py-2">
              <span className="flex-1">
                <span className="block font-semibold">{r.room || r.ip}</span>
                <span className="text-sm text-muted">
                  {t('lan.hostedBy', { name: r.host })} · {t('lan.playersCount', { n: r.players, max: r.max })}
                </span>
              </span>
              {r.proto !== PROTOCOL ? (
                <span className="text-sm">⚠ {t('lan.errors.VERSION_MISMATCH')}</span>
              ) : (
                <Button variant="primary" disabled={busy} onClick={() => void join(r.ip, r.port)}>
                  {t('lan.join')}
                </Button>
              )}
            </li>
          ))}
        </ul>
        {waited && rooms.length === 0 && (
          <p>
            {t('lan.notSeeing')}{' '}
            <Button variant="ghost" onClick={() => navigate('/race/help')}>
              {t('lan.connectionHelp')} →
            </Button>
          </p>
        )}
        {error && (
          <p className="rounded-xl border border-error bg-error/15 p-3" role="alert">
            ✕ {error}
          </p>
        )}
      </Card>
      <Card className="mt-4 space-y-3">
        {!showAddress ? (
          <Button onClick={() => setShowAddress(true)}>⌨ {t('lan.enterAddress')}</Button>
        ) : (
          <>
            <label className="block">
              <span className="mb-1 block font-semibold">{t('lan.enterAddress')}</span>
              <input
                className="w-full rounded-xl border border-border bg-surface2 px-3 py-2 font-mono"
                value={address}
                autoFocus
                placeholder={t('lan.addressPlaceholder')}
                onChange={(e) => setAddress(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void test(address)}>{t('lan.testConnection')}</Button>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => {
                  const a = parseAddress(address);
                  if (!a) setError(t('lan.badAddress'));
                  else void join(a.host, a.port);
                }}
              >
                {t('lan.join')}
              </Button>
            </div>
            {msg && <p role="status">{msg}</p>}
          </>
        )}
      </Card>
    </Page>
  );
}

/** A browser on the host's page: choose a name and car, then join. */
function BrowserJoin() {
  const { t } = useTranslation();
  const profile = useProfile();
  const [info, setInfo] = useState<HostInfo | null>(null);
  const [infoError, setInfoError] = useState('');
  const [name, setName] = useState(() => localStorage.getItem('qtb.guestName') ?? '');
  const [carId, setCarId] = useState('');
  const [paint, setPaint] = useState(PAINTS[0]!);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState<Joined | null>(null);
  const filled = useRef(false);
  const host = window.location.hostname;
  const port = Number(window.location.port);

  useEffect(() => {
    fetchInfo(host, port)
      .then(setInfo)
      .catch(() => setInfoError(t('lan.testFail')));
  }, [host, port, t]);

  // Use this browser's player profile if it has one.
  useEffect(() => {
    if (filled.current || !profile) return;
    filled.current = true;
    if (!name) setName(profile.name.slice(0, 16));
    setCarId(profile.equippedCarId ?? '');
    if (profile.carPaint) setPaint(profile.carPaint.paint);
  }, [profile, name]);

  const carChoices = CARS.filter((c) => FREE_CARS.includes(c.id) || c.id === profile?.equippedCarId);
  const chosen = carId || carChoices[0]!.id;

  if (joined) {
    return (
      <ClientRoom
        client={joined.client}
        ws={joined.ws}
        level={profile ? levelFromXp(profile.xp).level : 1}
        onLeave={() => {
          joined.client.leave();
          joined.ws.close();
          setJoined(null);
        }}
      />
    );
  }

  const join = async () => {
    const n = name.trim();
    if (!n) return setError(t('lan.nameNeeded'));
    localStorage.setItem('qtb.guestName', n);
    setBusy(true);
    setError('');
    const mk = profile?.carPaint?.version ?? 1;
    const r = await connect(host, port, { name: n.slice(0, 16), carId: chosen, paint, mk, device: 'web' }, t);
    setBusy(false);
    if (typeof r === 'string') setError(r);
    else setJoined(r);
  };

  return (
    <Page title={t('lan.joinTitle')}>
      <Card className="space-y-4" data-testid="browser-join">
        {info ? (
          <p className="text-lg">
            🏁 {t('lan.roomLabel', { name: info.roomName })} · {t('lan.hostedBy', { name: info.hostName })} · {t('lan.playersCount', { n: info.players, max: info.maxPlayers })}
          </p>
        ) : (
          <p className="text-muted">{infoError || t('lan.connecting')}</p>
        )}
        {info && info.protocol !== PROTOCOL && <p role="alert">⚠ {versionMessage(t, info.appVersion, APP_VERSION)}</p>}
        <label className="block">
          <span className="mb-1 block font-semibold">{t('lan.yourName')}</span>
          <input className="w-full rounded-xl border border-border bg-surface2 px-3 py-2" maxLength={16} value={name} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
        <div>
          <p className="mb-1 font-semibold">{t('lan.chooseCar')}</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('lan.chooseCar')}>
            {carChoices.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={chosen === c.id}
                aria-label={c.name}
                onClick={() => setCarId(c.id)}
                className={`rounded-xl border-2 bg-surface2 p-1 ${chosen === c.id ? 'border-accent' : 'border-transparent'}`}
              >
                <img src={carDataUrl(c, { ...DEFAULT_LOOK, paint })} alt="" className="h-16 w-10 object-contain" />
                {chosen === c.id && <span className="block text-xs">✓</span>}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1 font-semibold">{t('lan.color')}</p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('lan.color')}>
            {PAINTS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={paint === p}
                aria-label={p}
                onClick={() => setPaint(p)}
                className={`h-9 w-9 rounded-full border-2 ${paint === p ? 'border-text' : 'border-transparent'}`}
                style={{ background: p }}
              >
                {paint === p ? '✓' : ''}
              </button>
            ))}
          </div>
        </div>
        {error && (
          <p className="rounded-xl border border-error bg-error/15 p-3" role="alert">
            ✕ {error}
          </p>
        )}
        <Button variant="primary" className="px-8 text-lg" disabled={busy || !info} onClick={() => void join()} data-testid="browser-join-btn">
          {busy ? t('lan.connecting') : t('lan.joinRoom')}
        </Button>
      </Card>
    </Page>
  );
}

/** The website (GitHub Pages): open the host's own page. */
function WebsiteJoin() {
  const { t } = useTranslation();
  const profile = useProfile();
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const go = () => {
    const a = parseAddress(address);
    if (!a) return setError(t('lan.badAddress'));
    window.location.href = joinUrl(a.host, a.port);
  };
  return (
    <Page title={t('lan.joinTitle')} back={profile ? '/race' : '/'}>
      <Card className="space-y-3" data-testid="website-join">
        <p className="text-lg">{t('lan.websiteJoin')}</p>
        <p className="text-sm text-muted">{t('lan.websiteWhy')}</p>
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            go();
          }}
        >
          <input
            className="min-w-0 flex-1 rounded-xl border border-border bg-surface2 px-3 py-2 font-mono"
            value={address}
            placeholder={t('lan.addressPlaceholder')}
            aria-label={t('lan.address')}
            onChange={(e) => setAddress(e.target.value)}
          />
          <Button type="submit" variant="primary">
            {t('lan.go')}
          </Button>
        </form>
        {error && <p role="alert">✕ {error}</p>}
      </Card>
    </Page>
  );
}
