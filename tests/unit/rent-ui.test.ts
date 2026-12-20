/**
 * The rent scenario (IKA-98) on the page, with the data version 2026-12-15 (rates 2022 15,1 %,
 * 2023 10,7 %, 2024 2,4 %, 2025 2,5 %): 15 000 Kč raised in 2023–2026 is 20 060 Kč.
 */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { citationOf } from '../../src/ui/citation-model';
import { rentView } from '../../src/ui/rent-model';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { find, openPage } from '../fixtures/page';
import { defined } from './url-helpers';

const ID = '2026-12-15';
const LINK = `?mode=rent&value=15000&year=2022&target=2026&data=${ID}`;

async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`public/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const loader: ReturnType<typeof createDataLoader> = {
  manifest: async () => {
    const manifest = await read<Manifest>('manifest.json');
    return { ...manifest, versions: manifest.versions.filter(({ id }) => id === ID) };
  },
  series: async () => ({
    found: true,
    series: await read<SeriesFile>(`${ID}/cpi.json`),
    earliestVersionId: ID,
  }),
};

const plain = (text: string | null | undefined): string => (text ?? '').replaceAll(' ', ' ').trim();

async function modelOf(search: string): Promise<ViewModel> {
  const seen: ViewModel[] = [];
  const store = createStore({ loader });
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

const rows = (): string[][] =>
  [...document.querySelectorAll('.rent-table tbody tr')].map((row) =>
    [...row.children].map((cell) => plain(cell.textContent).replace(/ \(výsledek\)$/u, '')),
  );

describe('rent scenario', () => {
  it('shows the new rent, the raises by year and the total', async () => {
    await openPage(LINK, loader);

    expect(plain(find('#rent-result-label').textContent)).toBe('Nájemné v roce 2026');
    expect(
      plain(
        find('.rent-table').closest('.single-result')?.querySelector('.result__value')?.textContent,
      ),
    ).toBe('20 060 Kč');
    expect(rows()).toStrictEqual([
      ['2023', '15,1 %', '15 000 Kč', '17 265 Kč', '2 265 Kč'],
      ['2024', '10,7 %', '17 265 Kč', '19 112 Kč', '1 847 Kč'],
      ['2025', '2,4 %', '19 112 Kč', '19 571 Kč', '459 Kč'],
      ['2026', '2,5 %', '19 571 Kč', '20 060 Kč', '489 Kč'],
    ]);
    expect(plain(find('.rent-table tfoot').textContent)).toContain('5 060 Kč');
  });

  it('says that it is a calculation aid and that the contract decides', async () => {
    await openPage(LINK, loader);

    const note = plain(find('#rent-note-label').closest('section')?.textContent);

    expect(note).toContain('Ověřte znění své smlouvy (jiný ukazatel, strop, měsíc).');
    expect(note).toContain('ne právní porada');
    expect(
      find('#rent-note-label').closest('section')?.querySelector('a')?.getAttribute('href'),
    ).toBe('./metodika/#prumerna-a-prosincova-inflace');
  });

  it('writes the sentence for a letter with the source, the data version and the link', async () => {
    const model = await modelOf(LINK);
    const citation = defined(citationOf(model, 'https://example.test/?x'));

    expect(plain(citation.text)).toBe(
      'Nájemné 15 000 Kč, naposledy upravené v roce 2022, se podle inflační doložky (průměrná roční míra inflace podle ČSÚ za předchozí rok) zvyšuje v roce 2026 na 20 060 Kč, tedy o 5 060 Kč více (33,7 %); použité míry inflace za roky 2022 (15,1 %), 2023 (10,7 %), 2024 (2,4 %), 2025 (2,5 %). Zdroj: ČSÚ, průměrná roční míra inflace (CEN0101H); výpočet inflacni-kalkulacka.cz (data ze dne 15. 12. 2026), https://example.test/?x',
    );
  });

  it('explains every raise in the steps with the unrounded value', async () => {
    const view = defined(rentView(await modelOf(LINK)));

    expect(view.result.steps.map(({ exact }) => exact)).toStrictEqual([
      17_265,
      expect.closeTo(19_112.355, 6),
      expect.closeTo(19_570.688, 6),
      expect.closeTo(20_060.275, 6),
    ]);
  });

  it('refuses a year whose rate is a forecast and offers the last possible year', async () => {
    await openPage(`?mode=rent&value=15000&year=2022&target=2027&data=${ID}`, loader);

    expect(plain(find('#rent-target-error').textContent)).toContain(
      'ještě není zveřejněna jako konečná',
    );
    expect(plain(find('#rent-target-error button').textContent)).toBe('Použít rok 2026');
    expect(document.querySelector('.rent-table')?.hasAttribute('hidden')).toBe(true);
  });
});

describe('switching to and from the rent scenario', () => {
  it('writes every input of the rent to the URL and gives the amount back to the single one', async () => {
    const page = await openPage(
      `?mode=single&value=12000&year=2015&target=2020&data=${ID}`,
      loader,
    );

    await page.choose('rent');

    expect(page.params()).toStrictEqual({
      mode: 'rent',
      value: '12000',
      year: '2022',
      target: '2026',
      data: ID,
    });

    await page.fire('#rent-value', 'change', '9 500');
    await page.choose('single');

    expect(page.params()).toStrictEqual({
      mode: 'single',
      value: '9500',
      year: '2022',
      target: '2026',
      data: ID,
    });
  });

  it('remembers what the rent was filled with', async () => {
    const page = await openPage(LINK, loader);

    await page.choose('growth');
    await page.choose('rent');

    expect(page.params()).toMatchObject({
      mode: 'rent',
      value: '15000',
      year: '2022',
      target: '2026',
    });
  });
});
