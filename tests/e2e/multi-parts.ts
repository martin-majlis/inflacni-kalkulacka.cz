/** The table of "amounts by year", as the tests of UC-02 and its timing use it. */
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';

const rows = (page: Page) => page.locator('.multi-row');
const amountOf = (page: Page, row: number) => page.getByLabel(`Částka v Kč, řádek ${String(row)}`);
const yearOf = (page: Page, row: number) => page.getByLabel(`Rok, řádek ${String(row)}`);

/** 100 items `year:amount`; the years repeat, as the series has fewer than 100 of them. */
const HUNDRED = Array.from({ length: 100 }, (_, index) => ({
  year: 2000 + (index % 25),
  amount: 1000 + index,
}));
const HUNDRED_SUMS = ['104 950 Kč', '170 693 Kč'];

async function openTable(page: Page): Promise<void> {
  await page.goto(`./?mode=multi&values=2000:1000&target=2025&data=${V0_ID}`);
  await page.getByRole('radio', { name: 'Tabulka po letech' }).check();
  await expect(rows(page)).toHaveCount(1);
}

export { amountOf, HUNDRED, HUNDRED_SUMS, openTable, rows, yearOf };
