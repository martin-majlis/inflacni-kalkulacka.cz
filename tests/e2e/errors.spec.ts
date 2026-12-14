/** UC-12, invalid links (AC-12.2, 12.3). The console is checked after every test (helpers). */
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { messages, queryOf, results, test } from './helpers';

const NONSENSE: readonly string[] = [
  'year=abc&value=xyz',
  'year=1980&value=100',
  'year=2040&value=10000',
  'mode=foo',
  `mode=single&series=bogus&data=${V0_ID}`,
  `mode=single&series=wage&data=${V0_ID}`,
  'mode=single&express=zzz',
  'mode=single&view=zzz',
  'value=1e99',
  'value=%00&year=%00&target=%00',
  'value%5B%5D=1',
  'year%5B%5D=2000',
  'mode=multi',
  'mode=multi&values=garbage',
  'mode=multi&values=2000:1e999&target=2000',
  'values=%0D%0A%3B%3B&target=abc',
  'mode=single&data=foo',
  'mode=single&data=2999-01-01&target=1',
  '__proto__=1&series=constructor&mode=single&mode=multi',
  'value=%E0%A4%A&year=-1&target=99999999999999999999',
];

test('AC-12.2: two errors at the fields, no result, the URL stays', async ({ page }) => {
  await page.goto('./?year=abc&value=xyz');

  await expect(page.locator('.field__error p')).toHaveCount(2);
  await expect(page.locator('#single-value')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#single-year')).toHaveAttribute('aria-invalid', 'true');
  await expect(results(page)).toHaveCount(0);
  expect(queryOf(page)).toBe('year=abc&value=xyz');
});

test('AC-12.3: there are 20 combinations of nonsense', () => {
  expect(new Set(NONSENSE).size).toBeGreaterThanOrEqual(20);
});

for (const query of NONSENSE) {
  test(`AC-12.3: ?${query} shows the form with a result or a message`, async ({ page }) => {
    await page.goto(`./?${query}`);

    await expect(page.locator('form').filter({ visible: true }).first()).toBeVisible();
    await expect(results(page).or(messages(page)).first()).toBeVisible();
  });
}
