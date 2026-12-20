/**
 * IKA-131: the charts on the page of examples are frames of the embed, loaded when they come near
 * the screen. They run on the real data build (`/real/`): the links are pinned to a real version.
 */
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { test } from './helpers';

const PAGE = '/real/priklady/';

/** The frame number `index` with its chart drawn. */
async function chartOf(page: Page, index: number) {
  const frame = page.locator('iframe.example__frame').nth(index);
  await frame.scrollIntoViewIfNeeded();
  await expect(frame.contentFrame().locator('canvas[aria-label]')).toBeVisible({ timeout: 15_000 });
  return frame;
}

/** How many of the frames of closed disclosures have started loading the embed. */
const startedInClosed = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLIFrameElement>('details:not([open]) iframe')].filter(
        (frame) => frame.contentDocument?.location.href.includes('/embed/') === true,
      ).length,
  );

test('a chart appears when its frame is scrolled into view, a closed one loads nothing', async ({
  page,
}) => {
  await page.goto(PAGE);
  await chartOf(page, 0);

  expect(await page.locator('details.example__chart:not([open]) iframe').count()).toBeGreaterThan(
    0,
  );
  expect(await startedInClosed(page)).toBe(0);

  // Opening a closed disclosure loads its chart.
  const second = page.locator('#minimalni-mzda details.example__chart').nth(1);
  await expect(second).not.toHaveAttribute('open');
  await second.locator('summary').click();
  await expect(second.locator('iframe').contentFrame().locator('canvas[aria-label]')).toBeVisible({
    timeout: 15_000,
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`charts, ${colorScheme} theme`, () => {
    test.use({ colorScheme });

    for (const width of [320, 1280]) {
      test(`axe with a chart at ${width} px, no horizontal scroll`, async ({ page }) => {
        // 26 frames of the app are a lot of work for axe on a loaded machine.
        test.slow();
        await page.setViewportSize({ width, height: 800 });
        await page.goto(PAGE);
        await chartOf(page, 0);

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
    }
  });
}

test('a frame does not move the layout when it loads', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(PAGE);
  const frame = page.locator('iframe.example__frame').first();
  await frame.scrollIntoViewIfNeeded();
  const before = await frame.boundingBox();
  await expect(frame.contentFrame().locator('canvas[aria-label]')).toBeVisible({ timeout: 15_000 });

  const after = await frame.boundingBox();

  expect(after?.height).toBe(before?.height);
});

test('without JavaScript the frames are hidden and the link to the calculator stays', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const embeds: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/embed/')) {
      embeds.push(request.url());
    }
  });
  await page.goto(PAGE);
  await page.waitForLoadState('networkidle');
  expect(embeds).toStrictEqual([]);

  await expect(page.locator('details.example__chart').first()).toBeHidden();
  await expect(page.locator('#minimalni-mzda a.btn').first()).toBeVisible();
  await context.close();
});
