import { create } from 'zustand';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Profile, type Settings } from '../db/db';
import {
  defaultSettings,
  loadDeviceSettings,
  saveDeviceSettings,
  withDefaults,
  type DeviceSettings,
} from '../db/settings';

const KEY = 'qtb.profileId';

function readId(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

interface AppState {
  profileId: string | null;
  device: DeviceSettings; // language + theme before a profile is chosen
  selectProfile: (id: string | null) => void;
  setDevice: (d: Partial<DeviceSettings>) => void;
}

export const useApp = create<AppState>((set, get) => ({
  profileId: readId(),
  device: loadDeviceSettings(),
  selectProfile: (id) => {
    try {
      if (id) sessionStorage.setItem(KEY, id);
      else sessionStorage.removeItem(KEY);
    } catch {
      // ignore blocked storage
    }
    set({ profileId: id });
  },
  setDevice: (d) => {
    const device = { ...get().device, ...d };
    saveDeviceSettings(device);
    set({ device });
  },
}));

/** The current profile. `undefined` while loading, `null` when none is chosen or it was deleted. */
export function useProfile(): Profile | null | undefined {
  const id = useApp((s) => s.profileId);
  return useLiveQuery(async () => {
    if (!id) return null;
    const p = await db.profiles.get(id);
    return p && !p.deletedAt ? { ...p, settings: withDefaults(p.settings) } : null;
  }, [id]);
}

export function useSettings(): Settings {
  const profile = useProfile();
  const device = useApp((s) => s.device);
  return profile?.settings ?? defaultSettings(device);
}
