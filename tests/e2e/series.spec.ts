/** UC-07, the choice of the series, with the synthetic data set TEST-W (version 2026-12-20). */
import { expect } from '@playwright/test';
import { chartDrawn, queryOf, results, singleForm, test } from './helpers';

const WITH_WAGE = 'mode=single&value=1000&year=1996&target=2025&data=2026-12-20';

test('a change of the series keeps every input, in the URL too', async ({ page }) => {
  await page.goto(`./?${WITH_WAGE}`);
  await chartDrawn(page);

  await page.getByLabel('Přepočítat podle').selectOption('wage');

  await expect.poll(() => queryOf(page)).toContain('series=wage');
  expect(queryOf(page)).toContain('year=1996');

  await page.getByRole('button', { name: 'Použít rok 2000' }).click();

  await expect(singleForm(page).year).toHaveValue('2000');
  await expect(results(page)).toHaveText('4 000 Kč');
  await expect(page.getByText('Podle cen (inflace): 2 145 Kč')).toBeVisible();
  await chartDrawn(page);
});
