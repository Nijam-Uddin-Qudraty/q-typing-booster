import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { checkForUpdate, dismissUpdate, DOWNLOAD_PAGE, openDownloadPage, updateCheckAvailable } from '../../engine/platform/updates';
import { useProfile } from '../../stores/app';
import { Button, Card } from '../../ui/kit';

/** Home screen: "Version X is available" (apps only, when the Settings switch is on). */
export function UpdateNotice() {
  const { t } = useTranslation();
  const profile = useProfile();
  const enabled = !!profile?.settings.updateCheck && updateCheckAvailable();
  const [version, setVersion] = useState<string | null>(null);
  const [showAddress, setShowAddress] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void checkForUpdate().then((v) => live && setVersion(v));
    return () => {
      live = false;
    };
  }, [enabled]);

  if (!enabled || !version) return null;
  return (
    <Card className="mb-4 flex flex-wrap items-center gap-3" role="status" data-testid="update-notice">
      <p className="flex-1 font-semibold">⬆️ {t('update.available', { v: version })}</p>
      <Button
        variant="primary"
        onClick={() => void openDownloadPage().then((opened) => !opened && setShowAddress(true))}
      >
        {t('update.download')}
      </Button>
      <Button
        variant="ghost"
        aria-label={t('update.later')}
        onClick={() => {
          dismissUpdate(version);
          setVersion(null);
        }}
      >
        ✕
      </Button>
      {showAddress && (
        <p className="w-full text-sm break-all">
          {t('update.address')} <span className="font-mono select-all">{DOWNLOAD_PAGE}</span>
        </p>
      )}
    </Card>
  );
}
