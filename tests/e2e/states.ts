/** The main states of the page, checked for accessibility and at 320 px. */
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { chartDrawn, results } from './helpers';

interface State {
  readonly name: string;
  readonly query: string;
  /** Brings the loaded page into the state, and waits until it is there. */
  readonly arrive: (page: Page) => Promise<void>;
}

async function hasResult(page: Page): Promise<void> {
  await expect(results(page).first()).toBeVisible();
  await chartDrawn(page);
}

async function hasErrors(page: Page): Promise<void> {
  await expect(
    page.locator('.field__error p, .notice').filter({ visible: true }).first(),
  ).toBeVisible();
}

async function tableWithRowError(page: Page): Promise<void> {
  await page.getByRole('radio', { name: 'Tabulka po letech' }).check();
  await page.getByRole('button', { name: 'Přidat řádek' }).click();
  await page.getByLabel('Rok, řádek 3').fill('20x0');
  await page.getByLabel('Částka v Kč, řádek 3').fill('1000');
  await page.getByLabel('Částka v Kč, řádek 3').press('Enter');
  await expect(page.locator('.multi-row__error').nth(2)).toContainText('Řádek 3');
}

/** Opens the section "Jak jsme to spočítali" (and the first row of the multi scenario). */
async function stepsOpened(page: Page): Promise<void> {
  await hasResult(page);
  const steps = page.locator('details.steps').filter({ visible: true });
  await steps.locator('> summary').click();
  // The body is built on the (asynchronous) toggle event: only then are the rows there to count.
  await expect(steps.locator('.steps__body > *').first()).toBeVisible();
  const row = steps.locator('.steps__item > summary').first();
  if ((await row.count()) > 0) {
    await row.click();
  }
  await expect(steps.locator('table').first()).toBeVisible();
}

/** The rent scenario has a table and no chart. */
async function rentResult(page: Page): Promise<void> {
  await expect(results(page).first()).toBeVisible();
  await expect(page.locator('.rent-table table').filter({ visible: true })).toBeVisible();
}

async function rentStepsOpened(page: Page): Promise<void> {
  await rentResult(page);
  await page.locator('details.steps').filter({ visible: true }).locator('> summary').click();
  await expect(page.locator('details.steps .steps__body > *').first()).toBeVisible();
}

const STATES: readonly State[] = [
  {
    name: 'single',
    query: `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`,
    arrive: hasResult,
  },
  {
    name: 'single with big numbers, forecast and an older data version',
    query: `mode=single&value=999999999999&year=1993&target=2033&data=${V0_ID}`,
    arrive: hasResult,
  },
  {
    name: 'multi, same amount',
    query: `mode=multi&values=2000-2026:1000&target=2026&data=${V0_ID}`,
    arrive: hasResult,
  },
  {
    name: 'multi, table with a row error',
    query: `mode=multi&values=2000:999999999999,2001:1&target=2033&data=${V0_ID}`,
    arrive: tableWithRowError,
  },
  {
    name: 'real change',
    query: `mode=growth&values=2015:30000,2025:46000&target=2025&data=${V0_ID}`,
    arrive: hasResult,
  },
  {
    name: 'real change with big numbers, forecast, A later than B and another comparison year',
    query: `mode=growth&values=2033:999999999999,1993:1&target=2030&data=${V0_ID}`,
    arrive: hasResult,
  },
  {
    name: 'one amount by another series',
    query: 'mode=single&series=wage&value=1000&year=2000&target=2025&data=2026-12-20',
    arrive: hasResult,
  },
  {
    name: 'multi, another series',
    query: 'mode=multi&series=wage&values=2000-2025:1000&target=2025&data=2026-12-20',
    arrive: hasResult,
  },
  {
    name: 'real change by another series',
    query: 'mode=growth&series=wage&values=2000:1000,2025:3000&target=2025&data=2026-12-20',
    arrive: hasResult,
  },
  {
    name: 'single, how it was calculated, with forecast',
    query: `mode=single&value=1000&year=2000&target=2033&data=${V0_ID}`,
    arrive: stepsOpened,
  },
  {
    name: 'multi, how it was calculated, one row opened',
    query: `mode=multi&values=2000-2026:1000&target=2026&data=${V0_ID}`,
    arrive: stepsOpened,
  },
  {
    name: 'real change, how it was calculated',
    query: `mode=growth&values=2015:30000,2025:46000&target=2025&data=${V0_ID}`,
    arrive: stepsOpened,
  },
  {
    name: 'one amount by another series, how it was calculated',
    query: 'mode=single&series=wage&value=1000&year=2000&target=2025&data=2026-12-20',
    arrive: stepsOpened,
  },
  {
    name: 'rent clause',
    query: `mode=rent&value=15000&year=2022&target=2026&data=${V0_ID}`,
    arrive: rentResult,
  },
  {
    name: 'rent clause, how it was calculated',
    query: `mode=rent&value=15000&year=2022&target=2026&data=${V0_ID}`,
    arrive: rentStepsOpened,
  },
  {
    name: 'rent clause, year without a final rate',
    query: `mode=rent&value=15000&year=2022&target=2027&data=${V0_ID}`,
    arrive: hasErrors,
  },
  { name: 'real change, errors', query: 'mode=growth&values=2015:abc,1800:1', arrive: hasErrors },
  { name: 'UC-12, errors at the fields', query: 'year=abc&value=xyz', arrive: hasErrors },
  { name: 'UC-12, unknown mode', query: 'mode=foo', arrive: hasErrors },
];

export { STATES };
