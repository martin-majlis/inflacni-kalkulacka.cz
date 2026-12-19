/**
 * UC-04 in the browser: the link reproduces the screen, switching keeps what was entered, and
 * numbers and axis labels are readable at every width.
 */
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { chartDrawn, queryOf, results, test } from './helpers';

test('the real change of a link and of the form', async ({ page }) => {
  await page.goto(`./?mode=single&value=30000&year=2015&target=2025&data=${V0_ID}`);
  await page.getByRole('radio', { name: 'Reálná změna' }).check();
  await page.getByLabel('Hodnota B').fill('46000');
  await page.getByLabel('Hodnota B').press('Enter');

  await expect(results(page)).toHaveText(/^−1,4\s%$/u);
  await expect(page.locator('canvas').filter({ visible: true })).toHaveAccessibleName(/reálně/u);
  await chartDrawn(page);
  expect(queryOf(page)).toContain('mode=growth&values=2015:30000,2025:46000&target=2025');

  await page.reload();
  await expect(page.getByLabel('Hodnota B')).toHaveValue(/^46\s000$/u);

  await page.getByRole('radio', { name: 'Jedna částka' }).check();
  await expect(page.locator('#single-value')).toHaveValue(/^30\s000$/u);
});

/** Phones, and the widths where the form is a narrow column beside the result. */
const WIDTHS = [320, 390, 1000, 1280];

for (const width of WIDTHS) {
  test(`large amounts are shown whole at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });

    await page.goto('./?mode=growth&values=2010:50000000000,2025:80000000000');
    await expect(results(page)).toBeVisible();

    const clipped = await page
      .locator('.growth-form input[inputmode="decimal"]')
      .evaluateAll((nodes) => nodes.map((node) => node.scrollWidth > node.clientWidth));
    expect(clipped).toStrictEqual([false, false]);
  });
}

/** Horizontal extent of a centred text of the chart, in canvas pixels. */
interface Drawn {
  readonly text: string;
  readonly left: number;
  readonly right: number;
}

/** A canvas has no DOM to measure: notes where its texts are painted. */
async function recordCanvasTexts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const drawn: Drawn[] = [];
    Object.assign(globalThis, { drawnTexts: drawn });
    const { prototype } = CanvasRenderingContext2D;
    // oxlint-disable-next-line typescript/unbound-method -- called with its context below
    const original = prototype.fillText;
    prototype.fillText = function fillText(...args): void {
      const [text, x, y] = args;
      const { a, c, e } = this.getTransform();
      const centre = a * x + c * y + e;
      const half = (a * this.measureText(text).width) / 2;
      drawn.push({ text, left: centre - half, right: centre + half });
      original.apply(this, args);
    };
  });
}

function axisOf(drawn: readonly Drawn[]): string[] {
  // Both bars are converted, so each line under them is painted twice; the last frame counts.
  const lines = new Set(drawn.map(({ text }) => text).filter((text) => /2020|^v cen/u.test(text)));
  return [...lines].filter((text) => !text.startsWith('Reálná'));
}

test('the axis labels of the two bars stay apart at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await recordCanvasTexts(page);

  await page.goto('./?mode=growth&values=2015:50000000000,2025:80000000000&target=2020');
  await expect(results(page)).toBeVisible();
  await chartDrawn(page);

  // The canvas is sized before it is painted, so wait for the axis texts themselves.
  const drawnNow = (): Promise<Drawn[]> => page.evaluate<Drawn[]>('drawnTexts');
  await expect.poll(async () => axisOf(await drawnNow()).length).toBeGreaterThan(0);
  const drawn = await drawnNow();
  const axis = axisOf(drawn);
  for (const line of axis) {
    const [first, second] = drawn.filter(({ text }) => text === line).slice(-2);
    expect(first?.right, `"${line}" of the two bars`).toBeLessThan(second?.left ?? 0);
  }
});
