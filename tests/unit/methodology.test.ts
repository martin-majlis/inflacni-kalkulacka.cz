// @vitest-environment jsdom
// oxlint-disable import/max-dependencies -- one test of the page covers all its parts
/** The methodology page (UC-11, AC-11.1–11.3): generated from the data, never typed. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HtmlValidate } from 'html-validate/node';
import { describe, expect, it } from 'vitest';
import { loadMethodologyData } from '../../scripts/methodology/load';
import { convertSingle } from '../../src/calc/convert';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile } from '../../src/data/types';
import { fmtKc, fmtPercent } from '../../src/format/number';
import { renderMethodology } from '../../src/methodology/page';
import type { PageOptions } from '../../src/methodology/page';
import { formatDate } from '../../src/ui/footer';

const ORIGIN = 'https://inflacni-kalkulacka.cz';
const root = join(import.meta.dirname, '..', '..');
const dataRoot = join(root, 'public', 'data');
const data = loadMethodologyData(dataRoot);
const OPTIONS: PageOptions = { origin: ORIGIN, isBeta: false, stylesheets: ['../assets/x.css'] };
const html = renderMethodology(data, OPTIONS);
const parse = (source: string): Document => new DOMParser().parseFromString(source, 'text/html');
const doc = parse(html);
const current = data.versions.at(-1);
const currentId = String(current?.meta.id);
const published = String(current?.meta.published);
const flat = (text: string | null | undefined): string => (text ?? '').replaceAll(/\s+/gu, ' ');
const textOf = (selector: string): string => flat(doc.querySelector(selector)?.textContent);
const attribute = (selector: string, name = 'content'): string | null | undefined =>
  doc.querySelector(selector)?.getAttribute(name);
const ids = data.series.map(({ id }) => id);

function seriesById(id: string): SeriesFile {
  const file = data.series.find((candidate) => candidate.id === id);
  if (file === undefined) {
    throw new Error(`No series ${id}`);
  }
  return file;
}

/** The first number column of the last row of a table of values. */
function lastValue(id: string): number {
  const cell = [...doc.querySelectorAll(`#hodnoty-${id} tbody tr:last-child td`)].at(0);
  return Number(
    flat(cell?.textContent).replaceAll(/[\s%]/gu, '').replace(',', '.').replace('−', '-'),
  );
}

const hrefs = [...doc.querySelectorAll('a[href]')].map((node) => node.getAttribute('href') ?? '');
/** Parsed JSON of a known shape. */
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- the caller names the shape
function parseJson<T>(text: string): T {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test helper
  return JSON.parse(text) as T;
}

async function exists(path: string): Promise<boolean> {
  try {
    await readFile(path);
    return true;
  } catch {
    return false;
  }
}

describe('ac-11.1: a section of every series', () => {
  it.each(ids)('%s has its source, unit and years', (id) => {
    const file = seriesById(id);
    const text = textOf(`section#${id}`);

    expect(text).toContain(file.source.institution);
    expect(text).toContain(String(file.source.dataset));
    expect(text).toContain(file.unit);
    expect(text).toContain(`${file.first_year}–${file.last_final_year}`);
    expect(text).toContain(flat(formatDate(file.source.retrieved)));
  });

  it.each(ids)('%s links its dataset', (id) => {
    const { url } = seriesById(id).source;

    expect(doc.querySelector(`section#${id} a[href="${url}"]`)).not.toBeNull();
  });

  it('names the forecast and the assumption of inflation with their sources', () => {
    const text = textOf('section#cpi');

    expect(text).toContain('prognóza ČNB, vydáno 11/2026');
    expect(text).toContain('předpoklad (cíl ČNB) 2 %');
  });
});

describe('ac-11.2: one date everywhere', () => {
  it('is the date of the data in the introduction, the footer and the data', () => {
    const times = [...doc.querySelectorAll('.page__intro time, footer time')];

    expect(times.map((node) => node.getAttribute('datetime'))).toStrictEqual([
      published,
      published,
    ]);
    expect(times.map((node) => node.textContent)).toStrictEqual([
      formatDate(published),
      formatDate(published),
    ]);
    expect(textOf('footer')).toContain(currentId);
  });
});

