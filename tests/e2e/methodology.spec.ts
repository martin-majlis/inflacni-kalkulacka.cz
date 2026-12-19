/** UC-11: the methodology page works from the root and from the `/beta/` alias, with and without a link. */
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { results, test } from './helpers';

const BASES = [
  { name: 'root', prefix: './' },
  { name: 'beta alias', prefix: '/beta/' },
] as const;

for (const { name, prefix } of BASES) {
  test.describe(`methodology page, ${name}`, () => {
    test('opens from the footer of the calculator and links back', async ({ page }) => {
      await page.goto(prefix);
      await expect(results(page)).toBeVisible();

      await page.locator('footer').getByRole('link', { name: 'Metodika a zdroje' }).click();

      await expect(page).toHaveURL(new RegExp(`${prefix.replace('./', '/')}metodika/$`, 'u'));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Metodika a zdroje dat');
      await expect(page.locator('footer time')).toBeVisible();

      await page
        .getByRole('navigation', { name: 'Hlavní' })
        .getByRole('link', { name: 'Kalkulačka' })
        .click();
      await expect(results(page)).toBeVisible();
    });

    test('every link of the page leads somewhere', async ({ page, request }) => {
      await page.goto(`${prefix}metodika/`);
      const hrefs = await page
        .locator('a[href]')
        .evaluateAll((links) =>
          links.map((link) => (link instanceof HTMLAnchorElement ? link.href : '')),
        );
      const local = [...new Set(hrefs)].filter((href) =>
        href.startsWith(new URL(page.url()).origin),
      );

      expect(local.length).toBeGreaterThan(5);
      const statuses = await Promise.all(
        local.map(async (href) => {
          const response = await request.get(href);
          return response.status();
        }),
      );
      expect(statuses.filter((status) => status !== 200)).toStrictEqual([]);
      const ids = await page.locator('[id]').evaluateAll((nodes) => nodes.map(({ id }) => id));
      for (const href of hrefs.filter((link) => link.includes('#'))) {
        expect(ids, href).toContain(new URL(href).hash.slice(1));
      }
    });

    test('has the styles of the site and no horizontal scroll on a narrow phone', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto(`${prefix}metodika/`);

      await expect(page.locator('.panel').first()).toHaveCSS('border-top-width', '1px');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);

      // Nothing sticks out of the screen, not even inside a clipped box (a long web address).
      const wide = await page.evaluate(() =>
        [...document.querySelectorAll('main *')]
          .filter((node) => node.getBoundingClientRect().right > window.innerWidth + 1)
          .filter((node) => node.closest('.formula, .table-wrap, [tabindex]') === null)
          .map((node) => `${node.tagName}.${node.className}`),
      );
      expect(wide).toStrictEqual([]);
    });

    test('does not shift the layout while it loads', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Only Chromium reports layout shifts.');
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

      await page.goto(`${prefix}metodika/`);
      await page.waitForLoadState('networkidle');

      expect(Number((await page.locator('html').getAttribute('data-cls')) ?? '0')).toBe(0);
    });

    test('hides the navigation in print', async ({ page }) => {
      await page.goto(`${prefix}metodika/`);
      await page.emulateMedia({ media: 'print' });

      await expect(page.locator('.site-nav')).toBeHidden();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });

    test('does not print an address twice in print', async ({ page }) => {
      await page.goto(`${prefix}metodika/`);
      await page.emulateMedia({ media: 'print' });

      const after = await page
        .locator('a.url')
        .first()
        .evaluate((link) => getComputedStyle(link, '::after').content);

      expect(after).toBe('none');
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
  test.describe(`methodology page, ${colorScheme} theme`, () => {
    test.use({ colorScheme });

    for (const { name, prefix } of BASES) {
      test(`axe: ${name}`, async ({ page }) => {
        await page.goto(`${prefix}metodika/`);

        expect(await severeViolations(page)).toStrictEqual([]);
      });

      test(`axe at 320 px: ${name}`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 568 });
        await page.goto(`${prefix}metodika/`);

        expect(await severeViolations(page)).toStrictEqual([]);
      });
    }
  });
}

test('works without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('./metodika/');

  await expect(page.locator('#cpi')).toContainText('CEN0101H');
  await expect(page.locator('#hodnoty')).toContainText('2025');
  await context.close();
});
