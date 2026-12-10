import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import pkg from './package.json' with { type: 'json' };

// Relative base so the same build works on GitHub Pages, inside Tauri,
// and when a host app serves it at http://<ip>:7420/.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // The one place the app version comes from: package.json.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', sourcemap: true },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
