// @vitest-environment jsdom
/** The page of examples (IKA-113): generated from the data, previews as the calculator shows them. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HtmlValidate } from 'html-validate/node';
import { describe, expect, it } from 'vitest';
import { loadExamplesData } from '../../scripts/examples/load';
import { DATA_VERSION, EXAMPLES } from '../../src/examples';
import { renderExamples } from '../../src/examples/page';
import type { PageOptions } from '../../src/methodology/page';
import { growthView } from '../../src/ui/growth-model';
import { ALL, DATA, modelOf } from './examples-helpers';

const ORIGIN = 'https://inflacni-kalkulacka.cz';
const root = join(import.meta.dirname, '..', '..');
const OPTIONS: PageOptions = { origin: ORIGIN, isBeta: false, stylesheets: ['../assets/x.css'] };
const data = loadExamplesData(DATA);
const html = renderExamples(data, OPTIONS);
const parse = (source: string): Document => new DOMParser().parseFromString(source, 'text/html');
const doc = parse(html);
const beta = parse(renderExamples(data, { ...OPTIONS, isBeta: true }));
const flat = (text: string | null | undefined): string => (text ?? '').replaceAll(/\s+/gu, ' ');
/** Parsed JSON of a configuration file. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test helper
const parseJson = (text: string): object => JSON.parse(text) as object;
const buttons = [...doc.querySelectorAll('a.btn')];
const withDerived = EXAMPLES.filter((example) => example.derived !== undefined);

describe('page of examples: structure', () => {
  it('is valid HTML', { timeout: 30_000 }, async () => {
    const config = parseJson(await readFile(join(root, '.htmlvalidate.json'), 'utf8'));
    const report = await new HtmlValidate(config).validateString(html);

    expect(report.results.flatMap((r) => r.messages.map((m) => m.message))).toStrictEqual([]);
  });

  it('has one heading 1 and one of each landmark', () => {
    const counts = ['h1', 'header', 'nav[aria-label="Hlavní"]', 'main', 'footer'].map(
      (selector) => doc.querySelectorAll(selector).length,
    );

    expect(counts).toStrictEqual([1, 1, 1, 1, 1]);
  });

  it('is pinned to the data version of the links', () => {
    expect(data.versions.at(-1)?.meta.id).toBe(DATA_VERSION);
    expect(flat(doc.querySelector('main')?.textContent)).toContain(DATA_VERSION);
  });

  it('has a button per link, all relative to the page', () => {
    const hrefs = [...doc.querySelectorAll('a[href]')].map((node) => node.getAttribute('href'));

    expect(buttons).toHaveLength(ALL.length);
    expect(hrefs.filter((href) => href?.startsWith('/') === true)).toStrictEqual([]);
  });

  it('has no beer', () => {
    expect(html.toLowerCase()).not.toContain('pivo');
  });
});

describe('page of examples: every example', () => {
  it.each(EXAMPLES.map((example) => [example.id, example] as const))(
    '%s: title, source, licence and caveats',
    (id, example) => {
      const section = doc.querySelector(`#${id}`);

      expect(section?.querySelector('h2')?.textContent).toBe(example.title);
      expect(section?.querySelectorAll('a.url').length).toBeGreaterThan(0);
      expect(flat(section?.textContent)).toContain('Licence:');
      expect(section?.querySelectorAll('.example__caveats li')).toHaveLength(
        example.caveats.length,
      );
    },
  );

  it.each(withDerived.map((example) => [example.id] as const))(
    '%s: derived values are marked',
    (id) => {
      expect(flat(doc.querySelector(`#${id}`)?.textContent)).toContain('Odvozeno');
    },
  );

  it('marks derived values for the petrol, the electricity, the bread and the budget ones only', () => {
    expect(withDerived.map((example) => example.id)).toStrictEqual([
      'benzin',
      'elektrina',
      'chleb',
      'obrana',
      'vysoke-skoly',
      'zdravotnictvi',
    ]);
  });
});

describe('page of examples: previews', () => {
  const items = [...doc.querySelectorAll('.example__link')];

  const indexed = ALL.map(([name, , { mode }], index) => [name, index, mode] as const);
  const growthItems = indexed.filter(({ 2: mode }) => mode !== 'multi' && mode !== 'rent');
  const multiItems = indexed.filter(({ 2: mode }) => mode === 'multi');

  it.each(growthItems)(
    '%s: shows the result and the sentence of the calculator',
    async (_name, index) => {
      const item = items[index];
      const href = String(item?.querySelector('a.btn')?.getAttribute('href'));
      const view = growthView(await modelOf(href.slice('../'.length)));

      expect(item?.querySelector('.example__result strong')?.textContent).toBe(
        view?.texts.headline,
      );
      expect(flat(item?.textContent)).toContain(flat(view?.texts.sentence));
    },
  );

  it('shows the rent of the clause as the calculator computes it (hand-checked: 20 060 Kč)', () => {
    const index = ALL.findIndex(([name]) => name === 'najem/dolozka');
    const text = flat(items[index]?.textContent);

    expect(text).toContain('Nájemné v roce 2026: 20 060 Kč');
    expect(text).toContain('2022: 15 000 Kč/měsíc');
    expect(text).toContain('5 060 Kč více (33,7 %)');
  });

  it.each(multiItems)('%s: shows the sums by years with the unit', (_name, index) => {
    const text = flat(items[index]?.textContent);

    expect(text).toContain('Součet za roky');
    expect(text).toContain('mld. Kč');
  });
});

describe('page of examples: inputs', () => {
  it('shows the exact values of the links with their units', () => {
    const text = flat(doc.querySelector('main')?.textContent);

    expect(text).toContain('2001: 27,25 Kč/l → 2025: 34,76 Kč/l');
    expect(text).toContain('2021: 29,15 Kč/kg → 2025: 44,39 Kč/kg');
    expect(text).toContain('2021: 5 015,50 Kč/MWh');
    expect(text).toContain('2019: 39 306 Kč/m²');
  });
});

describe('page of examples: head and links to it', () => {
  it('has the address of the page in production', () => {
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      `${ORIGIN}/priklady/`,
    );
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('is noindex without an address in the beta', () => {
    expect(beta.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(beta.querySelector('link[rel="canonical"], meta[property="og:url"]')).toBeNull();
  });

  it('is listed in the sitemap', async () => {
    const sitemap = await readFile(join(root, 'public', 'sitemap.xml'), 'utf8');

    expect(sitemap).toContain(`<loc>${ORIGIN}/priklady/</loc>`);
  });

  it('is linked from the footer and the noscript text of the calculator', async () => {
    const index = parse(await readFile(join(root, 'index.html'), 'utf8'));

    expect(index.querySelector('footer a[href="./priklady/"]')).not.toBeNull();
    expect(index.querySelector('noscript a[href="./priklady/"]')).not.toBeNull();
  });
});
