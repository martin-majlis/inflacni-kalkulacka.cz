// @vitest-environment jsdom
/** The pages "Inflace v roce RRRR" (IKA-99): numbers of the calculator, links, labels, SEO. */
import { describe, expect, it } from 'vitest';
import { fmtKc, fmtPercent } from '../../src/format/number';
import { canonicalOf } from './examples-helpers';
import {
  attrOf,
  calculatorRate,
  calculatorResult,
  file,
  flat,
  graphOf,
  model,
  ORIGIN,
  pageDoc,
  SAMPLE,
  textOf,
} from './inflation-helpers';

describe.each(SAMPLE)('page of the year %i', (year) => {
  const doc = pageDoc(year);
  const query = attrOf(doc, 'a.btn', 'href').replace('../../?', '');

  it('has the heading and the rate of the calculator', () => {
    const rate = fmtPercent(calculatorRate(year));

    expect(textOf(doc, 'h1')).toBe(`Inflace v roce ${year}`);
    expect(textOf(doc, '.lead')).toContain(flat(rate));
  });

  it('shows what 1 000 Kč is worth as the calculator computes it', () => {
    const amount = fmtKc(calculatorResult(year));

    expect(textOf(doc, 'main')).toContain(flat(amount));
  });

  it('links the calculator with the canonical link of the same number', async () => {
    expect(query).toBe(
      `mode=single&value=1000&year=${year}&target=${file.last_final_year}&data=${model.version}`,
    );
    await expect(canonicalOf(query)).resolves.toBe(query);
  });

  it('has its own title, description, og, canonical and a WebPage in JSON-LD', () => {
    expect(doc.title).toContain(`Inflace v roce ${year}`);
    expect(attrOf(doc, 'meta[property="og:title"]', 'content')).toBe(doc.title);
    expect(attrOf(doc, 'meta[name="description"]', 'content')).toContain(String(year));
    expect(attrOf(doc, 'link[rel="canonical"]', 'href')).toBe(`${ORIGIN}/inflace/${year}/`);
    expect(graphOf(doc).map((node) => node['@type'])).toStrictEqual(['WebPage']);
  });

  it('warns about average versus December inflation', () => {
    expect(attrOf(doc, 'a[href$="/metodika/#prumerna-a-prosincova-inflace"]', 'href')).toBe(
      '../../metodika/#prumerna-a-prosincova-inflace',
    );
  });
});

describe('labels and neighbours', () => {
  it('marks a forecast year and warns that the result depends on it', () => {
    const forecast = textOf(pageDoc(file.last_final_year + 1), 'main');

    expect(forecast).toContain('prognóza');
    expect(forecast).toContain('Výpočet zahrnuje prognózu nebo předpoklad');
  });

  it('marks an assumed year', () => {
    expect(textOf(pageDoc(file.max_year), 'main')).toContain('Předpoklad, ne prognóza');
  });

  it('names ČSÚ for a final year and shows no forecast label', () => {
    const final = textOf(pageDoc(2023), 'main');

    expect(final).toContain('(ČSÚ)');
    expect(final).not.toContain('prognóza');
  });

  it('notes that the early years are not in the open data of ČSÚ', () => {
    expect(textOf(pageDoc(file.first_year), 'main')).toContain('nejsou v otevřených datech ČSÚ');
  });

  it('links the neighbouring years', () => {
    const middle = pageDoc(2023);

    expect(attrOf(middle, 'a[rel="prev"]', 'href')).toBe('../2022/');
    expect(attrOf(middle, 'a[rel="next"]', 'href')).toBe('../2024/');
  });

  it('has no previous link before the first year and no next one after the last', () => {
    expect(pageDoc(file.first_year).querySelector('a[rel="prev"]')).toBeNull();
    expect(pageDoc(file.max_year).querySelector('a[rel="next"]')).toBeNull();
  });

  it('shows the data version and its date', () => {
    const text = textOf(pageDoc(2023), 'footer');

    expect(text).toContain(model.version);
    expect(text).toContain('15. 12. 2026');
  });
});
