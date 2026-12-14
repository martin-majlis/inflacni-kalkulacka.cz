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

/** Presses "copy link" and returns what went to the clipboard. */
async function copyLink(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'Kopírovat odkaz' }).click();
  await expect(page.getByText('Odkaz zkopírován')).toBeVisible();
  return page.evaluate(() => navigator.clipboard.readText());
}

export { collectErrors, copyLink, messages, NEWER_ID, onlyV0, queryOf, results, singleForm, test };
