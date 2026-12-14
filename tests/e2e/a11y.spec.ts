/** NF-05, NF-09: no serious or critical axe violation in the main states, light and dark. */
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import { test } from './helpers';
import { STATES } from './states';

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`${colorScheme} theme`, () => {
    test.use({ colorScheme });

    for (const { name, query, arrive } of STATES) {
      test(`axe: ${name}`, async ({ page }) => {
        await page.goto(`./?${query}`);
        await arrive(page);

        const { violations } = await new AxeBuilder({ page }).analyze();

        const severe = violations
          .filter(({ impact }) => impact === 'serious' || impact === 'critical')
          .map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(' ')) }));
        expect(severe).toStrictEqual([]);
      });
    }
  });
}
