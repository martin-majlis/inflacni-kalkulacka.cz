/**
 * MVP-2 journeys across features (UC-05 to UC-07, UC-11): the citation, the series, the forecast
 * label and the methodology page, with data version V0 and the synthetic set TEST-W.
 */
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { chartDrawn, clipboardText, messages, queryOf, results, test } from './helpers';

const WAGE_ID = '2026-12-20';

/** Presses "copy the sentence with the citation" and returns what went to the clipboard. */
async function copyCitation(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Kopírovat větu s citací' }).click();
  await expect(page.locator('.share__status')).not.toBeEmpty();
  // The sentence uses no-break spaces in numbers.
  const copied = await clipboardText(page);
  return copied.replaceAll('\u00A0', ' ');
}

/** The canonical URL at the end of a citation. */
function linkIn(citation: string): string {
  const [link] = /https?:\/\/\S+/u.exec(citation) ?? [];
  expect(link, 'the citation holds a link').toBeDefined();
  return link ?? '';
}

test('AC-05.1: the citation names amounts, years, source and data version, and its link reopens the result', async ({
  page,
  browser,
  errors,
}) => {
  await page.goto(`./?mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`);
  await expect(results(page)).toHaveText('2 145 Kč');

  const citation = await copyCitation(page);

  expect(citation).toContain('1 000 Kč');
  expect(citation).toContain('2 145 Kč');
  expect(citation).toContain('2000');
  expect(citation).toContain('2025');
  expect(citation).toContain('ČSÚ');
  expect(citation).toContain('14. 12. 2026');
  expect(citation).not.toMatch(/prognóz|předpoklad/u);

  const other = await browser.newContext({ locale: 'cs-CZ' });
  other.on('weberror', (webError) => errors.push(webError.error().message));
  const recipient = await other.newPage();
  await recipient.goto(linkIn(citation));
  await expect(results(recipient)).toHaveText('2 145 Kč');
  expect(queryOf(recipient)).toBe(queryOf(page));
  await other.close();
});

test('AC-05.2, 06.0: a forecast is labelled "odhad" in the result and called so in the citation', async ({
  page,
}) => {
  await page.goto(`./?mode=single&value=1000&year=2025&target=2030&data=${V0_ID}`);

  await expect(results(page)).toHaveText('1 106 Kč');
  await expect(page.locator('.result--forecast .tag').filter({ visible: true })).toHaveText(
    'odhad',
  );
  expect(await copyCitation(page)).toMatch(/prognóz|předpoklad/u);
});

test('AC-07.3, 07.5: the wage series is named in the citation and never called inflation', async ({
  page,
}) => {
  await page.goto(`./?mode=single&series=wage&value=1000&year=2000&target=2025&data=${WAGE_ID}`);
  await expect(results(page)).toHaveText('4 000 Kč');
  await expect(page.getByText('Podle cen (inflace): 2 145 Kč')).toBeVisible();

  const citation = await copyCitation(page);

  expect(citation).toContain('průměrné mzdy');
  expect(citation).toContain('4 000 Kč');
  expect(citation).toContain('20. 12. 2026');
  expect(citation).not.toMatch(/inflac(?!ni-kalkulacka)/iu);
});

test('AC-07.6: the wage series sums amounts by year', async ({ page }) => {
  await page.goto(
    `./?mode=multi&series=wage&values=2000:1000,2025:1000&target=2025&data=${WAGE_ID}`,
  );

  await expect(results(page)).toHaveText(['2 000 Kč', '5 000 Kč']);
});

test('AC-07.7: the wage series compares the change with the growth of wages, not "reálně"', async ({
  page,
}) => {
  await page.goto(
    `./?mode=growth&series=wage&values=2000:1000,2025:3000&target=2025&data=${WAGE_ID}`,
  );
  await expect(results(page).first()).toBeVisible();
  await chartDrawn(page);

  await expect(results(page)).toHaveText(/^−25,0\s%$/u);
  const shown = ((await page.locator('main').textContent()) ?? '').replaceAll(/\s/gu, ' ');

  expect(shown).toContain('+200,0 %');
  await expect(page.locator('main')).not.toContainText('reálně');
});

test('AC-07.8: a wage target above the last final year is an error without a result', async ({
  page,
}) => {
  await page.goto(`./?mode=single&series=wage&value=1000&year=2000&target=2030&data=${WAGE_ID}`);

  await expect(messages(page).first()).toBeVisible();
  await expect(results(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Použít rok 2025' })).toBeVisible();
});

test('a journey: series and mode switches keep the URL, reload and history agree', async ({
  page,
}) => {
  await page.goto(`./?mode=single&value=1000&year=2000&target=2025&data=${WAGE_ID}`);
  await expect(results(page)).toHaveText('2 145 Kč');

  await page.getByLabel('Přepočítat podle').selectOption('wage');
  await expect(results(page)).toHaveText('4 000 Kč');
  await page.getByRole('radio', { name: 'Reálná změna' }).check();
  await expect.poll(() => queryOf(page)).toContain('mode=growth');
  expect(queryOf(page)).toContain('series=wage');
  expect(queryOf(page)).toContain(`data=${WAGE_ID}`);

  await page.reload();
  await expect(page.getByLabel('Přepočítat podle')).toHaveValue('wage');
  await expect(page.getByRole('radio', { name: 'Reálná změna' })).toBeChecked();

  await page.goBack();
  await expect(page.getByRole('radio', { name: 'Jedna částka' })).toBeChecked();
  expect(queryOf(page)).toContain('mode=single');
  await page.goForward();
  expect(queryOf(page)).toContain('series=wage');
  await expect(page.getByRole('radio', { name: 'Reálná změna' })).toBeChecked();
});

test('AC-04.1 and UC-05: the citation of a real change reopens it in a new window', async ({
  page,
  browser,
  errors,
}) => {
  await page.goto(`./?mode=growth&values=2015:30000,2025:46000&target=2025&data=${V0_ID}`);
  await expect(results(page)).toHaveText(/^−1,4\s%$/u);
  const shown = ((await page.locator('main').textContent()) ?? '').replaceAll(/\s/gu, ' ');
  expect(shown).toContain('+53,3 %');

  const citation = await copyCitation(page);

  expect(citation).toContain('30 000 Kč');
  expect(citation).toContain('46 000 Kč');
  expect(citation).toContain('1,4 %');
  const other = await browser.newContext({ locale: 'cs-CZ' });
  other.on('weberror', (webError) => errors.push(webError.error().message));
  const recipient = await other.newPage();
  await recipient.goto(linkIn(citation));
  await expect(results(recipient)).toHaveText(/^−1,4\s%$/u);
  await other.close();
});

test('AC-11.2: the update date of the footer is the date of the methodology page', async ({
  page,
}) => {
  await page.goto('./');
  await expect(results(page)).toBeVisible();
  const dates = await page
    .locator('footer time')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('datetime')));

  await page.locator('footer').getByRole('link', { name: 'Metodika a zdroje' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Metodika a zdroje dat');

  const methodology = await page
    .locator('footer time')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('datetime')));
  expect(dates.length).toBeGreaterThan(0);
  expect(methodology).toStrictEqual(dates);
  await expect(page.locator('main time').first()).toBeVisible();
});
