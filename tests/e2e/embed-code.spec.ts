/** UC-10: "Vložit na web" in the result, the code to copy next to the picture of the chart. */
import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { chartDrawn, clipboardText, results, test } from './helpers';

const QUERY = `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`;

/** The section of the chart on screen, opened. */
async function openSection(page: Page) {
  await expect(results(page).first()).toBeVisible();
  await chartDrawn(page);
  const section = page.locator('details.embed-code').filter({ visible: true });
  await section.locator('summary').click();
  // The field is filled by the `toggle` event, which comes after the click.
  await expect(section.getByRole('textbox')).toHaveValue(/^<iframe /u);
  return section;
}

/** Presses "copy the code" and returns what went to the clipboard. */
async function copyCode(page: Page, section: Locator): Promise<string> {
  await section.getByRole('button', { name: 'Kopírovat kód' }).click();
  // The write is asynchronous: before this message the clipboard may hold something older.
  await expect(section.getByText('Kód zkopírován')).toBeVisible();
  return clipboardText(page);
}

/** The address of the frame in a code, as a browser reads the attribute. */
const frameSrc = (code: string): string => {
  const match = /<iframe src="(?<src>[^"]+)"/u.exec(code);
  return (match?.groups?.src ?? '').replaceAll('&amp;', '&');
};

test('the section sits next to the download of the picture and is closed at first', async ({
  page,
}) => {
  await page.goto(`./?${QUERY}`);
  await expect(results(page).first()).toBeVisible();
  await chartDrawn(page);

  const section = page.locator('details.embed-code').filter({ visible: true });

  await expect(section).toBeVisible();
  await expect(section).not.toHaveAttribute('open', '');
  await expect(page.getByRole('button', { name: 'Stáhnout graf (PNG)' })).toBeVisible();
  await expect(section.locator('summary')).toHaveText('Vložit na web');
});

test('the code is a frame of /embed/ with the query of the result and theme=auto', async ({
  page,
}) => {
  await page.goto(`./?${QUERY}&title=Plat`);
  const section = await openSection(page);

  const code = await section.getByRole('textbox').inputValue();

  expect(code).toMatch(/^<iframe src="http:\/\/localhost:\d+\/embed\/\?/u);
  expect(code).toContain('title="Inflační kalkulačka: ');
  expect(code).toContain('width="100%"');
  expect(code).toContain('loading="lazy"');
  expect(code).toContain('style="border:0"');
  expect(frameSrc(code)).toContain(
    `mode=single&value=1000&year=2000&target=2025&title=Plat&data=${V0_ID}&theme=auto`,
  );
});

test('the copy button puts the whole code on the clipboard', async ({ page }) => {
  await page.goto(`./?${QUERY}`);
  const section = await openSection(page);
  const shown = await section.getByRole('textbox').inputValue();

  expect(await copyCode(page, section)).toBe(shown);
});

test('the copied address shows the same result in a frame', async ({ page }) => {
  await page.goto(`./?${QUERY}`);
  const section = await openSection(page);
  const numbers = await results(page).allTextContents();
  const src = frameSrc(await copyCode(page, section));
  // An empty address would open the calculator with its defaults.
  expect(src).toContain('/embed/?');

  await page.goto(src);
  await expect(results(page).first()).toBeVisible();

  expect(await results(page).allTextContents()).toStrictEqual(numbers);
});

test('the code follows the result: another amount, another address', async ({ page }) => {
  await page.goto(`./?${QUERY}`);
  const section = await openSection(page);

  await page.goto(`./?${QUERY.replace('value=1000', 'value=2500')}`);
  const again = await openSection(page);

  expect(frameSrc(await again.getByRole('textbox').inputValue())).toContain('value=2500');
  expect(await section.count()).toBeGreaterThan(0);
});

test('the other scenarios offer the code too', async ({ page }) => {
  await page.goto(`./?mode=growth&values=2015:30000,2025:46000&target=2025&data=${V0_ID}`);

  const section = await openSection(page);

  expect(frameSrc(await section.getByRole('textbox').inputValue())).toContain('mode=growth');
});
