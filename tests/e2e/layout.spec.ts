/** NF-10: the page built by the script does not push the static text around (IKA-83). */
import { setTimeout } from 'node:timers/promises';
import { expect } from '@playwright/test';
import { results, test } from './helpers';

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

for (const viewport of SIZES) {
  test(`the first load does not shift the layout at ${viewport.width} px`, async ({ page }) => {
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

    await page.goto('./');
    await expect(results(page)).toBeVisible();
    await page.waitForLoadState('networkidle');

    const shifted = await page.locator('html').getAttribute('data-cls');
    expect(Number(shifted ?? '0')).toBeLessThan(CLS_LIMIT);
  });
}

test('a phone draws the chart below the screen only when it is scrolled to', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 823 });
  const scripts: string[] = [];
  page.on('request', (request) => scripts.push(new URL(request.url()).pathname));

  await page.goto('./');
  await expect(results(page)).toBeVisible();
  await page.waitForLoadState('networkidle');
  const atLoad = scripts.length;

  const canvas = page.locator('canvas').filter({ visible: true });
  await canvas.scrollIntoViewIfNeeded();

  // Chart.js sets an inline size on the canvas it draws on.
  await expect(canvas).toHaveAttribute('style', /height/u);
  expect(scripts.slice(atLoad).some((path) => path.endsWith('.js'))).toBe(true);
});
