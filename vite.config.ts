import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import pkg from './package.json' with { type: 'json' };

// Cloudflare builds the "dev" branch as the website's dev preview: everything unlocked (src/config/dev.ts).
if (process.env.CF_PAGES_BRANCH === 'dev') process.env.VITE_DEV_UNLOCK = '1';

// Writes dist/sw.js with the list of every built file, so the website works offline (PHASES §6).
function offlineServiceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'qtb-offline-service-worker',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const p = join(dir, name);
          if (statSync(p).isDirectory()) walk(p);
          // .woff2 is enough: every browser with offline support reads it, so plain .woff is skipped.
          else if (!/\.(map|woff)$/.test(name) && !['sw.js', '_headers', '_redirects'].includes(name)) files.push(p);
        }
      };
      walk(outDir);
      const hash = createHash('sha256');
      const list = files
        .map((p) => {
          hash.update(readFileSync(p));
          return './' + relative(outDir, p).replace(/\\/g, '/');
        })
        .sort();
      const template = readFileSync('pwa/sw.template.js', 'utf8');
      hash.update(template);
      const sw = template
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(list));
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}

// Relative base so the same build works on GitHub Pages, inside Tauri,
// and when a host app serves it at http://<ip>:7420/.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), offlineServiceWorker()],
  // The one place the app version comes from: package.json.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', sourcemap: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
