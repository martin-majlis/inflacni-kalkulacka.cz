/** UC-13: the optional title and description of a calculation, as text of the link's author. */
import { readFile } from 'node:fs/promises';
import { AxeBuilder } from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { chartDrawn, clipboardText, queryOf, results, test } from './helpers';

const START = `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`;
const TITLE = 'Hrubá mzda mé babičky';
const DESC = 'Žluťoučký kůň úpěl ďábelské ódy: důchod v roce 2010, před zdaněním.';
const WITH_TEXT = `${START}&title=${encodeURIComponent(TITLE)}&desc=${encodeURIComponent(DESC)}`;
const XSS = '<img src=x onerror="window.pwned=1"><script>window.pwned=2</script>';

const note = (page: Page) => page.locator('.author-note').filter({ visible: true });

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [320, 1280]) {
    test.describe(`${colorScheme}, ${width} px`, () => {
      test.use({ colorScheme, viewport: { width, height: 900 } });

      test("shows the text labelled as the author's, without axe violations or overflow", async ({
        page,
      }) => {
        await page.goto(`./?${WITH_TEXT}`);
        await expect(results(page)).toBeVisible();
        await chartDrawn(page);

        await expect(note(page)).toContainText('Popis od autora odkazu');
        await expect(note(page)).toContainText(TITLE);
        await expect(note(page)).toContainText(DESC);
        await expect(page.locator('details.author-fields')).toHaveJSProperty('open', true);

        const { violations } = await new AxeBuilder({ page }).analyze();

        expect(
          violations
            .filter(({ impact }) => impact === 'serious' || impact === 'critical')
            .map(({ id }) => id),
        ).toStrictEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );

        expect(overflow).toBeLessThanOrEqual(0);
        await page.screenshot({
          path: `test-results/author-${colorScheme}-${String(width)}.png`,
          fullPage: true,
        });
      });
    });
  }
}

test('hostile text is shown as text and runs nothing', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', (dialog) => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  await page.goto(`./?${START}&title=${encodeURIComponent(XSS)}&desc=${encodeURIComponent(XSS)}`);
  await expect(results(page)).toBeVisible();

  await expect(note(page)).toContainText('<img src=x onerror=');
  await expect(page.locator('.author-note img, .author-note script, .author-note a')).toHaveCount(
    0,
  );
  expect(await page.evaluate(() => 'pwned' in window)).toBe(false);
  expect(dialogs).toStrictEqual([]);
  expect(queryOf(page)).not.toMatch(/[<>"]/u);
});

test('a very long text is cut at the limits and does not break the layout', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`./?${START}&title=${'W'.repeat(400)}&desc=${'ž'.repeat(900)}`);
  await expect(results(page)).toBeVisible();

  await expect(page.locator('.author-note__title')).toHaveText('W'.repeat(80));
  await expect(page.locator('.author-note__desc')).toHaveText('ž'.repeat(300));
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );

  expect(overflow).toBeLessThanOrEqual(0);
});

test('the fields write the URL, survive a scenario switch and are removed when emptied', async ({
  page,
}) => {
  await page.goto(`./?${START}`);
  await expect(results(page)).toBeVisible();
  await expect(note(page)).toHaveCount(0);

  await page.getByText('Přidat název a popis').click();
  await page.getByLabel('Název', { exact: true }).fill('Důchod v roce 2010');
  await page.getByLabel('Popis', { exact: true }).fill('Hrubý, před zdaněním');

  await expect(note(page)).toContainText('Důchod v roce 2010');
  await expect.poll(() => queryOf(page)).toContain('title=D%C5%AFchod%20v%20roce%202010&desc=');

  await page.getByRole('radio', { name: 'Reálná změna' }).check();

  await expect(note(page)).toContainText('Důchod v roce 2010');
  await expect(page.getByLabel('Název', { exact: true })).toHaveValue('Důchod v roce 2010');
  expect(queryOf(page)).toContain('mode=growth');

  await page.getByLabel('Název', { exact: true }).fill('');
  await page.getByLabel('Popis', { exact: true }).fill('');
  await page.getByLabel('Popis', { exact: true }).blur();

  await expect(note(page)).toHaveCount(0);
  await expect.poll(() => queryOf(page)).not.toMatch(/title|desc/u);
});

test('the tab title has the title, the description and og tags do not', async ({ page }) => {
  await page.goto(`./?${WITH_TEXT}`);
  await expect(results(page)).toBeVisible();

  await expect(page).toHaveTitle(new RegExp(`^${TITLE} \\| `, 'u'));
  const head = await page.evaluate(() => document.head.innerHTML);

  expect(head).not.toContain('Žluťoučký');
  expect(head).not.toContain('babičky" ');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('the citation says it is the text of the link author', async ({ page }) => {
  await page.goto(`./?${WITH_TEXT}`);
  await expect(results(page)).toBeVisible();
  await page.getByRole('button', { name: 'Kopírovat větu s citací' }).click();

  await expect(page.getByText('Věta s citací zkopírována')).toBeVisible();
  const copied = await clipboardText(page);

  expect(copied).toMatch(
    new RegExp(`^Autor odkazu uvádí: název „${TITLE}“, popis „${DESC}“\\. `, 'u'),
  );
});

/** Height of the downloaded picture (3 px for each layout px) and a path where it is kept. */
async function picture(page: Page, query: string, name: string): Promise<number> {
  await page.goto(`./?${query}`);
  await chartDrawn(page);
  const saved = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Stáhnout graf (PNG)' }).filter({ visible: true }).click();
  const file = await saved;
  const path = await file.path();
  await file.saveAs(`test-results/${name}.png`);
  const bytes = await readFile(path);
  return page.evaluate(async (data) => {
    const response = await fetch(`data:image/png;base64,${data}`);
    const image = await createImageBitmap(await response.blob());
    return image.height;
  }, bytes.toString('base64'));
}

test('the picture of the chart has the text framed, wrapped and with diacritics', async ({
  page,
}) => {
  const plain = await picture(page, START, 'author-png-none');
  const short = await picture(page, WITH_TEXT, 'author-png-short');
  const long = await picture(
    page,
    `${START}&title=${encodeURIComponent('Žluťoučký kůň '.repeat(6))}&desc=${encodeURIComponent('Úpěl ďábelské ódy, příliš dlouhý popis. '.repeat(8))}`,
    'author-png-long',
  );

  expect(short).toBeGreaterThan(plain + 3 * 60);
  expect(long).toBeGreaterThan(short + 3 * 60);
});
