import { expect, test } from '@playwright/test';

test('practice words, then see it in stats', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill('Practiser');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Practiser!' })).toBeVisible();

  await page.getByRole('button', { name: /Practice/ }).click();
  await expect(page).toHaveURL(/#\/practice$/);
  await page.getByTestId('start-words').click();
  const line = page.getByTestId('lesson-text');
  await expect(line).toBeVisible();
  const text = (await line.getAttribute('data-text')) ?? '';
  await page.keyboard.type(text, { delay: 5 });
  await expect(page.getByTestId('practice-result')).toBeVisible();

  await page.goto('/#/stats');
  await expect(page.getByTestId('stats-overview')).toBeVisible();
  await expect(page.getByTestId('badges')).toBeVisible();
});

test('lesson 5.1 shows the Shift hold demo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill('Shifter');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Shifter!' })).toBeVisible();
  await page.goto('/#/learn/5.1');
  await expect(page.getByTestId('shift-demo')).toBeVisible({ timeout: 10_000 });
});
