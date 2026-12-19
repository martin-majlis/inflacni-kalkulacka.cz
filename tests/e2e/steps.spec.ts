/** IKA-96: the section "Jak jsme to spočítali" is closed, keyboard-friendly and leaves the URL alone. */
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { queryOf, results, test } from './helpers';

const SINGLE = `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`;

const steps = (page: Page) => page.locator('details.steps').filter({ visible: true });

test('is closed by default and opens by the keyboard without changing the URL', async ({
  page,
}) => {
  await page.goto(`./?${SINGLE}`);
  await expect(results(page)).toHaveText('2 145 Kč');
  const summary = steps(page).locator('> summary');

  await expect(steps(page)).not.toHaveJSProperty('open', true);
  await expect(steps(page).locator('table')).toHaveCount(0);

  await summary.focus();
  await page.keyboard.press('Enter');

  await expect(steps(page)).toHaveJSProperty('open', true);
  await expect(steps(page).locator('tbody tr')).toHaveCount(26);
  expect(queryOf(page)).toBe(SINGLE);

  await page.keyboard.press('Enter');

  await expect(steps(page)).toHaveJSProperty('open', false);
});

test('shows the coefficient of the result and marks forecast years', async ({ page }) => {
  await page.goto(`./?mode=single&value=1000&year=2000&target=2033&data=${V0_ID}`);
  await steps(page).locator('> summary').click();

  await expect(steps(page).locator('tfoot')).toContainText('×');
  await expect(steps(page).locator('tr.is-forecast').first()).toContainText('prognóza');
  await expect(steps(page)).toContainText('nejsou oficiální data');
});

test('stays open when the input changes and follows the new result', async ({ page }) => {
  await page.goto(`./?${SINGLE}`);
  await steps(page).locator('> summary').click();
  await page.locator('#single-year').selectOption('2020');

  await expect(steps(page)).toHaveJSProperty('open', true);
  await expect(steps(page).locator('tbody tr')).toHaveCount(6);
});

test('a level series shows the values of the series', async ({ page }) => {
  await page.goto('./?mode=single&series=wage&value=1000&year=2000&target=2025&data=2026-12-20');
  await steps(page).locator('> summary').click();

  await expect(steps(page).locator('thead')).toContainText('Hodnota');
  await expect(steps(page).locator('.steps__line').first()).toContainText('k(2000 → 2025)');
});

test('is open in print', async ({ page }) => {
  await page.goto(`./?${SINGLE}`);
  await expect(results(page)).toHaveText('2 145 Kč');

  await page.evaluate(() => {
    window.dispatchEvent(new Event('beforeprint'));
  });

  await expect(steps(page).locator('tbody tr')).toHaveCount(26);

  await page.evaluate(() => {
    window.dispatchEvent(new Event('afterprint'));
  });

  await expect(steps(page)).toHaveJSProperty('open', false);
});

test('multi: a row opens its own chain, the rest stays collapsed', async ({ page }) => {
  await page.goto(`./?mode=multi&values=2000-2026:1000&target=2026&data=${V0_ID}`);
  await steps(page).locator('> summary').click();
  const rows = steps(page).locator('.steps__item');

  await expect(rows).toHaveCount(27);
  await expect(steps(page).locator('table')).toHaveCount(0);

  await rows.first().locator('> summary').click();

  await expect(steps(page).locator('table')).toHaveCount(1);
});
