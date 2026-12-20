/** UC-01, "one amount" (AC-01.1, 01.2, 01.7, 01.8) and a build under a sub-path (`/real/`). */
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { NEWER_ID, onlyV0, queryOf, results, singleForm, test } from './helpers';

const CANONICAL = `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`;
test('runs against the fixture data, not public/data', async ({ request }) => {
  const manifest = await request.get('data/manifest.json');

  expect(await manifest.text()).toContain(NEWER_ID);
});

test.describe('UC-01 with data version V0', () => {
  test('AC-01.1: canonical URL gives 2 145 Kč', async ({ page }) => {
    await page.goto(`./?${CANONICAL}`);

    await expect(results(page)).toHaveText('2 145 Kč');
  });

  test('AC-01.1: legacy URL gives 2 145 Kč', async ({ page, context }) => {
    await onlyV0(context);
    await page.goto('./?year=2000&value=1000&target=2025');

    await expect(results(page)).toHaveText('2 145 Kč');
    expect(queryOf(page)).toBe(CANONICAL);
  });

  test('AC-01.2: from 2025 back to 2000 gives 466 Kč', async ({ page }) => {
    await page.goto(`./?mode=single&value=1000&year=2025&target=2000&data=${V0_ID}`);

    await expect(results(page)).toHaveText('466 Kč');
  });

  test('AC-01.8: without parameters the defaults are shown and written to the URL', async ({
    page,
    context,
  }) => {
    await onlyV0(context);
    await page.goto('./');

    await expect(results(page)).toHaveText('2 145 Kč');
    const { amount, year, target } = singleForm(page);
    await expect(amount).toHaveValue(/^1\s000$/u);
    await expect(year).toHaveValue('2000');
    await expect(target).toHaveValue('2025');
    expect(queryOf(page)).toBe(CANONICAL);
  });

  test('AC-01.7: a year clicked in the table changes only the target', async ({ page }) => {
    await page.goto(`./?${CANONICAL}`);

    await page.getByRole('table').getByRole('button', { name: '2020', exact: true }).click();

    await expect(singleForm(page).target).toHaveValue('2020');
    await expect.poll(() => queryOf(page)).toBe(CANONICAL.replace('target=2025', 'target=2020'));
  });
});

test('a build with --base /real/ loads its data from there', async ({ page }) => {
  const paths: string[] = [];
  page.on('request', (request) => paths.push(new URL(request.url()).pathname));

  await page.goto('real/?mode=single&value=1000&year=2000&target=2025');

  await expect(results(page)).toBeVisible();
  expect(paths).toContain('/real/data/manifest.json');
  expect(paths.filter((path) => !path.startsWith('/real/'))).toStrictEqual([]);
});
