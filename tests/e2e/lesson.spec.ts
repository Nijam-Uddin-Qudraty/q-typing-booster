import { expect, test, type Page } from '@playwright/test';

async function createProfile(page: Page, name: string) {
  await page.goto('/');
  await page.getByRole('button', { name: /Add person/ }).click();
  await page.getByRole('textbox').first().fill(name);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: `Hi, ${name}!` })).toBeVisible();
}

async function typeCurrentStep(page: Page) {
  const line = page.getByTestId('lesson-text');
  const text = (await line.getAttribute('data-text')) ?? '';
  const index = Number(await line.getAttribute('data-index'));
  await page.keyboard.type(text.slice(index), { delay: 15 });
}

test('a new learner can finish the guided lessons and lesson 1.1', async ({ page }) => {
  await createProfile(page, 'Tester');
  await page.getByTestId('continue').click();
  const card = page.getByTestId('press-to-start');
  const press = page.getByTestId('guide-press');

  // 0.1: four posture cards, each continued with Space. Fast presses must each count.
  await expect(page).toHaveURL(/#\/learn\/0\.1$/);
  await expect(card).toBeVisible();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Space');
  await page.getByTestId('next-lesson').click();

  // 0.2: bumps card, F, J, home-row card, then a s d f j k l ;
  await expect(page).toHaveURL(/#\/learn\/0\.2$/);
  await expect(card).toBeVisible();
  await page.keyboard.press('Space');
  for (const key of ['f', 'j']) {
    await expect(press).toHaveAttribute('data-code', `Key${key.toUpperCase()}`);
    await page.keyboard.press(key);
  }
  await expect(card).toBeVisible();
  await page.keyboard.press('Space');
  for (const key of 'asdfjkl;') {
    await expect(press).toBeVisible();
    await page.keyboard.press(key);
  }
  await page.getByTestId('next-lesson').click();

  // 0.3: space card, then Space five times.
  await expect(page).toHaveURL(/#\/learn\/0\.3$/);
  await expect(card).toBeVisible();
  await page.keyboard.press('Space');
  for (let i = 0; i < 5; i++) {
    await expect(press).toBeVisible();
    await page.keyboard.press('Space');
  }
  await page.getByTestId('next-lesson').click();

  // 1.1: the new keys pop up, then "Press F to start".
  await expect(page).toHaveURL(/#\/learn\/1\.1$/);
  await expect(page.getByTestId('press-to-start')).toBeVisible({ timeout: 10_000 });
  await page.keyboard.press('f');

  // Stop on error: a wrong key does not move the cursor.
  const line = page.getByTestId('lesson-text');
  await expect(line).toHaveAttribute('data-index', '0');
  await page.keyboard.press('k');
  await expect(line).toHaveAttribute('data-index', '0');

  // Four steps: practice, mix, words, check. Wait for each new step's text.
  for (let step = 0; step < 4; step++) {
    const before = await line.getAttribute('data-text');
    await typeCurrentStep(page);
    if (step < 3) await expect(line).not.toHaveAttribute('data-text', before ?? '');
  }

  const result = page.getByTestId('lesson-result');
  await expect(result).toBeVisible();
  await expect(result).toContainText('Lesson passed!');

  // The first pass earns a badge: open the gift, then close it.
  await page.getByRole('button', { name: /Open the gift/ }).click();
  await expect(page.getByTestId('gift-items')).toContainText('First step');
  await page.getByRole('button', { name: 'Later' }).click();

  // Progress is saved: back on the map, 1.2 is now the current lesson.
  await page.getByRole('button', { name: 'Lesson map' }).click();
  await expect(page.getByTestId('lesson-1.2')).toBeEnabled();
  await expect(page.getByTestId('lesson-1.3')).toBeDisabled();
});

test('after 3 failed tries, Continue anyway opens the next lesson and marks this one for review', async ({ page }) => {
  test.setTimeout(150_000);
  await createProfile(page, 'Slow');
  const line = page.getByTestId('lesson-text');
  await page.goto('/#/learn/1.1');
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) await page.getByRole('button', { name: /Repeat/ }).click();
    await expect(page.getByTestId('press-to-start')).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('f');
    for (let step = 0; step < 4; step++) {
      const text = (await line.getAttribute('data-text')) ?? '';
      if (step < 3) {
        await page.keyboard.type(text);
        await expect(line).not.toHaveAttribute('data-text', text);
        continue;
      }
      // Check step: one wrong key before every right key = 50% accuracy, below the 80% pass mark.
      for (const ch of text) {
        await page.keyboard.press(ch === 'f' ? 'j' : 'f');
        await page.keyboard.press(ch === ' ' ? 'Space' : ch);
      }
    }
    await expect(page.getByTestId('lesson-result')).toContainText('Not yet');
  }
  await page.getByRole('button', { name: /Continue anyway/ }).click();
  await expect(page).toHaveURL(/#\/learn\/1\.2$/);
  await page.goto('/#/learn');
  await expect(page.getByTestId('lesson-1.1')).toHaveText('🔁');
});

test('pasting into the page does not type anything', async ({ page }) => {
  await createProfile(page, 'Paster');
  await page.goto('/#/learn/1.1');
  await expect(page.getByTestId('press-to-start')).toBeVisible({ timeout: 10_000 });
  await page.keyboard.press('f');
  const line = page.getByTestId('lesson-text');
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text/plain', 'fff jjj');
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  });
  await expect(line).toHaveAttribute('data-index', '0');
});
