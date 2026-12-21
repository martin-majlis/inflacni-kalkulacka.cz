// @vitest-environment jsdom
/** The overview `/inflace/` and the whole set of generated files (IKA-99). */
import { describe, expect, it } from 'vitest';
import { fmtKc, fmtPercent } from '../../src/format/number';
import {
  ALL_YEARS,
  betaPages,
  calculatorRate,
  calculatorResult,
  file,
  graphOf,
  model,
  ORIGIN,
  overviewDoc,
  pages,
  parse,
  rowCells,
  validationMessages,
} from './inflation-helpers';

const doc = overviewDoc();
const rows = [...doc.querySelectorAll('tbody tr')];

describe('set of pages', () => {
  it('has a page for every year first_year … max_year, the overview and the sitemap', () => {
    expect(ALL_YEARS).toHaveLength(file.max_year - file.first_year + 1);
    expect(Object.keys(pages).toSorted()).toStrictEqual(
      [
        'inflace/index.html',
        'sitemap.xml',
        ...ALL_YEARS.map((y) => `inflace/${y}/index.html`),
      ].toSorted(),
    );
  });

  it('lists the static pages, the overview and every year in the sitemap', () => {
    expect(pages['sitemap.xml']?.match(/<loc>[^<]*<\/loc>/gu)).toStrictEqual([
      `<loc>${ORIGIN}/</loc>`,
      `<loc>${ORIGIN}/metodika/</loc>`,
      `<loc>${ORIGIN}/priklady/</loc>`,
      `<loc>${ORIGIN}/inflace/</loc>`,
      ...ALL_YEARS.map((year) => `<loc>${ORIGIN}/inflace/${year}/</loc>`),
    ]);
  });
});

describe('overview', () => {
  it('has a row per year', () => {
    expect(rows).toHaveLength(ALL_YEARS.length);
  });

  it.each(ALL_YEARS)('has the rate and the amount of the calculator for %i', (year) => {
    expect(rowCells(doc, year).slice(0, 3)).toStrictEqual([
      String(year),
      fmtPercent(calculatorRate(year)),
      fmtKc(calculatorResult(year)),
    ]);
  });

  it('flags the forecast and assumption rows and links the year pages', () => {
    expect(doc.querySelectorAll('tbody tr.is-forecast')).toHaveLength(
      file.max_year - file.last_final_year,
    );
    expect(doc.querySelector('tbody a[href="./2023/"]')).not.toBeNull();
  });

  it('has the WebPage and the Dataset in JSON-LD', () => {
    expect(graphOf(doc).map((node) => node['@type'])).toStrictEqual(['WebPage', 'Dataset']);
  });

  it('names the data version', () => {
    expect(doc.querySelector('main code')?.textContent).toBe(model.version);
  });
});

describe('html validity', () => {
  it.each(['inflace/index.html', 'inflace/2026/index.html'])(
    '%s is valid HTML',
    { timeout: 30_000 },
    async (name) => {
      await expect(validationMessages(name)).resolves.toStrictEqual([]);
    },
  );
});

describe('beta', () => {
  const html = Object.entries(betaPages).filter(([name]) => name.endsWith('.html'));

  it.each(html)('%s is noindex without a canonical address', (_name, source) => {
    const page = parse(source);

    expect(page.querySelector('meta[name="robots"][content="noindex"]')).not.toBeNull();
    expect(page.querySelector('link[rel="canonical"], meta[property="og:url"]')).toBeNull();
  });
});
