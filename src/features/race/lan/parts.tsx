// Pieces shared by the host lobby, the player lobby and the teacher dashboard.
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import { LENGTHS, TEXT_TYPES, TRACKS, type PlayerInfo, type RoomSettings, type RoomState } from '../../../engine/race/protocol';
import type { LocalAddr } from '../../../engine/net/LanHost';
import { joinUrl } from '../../../engine/net/discovery';
import { wifiQrText, type HotspotInfo } from '../../../engine/platform/hotspot';
import { Button, Card, Segmented, Toggle } from '../../../ui/kit';

const DEVICE_ICON = { desktop: '💻', phone: '📱', web: '🌐' } as const;

/** The big QR code and address players use to join (SPEC §11.1). */
function useQr(text: string): string {
  const [qr, setQr] = useState('');
  useEffect(() => {
    if (!text) return;
    let live = true;
    void QRCode.toDataURL(text, { margin: 1, width: 240, errorCorrectionLevel: 'M' }).then((url) => {
      if (live) setQr(url);
    });
    return () => {
      live = false;
    };
  }, [text]);
  return qr;
}

export function JoinInfo({ addresses, port, wifi }: { addresses: LocalAddr[]; port: number; wifi?: HotspotInfo | null }) {
  const { t } = useTranslation();
  const [ip, setIp] = useState(addresses[0]?.ip ?? '');
  const qr = useQr(ip ? joinUrl(ip, port) : '');
  const wifiQr = useQr(wifi ? wifiQrText(wifi.ssid, wifi.password) : '');
  const address = `http://${ip}:${port}`;
  return (
    <Card className="space-y-3 text-center" data-testid="join-info">
      <h2 className="text-lg font-bold">{t('lan.joinInfo')}</h2>
      {wifi && (
        <div className="space-y-1 border-b border-border pb-3" data-testid="wifi-qr">
          <p className="font-semibold">1. {t('lan.hotspot.joinWifi')}</p>
          {wifiQr && <img src={wifiQr} alt={t('lan.hotspot.joinWifi')} className="mx-auto h-40 w-40 rounded-xl bg-white p-2" />}
          <p className="text-sm">
            {t('lan.hotspot.network')}: <b className="font-mono">{wifi.ssid}</b>
          </p>
          <p className="text-sm">
            {t('lan.hotspot.password')}: <b className="font-mono">{wifi.password}</b>
          </p>
          <p className="pt-2 font-semibold">2. {t('lan.hotspot.joinGame')}</p>
        </div>
      )}
      {qr && <img src={qr} alt={t('lan.scanQr')} className="mx-auto h-48 w-48 rounded-xl bg-white p-2" />}
      <p className="text-sm text-muted">{t('lan.scanQr')}</p>
      <p className="font-mono text-xl font-bold break-all xl:text-2xl" data-testid="room-address">
        {address}
      </p>
      {addresses.length > 1 && (
        <label className="block text-sm">
          {t('lan.otherAddresses')}{' '}
          <select className="rounded-lg border border-border bg-surface2 px-2 py-1" value={ip} onChange={(e) => setIp(e.target.value)}>
            {addresses.map((a) => (
              <option key={a.ip} value={a.ip}>
                {a.ip} ({a.name})
              </option>
            ))}
          </select>
        </label>
      )}
      <p className="text-sm">📡 {t('lan.appsSeeRoom')}</p>
    </Card>
  );
}

export function CarDot({ paint }: { paint: string }) {
  return <span aria-hidden className="inline-block h-4 w-6 shrink-0 rounded-md border border-black/30" style={{ background: paint }} />;
}

