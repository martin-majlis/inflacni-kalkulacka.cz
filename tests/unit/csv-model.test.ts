/** The CSV file of each scenario (UC-09), on the fixture data; AC-09.3: it has the numbers of the page. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { csvNumber } from '../../src/ui/csv';
import { csvOf } from '../../src/ui/csv-model';
import { multiView } from '../../src/ui/multi-model';
import { singleView } from '../../src/ui/single-model';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { defined } from './url-helpers';

const OLD = '2026-12-14';
const HREF = 'https://example.org/?x=1#skip';

/** The files are validated in data-v0.test.ts, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`tests/fixtures/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const loader: ReturnType<typeof createDataLoader> = {
  manifest: () => read<Manifest>('manifest.json'),
  series: async (versionId) => ({
    found: true,
    series: await read<SeriesFile>(`${versionId}/cpi.json`),
    earliestVersionId: OLD,
  }),
};

async function modelOf(search: string): Promise<ViewModel> {
  const store = createStore({ loader });
  const seen: ViewModel[] = [];
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

/** The cells of the rows of the file, without the BOM. */
function cellsOf(text: string): string[][] {
  return text
    .replace(/^\uFEFF/u, '')
    .split('\r\n')
    .slice(0, -1)
    .map((line) => line.split(';'));
}

/** The file of a result, once as it is and once as rows of cells. */
async function fileOf(search: string) {
  const model = await modelOf(search);
  const file = defined(csvOf(model, HREF));
  return { model, ...file, rows: cellsOf(file.text) };
}

const SINGLE = `?mode=single&value=1000&year=2000&target=2025&data=${OLD}`;
const MULTI = `?mode=multi&values=2000-2002:1000&target=2025&data=${OLD}`;
const GROWTH = `?mode=growth&values=2000:1000,2010:2000&target=2025&data=${OLD}`;

const cell = (rows: readonly (readonly string[])[], year: string, column: number): string =>
  rows.find((row) => row[0] === year)?.[column] ?? '';

describe('csvOf', () => {
  it('has the numbers of the table of one amount (AC-09.3)', async () => {
    const { model, text, filename, rows } = await fileOf(SINGLE);
    const table = defined(singleView(model)).table.rows;

    expect(text).toMatch(/^\uFEFFRok;/u);
    expect(filename).toBe('inflacni-kalkulacka-2145-kc-2025.csv');
    expect(rows[0]).toStrictEqual([
      'Rok',
      'Částka (Kč)',
      'Inflace v roce (%)',
      'Změna od 2000 (%)',
      'Stav údajů',
    ]);
    // One row per year; the first has no change of its own.
    expect(rows.slice(1, 1 + table.length)).toStrictEqual(
      table.map((row) => [
        String(row.year),
        csvNumber(row.amount),
        csvNumber(row.change),
        csvNumber(row.cumulative),
        row.tag,
      ]),
    );
    expect(cell(rows, '2025', 1)).toBe('2145');
  });

  it('has the numbers of the table of amounts by year, and the total (AC-09.3)', async () => {
    const { model, rows } = await fileOf(MULTI);
    const view = defined(multiView(model));
    const years = rows.slice(1, 4).map((row) => row[0]);
    const total = [
      'Celkem',
      String(Math.round(view.nominalSum)),
      '',
      String(Math.round(view.realSum)),
      '',
    ];

    expect(rows[0]?.[0]).toBe('Rok');
    expect(rows[0]?.[3]).toBe('V cenách roku 2025 (Kč)');
    expect(years).toStrictEqual(['2000', '2001', '2002']);
    expect(rows[4]).toStrictEqual(total);
    expect(cell(rows, '2000', 2)).toMatch(/^\d,\d{3}$/u);
  });

  it('has the two values of a real change', async () => {
    const { rows } = await fileOf(GROWTH);
    const values = rows.slice(0, 3).map((row) => [row[0], row[1]]);

    expect(values).toStrictEqual([
      ['Rok', 'Zadaná částka (Kč)'],
      ['2000', '1000'],
      ['2010', '2000'],
    ]);
  });

  it.each([SINGLE, MULTI, GROWTH])(
    'ends with a blank row, the title, the sources and the address (%s)',
    async (search) => {
      const { rows } = await fileOf(search);
      const meta = rows.slice(rows.findIndex((row) => row.join('') === '') + 1);
      const labels = new Set(meta.map((row) => row[0]));
      const texts = meta.map((row) => row.slice(1).join(''));

      expect(labels).toStrictEqual(new Set(['Název', 'Zdroj', 'Adresa']));
      expect(texts.at(-1)).toContain('https://example.org/?mode=');
      expect(texts).toContainEqual(expect.stringMatching(/^Data: verze 2026-12-14/u));
    },
  );

  it('gives nothing for an invalid request', async () => {
    expect(csvOf(await modelOf('?mode=single&value=x'), HREF)).toBeUndefined();
  });
});