describe('ac-11.3: the values are those of the data', () => {
  it.each(ids)('the table of %s has every year', (id) => {
    const file = seriesById(id);
    const rows = [...doc.querySelectorAll(`#hodnoty-${id} tbody th`)];
    const years = Object.keys(file.values).filter((year) => Number(year) <= file.max_year);

    expect(rows.map((row) => row.textContent)).toStrictEqual(years);
  });

  it.each(ids)('the last value of %s is that of the data', (id) => {
    const file = seriesById(id);

    expect(lastValue(id)).toBe(file.values[String(file.max_year)]?.v);
  });

  it('the worked example is what the calculator gives', () => {
    const series = buildSeries(seriesById('cpi'));
    const { result, k } = convertSingle(series, { amount: 1000, from: 2000, to: 2025 });
    const text = textOf('#jak-se-pocita');

    expect(text).toContain(
      flat(`${fmtKc(1000)} z roku 2000 odpovídá v cenách roku 2025 částce ${fmtKc(result)}`),
    );
    expect(text).toContain(flat(fmtPercent((k - 1) * 100)));
  });

  it('the old and the corrected number of "Úspory" are both shown', () => {
    const text = textOf('#zmeny');
    const { result } = convertSingle(buildSeries(seriesById('cpi')), {
      amount: 1000,
      from: 2025,
      to: 2000,
    });

    expect(text).toContain(flat(`${fmtKc(460)}, správně je ${fmtKc(result)}`));
    expect(text).toContain('JSON');
  });
});

describe('versions', () => {
  it('lists every version, newest first', () => {
    const listed = [...doc.querySelectorAll('.versions h3 code')].map((node) => node.textContent);

    expect(listed).toStrictEqual(data.versions.map(({ meta }) => meta.id).toReversed());
  });

  it('shows every line of every changelog', () => {
    const text = textOf('#verze-dat');
    const lines = data.versions.flatMap(({ meta }) => meta.changelog.slice(1));

    expect(lines.filter((line) => !text.includes(flat(line)))).toStrictEqual([]);
  });

  it('shows how to cite a version', () => {
    expect(textOf('#verze-dat')).toContain(`data=${currentId}`);
  });
});

