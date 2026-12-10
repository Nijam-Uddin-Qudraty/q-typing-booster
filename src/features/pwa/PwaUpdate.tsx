import { useTranslation } from 'react-i18next';
import { applyUpdate, installApp, isIosSafari, usePwa } from '../../engine/platform/pwa';
import { isTauri } from '../../engine/platform';
import { Button, Card } from '../../ui/kit';

/** "A new version is ready" message for the website. */
export function PwaUpdate() {
  const { t } = useTranslation();
  const ready = usePwa((s) => s.updateReady);
  if (!ready) return null;
  return (
    <div
      className="fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit max-w-[92vw] items-center gap-3 rounded-xl bg-black/85 px-4 py-2 text-white"
      role="status"
    >
      <span>⬆️ {t('pwa.updateReady')}</span>
      <button type="button" className="rounded-lg bg-white px-3 py-1 font-semibold text-black" onClick={applyUpdate}>
        {t('pwa.reload')}
      </button>
    </div>
  );
}

/** Settings card: install the website as an app. Hidden in the real apps and once installed. */
export function InstallAppCard() {
  const { t } = useTranslation();
  const event = usePwa((s) => s.installEvent);
  const installed = usePwa((s) => s.installed);
  if (isTauri() || installed || (!event && !isIosSafari())) return null;
  return (
    <Card className="space-y-3" data-testid="install-app">
      <h2 className="text-lg font-bold">📲 {t('pwa.installTitle')}</h2>
      <p className="text-muted">{t('pwa.installText')}</p>
      {event ? (
        <Button variant="primary" onClick={() => void installApp()}>
          {t('pwa.install')}
        </Button>
      ) : (
        <p>{t('pwa.iosHint')}</p>
      )}
    </Card>
  );
}
