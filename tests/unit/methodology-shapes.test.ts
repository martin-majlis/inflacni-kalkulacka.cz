// @vitest-environment jsdom
/** The methodology page for data of other shapes, its names of datasets and its table of contents. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HtmlValidate } from 'html-validate/node';
import { describe, expect, it } from 'vitest';
import { loadMethodologyData } from '../../scripts/methodology/load';
import type { SeriesFile } from '../../src/data/types';
import { renderMethodology } from '../../src/methodology/page';
import type { PageOptions } from '../../src/methodology/page';

const root = join(import.meta.dirname, '..', '..');
const data = loadMethodologyData(join(root, 'public', 'data'));
const OPTIONS: PageOptions = {
  origin: 'https://inflacni-kalkulacka.cz',
  isBeta: false,
  stylesheets: ['../assets/x.css'],
};
const parse = (source: string): Document => new DOMParser().parseFromString(source, 'text/html');
const doc = parse(renderMethodology(data, OPTIONS));
const flat = (text: string | null | undefined): string => (text ?? '').replaceAll(/\s+/gu, ' ');
function need(id: string): SeriesFile {
  const file = data.series.find((candidate) => candidate.id === id);
  if (file === undefined) {
    throw new Error(`No series ${id}`);
  }
  return file;
}

const cpi = need('cpi');
const wage = need('wage');

const bare = (file: SeriesFile): SeriesFile => ({
  ...file,
  notes: [],
  source: { ...file.source, url: undefined, dataset: undefined, license: undefined },
  values: Object.fromEntries(
    Object.entries(file.values).filter(([year]) => Number(year) <= file.last_final_year),
  ),
  max_year: file.last_final_year,
});

// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- the caller names the shape
function parseJson<T>(text: string): T {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test helper
  return JSON.parse(text) as T;
}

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
  ])(
    'page %s is valid',
    async (_name, shaped) => {
      const page = renderMethodology(shaped, OPTIONS);

      await expect(validate(page)).resolves.toStrictEqual([]);
      expect(parse(page).querySelectorAll('h1')).toHaveLength(1);
    },
    30_000,
  );

  it('escapes the characters of html in the text', () => {
    const named = { ...need('cpi'), name: '<b>"a" & b</b>' };
    const page = renderMethodology({ ...data, series: [named] }, OPTIONS);

    expect(page).toContain('&lt;b&gt;&quot;a&quot; &amp; b&lt;/b&gt;');
  });
});

describe('table of contents', () => {
  it('has the words of the headings it leads to', () => {
    const links = [...doc.querySelectorAll('.toc a')];
    const headings = links.map((link) => {
      const target = doc.querySelector(String(link.getAttribute('href')));
      return flat(target?.querySelector('h2')?.textContent);
    });

    expect(links.map((link) => flat(link.textContent))).toStrictEqual(headings);
  });
});

describe('names of the datasets', () => {
  it('are those of the publisher, with the label of the series apart', () => {
    const text = flat(doc.querySelector('#rady')?.textContent);

    expect(text).toContain('Míra inflace (CEN0101H)');
    expect(text).toContain(
      'Průměrný evidenční počet zaměstnanců a průměrné hrubé měsíční mzdy z čtvrtletního zjišťování (MZDR)',
    );
    expect(text).toContain(`Řada v kalkulačce${cpi.source.title}`);
  });

  it('are the names of the JSON-LD datasets, which claim open data from 1997 and name ČNB', () => {
    const script = doc.querySelector('script[type="application/ld+json"]');
    const parsed = parseJson<{
      '@graph': { name: string; temporalCoverage?: string; creator?: { name: string }[] }[];
    }>(flat(script?.textContent));
    const datasets = parsed['@graph'].filter((node) => Object.hasOwn(node, 'temporalCoverage'));
    const [inflation, wages] = datasets;

    expect(inflation?.name).toBe('Míra inflace (CEN0101H)');
    expect(inflation?.temporalCoverage).toBe(`1997/${cpi.last_final_year}`);
    expect(inflation?.creator?.map(({ name }) => name)).toStrictEqual(['ČSÚ', 'ČNB']);
    expect(wages?.temporalCoverage).toBe(`${wage.first_year}/${wage.last_final_year}`);
  });

  it('say that the first years of inflation come from the old calculator', () => {
    expect(flat(doc.querySelector('section#cpi')?.textContent)).toContain(
      'otevřená data ČSÚ začínají rokem 1997, roky 1993–1996 jsou převzaté ze staré kalkulačky',
    );
  });
});
