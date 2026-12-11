// Turns this checkout into the dev version (everything unlocked) before a CI build.
// It gets its own name and app id, so it installs next to the normal app.
// Use only on a build machine: it edits src-tauri/tauri.conf.json in place.
import { readFileSync, writeFileSync } from 'node:fs';

const file = 'src-tauri/tauri.conf.json';
const conf = JSON.parse(readFileSync(file, 'utf8'));
conf.productName = 'Q Typing Booster Dev';
conf.identifier = `${conf.identifier}.dev`;
for (const w of conf.app?.windows ?? []) w.title = 'Q Typing Booster Dev';
writeFileSync(file, `${JSON.stringify(conf, null, 2)}\n`);
console.log(`Dev version: ${conf.productName} (${conf.identifier})`);
