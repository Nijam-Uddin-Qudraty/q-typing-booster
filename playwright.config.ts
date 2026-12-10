import { defineConfig } from '@playwright/test';

// Uses the Microsoft Edge that ships with Windows, so no extra browser download is needed.
// On macOS/Linux CI, run `npx playwright install chromium` and set PW_CHANNEL=chromium.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    channel: process.env.PW_CHANNEL ?? 'msedge',
    viewport: { width: 1280, height: 800 },
  },
  webServer: [
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    // Pretends to be a host app's page (http://<ip>:7420) for the browser-join test.
    {
      command: 'npx vite --port 7420 --strictPort',
      url: 'http://localhost:7420',
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
