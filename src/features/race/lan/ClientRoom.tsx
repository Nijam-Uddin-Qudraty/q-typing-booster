// A player's view of a LAN room: lobby, then the race (SPEC §11.2, §8.4).
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WebSocketClientTransport, WsStatus } from '../../../engine/net/WebSocketClientTransport';
import type { RaceClient } from '../../../engine/race/RaceClient';
import { Button, Card, Page } from '../../../ui/kit';
import { RaceSession, useClientState } from '../RaceSession';
import { PlayerList, SettingsSummary } from './parts';

export function ClientRoom({ client, ws, level, onLeave }: { client: RaceClient; ws: WebSocketClientTransport; level: number; onLeave: () => void }) {
  const { t } = useTranslation();
  const state = useClientState(client);
  const [status, setStatus] = useState<WsStatus>(ws.status);
  useEffect(() => ws.onStatus(setStatus), [ws]);

  const problem = state.kicked ? t('lan.kicked') : state.error && state.error !== 'BAD_MESSAGE' ? t(`lan.errors.${state.error}`) : state.closed ? t('lan.closed') : '';
  if (problem) {
    return (
      <Page title={t('lan.joinTitle')}>
        <Card className="space-y-3" role="alert" data-testid="lan-problem">
          <p className="text-lg">⚠ {problem}</p>
          <Button variant="primary" onClick={onLeave}>
            {t('common.back')}
          </Button>
        </Card>
      </Page>
    );
  }

  const room = state.room;
  const banner =
    status === 'reconnecting' ? (
      <p className="fixed inset-x-0 top-2 z-50 mx-auto w-fit rounded-xl bg-black/80 px-4 py-2 font-semibold text-white" role="status">
        📶 {t('lan.reconnecting')}
      </p>
    ) : null;

  if (!room) {
    return (
      <Page title={t('lan.joinTitle')}>
        {banner}
        <p className="text-center text-muted">{t('lan.connecting')}</p>
      </Page>
    );
  }

  if (state.race && room.state !== 'lobby') {
    return (
      <div className="h-dvh">
        {banner}
        <RaceSession client={client} roomType={room.settings.teacher ? 'teacher' : 'lan'} level={level} canControl={false} onRaceAgain={() => client.ready(true)} onLeave={onLeave} />
      </div>
    );
  }

  const me = room.players.find((p) => p.id === state.playerId);
  return (
    <Page title={room.settings.roomName} wide>
      {banner}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-4 lg:col-span-2" data-testid="client-lobby">
          <SettingsSummary settings={room.settings} />
          <PlayerList room={room} meId={state.playerId} />
        </Card>
        <Card className="space-y-3">
          <p className="text-lg font-semibold">{me?.ready ? `✓ ${t('lan.waitingHost')}` : t('lan.pressReady')}</p>
          <Button variant={me?.ready ? 'secondary' : 'primary'} className="w-full text-lg" autoFocus onClick={() => client.ready(!me?.ready)} data-testid="lan-ready">
            {me?.ready ? t('lan.notReadyBtn') : `✓ ${t('lan.imReady')}`}
          </Button>
          <Button className="w-full" onClick={onLeave}>
            {t('race.leave')}
          </Button>
        </Card>
      </div>
    </Page>
  );
}
