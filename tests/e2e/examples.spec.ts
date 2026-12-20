/**
 * IKA-113: the page of examples. It works from the root and from the `/beta/` alias; the links of
 * its examples are pinned to the real data, so the tests of the links run on the build with the
 * data of `public/data` (`/real/`, `scripts/build-e2e.mjs`).
 */
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { EXAMPLES } from '../../src/examples';
import { linkHref } from '../../src/examples/link';
import { results, test } from './helpers';

const BASES = [
  { name: 'root', prefix: './' },
  { name: 'beta alias', prefix: '/beta/' },
] as const;

for (const { name, prefix } of BASES) {
  test.describe(`page of examples, ${name}`, () => {
    test('opens from the footer of the calculator and links back', async ({ page }) => {
      await page.goto(prefix);
      await expect(results(page)).toBeVisible();

      await page.locator('footer').getByRole('link', { name: 'Příklady' }).click();

      await expect(page).toHaveURL(new RegExp(`${prefix.replace('./', '/')}priklady/$`, 'u'));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'Příklady: reálné řady v kalkulačce',
      );

      await page
        .getByRole('navigation', { name: 'Hlavní' })
        .getByRole('link', { name: 'Kalkulačka' })
        .click();
      await expect(results(page)).toBeVisible();
    });

    test('does not shift the layout while it loads and has no horizontal scroll', async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'Only Chromium reports layout shifts.');
      await page.setViewportSize({ width: 320, height: 568 });
      await page.addInitScript(() => {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- not in the DOM types
            const { value } = entry as PerformanceEntry & { readonly value: number };
            const root = document.documentElement;
            root.dataset.cls = String(Number(root.dataset.cls ?? '0') + value);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });

      await page.goto(`${prefix}priklady/`);
      await page.waitForLoadState('networkidle');

      expect(Number((await page.locator('html').getAttribute('data-cls')) ?? '0')).toBe(0);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test('hides the navigation and the buttons in print', async ({ page }) => {
      await page.goto(`${prefix}priklady/`);
      await page.emulateMedia({ media: 'print' });

      await expect(page.locator('.site-nav')).toBeHidden();
      await expect(page.locator('.example__link .btn').first()).toBeHidden();
      await expect(page.locator('.example__chart').first()).toBeHidden();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });
  });
}

async function severeViolations(page: Page): Promise<unknown[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(' ')) }));
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`page of examples, ${colorScheme} theme`, () => {
    test.use({ colorScheme });

    for (const width of [320, 1280]) {
      test(`axe at ${width} px`, async ({ page }) => {
        // The open charts are live frames of the app.
        test.slow();
        await page.setViewportSize({ width, height: 800 });
        await page.goto('./priklady/');

        expect(await severeViolations(page)).toStrictEqual([]);
      });
    }
  });
}

test('works without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('./priklady/');

  await expect(page.locator('#minimalni-mzda')).toContainText('+103,5');
  await expect(page.locator('#benzin')).toContainText('Odvozeno');
  await expect(page.locator('#obrana')).toContainText('vládního návrhu');
  await context.close();
});

/**
 * A consistency check, not an independent one: the page and the application share the code of the
 * calculation, so this proves that the link opens what the page announces. The numbers themselves
 * are checked by hand-computed values in tests/unit/examples-links.test.ts.
 */
test.describe('every link leads to the result shown on the page', () => {
  for (const example of EXAMPLES) {
    for (const link of example.links) {
      test(`${example.id}: ${link.id}`, async ({ page }) => {
        await page.goto('/real/priklady/');
        const button = page.locator(`a.btn[href="${linkHref(example, link)}"]`);
        const headline = await button.locator('xpath=ancestor::li//strong').textContent();
        const mode = link.mode ?? 'growth';

        await button.click();

        await expect(page).toHaveURL(
          new RegExp(`^http://localhost:\\d+/real/\\?mode=${mode}&`, 'u'),
        );
        // The calculator writes the sum of a multi link in `Kč`, the page in the unit of the example.
        const shown = mode === 'growth' ? (headline ?? '') : /\d/u;
        await expect(results(page).first()).toContainText(shown);
        await expect(page.locator('.author-note__title')).toHaveText(link.title);
        await expect(page.locator('.author-note__desc')).toHaveText(link.desc);
        await expect(page.locator('.notice').filter({ visible: true })).toHaveCount(0);
      });
    }
  }
});

/** IKA-130: the budget links carry whole crowns (hundreds of billions), which must fit at 320 px. */
test.describe('budget links at 320 px', () => {
  for (const example of EXAMPLES.filter(({ group }) => group === 'budget')) {
    for (const link of example.links) {
      test(`${example.id}: ${link.id} has no horizontal scroll`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto(`/real/priklady/${linkHref(example, link)}`);
        await expect(results(page).first()).toContainText(/\d/u);

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  }
});
