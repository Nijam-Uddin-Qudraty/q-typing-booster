// Export / import of profiles as a .qtb JSON file (ARCHITECTURE §4, SPEC §2).
// Importing never overwrites: a clash creates a copy "Name (2)". Every file is validated with zod.
import { z } from 'zod';
import { db, newId, PROFILE_TABLES, type Profile } from './db';
import { withDefaults } from './settings';

const row = z.object({ profileId: z.string() }).passthrough();

const profileSchema = z
  .object({
    id: z.string().min(1).max(64),
    name: z.string().min(1).max(40),
    avatar: z.number().int().min(0).max(99),
    createdAt: z.number(),
    xp: z.number().min(0),
    streakDays: z.number().min(0),
    settings: z.object({}).passthrough(),
  })
  .passthrough();

const bundleSchema = z.object({
  profile: profileSchema,
  lessonProgress: z.array(row.extend({ lessonId: z.string() })).default([]),
  keyStats: z.array(row.extend({ char: z.string().length(1) })).default([]),
  sessions: z.array(row.extend({ id: z.string() })).default([]),
  races: z.array(row.extend({ id: z.string() })).default([]),
  ghosts: z.array(row).default([]),
  unlocks: z.array(row.extend({ itemId: z.string() })).default([]),
});

export const qtbSchema = z.object({
  format: z.literal('qtb'),
  version: z.literal(1),
  exportedAt: z.number(),
  profiles: z.array(bundleSchema).min(1).max(20),
});

export type QtbFile = z.infer<typeof qtbSchema>;

/** Builds the export for one profile id, or for every (not deleted, not guest) profile. */
export async function exportProfiles(ids: string[] | 'all'): Promise<QtbFile> {
  const profiles = (await db.profiles.toArray()).filter(
    (p) => !p.deletedAt && !p.isGuest && (ids === 'all' || ids.includes(p.id)),
  );
  const bundles = [];
  for (const p of profiles) {
    const b: Record<string, unknown> = { profile: p };
    for (const table of PROFILE_TABLES) b[table] = await db.table(table).where('profileId').equals(p.id).toArray();
    bundles.push(b);
  }
  return { format: 'qtb', version: 1, exportedAt: Date.now(), profiles: bundles } as unknown as QtbFile;
}

export function downloadQtb(file: QtbFile, name = 'q-typing-booster'): void {
  const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.qtb`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Validates and imports a .qtb text. Returns how many profiles were added. Throws on a bad file. */
export async function importQtb(text: string): Promise<number> {
  const file = qtbSchema.parse(JSON.parse(text));
  const existing = await db.profiles.toArray();
  const names = new Set(existing.map((p) => p.name));
  const ids = new Set(existing.map((p) => p.id));
  if (existing.filter((p) => !p.deletedAt).length + file.profiles.length > 20) throw new Error('too many profiles');
  let added = 0;
  await db.transaction('rw', [db.profiles, ...PROFILE_TABLES.map((t) => db.table(t))], async () => {
    for (const b of file.profiles) {
      const id = ids.has(b.profile.id) ? newId() : b.profile.id;
      let name = b.profile.name;
      for (let n = 2; names.has(name); n++) name = `${b.profile.name.slice(0, 34)} (${n})`;
      names.add(name);
      ids.add(id);
      const profile = { ...b.profile, id, name, deletedAt: undefined, isGuest: false } as unknown as Profile;
      profile.settings = withDefaults(profile.settings);
      await db.profiles.put(profile);
      for (const table of PROFILE_TABLES) {
        const rows = (b[table] as Record<string, unknown>[]).map((r) => ({
          ...r,
          profileId: id,
          ...('id' in r && table !== 'ghosts' ? { id: newId() } : {}),
        }));
        if (rows.length) await db.table(table).bulkPut(rows);
      }
      added++;
    }
  });
  return added;
}
