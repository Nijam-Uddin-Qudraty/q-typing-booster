import { expect, test } from '@playwright/test';

// ARCHITECTURE §8.5: the apps show "Version X is available"; the switch in Settings turns it off.
test('the app shows a new version, and the Settings switch turns the check off', async ({ page }) => {
  let asked = 0;
  await page.route('https://api.github.com/**', (route) => {
    asked++;
    return route.fulfill({ json: { tag_name: 'v99.0.0' } });
  });
  // Pretend to be the desktop app (the website never checks).
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener: () => {} };
    w.__TAURI_INTERNALS__ = {
      transformCallback: () => 1,
      unregisterCallback: () => {},
      invoke: async (cmd: string) => {
        if (cmd === 'open_download_page') throw new Error('no browser in tests');
        return null;
      },
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill('Updater');
  await page.getByRole('button', { name: 'Save' }).click();

  const notice = page.getByTestId('update-notice');
  await expect(notice).toContainText('Version 99.0.0 is available.');
  // No browser to open: the address is shown instead.
  await notice.getByRole('button', { name: 'Download' }).click();
  await expect(notice).toContainText('github.com/Nijam-Uddin-Qudraty/q-typing-booster/releases/latest');
  expect(asked).toBe(1);

  // Turn the check off: the notice goes away and GitHub is not asked again.
  await page.goto('/#/settings');
  await page.getByRole('switch', { name: 'Check for new versions' }).click();
  await page.evaluate(() => localStorage.removeItem('qtb.updateCheckedAt'));
  await page.goto('/#/home');
  await expect(page.getByRole('heading', { name: 'Hi, Updater!' })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(notice).toHaveCount(0);
  expect(asked).toBe(1);
});
