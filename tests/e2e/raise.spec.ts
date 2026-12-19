/**
 * IKA-97 "Stačilo mi zvýšení platu?": the example, the comparison with prices and the average
 * wage (synthetic set TEST-W), its citation, and axe at both widths in both themes.
 */
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chartDrawn, clipboardText, queryOf, results, test } from './helpers';

const WAGE_ID = '2026-12-20';
const LINK = `./?mode=growth&values=2015:30000,2025:46000&target=2025&data=${WAGE_ID}`;

const raise = (page: Page) => page.locator('.raise');

test('the example fills the question and shows the comparison with prices', async ({ page }) => {
  await page.goto('./?mode=growth');
  await page.getByRole('button', { name: 'Stačilo mi zvýšení platu?' }).click();

  await expect(results(page)).toHaveText(/%$/u);
  expect(queryOf(page)).toContain('mode=growth&values=2022:40000,2025:46000&target=2025');
  await expect(raise(page)).toContainText('potřeba');
  await expect(raise(page)).toContainText('Průměrná inflace není vaše osobní inflace');
  await expect(raise(page)).not.toContainText('medián');
});

test('the comparison names the needed amount and the average wage, and is cited', async ({
  page,
}) => {
  await page.goto(LINK);
  await expect(results(page)).toHaveText(/^−1,4\s%$/u);
  await chartDrawn(page);

  const text = ((await raise(page).textContent()) ?? '').replaceAll(/\s/gu, ' ');
  expect(text).toContain('Srovnání s cenami a průměrnou mzdou');
  expect(text).toContain('potřeba 46 651 Kč, tedy o 55,5 % víc');
  expect(text).toContain('z 28 000 Kč na 40 000 Kč, tedy o 42,9 %');
  expect(text).toContain('Není to medián ani čistá mzda');

  await page.getByRole('button', { name: 'Kopírovat větu s citací' }).click();
  await expect(page.locator('.share__status')).not.toBeEmpty();
  const copied = await clipboardText(page);
  const citation = copied.replaceAll(/\s/gu, ' ');
  expect(citation).toContain('potřeba 46 651 Kč');
  expect(citation).toContain('vzrostla o 42,9 %');
  expect(citation).toContain('Test, TEST-W');

  await page.locator('.steps > summary').filter({ visible: true }).click();
  await expect(page.locator('.steps[open]')).toContainText('Potřebná částka v roce 2025');
});

test('without wage data the comparison with prices stays', async ({ page }) => {
  await page.goto('./?mode=growth&values=1996:1000,2025:3000&target=2025&data=2026-12-20');

  await expect(raise(page)).toContainText('Srovnání s cenami');
  await expect(raise(page)).not.toContainText('průměrná mzda vzrostla');
  await expect(raise(page)).not.toContainText('medián');
});

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [320, 1280]) {
    test(`axe: the comparison, ${colorScheme}, ${String(width)} px`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(LINK);
      await expect(raise(page)).toBeVisible();
      await page.locator('.steps > summary').filter({ visible: true }).click();

      const { violations } = await new AxeBuilder({ page }).analyze();

      expect(
        violations
          .filter(({ impact }) => impact === 'serious' || impact === 'critical')
          .map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(' ')) })),
      ).toStrictEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    });
  }
}
