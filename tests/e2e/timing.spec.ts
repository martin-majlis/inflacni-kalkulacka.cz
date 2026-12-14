/**
 * NF-11 / AC-01.4: the delay between a change and the updated result and URL. Without tracing,
 * whose screenshots would be part of the measured time.
 */
import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { results, singleForm, test } from './helpers';

test.use({ trace: 'off' });

const CANONICAL = `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`;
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

/** The page is loaded and drawn, as when a person starts to type. */
async function openSettled(page: Page): Promise<void> {
  await page.goto(`./?${CANONICAL}`);
  await expect(results(page)).toHaveText('2 145 Kč');
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
}

test('AC-01.4: a typed amount updates the result and the URL in time', async ({ page }) => {
  await openSettled(page);

  const elapsed = await updateTime(page, () => singleForm(page).amount.fill('2000'), {
    result: '4 290 Kč',
    query: 'value=2000&',
  });

  expect(elapsed).toBeLessThan(UPDATE_LIMIT_MS);
});

test('AC-01.4: a chosen year updates the result and the URL in time', async ({ page }) => {
  await openSettled(page);

  const elapsed = await updateTime(page, () => singleForm(page).target.selectOption('2000'), {
    result: '1 000 Kč',
    query: 'target=2000&',
  });

  expect(elapsed).toBeLessThan(UPDATE_LIMIT_MS);
});
