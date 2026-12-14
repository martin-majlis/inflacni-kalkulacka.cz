/** NF-10: the page built by the script does not push the static text around (IKA-83). */
import { setTimeout } from 'node:timers/promises';
import { expect } from '@playwright/test';
import { chartDrawn, results, test } from './helpers';

/** Long enough for the static page to be painted before the script builds the calculator. */
const SCRIPT_DELAY_MS = 500;
/** "Good" Cumulative Layout Shift. */
const CLS_LIMIT = 0.1;

// Phones of Lighthouse, a narrow one with a two-line scenario switch, and a desktop.
const SIZES = [
  { width: 412, height: 823 },
  { width: 320, height: 568 },
  { width: 1350, height: 940 },
];

const FIRST_LOADS = [
  { name: 'one amount', query: '' },
  { name: 'real change', query: '?mode=growth&values=2015:30000,2025:46000&target=2025' },
];

for (const viewport of SIZES) {
  for (const { name, query } of FIRST_LOADS) {
    test(`the first load does not shift the layout at ${viewport.width} px: ${name}`, async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'Only Chromium reports layout shifts.');
      await page.setViewportSize(viewport);
      await page.route('**/assets/*.js', async (route) => {
        await setTimeout(SCRIPT_DELAY_MS);
        await route.continue();
      });
      await page.addInitScript(() => {
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- not in the DOM types
            const { value } = entry as PerformanceEntry & { readonly value: number };
            // The root element does not exist yet when this script starts.
            const root = document.documentElement;
            root.dataset.cls = String(Number(root.dataset.cls ?? '0') + value);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });

      await page.goto(`./${query}`);
      await expect(results(page)).toBeVisible();
      await page.waitForLoadState('networkidle');

      const shifted = await page.locator('html').getAttribute('data-cls');
      expect(Number(shifted ?? '0')).toBeLessThan(CLS_LIMIT);
    });
  }
}

const PHONE = { width: 412, height: 823 };

test('a phone draws the chart below the screen only when it is scrolled to', async ({ page }) => {
  await page.setViewportSize(PHONE);

  await page.goto('./');
  await expect(results(page)).toBeVisible();
  await page.waitForLoadState('networkidle');

  // Chart.js sets an inline size on the canvas it draws on.
  await expect(page.locator('canvas').filter({ visible: true })).not.toHaveAttribute('style');
  await chartDrawn(page);
});

for (const [name, query] of [
  ['one amount', ''],
  ['amounts by year', '?mode=multi&values=2000-2026:1000&target=2026'],
] as const) {
  test(`a phone prints the chart that was never on screen: ${name}`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium prints to PDF.');
    await page.setViewportSize(PHONE);
    const chunk = page.waitForResponse(/\/assets\/common-.*\.js$/u);
    await page.goto(`./${query}`);
    await expect(results(page).first()).toBeVisible();
    const response = await chunk;
    await response.finished();
    await page.waitForLoadState('networkidle');
    const canvas = page.locator('canvas').filter({ visible: true });
    await expect(canvas).not.toHaveAttribute('style');

    await page.emulateMedia({ media: 'print' });
    await page.pdf();

    await expect(canvas).toHaveAttribute('style', /height/u);
    // A canvas still of its size on a larger screen stays in its box, clear of the legend (IKA-90).
    const overflow = await canvas.evaluate((node: HTMLCanvasElement) => {
      node.style.width = '3000px';
      node.style.height = '900px';
      const own = node.getBoundingClientRect();
      const box = node.parentElement?.getBoundingClientRect();
      return box === undefined
        ? Number.NaN
        : Math.max(own.right - box.right, own.bottom - box.bottom);
    });
    expect(overflow).toBeLessThanOrEqual(0.5);
    const painted = await canvas.evaluate((node: HTMLCanvasElement) => {
      const context = node.getContext('2d');
      return context?.getImageData(0, 0, node.width, node.height).data.some((byte) => byte !== 0);
    });
    expect(painted).toBe(true);
  });
}

test('the table by year with estimates fits a 320 px phone (IKA-79)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./?mode=multi&values=2000-2030:1000&target=2030');
  await expect(results(page).first()).toBeVisible();

  const total = page.locator('.multi-table tfoot th');
  await expect(total.locator('.tag')).toBeVisible();
  const wider = await page
    .locator('.table-wrap', { has: page.locator('.multi-table') })
    .evaluate((node) => node.scrollWidth - node.clientWidth);
  expect(wider).toBeLessThanOrEqual(0);
});