/** Who is in the room, with ready ✓ / waiting ⏳ shown as text and icon, not colour alone. */
export function PlayerList({
  room,
  meId,
  onKick,
}: {
  room: RoomState;
  meId?: string;
  onKick?: (p: PlayerInfo) => void;
}) {
  const { t } = useTranslation();
  const people = room.players.filter((p) => !p.isBot && !p.isGhost);
  return (
    <div>
      <h2 className="mb-2 text-lg font-bold">{t('lan.players', { n: people.length, max: room.settings.maxPlayers })}</h2>
      <ul className="space-y-1" data-testid="player-list">
        {people.map((p) => (
          <li key={p.id} className={`flex items-center gap-2 rounded-xl bg-surface2 px-3 py-2 ${p.connected ? '' : 'opacity-60'}`}>
            <CarDot paint={p.paint} />
            <span className="flex-1 truncate font-semibold">
              {p.name}
              {p.id === meId && <span className="ml-1 text-muted">({t('race.you')})</span>}
            </span>
            <span title={t(`lan.device.${p.device}`)} aria-label={t(`lan.device.${p.device}`)}>
              {DEVICE_ICON[p.device]}
            </span>
            {p.isHost ? (
              <span className="rounded-lg bg-accent/20 px-2 text-sm">{room.settings.teacher ? t('lan.teacher') : t('lan.host')}</span>
            ) : null}
            {!p.connected ? (
              <span className="text-sm">⚠ {t('lan.disconnected')}</span>
            ) : p.spectator && room.state !== 'lobby' && room.state !== 'results' ? (
              <span className="text-sm">👀</span>
            ) : !(room.settings.teacher && p.isHost && !room.settings.hostRaces) ? (
              <span className="text-sm">{p.ready ? `✓ ${t('lan.ready')}` : `⏳ ${t('lan.notReady')}`}</span>
            ) : null}
            {onKick && !p.isHost && (
              <Button variant="ghost" className="min-h-8 px-2 py-0" aria-label={t('lan.kick', { name: p.name })} title={t('lan.kick', { name: p.name })} onClick={() => onKick(p)}>
                ✕
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Race settings the host can change in the lobby. */
export function RoomSettingsForm({
  settings,
  onChange,
  disabled,
}: {
  settings: RoomSettings;
  onChange: (c: Partial<RoomSettings>) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [custom, setCustom] = useState(settings.customText ?? '');
  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="mb-2 text-lg font-bold">{t('lan.roomSettings')}</legend>
      <div>
        <p className="mb-1 text-sm font-semibold">{t('race.textType')}</p>
        <Segmented label={t('race.textType')} value={settings.textType} onChange={(v) => onChange({ textType: v })} options={TEXT_TYPES.map((v) => ({ value: v, label: t(`race.types.${v}`) }))} />
      </div>
      {settings.textType === 'custom' && (
        <textarea
          className="h-20 w-full rounded-xl border border-border bg-surface2 p-2"
          maxLength={600}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          onBlur={() => onChange({ customText: custom })}
          placeholder={t('practice.customPlaceholder')}
          aria-label={t('race.types.custom')}
        />
      )}
      <div className="flex flex-wrap gap-4">
        <div>
          <p className="mb-1 text-sm font-semibold">{t('race.length')}</p>
          <Segmented label={t('race.length')} value={settings.length} onChange={(v) => onChange({ length: v })} options={LENGTHS.map((v) => ({ value: v, label: t(`race.lengths.${v}`) }))} />
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold">{t('race.trackLabel')}</p>
          <Segmented label={t('race.trackLabel')} value={settings.trackId} onChange={(v) => onChange({ trackId: v })} options={TRACKS.map((v) => ({ value: v, label: t(`race.tracks.${v}`) }))} />
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold">{t('race.championship')}</p>
          <Segmented
            label={t('race.championship')}
            value={String(settings.rounds) as '0' | '3' | '5' | '7'}
            onChange={(v) => onChange({ rounds: Number(v) as RoomSettings['rounds'] })}
            options={(['0', '3', '5', '7'] as const).map((v) => ({ value: v, label: v === '0' ? t('race.off') : t('race.rounds', { n: v }) }))}
          />
        </div>
      </div>
      <Toggle checked={!!settings.locked} onChange={(v) => onChange({ locked: v })} label={`🔒 ${t('lan.lock')}`} />
      {settings.teacher && <Toggle checked={!!settings.testMode} onChange={(v) => onChange({ testMode: v })} label={`📝 ${t('lan.testMode')}`} />}
    </fieldset>
  );
}

/** A short summary of the room settings for players. */
export function SettingsSummary({ settings }: { settings: RoomSettings }) {
  const { t } = useTranslation();
  return (
    <p className="text-sm text-muted">
      {t(`race.types.${settings.textType}`)} · {t(`race.lengths.${settings.length}`)} · {t(`race.tracks.${settings.trackId}`)}
      {settings.rounds ? ` · ${t('race.rounds', { n: settings.rounds })}` : ''}
      {settings.locked ? ` · 🔒` : ''}
    </p>
  );
}

/** Keeps the screen on while hosting (SPEC §11.1). */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let live = true;
    const request = () => {
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (live) lock = l;
          else void l.release();
        })
        .catch(() => {});
    };
    request();
    const onVisible = () => {
      if (document.visibilityState === 'visible') request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}

/** The version message when a room uses another protocol (SPEC §11.2). */
export function versionMessage(t: (k: string, o?: Record<string, unknown>) => string, host: string, you: string): string {
  const newer = host.localeCompare(you, undefined, { numeric: true }) > 0;
  return t(newer ? 'lan.versionNewer' : 'lan.versionOlder', { host, you });
}
