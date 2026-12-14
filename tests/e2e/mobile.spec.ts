/** NF-01: usable from 320 px without a horizontal scroll of the page. */
import { expect } from '@playwright/test';
import { test } from './helpers';
import { STATES } from './states';

test.use({ viewport: { width: 320, height: 640 } });

for (const { name, query, arrive } of STATES) {
  test(`320 px: ${name}`, async ({ page }, testInfo) => {
    await page.goto(`./?${query}`);
    await arrive(page);

    await testInfo.attach('320px', {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
