import { expect, test, type Page } from '@playwright/test';

// Phase 5: every screen must fit a small phone (375 px) with no sideways scrolling.

async function noSideScroll(page: Page, where: string) {
  const { sw, vw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: window.innerWidth }));
  expect(sw, `${where} is wider than the phone`).toBeLessThanOrEqual(vw);
}

async function setUp(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill('Phone');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Phone!' })).toBeVisible();

  // Unlock races (as if the placement test skipped chapters 0–4).
  await page.evaluate(async () => {
    const pid = sessionStorage.getItem('qtb.profileId');
    const ids = ['0.1', '0.2', '0.3', '1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '2.1', '2.2', '2.3', '3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7', '4.1', '4.2', '4.3', '4.4', '4.5', '4.6', '4.7'];
    await new Promise<void>((res, rej) => {
      const req = indexedDB.open('qtb');
      req.onsuccess = () => {
        const tx = req.result.transaction('lessonProgress', 'readwrite');
        for (const lessonId of ids)
          tx.objectStore('lessonProgress').put({ profileId: pid, lessonId, stars: 0, bestAcc: 0, bestWpm: 0, attempts: 0, failsInRow: 0, status: 'skipped', updatedAt: Date.now() });
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      };
    });
  });
}

const ROUTES = ['/home', '/learn', '/learn/1.1', '/practice', '/stats', '/settings', '/garage', '/race', '/race/join', '/race/help'];

test('all main screens fit a phone (portrait)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 375, height: 812 });
  await setUp(page);

  for (const route of ROUTES) {
    await page.goto(`/#${route}`);
    await page.waitForTimeout(400);
    await noSideScroll(page, route);
  }

  // The lesson title is readable, not cut short.
  await page.goto('/#/learn/1.1');
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toBeVisible();
  expect(await title.evaluate((h) => h.scrollWidth <= h.clientWidth)).toBe(true);

  // A race on a phone: the track and the text both fit.
  await page.goto('/#/race');
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('race-text')).toBeVisible();
  await noSideScroll(page, 'race');
});

test('all main screens fit a phone (landscape)', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 812, height: 375 });
  await setUp(page);
  for (const route of ROUTES) {
    await page.goto(`/#${route}`);
    await page.waitForTimeout(400);
    await noSideScroll(page, `${route} (landscape)`);
  }
  // In a lesson the text and the key to press are both on screen without scrolling.
  await page.goto('/#/learn/1.1');
  const key = page.getByText('New key', { exact: false }).first();
  await expect(key).toBeVisible();
  await page.goto('/#/race');
  await page.getByTestId('start-race').click();
  await expect(page.getByTestId('race-text')).toBeInViewport();
  await noSideScroll(page, 'race (landscape)');
});
