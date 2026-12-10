// Covers a typing screen when no physical keyboard is connected (SPEC §2.1–2.2).
// The screen behind it pauses by itself: no keys arrive while it shows.
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { openBluetoothSettings, useKeyboard, type KeyboardStatus } from '../../engine/platform/keyboard';
import { Button, Modal } from '../../ui/kit';

export function keyboardMissing(s: KeyboardStatus): boolean {
  return s.physical === 'none';
}

export function KeyboardGate() {
  const { t } = useTranslation();
  const s = useKeyboard((k) => k.status);
  const [guide, setGuide] = useState(false);
  // A keyboard that was there and went away: "Keyboard disconnected. Reconnect to continue."
  const everConnected = useRef(false);
  if (s.physical === 'connected') everConnected.current = true;
  if (!keyboardMissing(s)) return null;
  const wasTyping = everConnected.current;

  const lines: string[] = [];
  if (wasTyping) lines.push(t('keyboard.disconnected'));
  else if (s.platform === 'web') lines.push(t('keyboard.webVirtual'));
  else if (s.platform === 'ios') lines.push(t('keyboard.noneIos'));
  else lines.push(s.otgSupported === false ? t('keyboard.noOtg') : t('keyboard.noneOtg'));
  if (s.platform === 'android' && s.bluetoothOn === false) lines.push(t('keyboard.bluetoothOff'));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-bg/90 p-4" role="alertdialog" aria-live="assertive" data-testid="keyboard-gate">
      <div className="max-w-lg space-y-3 rounded-2xl border border-border bg-surface p-6 text-center">
        <p className="text-5xl" aria-hidden>
          ⌨️
        </p>
        {lines.map((l) => (
          <p key={l} className="text-lg font-semibold">
            {l}
          </p>
        ))}
        {!wasTyping && (
          <div className="flex flex-wrap justify-center gap-2">
            {s.platform === 'android' && (
              <Button variant="primary" onClick={() => void openBluetoothSettings()}>
                {s.bluetoothOn === false ? t('keyboard.turnOnBluetooth') : t('keyboard.bluetoothSettings')}
              </Button>
            )}
            <Button onClick={() => setGuide(true)}>{t('keyboard.howToConnect')}</Button>
          </div>
        )}
      </div>
      <Modal open={guide} onClose={() => setGuide(false)} title={t('keyboard.howToConnect')}>
        <ol className="space-y-3 text-left">
          <li>
            <span aria-hidden>🔌</span> <b>{t('keyboard.guide.usbTitle')}</b> — {t('keyboard.guide.usb')}
          </li>
          <li>
            <span aria-hidden>📶</span> <b>{t('keyboard.guide.btTitle')}</b> — {t('keyboard.guide.bt')}
          </li>
        </ol>
      </Modal>
    </div>
  );
}
