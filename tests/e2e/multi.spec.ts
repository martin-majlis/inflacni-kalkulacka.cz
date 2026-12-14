/**
 * UC-02, "amounts by year" (AC-02.1-.3, 02.6, 02.7). The sums are those of the fixture data V0.
 */
import { expect } from '@playwright/test';
import { LEGACY_URLS } from '../fixtures/legacy-urls';
import { V0_ID } from '../fixtures/v0';
import { onlyV0, pasteInto, queryOf, results, singleForm, test } from './helpers';
import { amountOf, HUNDRED, HUNDRED_SUMS, openTable, rows, yearOf } from './multi-parts';

test('AC-02.1: the same amount every year, with the forecast marked', async ({ page }) => {
  await page.goto(`./?mode=multi&values=2000-2026:1000&target=2026&data=${V0_ID}`);

  await expect(results(page)).toHaveText(['27 000 Kč', '43 628 Kč']);
  await expect(page.locator('.multi-table tbody tr[data-year="2026"] .tag')).toHaveText('prognóza');
  await expect(page.locator('.result--forecast .tag').filter({ visible: true })).toHaveText(
    'odhad',
  );
});

test('AC-02.2: the legacy values URL gives the sums of the old site', async ({ page, context }) => {
  const golden = LEGACY_URLS.find(
    ({ query }) =>
      query.startsWith('values=1994%3B10000%0A') && query.endsWith('%0A2000%3B10000&target=2025'),
  );
  expect(golden).toBeDefined();
  await onlyV0(context);
  await page.goto(`./?${golden?.query ?? ''}`);

  await expect(results(page)).toHaveText(['70 000 Kč', '181 186 Kč']);
});

test('AC-02.3: three lines pasted from a spreadsheet become three rows', async ({ page }) => {
  await openTable(page);
  await page.getByRole('button', { name: 'Smazat vše' }).click();

  await pasteInto(page, yearOf(page, 1), '2000\t1000\n2001\t1 200,50\n2002\t900\n');

  await expect(rows(page)).toHaveCount(3);
  await expect(yearOf(page, 2)).toHaveValue('2001');
  await expect(amountOf(page, 2)).toHaveValue(/^1\s200,50$/u);
  await expect.poll(() => queryOf(page)).toContain('values=2000:1000,2001:1200.5,2002:900&');
});

test('AC-02.6: a link with 100 items gives the same result', async ({ page }) => {
  const values = HUNDRED.map(({ year, amount }) => `${String(year)}:${String(amount)}`).join(',');
  await page.goto(`./?mode=multi&values=${values}&target=2025&data=${V0_ID}`);
  await expect(results(page)).toHaveText(HUNDRED_SUMS);

  await page.goto(page.url());

  await expect(results(page)).toHaveText(HUNDRED_SUMS);
});

test('AC-02.7: a click on the row of 2005 opens that amount alone', async ({ page }) => {
  await page.goto(`./?mode=multi&values=2004:500,2005:700&target=2020&data=${V0_ID}`);

  await page.locator('.multi-table tbody tr[data-year="2005"]').click();

  await expect(singleForm(page).amount).toHaveValue('700');
  await expect(singleForm(page).year).toHaveValue('2005');
  await expect
    .poll(() => queryOf(page))
    .toBe(`mode=single&value=700&year=2005&target=2020&data=${V0_ID}`);
});
