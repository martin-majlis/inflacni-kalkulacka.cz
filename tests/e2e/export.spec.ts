/** UC-09: the picture of a chart downloaded as a PNG, in every scenario and in both colour schemes. */
import { readFile } from 'node:fs/promises';
import { expect } from '@playwright/test';
import type { Download, Page } from '@playwright/test';
import { chartDrawn, test } from './helpers';

const OLD = 'data=2026-12-14';
const WAGE = 'data=2026-12-20';
const PNG_SIGNATURE = '89504e470d0a1a0a';
const SCENARIOS: readonly (readonly [string, string, RegExp])[] = [
  ['one amount', `mode=single&value=1000&year=2000&target=2025&${OLD}`, /2145-kc-2025\.png$/u],
  [
    'amounts by year',
    `mode=multi&values=2000-2002:1000&target=2025&${OLD}`,
    /^inflacni-kalkulacka-[a-z0-9-]+\.png$/u,
  ],
  [
    'real change',
    `mode=growth&values=2015:30000,2025:46000&target=2025&${OLD}`,
    /^inflacni-kalkulacka-[a-z0-9-]+\.png$/u,
  ],
  [
    'one amount, a forecast',
    `mode=single&value=1000&year=2020&target=2026&${OLD}`,
    /-odhad-2026\.png$/u,
  ],
  [
    'real change, a forecast',
    `mode=growth&values=2015:30000,2020:46000&target=2026&${OLD}`,
    /-odhad-2026\.png$/u,
  ],
  [
    'wage series with prices',
    `mode=single&value=1000&year=2000&target=2025&series=wage&${WAGE}`,
    /^inflacni-kalkulacka-[a-z0-9-]+\.png$/u,
  ],
];

const exportButton = (page: Page) =>
  page.getByRole('button', { name: 'Stáhnout graf (PNG)' }).filter({ visible: true });

/** Presses the button and waits for the file. */
async function download(page: Page): Promise<Download> {
  await chartDrawn(page);
  const saved = page.waitForEvent('download');
  await exportButton(page).click();
  return saved;
}

/** Size and lightness of the picture, found by decoding it in the page. */
async function inspect(page: Page, path: string) {
  const file = await readFile(path);
  const bytes = file.toString('base64');
  return page.evaluate(async (data) => {
    const response = await fetch(`data:image/png;base64,${data}`);
    const blob = await response.blob();
    const image = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(image, 0, 0);
    const pixels =
      ctx?.getImageData(0, 0, image.width, image.height).data ?? new Uint8ClampedArray();
    // The margin on the left is empty.
    let dark = 0;
    for (let row = 0; row < image.height; row += 1) {
      for (let column = 0; column < 90; column += 1) {
        dark += (pixels[(row * image.width + column) * 4] ?? 255) < 250 ? 1 : 0;
      }
    }
    const corner = [pixels[0], pixels[1], pixels[2], pixels[3]];
    return { width: image.width, height: image.height, corner, dark };
  }, bytes);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} page`, () => {
    test.use({ colorScheme: scheme });

    for (const [name, query, filename] of SCENARIOS) {
      test(`downloads the chart of ${name} as a white PNG`, async ({ page }) => {
        await page.goto(`./?${query}`);
        const file = await download(page);

        expect(file.suggestedFilename()).toMatch(filename);
        const path = await file.path();

        const bytes = await readFile(path);

        expect(bytes.subarray(0, 8).toString('hex')).toBe(PNG_SIGNATURE);

        const picture = await inspect(page, path);

        expect(picture.width).toBe(2400);
        expect(picture.height).toBeGreaterThan(1500);
        // White, whatever the scheme of the page is.
        expect(picture.corner).toStrictEqual([255, 255, 255, 255]);
        expect(picture.dark).toBe(0);
        await expect(page.getByText('Obrázek grafu stažen.')).toBeVisible();
      });
    }
  });
}

test('the button works by keyboard, is named for a screen reader and is not printed', async ({
  page,
}) => {
  await page.goto(`./?mode=single&value=1000&year=2000&target=2025&${OLD}`);
  await chartDrawn(page);

  const button = exportButton(page);
  await button.focus();
  const saved = page.waitForEvent('download');
  await page.keyboard.press('Enter');

  const file = await saved;

  expect(file.suggestedFilename()).toMatch(/\.png$/u);
  await expect(button).toBeFocused();
  await expect(page.locator('.chart__status').filter({ visible: true })).toHaveAttribute(
    'role',
    'status',
  );

  await page.emulateMedia({ media: 'print' });

  await expect(button).toBeHidden();
});

test('a phone gets the same picture', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`./?mode=multi&values=2000-2002:1000&target=2025&${OLD}`);
  const file = await download(page);

  const picture = await inspect(page, await file.path());

  expect(picture.width).toBe(2400);
});
