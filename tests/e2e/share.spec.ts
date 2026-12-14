/** UC-03, sharing a result (AC-03.1, 03.2, 03.4) in the "one amount" scenario. */
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { collectErrors, copyLink, queryOf, results, singleForm, test } from './helpers';

const START = `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`;

/** Numbers and form of the page, for comparison. */
async function screen(page: Page) {
  const { amount, year, target } = singleForm(page);
  return {
    result: await results(page).textContent(),
    amount: await amount.inputValue(),
    year: await year.inputValue(),
    target: await target.inputValue(),
    query: queryOf(page),
  };
}

test('AC-03.1: the copied link shows the same in a new anonymous window', async ({
  page,
  browser,
  errors,
}) => {
  await page.goto(`./?${START}`);
  const { amount, year, target } = singleForm(page);
  await amount.fill('12345,67');
  await amount.blur();
  await year.selectOption('1995');
  await target.selectOption('2030');
  await expect.poll(() => queryOf(page)).toContain('value=12345.67&year=1995&target=2030');
  const link = await copyLink(page);

  const other = await browser.newContext({ locale: 'cs-CZ' });
  collectErrors(other, errors);
  const recipient = await other.newPage();
  await recipient.goto(link);
  await expect(results(recipient)).toBeVisible();

  expect(await screen(recipient)).toStrictEqual(await screen(page));
  await other.close();
});

/** Waits until `written` is in the address and checks that the copied link is that address. */
async function expectLinkIsAddress(page: Page, written: string): Promise<void> {
  await expect.poll(() => queryOf(page)).toContain(written);
  expect(await copyLink(page)).toBe(page.url());
}

test('AC-03.2: the address is the copied link after every change', async ({ page }) => {
  await page.goto(`./?${START}`);
  const { amount, year, target } = singleForm(page);

  await amount.fill('500');
  await expectLinkIsAddress(page, 'value=500&');
  await year.selectOption('2010');
  await expectLinkIsAddress(page, 'year=2010&');
  await target.selectOption('2015');
  await expectLinkIsAddress(page, 'target=2015&');
});

test('AC-03.4: Back returns the previous confirmed state', async ({ page }) => {
  await page.goto(`./?${START}`);
  await expect(results(page)).toHaveText('2 145 Kč');
  const before = await screen(page);

  await singleForm(page).target.selectOption('2000');
  await expect(results(page)).toHaveText('1 000 Kč');
  await page.goBack();

  await expect(results(page)).toHaveText('2 145 Kč');
  expect(await screen(page)).toStrictEqual(before);
});
