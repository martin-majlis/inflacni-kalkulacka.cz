/** IKA-93: the hidden live region for screen readers never keeps a result after an error. */
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { results, singleForm, test } from './helpers';

const live = (page: Page) => page.locator('[role="status"].visually-hidden:not([hidden] *)');

test('the live region is emptied by an error and reads the corrected result', async ({ page }) => {
  await page.goto(`./?mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`);
  const form = singleForm(page);
  await expect(results(page)).toHaveText('2 145 Kč');

  await form.amount.fill('2000');
  await expect(live(page)).toContainText('4 290');

  await form.amount.fill('abc');
  await expect(results(page)).toHaveCount(0);
  await expect(live(page)).toHaveText('');
  await page.waitForTimeout(1000);
  await expect(live(page)).toHaveText('');

  await form.amount.fill('2000');
  await expect(live(page)).toContainText('4 290');
});
