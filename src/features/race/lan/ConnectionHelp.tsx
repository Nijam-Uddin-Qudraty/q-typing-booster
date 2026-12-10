// Connection help (SPEC §11.3): a checklist with an action where possible.
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchInfo, parseAddress } from '../../../engine/net/discovery';
import { localAddresses, type LocalAddr } from '../../../engine/net/LanHost';
import { isTauri } from '../../../engine/platform';
import { isWindows, openSystemSettings } from '../../../engine/platform/files';
import { useProfile } from '../../../stores/app';
import { Button, Card, Page } from '../../../ui/kit';

export default function ConnectionHelp() {
  const { t } = useTranslation();
  const profile = useProfile();
  const [addrs, setAddrs] = useState<LocalAddr[]>([]);
  const [address, setAddress] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (isTauri()) void localAddresses().then(setAddrs).catch(() => {});
  }, []);

  const test = async () => {
    const a = parseAddress(address);
    if (!a) return setMsg(`✕ ${t('lan.badAddress')}`);
    setMsg(t('lan.connecting'));
    try {
      const info = await fetchInfo(a.host, a.port);
      setMsg(t('lan.testOk', { room: info.roomName, n: info.players }));
    } catch {
      setMsg(t('lan.testFail'));
    }
  };

  const items: { icon: string; text: string; extra?: ReactNode }[] = [
    {
      icon: '📶',
      text: t('lan.help.same'),
      extra: addrs.length > 0 && <p className="text-sm text-muted">{t('lan.help.thisDevice', { list: addrs.map((a) => `${a.name}: ${a.ip}`).join(', ') })}</p>,
    },
    { icon: '🏫', text: t('lan.help.guest') },
    {
      icon: '🛡️',
      text: t('lan.help.windows'),
      extra: isTauri() && isWindows() && <Button onClick={() => void openSystemSettings('network')}>{t('lan.help.openNetwork')}</Button>,
    },
    { icon: '🍎', text: t('lan.help.apple') },
    { icon: '🤖', text: t('lan.help.android') },
  ];

  return (
    <Page title={t('lan.help.title')} back={profile ? '/race' : '/'}>
      <ol className="space-y-3" data-testid="connection-help">
        {items.map((it, k) => (
          <li key={k}>
            <Card className="space-y-2">
              <p>
                <span aria-hidden>{it.icon}</span> {k + 1}. {it.text}
              </p>
              {it.extra}
            </Card>
          </li>
        ))}
        <li>
          <Card className="space-y-2">
            <p>
              <span aria-hidden>⌨</span> {items.length + 1}. {t('lan.help.manual')}
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                className="min-w-0 flex-1 rounded-xl border border-border bg-surface2 px-3 py-2 font-mono"
                value={address}
                placeholder={t('lan.addressPlaceholder')}
                aria-label={t('lan.address')}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Button onClick={() => void test()}>{t('lan.testConnection')}</Button>
            </div>
            {msg && <p role="status">{msg}</p>}
          </Card>
        </li>
      </ol>
    </Page>
  );
}
