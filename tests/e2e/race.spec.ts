import { expect, test } from '@playwright/test';

test('a solo race against a bot: wrong letters stop the car, then results', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill('Racer');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Racer!' })).toBeVisible();

  // Racing is open from the start (owner, 2026-12-11).
  await page.goto('/#/race');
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
  await expect(page.getByTestId('car-list').getByRole('button')).toHaveCount(25);
  await expect(page.getByText('Unlocks at Level 45')).toBeVisible();
});
