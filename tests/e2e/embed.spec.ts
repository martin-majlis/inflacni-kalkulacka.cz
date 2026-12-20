/** UC-10: the embed, `/embed/` with the query of the calculator (AC-10.1 to AC-10.3). */
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { chartDrawn, results, test } from './helpers';

const STATES = [
  { name: 'single', query: `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}` },
  { name: 'multi', query: `mode=multi&values=2000-2026:1000&target=2026&data=${V0_ID}` },
  { name: 'growth', query: `mode=growth&values=2015:30000,2025:46000&target=2025&data=${V0_ID}` },
] as const;

const { query: SINGLE } = STATES[0];

async function open(page: Page, query: string): Promise<void> {
  await page.goto(`./embed/?${query}`);
  await expect(results(page).first()).toBeVisible();
  await chartDrawn(page);
}

for (const { name, query } of STATES) {
  test(`AC-10.1: the embed of ${name} shows the numbers of the calculator`, async ({ page }) => {
    await page.goto(`./?${query}`);
    await expect(results(page).first()).toBeVisible();
    const numbers = await results(page).allTextContents();

    await open(page, query);

    // The embed shows the result of the card; the calculator adds the nominal sum of the multi one.
    const shown = await results(page).allTextContents();
    expect(shown.length).toBeGreaterThan(0);
    expect(numbers).toEqual(expect.arrayContaining(shown));
    await expect(page.locator('.embed__source')).toContainText('Zdroj:');
    await expect(page.locator('figure.chart canvas').filter({ visible: true })).toHaveAttribute(
      'aria-label',
      /.+/u,
    );
  });
}

test('the embed has no form, no controls of the chart and is not indexed', async ({ page }) => {
  await open(page, SINGLE);

  await expect(
    page.locator('input:visible, select:visible, textarea:visible, form:visible'),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Stáhnout/u })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

test('AC-10.2: the embed sets no cookie and stores nothing', async ({ page, context }) => {
  await open(page, SINGLE);

  expect(await context.cookies()).toStrictEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('the link opens the same state in the calculator in a new tab', async ({ page, context }) => {
  await open(page, `${SINGLE}&title=Plat`);
  const link = page.getByRole('link', { name: 'Otevřít v kalkulačce' });
  await expect(link).toHaveAttribute('target', '_blank');

  const opened = context.waitForEvent('page');
  await link.click();
  const tab = await opened;
  await expect(results(tab).first()).toBeVisible();

  expect(new URL(tab.url()).pathname).toBe('/');
  expect(new URL(tab.url()).searchParams.get('title')).toBe('Plat');
  await expect(tab.locator('.author-note')).toContainText('Plat');
});

test('the text of the link author is shown as the calculator shows it', async ({ page }) => {
  await open(page, `${SINGLE}&title=Plat&desc=%3Cb%3Ebabi%C4%8Dka%3C%2Fb%3E`);

  await expect(page.locator('.author-note')).toContainText('<b>babička</b>');
  await expect(page.locator('.author-note b')).toHaveCount(0);
});

test('errors are explained, with the way to the calculator', async ({ page }) => {
  await page.goto('./embed/?year=abc&value=xyz');

  await expect(page.locator('.notice').first()).toBeVisible();
  await expect(page.locator('.result')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Otevřít v kalkulačce' })).toHaveAttribute(
    'href',
    /year=abc/u,
  );
});

test('theme=dark and theme=light override the scheme of the visitor', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, `${SINGLE}&theme=dark`);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, `${SINGLE}&theme=light`);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  expect(dark).not.toBe(light);
});

test('theme=auto follows the scheme of the visitor', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, `${SINGLE}&theme=auto`);

  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/u);
});

test('A1: the page around gets the height of the embed and can follow it', async ({ page }) => {
  await page.goto('./');
  const height = await page.evaluate(
    (src) =>
      // oxlint-disable-next-line promise/avoid-new -- waits for a message
      new Promise<number>((resolve) => {
        window.addEventListener('message', (event: MessageEvent<unknown>) => {
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a message of any shape
          const data = event.data as { type?: string; height?: number } | null;
          if (data?.type === 'ika-embed-height' && (data.height ?? 0) > 150) {
            resolve(data.height ?? 0);
          }
        });
        const frame = document.createElement('iframe');
        frame.src = src;
        frame.title = 'test';
        frame.style.height = '1200px';
        document.body.append(frame);
      }),
    `./embed/?${SINGLE}`,
  );

  expect(height).toBeGreaterThan(300);
  expect(height).toBeLessThan(1200);
});

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [320, 1280]) {
    test.describe(`axe, ${colorScheme}, ${String(width)} px`, () => {
      test.use({ colorScheme, viewport: { width, height: 900 } });

      for (const { name, query } of [...STATES, { name: 'errors', query: 'year=abc&value=xyz' }]) {
        test(name, async ({ page }) => {
          await page.goto(`./embed/?${query}&theme=${colorScheme}`);
          await expect(page.locator('.result__value, .notice').first()).toBeVisible();
          if (name !== 'errors') {
            await chartDrawn(page);
          }

          const { violations } = await new AxeBuilder({ page }).analyze();

          expect(
            violations
              .filter(({ impact }) => impact === 'serious' || impact === 'critical')
              .map(({ id, nodes }) => ({
                id,
                targets: nodes.map(({ target }) => target.join(' ')),
              })),
          ).toStrictEqual([]);
          // AC-10.3: nothing sticks out sideways.
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
          ).toBe(true);
        });
      }
    });
  }
}
