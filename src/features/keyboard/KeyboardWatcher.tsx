// Watches the keyboard for the whole app and shows "Keyboard connected" on phones (SPEC §2.1).
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isMobileApp, useKeyboard, watchKeyboard } from '../../engine/platform/keyboard';

export function KeyboardWatcher() {
  const { t } = useTranslation();
  const status = useKeyboard((s) => s.status);
  const [toast, setToast] = useState('');
  const last = useRef(status.physical);

  useEffect(() => watchKeyboard(), []);

  useEffect(() => {
    const was = last.current;
    last.current = status.physical;
    if (!isMobileApp(status.platform) || status.physical !== 'connected' || was === 'connected') return;
    const how = status.connection === 'usb' ? 'USB' : status.connection === 'bluetooth' ? 'Bluetooth' : '';
    setToast(t('keyboard.connected', { name: status.name || t('keyboard.aKeyboard'), how: how ? ` (${how})` : '' }));
    const id = window.setTimeout(() => setToast(''), 3000);
    return () => window.clearTimeout(id);
  }, [status, t]);

  if (!toast) return null;
  return (
    <p className="fixed inset-x-0 bottom-4 z-50 mx-auto w-fit max-w-[90vw] rounded-xl bg-black/85 px-4 py-2 font-semibold text-white" role="status">
      ✅ {toast}
    </p>
  );
}
