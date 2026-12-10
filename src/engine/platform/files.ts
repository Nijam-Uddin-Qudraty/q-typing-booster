// Saving a file the user keeps (CSV results, .qtb backups).
// Apps: a "Save as" dialog, then Rust writes the file. Website: a normal download.
import { invoke } from '@tauri-apps/api/core';
import { isTauri } from './index';

export async function saveTextFile(fileName: string, contents: string, kind: 'csv' | 'qtb'): Promise<boolean> {
  if (isTauri()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const path = await save({
      defaultPath: fileName,
      filters: [{ name: kind === 'csv' ? 'CSV' : 'Q Typing Booster', extensions: [kind] }],
    });
    if (!path) return false;
    await invoke('save_text_file', { path, contents });
    return true;
  }
  const type = kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json';
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/** Windows only: opens Mobile hotspot or network settings. */
export async function openSystemSettings(page: 'hotspot' | 'network'): Promise<boolean> {
  if (!isTauri()) return false;
  try {
    await invoke('open_system_settings', { page });
    return true;
  } catch {
    return false;
  }
}

export function isWindows(): boolean {
  return typeof navigator !== 'undefined' && /windows/i.test(navigator.userAgent);
}
