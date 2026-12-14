/**
 * The legacy URLs of the old PHP site in the browser (AC-06C.1-.3): the same golden set as the unit
 * tests, with V0 as the current data version. Only the headline and the title are read, which do
 * not depend on the layout of a scenario.
 */
import { fmtKc } from '../../src/format/number';
import { LEGACY_URLS } from '../fixtures/legacy-urls';
import { expect } from '@playwright/test';
import { messages, onlyV0, queryOf, results, test } from './helpers';

test.beforeEach(async ({ context }) => {
  await onlyV0(context);
});

test('the golden set has at least 15 URLs', () => {
  expect(LEGACY_URLS.length).toBeGreaterThanOrEqual(15);
});

// Without any parameter the new home page defaults apply, not the old ones (AC-01.8).
for (const { query, expectedMain } of LEGACY_URLS.filter((golden) => golden.query !== '')) {
  test(`legacy ?${query}`, async ({ page }) => {
    const response = await page.goto(`./?${query}`);

    expect(response?.status()).toBe(200);
    if (expectedMain === null) {
      await expect(messages(page).first()).toBeVisible();
      await expect(results(page)).toHaveCount(0);
      expect(queryOf(page)).toBe(new URL(`?${query}`, page.url()).search.slice(1));
    } else {
      const headline = fmtKc(expectedMain);
      // A scenario can show more big numbers than the main one.
      await expect.poll(() => results(page).allTextContents()).toContain(headline);
      await expect(page).toHaveTitle(new RegExp(` = ${headline} v`, 'u'));
    }
  });
}
