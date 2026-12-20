/**
 * IKA-132: amounts of billions of crowns (11-12 digits, the budget examples) in the table of
 * "amounts by year": the inputs show the whole number and the tables that scroll are reachable.
 */
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { test } from './helpers';
import { amountOf } from './multi-parts';

const QUERY = `./?mode=multi&values=2000:309680000000,2001:155950000000,2002:50840000000&target=2025&data=${V0_ID}`;

for (const width of [320, 1280]) {
  test.describe(`12-digit amounts at ${width} px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(QUERY);
      await expect(amountOf(page, 1)).toHaveValue(/^309\s680\s000\s000$/u);
    });

    test('the inputs show the whole number', async ({ page }) => {
      const widths = await page
        .locator('input[name="row-amount"]')
        .evaluateAll((inputs) =>
          inputs.map((input) => ({ scroll: input.scrollWidth, client: input.clientWidth })),
        );

      expect(widths).toHaveLength(3);
      for (const { scroll, client } of widths) {
        expect(scroll).toBeLessThanOrEqual(client);
      }
    });

    test('the table that scrolls is a focusable, labelled region', async ({ page }) => {
      const wrap = page.locator('.multi-table').locator('xpath=ancestor::div[@role="region"]');

      await expect(wrap).toHaveAttribute('tabindex', '0');
      await expect(wrap).toHaveAttribute('aria-label', 'Částky po letech');
    });

    test('has no serious accessibility violations and no page scroll', async ({ page }) => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      const severe = violations.filter(
        ({ impact }) => impact === 'serious' || impact === 'critical',
      );
      expect(severe.map(({ id }) => id)).toStrictEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
}
