/**
 * Smoke check of a deployed (or locally previewed) site: static files and the legacy URLs of the
 * old PHP site (docs/deploy.md, cutover). The results are computed in the browser, so the page is
 * opened in Chromium; `curl` alone would only see the empty page.
 *
 *   node scripts/check-legacy-prod.mjs                          # production
 *   node scripts/check-legacy-prod.mjs http://localhost:4173/   # npm run build && npm run preview
 *
 * Needs `npm ci` and `npx playwright install chromium` (or `E2E_CHROMIUM=/usr/bin/chromium`).
 * `DELAY_MS` is the pause between page loads (nginx limits the request rate).
 *
 * Expected results are in legacy-prod-urls.json. Every URL is opened twice:
 *  - with `&data=<pinned>`: the data of the old site, so the result is that of the old PHP (`v0`),
 *  - as it is: what a visitor gets (`current`). Skipped when newer data have been published since.
 */
/* oxlint-disable no-await-in-loop -- one request at a time on purpose (rate limit) */
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from '@playwright/test';

const RESULT = '.result__value';
const MESSAGE = '.notice, .field__error p';
const TIMEOUT_MS = 30_000;

const base = new URL(process.argv[2] ?? 'https://inflacni-kalkulacka.cz/');
if (!base.pathname.endsWith('/')) {
  base.pathname += '/';
}
const isLocal = ['localhost', '127.0.0.1'].includes(base.hostname);
const delayMs = Number(process.env.DELAY_MS ?? (isLocal ? '0' : '2000'));

/**
 * @typedef {{ query: string, v0: number | null, current: number | null }} Case
 * @typedef {{ pinned: string, current: string, cases: Case[] }} Expectations
 */
const expected = /** @type {Expectations} */ (
  /** @type {unknown} */ (
    JSON.parse(await readFile(new URL('legacy-prod-urls.json', import.meta.url), 'utf8'))
  )
);

/** @type {string[]} */
const failures = [];

/**
 * @param {string} label - What was checked.
 * @param {string} [problem] - Undefined when the check passed.
 */
function report(label, problem) {
  if (problem === undefined) {
    console.log(`ok    ${label}`);
    return;
  }
  failures.push(label);
  console.log(`FAIL  ${label}: ${problem}`);
}

/**
 * @param {string} path - Relative to the base address.
 * @returns {Promise<{ status: number, text: string }>} The response.
 */
async function download(path) {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { status: response.status, text: await response.text() };
}

/**
 * @param {string} html - The home page.
 * @returns {string | undefined} The problem, undefined when it is the new production page.
 */
function homeProblem(html) {
  const isBeta = base.pathname.endsWith('/beta/');
  let problem;
  if (!html.includes('id="app"')) {
    problem = 'not the new application (still PHP, or an old page in a cache?)';
  } else if (html.includes('noindex') !== isBeta) {
    problem = isBeta ? 'beta without noindex' : 'production page has noindex';
  } else if (!isBeta && !html.includes('rel="canonical" href="https://inflacni-kalkulacka.cz/"')) {
    problem = 'wrong or missing canonical link';
  }
  return problem;
}

async function checkStatic() {
  const home = await download('');
  report('GET /', home.status === 200 ? homeProblem(home.text) : `HTTP ${home.status}`);
  const assets = [...home.text.matchAll(/(?:src|href)="\.?\/?(?<path>assets\/[^"]+)"/gu)].map(
    (match) => match.groups?.path ?? '',
  );
  const files = ['data/manifest.json', 'favicon.svg', 'robots.txt', 'sitemap.xml', ...assets];
  for (const file of files) {
    const { status } = await download(file);
    report(`GET /${file}`, status === 200 ? undefined : `HTTP ${status}`);
    await sleep(delayMs / 4);
  }
}

/**
 * @param {import('@playwright/test').Page} page - The opened page.
 * @returns {Promise<string[]>} The visible big numbers of the page, without spaces.
 */
async function shownResults(page) {
  const texts = await page.locator(RESULT).filter({ visible: true }).allTextContents();
  return texts.map((text) => text.replaceAll(/\s/gu, '').replace('−', '-'));
}

/**
 * Opens one URL and compares what it shows.
 *
 * @param {import('@playwright/test').Page} page - The page to navigate.
 * @param {string} query - Query string without `?`.
 * @param {number | null} amount - Expected main result, null for an error message.
 * @returns {Promise<string | undefined>} The problem, undefined when the URL is fine.
 */
async function urlProblem(page, query, amount) {
  const response = await page.goto(new URL(`?${query}`, base).href, { timeout: TIMEOUT_MS });
  if (response?.status() !== 200) {
    return `HTTP ${response?.status()}`;
  }
  const shown = page.locator(amount === null ? MESSAGE : RESULT).filter({ visible: true });
  await shown.first().waitFor({ timeout: TIMEOUT_MS });
  const results = await shownResults(page);
  if (amount === null) {
    return results.length === 0 ? undefined : `expected an error, got ${results.join(', ')}`;
  }
  return results.includes(`${amount}Kč`)
    ? undefined
    : `expected ${amount} Kč, got ${results.join(', ')}`;
}

/**
 * @param {import('@playwright/test').Page} page - The page to navigate.
 * @param {string} query - Query string without `?`.
 * @param {number | null} amount - Expected main result, null for an error message.
 */
async function checkUrl(page, query, amount) {
  let problem;
  try {
    problem = await urlProblem(page, query, amount);
  } catch (error) {
    problem = String(error).split('\n')[0];
  }
  report(`?${query} -> ${amount === null ? 'error message' : `${amount} Kč`}`, problem);
  await sleep(delayMs);
}

/**
 * @returns {Promise<string>} Id of the newest published data version, which the page uses without
 *   `data=`; empty when the manifest cannot be read.
 */
async function currentData() {
  try {
    const { status, text } = await download('data/manifest.json');
    const manifest = /** @type {{ versions: { id: string }[] }} */ (
      /** @type {unknown} */ (status === 200 ? JSON.parse(text) : { versions: [] })
    );
    return manifest.versions.at(-1)?.id ?? '';
  } catch {
    return '';
  }
}

/** @param {import('@playwright/test').Page} page - The page to navigate. */
async function checkLegacyUrls(page) {
  const current = await currentData();
  const isCurrentKnown = current === expected.current;
  if (!isCurrentKnown) {
    console.log(
      `note  data version is ${current}, expectations are for ${expected.current}: only the pinned URLs are compared`,
    );
  }
  for (const { query, v0, current: amount } of expected.cases) {
    // A URL with an error has no result in any data version.
    await checkUrl(page, v0 === null ? query : `${query}&data=${expected.pinned}`, v0);
    if (v0 !== null && isCurrentKnown) {
      await checkUrl(page, query, amount);
    }
  }
}

async function main() {
  console.log(`Checking ${base.href}`);
  await checkStatic();
  const executablePath = process.env.E2E_CHROMIUM;
  const browser = await chromium.launch(executablePath === undefined ? {} : { executablePath });
  try {
    const page = await browser.newPage({ locale: 'cs-CZ' });
    await checkLegacyUrls(page);
  } finally {
    await browser.close();
  }
  const isFine = failures.length === 0;
  console.log(isFine ? 'All checks passed.' : `${failures.length} checks FAILED.`);
  process.exitCode = isFine ? 0 : 1;
}

await main();
