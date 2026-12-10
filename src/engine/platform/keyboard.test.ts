import { describe, expect, it } from 'vitest';
import { detectPlatform, isMobileApp, looksVirtual } from './keyboard';

describe('keyboard detection', () => {
  it('knows the platform from the user agent', () => {
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', false)).toBe('web');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', true)).toBe('windows');
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)', true)).toBe('android');
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', true)).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)', true)).toBe('macos');
    expect(detectPlatform('Mozilla/5.0 (X11; Linux x86_64)', true)).toBe('linux');
    expect(isMobileApp('android')).toBe(true);
    expect(isMobileApp('web')).toBe(false);
  });

  it('spots on-screen keyboards by their missing key code (SPEC §2.2)', () => {
    expect(looksVirtual({ code: 'KeyA', keyCode: 65 })).toBe(false);
    expect(looksVirtual({ code: 'Space', keyCode: 32 })).toBe(false);
    expect(looksVirtual({ code: '', keyCode: 229 })).toBe(true);
    expect(looksVirtual({ code: 'Unidentified', keyCode: 0 })).toBe(true);
  });
});

import { wifiQrText } from './hotspot';

describe('hotspot', () => {
  it('escapes special characters in the Wi‑Fi QR text (ARCHITECTURE §5.5)', () => {
    expect(wifiQrText('AndroidShare_1234', 'abc12345')).toBe('WIFI:T:WPA;S:AndroidShare_1234;P:abc12345;;');
    expect(wifiQrText('My;Net', 'p:a"ss\\')).toBe('WIFI:T:WPA;S:My\\;Net;P:p\\:a\\"ss\\\\;;');
  });
});
