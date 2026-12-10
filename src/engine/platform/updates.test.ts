import { describe, expect, it } from 'vitest';
import { checkForUpdate, isNewer } from './updates';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
}

const reply = (tag: string) => (async () => new Response(JSON.stringify({ tag_name: tag }), { status: 200 })) as unknown as typeof fetch;

describe('update check (ARCHITECTURE §8.5)', () => {
  it('compares versions number by number', () => {
    expect(isNewer('v1.0.0', '0.9.9')).toBe(true);
    expect(isNewer('0.10.0', '0.9.0')).toBe(true);
    expect(isNewer('0.4.0', '0.4.0')).toBe(false);
    expect(isNewer('0.3.9', '0.4.0')).toBe(false);
  });

  it('asks GitHub at most once a day and remembers the answer', async () => {
    const storage = new MemoryStorage() as unknown as Storage;
    let calls = 0;
    const fetcher = (async (...a: Parameters<typeof fetch>) => {
      calls++;
      return reply('v99.0.0')(...a);
    }) as typeof fetch;
    expect(await checkForUpdate({ now: 1_000, fetcher, storage })).toBe('99.0.0');
    expect(await checkForUpdate({ now: 2_000, fetcher, storage })).toBe('99.0.0');
    expect(calls).toBe(1);
    await checkForUpdate({ now: 1_000 + 25 * 3600_000, fetcher, storage });
    expect(calls).toBe(2);
  });

  it('shows nothing for an older version or when offline', async () => {
    const storage = new MemoryStorage() as unknown as Storage;
    expect(await checkForUpdate({ now: 1, fetcher: reply('v0.0.1'), storage })).toBeNull();
    const offline = (async () => {
      throw new TypeError('offline');
    }) as unknown as typeof fetch;
    expect(await checkForUpdate({ now: 1, fetcher: offline, storage: new MemoryStorage() as unknown as Storage })).toBeNull();
  });
});
