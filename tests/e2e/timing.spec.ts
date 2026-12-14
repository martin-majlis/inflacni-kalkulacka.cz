/**
 * NF-11 / AC-01.4: the delay between a change and the updated result and URL. Without tracing,
 * whose screenshots would be part of the measured time.
 */
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { pasteInto, results, singleForm, test, UPDATE_LIMIT_MS, updateTime } from './helpers';
import { amountOf, HUNDRED, HUNDRED_SUMS, openTable, rows, yearOf } from './multi-parts';

test.use({ trace: 'off' });

const CANONICAL = `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`;
/** The page is loaded and drawn, as when a person starts to type. */
async function openSettled(page: Page): Promise<void> {
  await page.goto(`./?${CANONICAL}`);
  await expect(results(page)).toHaveText('2 145 Kč');
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
}

test('AC-01.4: a typed amount updates the result and the URL in time', async ({ page }) => {
  await openSettled(page);

  const elapsed = await updateTime(page, () => singleForm(page).amount.fill('2000'), {
    result: '4 290 Kč',
    query: 'value=2000&',
  });

  expect(elapsed).toBeLessThan(UPDATE_LIMIT_MS);
});

test('AC-01.4: a chosen year updates the result and the URL in time', async ({ page }) => {
  await openSettled(page);

  const elapsed = await updateTime(page, () => singleForm(page).target.selectOption('2000'), {
    result: '1 000 Kč',
    query: 'target=2000&',
  });

  expect(elapsed).toBeLessThan(UPDATE_LIMIT_MS);
});

test('AC-02.6 / NF-11: a change among 100 rows is shown in time', async ({ page }) => {
  await openTable(page);
  await page.getByRole('button', { name: 'Smazat vše' }).click();
  const lines = HUNDRED.map(({ year, amount }) => `${String(year)}\t${String(amount)}`);
  await pasteInto(page, yearOf(page, 1), lines.join('\n'));
  await expect(rows(page)).toHaveCount(100);
  await expect(results(page)).toHaveText(HUNDRED_SUMS);
  await expect(page.locator('canvas').filter({ visible: true })).toBeVisible();
  await page.waitForLoadState('networkidle');

  const elapsed = await updateTime(page, () => amountOf(page, 100).fill('2099'), {
    result: '105 950 Kč',
    query: 'mode=multi',
  });

  expect(elapsed).toBeLessThan(UPDATE_LIMIT_MS);
});
