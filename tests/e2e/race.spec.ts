import { expect, test } from '@playwright/test';

test('a solo race against a bot: wrong letters stop the car, then results', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill('Racer');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Racer!' })).toBeVisible();

  // Race is locked until Chapter 4 is finished.
  await page.goto('/#/race');
  await expect(page.getByText('Finish Chapter 4 to unlock races')).toBeVisible();

  // Unlock it with the placement test result "skip chapters 0–4".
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
  await page.reload();
  await page.getByRole('radio', { name: 'Choose bots' }).click();
  await page.getByRole('radio', { name: '1', exact: true }).click();
  await page.getByRole('radio', { name: /Legend/ }).click();
  await page.getByTestId('start-race').click();

  const box = page.getByTestId('race-text');
  await expect(box).toBeVisible();
  // Wait for GO, then make a mistake: the car must not move until Backspace.
  await page.waitForTimeout(3300);
  await page.keyboard.press('z');
  await expect(box).toHaveAttribute('data-wrong', '1');
  await page.keyboard.press('x');
  await expect(box).toHaveAttribute('data-index', '0');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  await expect(box).toHaveAttribute('data-wrong', '0');
  const text = (await box.getAttribute('data-text')) ?? '';
  await page.keyboard.type(text, { delay: 60 });
  await expect(box).toHaveAttribute('data-index', String(text.length));

  await expect(page.getByTestId('race-results')).toBeVisible({ timeout: 70_000 });
  await expect(page.getByTestId('race-results')).toContainText('YOU');
  await expect(page.getByTestId('race-again')).toBeVisible();
});

test('the garage shows cars and locks', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill('Driver');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Driver!' })).toBeVisible();
  await page.goto('/#/garage');
  await expect(page.getByTestId('garage-preview')).toBeVisible();
  await expect(page.getByTestId('car-list').getByRole('button')).toHaveCount(18);
  await expect(page.getByText('Unlocks at Level 45')).toBeVisible();
});
