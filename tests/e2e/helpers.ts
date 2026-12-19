/**
 * Shared parts of the E2E tests. Every test fails on a console error or an uncaught exception
 * (AC-12.3). The fixture data has V0 and a newer test version; `onlyV0` hides the newer one, for
 * the criteria that are defined with "current version = V0".
 */
import { readFile } from 'node:fs/promises';
import { expect, test as base } from '@playwright/test';
import type { BrowserContext, Locator, Page } from '@playwright/test';
import type { Manifest } from '../../src/data/types';
import { V0_ID } from '../fixtures/v0';

/** The current version of the fixture data; it is not in `public/data`. */
const NEWER_ID = '2027-01-20';

/** Collects the errors of all pages of `context`, also of those opened later. */
function collectErrors(context: BrowserContext, errors: string[]): void {
  context.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`console: ${message.text()}`);
    }
  });
  context.on('weberror', (webError) => {
    errors.push(`exception: ${webError.error().message}`);
  });
}

const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ context }, use) => {
      const errors: string[] = [];
      collectErrors(context, errors);
      await use(errors);
      expect(errors, 'no errors in the console').toStrictEqual([]);
    },
    { auto: true },
  ],
});

/** Serves a manifest that lists V0 only, so that V0 is the current version. */
async function onlyV0(context: BrowserContext): Promise<void> {
  const file = await readFile('tests/fixtures/data/manifest.json', 'utf8');
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const manifest = JSON.parse(file) as Manifest;
  const versions = manifest.versions.filter((version) => version.id === V0_ID);
  await context.route('**/data/manifest.json', (route) =>
    route.fulfill({ json: { ...manifest, versions } }),
  );
}

/** Big numbers of the scenario on screen. */
const results = (page: Page): Locator => page.locator('.result__value').filter({ visible: true });

/** Messages of the page and of the form fields. */
const messages = (page: Page): Locator =>
  page.locator('.notice, .field__error p').filter({ visible: true });

/** Query of the address bar, without the `?`. */
const queryOf = (page: Page): string => new URL(page.url()).search.slice(1);

/** The form of the "one amount" scenario. */
function singleForm(page: Page) {
  return {
    amount: page.locator('#single-value'),
    year: page.locator('#single-year'),
    target: page.locator('#single-target'),
  };
}

/**
 * NF-11: result and URL are updated this soon after the last change. A slow development machine
 * (Raspberry Pi) may need a higher limit; CI keeps the default.
 */
const UPDATE_LIMIT_MS = Number(process.env.E2E_UPDATE_LIMIT_MS ?? '200');

/**
 * Time from the `input` or `change` event of `change` until the result and the URL are the
 * expected ones, measured in the page.
 */
async function updateTime(
  page: Page,
  change: () => Promise<unknown>,
  expected: { readonly result: string; readonly query: string },
): Promise<number> {
  await page.evaluate(() => {
    for (const type of ['input', 'change']) {
      document.addEventListener(
        type,
        () => {
          document.body.dataset.changedAt ??= String(performance.now());
        },
        { capture: true, once: true },
      );
    }
  });
  // Polls in every frame from before the change.
  const measured = page.waitForFunction(
    ({ result, query }) => {
      const shown = [...document.querySelectorAll<HTMLElement>('.result__value')].some(
        (node) => node.offsetParent !== null && node.textContent.replaceAll(/\s/gu, ' ') === result,
      );
      const { changedAt } = document.body.dataset;
      return changedAt !== undefined && shown && location.search.includes(query)
        ? performance.now() - Number(changedAt)
        : false;
    },
    expected,
    { polling: 'raf' },
  );
  await change();
  const handle = await measured;
  return Number(await handle.jsonValue());
}

/** Puts `text` on the real clipboard and pastes it into `target`; works in every engine. */
async function pasteInto(page: Page, target: Locator, text: string): Promise<void> {
  await page.evaluate((value) => {
    const source = document.createElement('textarea');
    source.id = 'e2e-clipboard';
    source.value = value;
    document.body.append(source);
    source.select();
  }, text);
  await page.keyboard.press('ControlOrMeta+c');
  await page.locator('#e2e-clipboard').evaluate((node) => {
    node.remove();
  });
  await target.focus();
  await page.keyboard.press('ControlOrMeta+v');
}

/** What is on the clipboard, read by pasting it: reading it directly needs Chromium. */
async function clipboardText(page: Page): Promise<string> {
  await page.evaluate(() => {
    const sink = document.createElement('textarea');
    sink.id = 'e2e-clipboard';
    document.body.append(sink);
    sink.focus();
  });
  await page.keyboard.press('ControlOrMeta+v');
  const sink = page.locator('#e2e-clipboard');
  const text = await sink.inputValue();
  await sink.evaluate((node) => {
    node.remove();
  });
  return text;
}

/** Scrolls to the chart and waits until it is drawn: Chart.js sizes the canvas it draws on. */
async function chartDrawn(page: Page): Promise<void> {
  const canvas = page.locator('canvas').filter({ visible: true }).first();
  await canvas.scrollIntoViewIfNeeded();
  await expect(canvas).toHaveAttribute('style', /height/u);
}

/** Presses "copy link" and returns what went to the clipboard. */
async function copyLink(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Kopírovat odkaz' }).click();
  await expect(page.getByText('Odkaz zkopírován')).toBeVisible();
  return clipboardText(page);
}

export {
  chartDrawn,
  clipboardText,
  collectErrors,
  copyLink,
  messages,
  NEWER_ID,
  onlyV0,
  pasteInto,
  queryOf,
  results,
  singleForm,
  test,
  UPDATE_LIMIT_MS,
  updateTime,
};
