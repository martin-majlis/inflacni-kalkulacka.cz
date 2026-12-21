/** UC-09: the data of a result downloaded as a CSV file for Excel, in every scenario. */
import { readFile } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Download, Page } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { chartDrawn, test } from './helpers';

const OLD = 'data=2026-12-14';
const SCENARIOS: readonly (readonly [string, string, number])[] = [
  ['one amount', `mode=single&value=1000&year=2000&target=2025&${OLD}`, 27],
  ['amounts by year', `mode=multi&values=2000-2002:1000&target=2025&${OLD}`, 5],
  ['real change', `mode=growth&values=2015:30000,2025:46000&target=2025&${OLD}`, 3],
];

const csvButton = (page: Page) =>
  page.getByRole('button', { name: 'Stáhnout data (CSV)' }).filter({ visible: true });

async function download(page: Page): Promise<Download> {
  await chartDrawn(page);
  const saved = page.waitForEvent('download');
  await csvButton(page).click();
  return saved;
}

for (const [name, query, years] of SCENARIOS) {
  test(`downloads the data of ${name} as a CSV file`, async ({ page }) => {
    await page.goto(`./?${query}`);
    const file = await download(page);

    expect(file.suggestedFilename()).toMatch(/^inflacni-kalkulacka-[a-z0-9-]+\.csv$/u);

    const bytes = await readFile(await file.path());
    const text = bytes.toString('utf8');
    const lines = text.split('\r\n');

    expect([...bytes.subarray(0, 3)]).toStrictEqual([239, 187, 191]);
    expect(lines[0]).toMatch(/^\uFEFFRok;/u);
    // The header, a row per year (the first scenario has more than 25), a blank row, the metadata.
    const blank = lines.indexOf('');

    expect(blank - 1).toBeGreaterThanOrEqual(years - 1);
    expect(lines.slice(blank + 1).join('\n')).toContain('Adresa;');
    expect(lines.join('\n')).toContain('Data: verze 2026-12-14');
    await expect(page.getByText('Data stažena.')).toBeVisible();
  });
}

test('the CSV button works by keyboard, follows the PNG button and is not printed', async ({
  page,
}) => {
  await page.goto(`./?${SCENARIOS[0]?.[1] ?? ''}`);
  await chartDrawn(page);

  await page.getByRole('button', { name: 'Stáhnout graf (PNG)' }).filter({ visible: true }).focus();
  await page.keyboard.press('Tab');

  await expect(csvButton(page)).toBeFocused();

  const saved = page.waitForEvent('download');
  await page.keyboard.press('Enter');

  const file = await saved;

  expect(file.suggestedFilename()).toMatch(/\.csv$/u);
  await expect(csvButton(page)).toBeFocused();

  const { violations } = await new AxeBuilder({ page }).analyze();
  const severe = violations.filter(({ impact }) => impact === 'serious' || impact === 'critical');

  expect(severe).toStrictEqual([]);

  await page.emulateMedia({ media: 'print' });

  await expect(csvButton(page)).toBeHidden();
});

test('a rent has no CSV button', async ({ page }) => {
  await page.goto(`./?mode=rent&value=15000&year=2022&target=2026&data=${V0_ID}`);
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();

  await expect(page.getByRole('button', { name: 'Stáhnout data (CSV)' })).toHaveCount(0);
});
