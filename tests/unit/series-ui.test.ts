// @vitest-environment jsdom
/** The choice of the series on the page (UC-07), with the synthetic data set TEST-W. */
import { describe, expect, it } from 'vitest';
import { input, openPage } from '../fixtures/page';
import { loaderWith, spaced, TEST_W } from './series-load-helpers';

const wage = `data=${TEST_W}&series=wage`;
const open = (query: string) => openPage(`?${query}`, loaderWith());

const texts = (selector: string): string[] =>
  [...document.querySelectorAll<HTMLElement>(selector)]
    .filter((node) => node.closest('[hidden]') === null)
    .map((node) => spaced(node.textContent) ?? '');
const text = (selector: string): string => texts(selector).join(' | ');

describe('series picker (AC-07.1)', () => {
  it('is not shown when the version has one series', async () => {
    await open('mode=single&value=1000&year=2000&target=2025&data=2026-12-14');

    expect(texts('.series-picker')).toStrictEqual([]);
    expect(texts('.result__comparison')).toStrictEqual([]);
    expect(text('#site-footer')).not.toContain('data aktualizována');
  });

  it('describes the chosen series', async () => {
    await open(`mode=single&${wage}&value=1000&year=2000&target=2025`);

    expect(input('select[name="series"]').value).toBe('wage');
    expect(text('.series-picker label')).toBe('Přepočítat podle');
    expect(text('.series-picker__info')).toBe(
      'Zdroj: Test, TEST-W, vymyšlená data · Jednotka: Kč · Dostupné roky: 2000–2025 · ' +
        'Aktualizováno: 20. 12. 2026',
    );
  });

  it('writes the choice to the URL and keeps every input', async () => {
    const page = await open(`mode=single&data=${TEST_W}&value=1000&year=2000&target=2025`);

    await page.fire('select[name="series"]', 'change', 'wage');

    expect(page.params()).toMatchObject({ series: 'wage', value: '1000', year: '2000' });
    expect(text('.result__value')).toBe('4 000 Kč');

    await page.fire('select[name="series"]', 'change', 'cpi');

    expect(page.params()).not.toHaveProperty('series');
    expect(texts('.result__comparison')).toStrictEqual([]);
  });

  it('keeps a year the series does not have and offers one it has', async () => {
    const page = await open(`mode=single&data=${TEST_W}&value=1000&year=1996&target=2025`);

    await page.fire('select[name="series"]', 'change', 'wage');

    expect(page.params()).toMatchObject({ series: 'wage', year: '1996' });
    expect(text('button')).toContain('Použít rok 2000');
  });
});

describe('result of another series', () => {
  it('is compared with prices, with both sources in the footer (AC-07.5, 07.9)', async () => {
    await open(`mode=single&${wage}&value=1000&year=2000&target=2025`);

    expect(text('.result__label')).toContain('Při úrovni roku 2025');
    expect(text('.result__comparison')).toBe('Podle cen (inflace): 2 145 Kč');
    expect(text('.chart__legend')).toContain('Podle řady: Průměrná hrubá měsíční mzda');
    expect(text('.chart__legend')).toContain('Podle cen (inflace)');
  });

  it('has both sources in the footer, each with its date (AC-07.9)', async () => {
    await open(`mode=single&${wage}&value=1000&year=2000&target=2025`);

    expect(text('#site-footer')).toContain('data aktualizována 20. 12. 2026');
    expect(document.querySelectorAll('#site-footer li')).toHaveLength(2);
  });

  it('names the sums of the table form by level, not by prices (AC-07.6)', async () => {
    await open(`mode=multi&${wage}&values=2000:1000,2025:1000&target=2025`);

    expect(text('.result')).toContain('Při úrovni roku 2025');
    expect(text('.result')).toContain('5 000 Kč');
    expect(text('.result__comparison')).toContain('Podle cen (inflace):');
    expect(text('.chart__legend')).toContain('Podle řady:');
    expect(text('main, #slot-calculator')).not.toContain('v cenách roku');
  });

  it('adds the change after inflation to the real change (AC-07.7)', async () => {
    await open(`mode=growth&${wage}&values=2000:1000,2025:3000&target=2025`);

    expect(text('.result')).toContain('25,0 %');
    expect(text('.result__comparison')).toContain('inflace');
    expect(text('.chart__title')).toContain('Srovnání na stejné úrovni');
    expect(text('.chart__legend')).toContain('Podle cen (inflace)');
  });

  it('shortens a range of the same amount to the years of the series', async () => {
    const page = await open(`mode=multi&${wage}&values=1996-2025:1000&target=2025`);
    const button = [...document.querySelectorAll('button')].find(
      (node) => node.textContent === 'Použít rok 2000',
    );

    button?.click();

    await expect.poll(() => page.params().values).toBe('2000-2025:1000');
  });

  it('offers a year for each value of the real change', async () => {
    const page = await open(`mode=growth&${wage}&values=1996:1000,2025:3000&target=2025`);
    const button = [...document.querySelectorAll('button')].find(
      (node) => node.textContent === 'Použít rok 2000',
    );

    button?.click();

    await expect.poll(() => page.params().values).toBe('2000:1000,2025:3000');
  });
});

describe('series that the version does not have', () => {
  it('is named and a newer version offered', async () => {
    await open('mode=single&series=wage&value=1000&year=2000&target=2025&data=2026-12-14');

    expect(text('#slot-alerts, #slot-calculator')).toContain('Průměrná hrubá měsíční mzda');
    expect(text('button')).toContain('Použít novější verzi');
  });
});
