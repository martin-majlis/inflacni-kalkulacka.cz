/** Rows of the table of "amounts by year": nothing typed, linked or pasted may get lost. */
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { SeriesFile } from '../../src/data/types';
import {
  highestYear,
  isBulk,
  rowProblem,
  rowsOfPaste,
  rowsOfValues,
  sameAmounts,
  valuesOfRows,
} from '../../src/ui/multi-table-model';
import { escapeCell, unescapeCell } from '../../src/url/cells';

const parsed: unknown = JSON.parse(await readFile('public/data/2026-12-14/cpi.json', 'utf8'));
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const cpi = parsed as SeriesFile;

const rows = (values: string, legacy = false) =>
  [rowsOfValues(values, legacy)]
    .flat()
    .map((row) => [row?.year, row?.amount.replaceAll('\u00A0', ' ')]);

const roundTrip = (values: string): string => valuesOfRows(rowsOfValues(values, false) ?? []);

describe('cells of `values`', () => {
  it.each(['1;2', '1,000.50', '1000\t2000', 'a:b', '50%', '%3B', 'a\nb', '1|2'])(
    'keeps %j through escaping',
    (text) => {
      expect(escapeCell(text)).not.toMatch(/[,:;\t\r\n]/u);
      expect(unescapeCell(escapeCell(text))).toBe(text);
    },
  );
});

describe('rows of the table', () => {
  it('has a row per year of a range, duplicates not merged', () => {
    expect(rows('2000-2001:1200.5,2000:-3')).toStrictEqual([
      ['2000', '1 200,50'],
      ['2001', '1 200,50'],
      ['2000', '\u22123'],
    ]);
  });

  it('has 100 rows of a link with 100 items (AC-02.6)', () => {
    const values = Array.from({ length: 100 }, (_, i) => `${String(1993 + (i % 30))}:${String(i)}`);

    expect(rows(values.join(','))).toHaveLength(100);
  });

  it.each([
    '20x0:1000',
    '2000:abc',
    '2000:1%3B2',
    '%3B:5',
    'abc:',
    ':5',
    '2000-2005:x',
    '2010-2000:5',
  ])('gives the invalid item %s back unchanged', (item) => {
    expect(roundTrip(item)).toBe(item);
  });

  it('keeps every part of the lines of an old link', () => {
    expect(rows('2000;1e3\n\nxx;1\n2001;1;2\njunk', true)).toStrictEqual([
      ['2000', '1 000'],
      ['xx', '1'],
      ['2001', '1;2'],
      ['junk', ''],
    ]);
  });

  it('refuses to edit what it cannot hold', () => {
    expect(rowsOfValues('1000-2999:1,3000:1', false)).toStrictEqual([
      { year: '1000-2999', amount: '1' },
      { year: '3000', amount: '1' },
    ]);
    expect(rowsOfValues('x'.repeat(20_001), false)).toBeUndefined();
    expect(rowsOfValues(Array.from({ length: 1001 }, () => 'a').join(','), false)).toBeUndefined();
  });

  it('skips empty rows', () => {
    expect(
      valuesOfRows([
        { year: ' ', amount: '' },
        { year: '2000', amount: '1 000,5' },
      ]),
    ).toBe('2000:1000.5');
  });
});

describe('pasted text', () => {
  it('reads three rows copied from Excel (AC-02.3)', () => {
    const pasted = rowsOfPaste('2000\t1000\r\n2001\t1 200,50\r\n2002\t900\r\n');

    expect(valuesOfRows(pasted)).toBe('2000:1000,2001:1200.5,2002:900');
  });

  it.each([
    ['2000;1\n2001;2', '2000:1,2001:2'],
    ['?values=2000%3B1e3%0A2001%3B2', '2000:1000,2001:2'],
    ['https://example.cz/?mode=multi&values=2000-2001:5&target=2020', '2000:5,2001:5'],
  ])('reads %j', (text, values) => {
    expect([isBulk(text)]).toStrictEqual([true]);
    expect(valuesOfRows(rowsOfPaste(text))).toBe(values);
  });

  it.each(['1 200,50', '2000', '1000\n', 'https://example.cz/?a=1'])(
    'leaves the single cell %j to the browser',
    (text) => {
      expect([isBulk(text)]).toStrictEqual([false]);
    },
  );
});

describe('errors of a row', () => {
  it.each([
    [{ year: '20x0', amount: '1000' }, 'year', 'rok „20x0“ není platný.'],
    [{ year: '', amount: '1000' }, 'year', 'chybí rok.'],
    [{ year: '2000', amount: '' }, 'amount', 'Částka chybí.'],
    [{ year: '2000', amount: '1;2' }, 'amount', '„1;2“ není platná částka.'],
    [{ year: '2000', amount: '2000000000000000' }, 'amount', 'příliš velká'],
    [{ year: '2010-2000', amount: '1' }, 'year', 'větší než koncový'],
    [{ year: '1980', amount: '1' }, 'year', 'Rok 1980 není podporován.'],
  ])('names the cell of %j', (row, cell, text) => {
    const problem = rowProblem(row, cpi);

    expect(problem?.cell).toBe(cell);
    expect(problem?.text).toContain(text);
  });

  it.each([
    ['', ''],
    ['2000', '-5'],
  ])('has none for year %j and amount %j', (year, amount) => {
    expect(rowProblem({ year, amount }, cpi)).toBeUndefined();
  });

  it('finds the highest year of the series', () => {
    expect(highestYear('2000:1,2030:1,2999:1,x:1', cpi)).toBe(2030);
    expect(highestYear('', cpi)).toBe(0);
  });

  it('compares amounts, not their spelling', () => {
    expect([sameAmounts('2001:1,2000:1,2000:1', '2000:2,2001:1')]).toStrictEqual([true]);
    expect([sameAmounts('2000:x', '2000:x')]).toStrictEqual([false]);
  });
});
