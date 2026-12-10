// Android hotspot help (ARCHITECTURE §5.5): a private hotspot with no internet (no mobile data),
// and the multicast lock that room discovery needs. Other platforms open settings or show a guide.
import { invoke } from '@tauri-apps/api/core';
import { detectPlatform } from './keyboard';

export interface HotspotInfo {
  ssid: string;
  password: string;
}

export const canCreateHotspot = () => detectPlatform() === 'android';

/** Starts the hotspot. Throws "PERMISSION", "UNSUPPORTED" or "FAILED…". */
export function startHotspot(): Promise<HotspotInfo> {
  return invoke<HotspotInfo>('plugin:hotspot|start');
}

export function stopHotspot(): Promise<void> {
  return invoke<void>('plugin:hotspot|stop').catch(() => {});
}

/** Android drops multicast packets unless the app holds this lock (needed for mDNS). */
export function multicastLock(on: boolean): Promise<void> {
  if (detectPlatform() !== 'android') return Promise.resolve();
  return invoke<void>(on ? 'plugin:hotspot|lock' : 'plugin:hotspot|unlock').catch(() => {});
}

/** The text of a "join this Wi‑Fi" QR code. \ ; , : " are escaped with a backslash. */
export function wifiQrText(ssid: string, password: string): string {
  const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
  return `WIFI:T:WPA;S:${esc(ssid)};P:${esc(password)};;`;
}

/** Android: a foreground service with the notification "Hosting a race" keeps the room alive (ARCHITECTURE §5.5). */
export function keepHostAlive(on: boolean, texts?: { title: string; text: string; channel: string }): Promise<void> {
  if (detectPlatform() !== 'android') return Promise.resolve();
  return invoke<void>('plugin:hotspot|hosting', { on, ...(texts ?? { title: '', text: '', channel: '' }) }).catch(() => {});
}