describe('links', () => {
  it('are relative to the page, so that it works at any base', () => {
    const local = hrefs.filter((link) => !/^(?:https?:|#)/u.test(link));

    expect(local.filter((href) => !/^(?:\.\.\/|\.\/)/u.test(href))).toStrictEqual([]);
    expect(html).not.toMatch(/(?:href|src)="\/(?!\/)/u);
  });

  it('point to anchors that exist', () => {
    const anchors = hrefs.filter((link) => link.startsWith('#'));

    expect(anchors.length).toBeGreaterThan(10);
    expect(anchors.filter((href) => doc.querySelector(href) === null)).toStrictEqual([]);
  });

  it('point to data files that exist', async () => {
    const files = hrefs.filter((link) => link.startsWith('../data/'));
    const found = await Promise.all(
      files.map((href) => exists(join(dataRoot, href.slice('../data/'.length)))),
    );

    expect(files.length).toBeGreaterThan(2);
    expect(found).not.toContain(false);
  });

  it('lead back to the calculator', () => {
    expect(doc.querySelector('a[href="../"]')).not.toBeNull();
  });
});

describe('head', () => {
  it('has a canonical address of the production page', () => {
    expect(doc.title).toContain('Metodika');
    expect(attribute('link[rel="canonical"]', 'href')).toBe(`${ORIGIN}/metodika/`);
    expect(attribute('meta[property="og:url"]')).toBe(`${ORIGIN}/metodika/`);
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('repeats the title and has a description', () => {
    expect(attribute('meta[name="description"]')).not.toBe('');
    expect(attribute('meta[property="og:title"]')).toBe(doc.title);
    expect(attribute('meta[name="twitter:title"]')).toBe(doc.title);
  });

  it('describes a dataset of every series in JSON-LD', () => {
    const parsed = parseJson<{ '@graph': { '@type': string; license: string }[] }>(
      textOf('script[type="application/ld+json"]'),
    );
    const datasets = parsed['@graph'].filter((node) => node['@type'] === 'Dataset');

    expect(datasets).toHaveLength(data.series.length);
    expect(datasets.map(({ license }) => license)).toStrictEqual(
      data.series.map(() => 'https://creativecommons.org/licenses/by/4.0/'),
    );
  });

  it('is noindex and without an address of its own in a beta', () => {
    const beta = parse(renderMethodology(data, { ...OPTIONS, isBeta: true }));

    expect(beta.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(beta.querySelector('link[rel="canonical"]')).toBeNull();
    expect(beta.querySelector('meta[property="og:url"]')).toBeNull();
  });
});

describe('markup', () => {
  it('has no script, one h1 and the landmarks', () => {
    expect(doc.querySelectorAll('script:not([type="application/ld+json"])')).toHaveLength(0);
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelectorAll('main')).toHaveLength(1);
    expect(doc.documentElement.lang).toBe('cs');
  });

  it('passes html-validate', async () => {
    const config = parseJson<object>(await readFile(join(root, '.htmlvalidate.json'), 'utf8'));
    const report = await new HtmlValidate(config).validateString(html);
    const messages = report.results.flatMap((result) => result.messages.map((m) => m.message));

    expect(messages).toStrictEqual([]);
  });
});

describe('the data of the end-to-end tests', () => {
  it('make a page too, also with a newest version that has one series only', () => {
    const fixtures = loadMethodologyData(join(root, 'tests', 'fixtures', 'data'));
    const page = parse(renderMethodology(fixtures, OPTIONS));

    expect(fixtures.series.map(({ id }) => id)).toStrictEqual(['cpi']);
    expect(page.querySelector('section#cpi')).not.toBeNull();
    expect(page.querySelector('section#wage')).toBeNull();
    expect(page.querySelectorAll('.versions > li')).toHaveLength(fixtures.versions.length);
  });
});

const bare = (file: SeriesFile): SeriesFile => ({
  ...file,
  notes: [],
  source: { ...file.source, url: undefined, dataset: undefined, license: undefined },
  values: Object.fromEntries(
    Object.entries(file.values).filter(([year]) => Number(year) <= file.last_final_year),
  ),
  max_year: file.last_final_year,
});

async function validate(page: string): Promise<unknown[]> {
  const config = parseJson<object>(await readFile(join(root, '.htmlvalidate.json'), 'utf8'));
  const report = await new HtmlValidate(config).validateString(page);
  return report.results.flatMap((result) => result.messages);
}

describe('data of other shapes', () => {
  it.each([
    ['without optional fields and without forecast', { ...data, series: data.series.map(bare) }],
    ['with the wage only', { ...data, series: data.series.filter(({ id }) => id === 'wage') }],
    ['with the inflation only', { ...data, series: data.series.filter(({ id }) => id === 'cpi') }],
    ['without versions', { versions: [], series: data.series }],
    ['without series', { ...data, series: [] }],
  ])('page %s is valid', async (_name, shaped) => {
    const page = renderMethodology(shaped, OPTIONS);

    await expect(validate(page)).resolves.toStrictEqual([]);
    expect(parse(page).querySelectorAll('h1')).toHaveLength(1);
  });

  it('escapes the characters of html in the text', () => {
    const named = { ...seriesById('cpi'), name: '<b>"a" & b</b>' };
    const page = renderMethodology({ ...data, series: [named] }, OPTIONS);

    expect(page).toContain('&lt;b&gt;&quot;a&quot; &amp; b&lt;/b&gt;');
  });
});
