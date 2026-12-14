/** UC-04 in the browser: the link reproduces the screen and switching keeps what was entered. */
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { chartDrawn, queryOf, results, test } from './helpers';

test('the real change of a link and of the form', async ({ page }) => {
  await page.goto(`./?mode=single&value=30000&year=2015&target=2025&data=${V0_ID}`);
  await page.getByRole('radio', { name: 'Reálná změna' }).check();
  await page.getByLabel('Hodnota B').fill('46000');
  await page.getByLabel('Hodnota B').press('Enter');

  await expect(results(page)).toHaveText(/^−1,4\s%$/u);
  await expect(page.locator('canvas').filter({ visible: true })).toHaveAccessibleName(/reálně/u);
  await chartDrawn(page);
  expect(queryOf(page)).toContain('mode=growth&values=2015:30000,2025:46000&target=2025');

  await page.reload();
  await expect(page.getByLabel('Hodnota B')).toHaveValue(/^46\s000$/u);

  await page.getByRole('radio', { name: 'Jedna částka' }).check();
  await expect(page.locator('#single-value')).toHaveValue(/^30\s000$/u);
});
