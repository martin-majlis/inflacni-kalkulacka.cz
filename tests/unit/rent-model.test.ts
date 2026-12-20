/** The model of the rent for the page (IKA-98): inputs, years, page texts, banners, missing data. */
import { describe, expect, it } from 'vitest';
import { createVersionBanners } from '../../src/ui/banners';
import { comparisonOf } from '../../src/ui/comparison-model';
import { compute } from '../../src/ui/compute';
import { createMetaUpdater } from '../../src/ui/meta';
import { rentInputs, rentView, rentYearOptions } from '../../src/ui/rent-model';
import { OLD_ID, revisedLoader } from '../fixtures/app';
import { ID, modelOf } from './rent-helpers';
import { defined } from './url-helpers';

const RENT = `?mode=rent&value=15000&year=2022&target=2026&data=${ID}`;
const flat = (text: string | null | undefined): string => (text ?? '').replaceAll('\u00A0', ' ');

describe('the model of the rent', () => {
  it('has the years of the first raise to the first one without a rate of its own', async () => {
    const model = await modelOf(RENT);
    const file = defined(model.series.find(({ id }) => id === 'cpi'));

    const years = (kind: 'year' | 'target') => rentYearOptions(file, kind).map(({ year }) => year);

    expect(years('year')[0]).toBe(file.first_year + 1);
    expect(years('year').at(-1)).toBe(file.last_final_year);
    expect(years('target')[0]).toBe(file.first_year + 2);
    expect(years('target').at(-1)).toBe(file.last_final_year + 1);
  });

  it('suggests one raise by the last final rate when it is opened from another scenario', async () => {
    const model = await modelOf(`?mode=single&value=5000&year=2015&target=2020&data=${ID}`);

    expect(rentInputs(model)).toStrictEqual({ amount: '5000', year: '2015', target: '2020' });
    expect(rentInputs(await modelOf(`?mode=single&data=${ID}`))).toMatchObject({
      year: '2025',
      target: '2026',
    });
  });

  it('shows what was typed when the inputs are wrong', async () => {
    expect(
      rentInputs(await modelOf(`?mode=rent&value=abc&year=2022&target=2030&data=${ID}`)),
    ).toStrictEqual({ amount: 'abc', year: '2022', target: '2030' });
  });

  it('has no comparison with another series', async () => {
    expect(comparisonOf(await modelOf(RENT))).toBeUndefined();
  });
});

describe('without the series', () => {
  it('computes nothing when the series of the state is not among the files', async () => {
    const model = await modelOf(RENT);

    expect(compute(defined(model.parsed.state), [])).toBeUndefined();
  });

  it('gives the page its generic texts when the result is missing', async () => {
    const model = await modelOf(RENT);
    document.head.innerHTML = '<meta name="description" content="Obecný popis">';
    document.title = 'Obecný titul';

    createMetaUpdater(document, window)({ ...model, series: [] });

    expect(document.title).toBe('Obecný titul');
  });
});

describe('newer data', () => {
  it('names the rent the current data give when the link is pinned to an older version', async () => {
    const model = await modelOf(
      `?mode=rent&value=1000&year=2001&target=2003&data=${OLD_ID}`,
      revisedLoader,
    );

    const nodes = createVersionBanners(() => {})(model, 'load', false);
    const text = nodes
      .map((node) => node.textContent)
      .join(' ')
      .replaceAll('\u00A0', ' ');

    expect(text).toContain('1 210 Kč');
    expect(text).toContain('1 320 Kč');
  });
});

describe('the table and the page of the rent', () => {
  it('names the year of a single raise and the years of more raises in the caption', async () => {
    const one = defined(
      rentView(await modelOf(`?mode=rent&value=15000&year=2025&target=2026&data=${ID}`)),
    );
    const more = defined(
      rentView(await modelOf(`?mode=rent&value=15000&year=2022&target=2026&data=${ID}`)),
    );

    expect(one.table.caption).toBe('Nájemné po úpravách v roce 2026');
    expect(more.table.caption).toBe('Nájemné po úpravách v letech 2023–2026');
  });

  it('puts the result in the title and the sentence in the description of the page', async () => {
    document.head.innerHTML = '<meta name="description" content="">';
    document.title = '';
    const update = createMetaUpdater(document, window);

    update(await modelOf(`?mode=rent&value=15000&year=2022&target=2026&data=${ID}`));

    expect(document.title.replaceAll(' ', ' ')).toMatch(
      /^Nájemné 15 000 Kč z roku 2022 = 20 060 Kč v roce 2026 \| /u,
    );
    expect(
      flat(document.querySelector('meta[name="description"]')?.getAttribute('content')),
    ).toContain('v roce 2026 20 060 Kč, tedy o 5 060 Kč více');
  });
});
