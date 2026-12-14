import { describe, expect, it } from 'vitest';
import { convertMulti, mergeEntries } from '../../src/calc/multi';
import type { Entry } from '../../src/calc/multi';
import { canonicalValues, parseCanonicalValues, parseLines } from '../../src/url/values';
import { cpi, phpRound, wage } from '../fixtures/calc';
import { PHP_MULTI } from '../fixtures/php-parity-multi';

const everyYear = (from: number, to: number, amount: number): Entry[] =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ year: from + i, amount }));

describe('mergeEntries', () => {
  it('sums duplicate years and sorts', () => {
    expect(
      mergeEntries([
        { year: 2005, amount: 1 },
        { year: 2000, amount: 2 },
        { year: 2005, amount: 3 },
      ]),
    ).toStrictEqual([
      { year: 2000, amount: 2 },
      { year: 2005, amount: 4 },
    ]);
  });

  it('never yields negative zero', () => {
    const [row] = mergeEntries([{ year: 2000, amount: -0 }]);

    expect(row?.amount).toBe(0);
  });

  it('handles an empty list', () => {
    expect(mergeEntries([])).toStrictEqual([]);
  });
});

describe('convertMulti', () => {
  it('aC-02.1: 1000 Kč every year 2000-2026 is 27 000 nominal and 43 628 in prices of 2026', () => {
    const result = convertMulti(everyYear(2000, 2026, 1000), 2026, cpi);

    expect(result.rows).toHaveLength(27);
    expect(result.nominalSum).toBe(27_000);
    expect(phpRound(result.realSum)).toBe(43_628);
    expect(result.diffPct).toBeCloseTo(61.6, 1);
  });

  it('aC-02.2: legacy rows give 70 000 nominal and 181 186 in prices of 2025', () => {
    const { entries } = parseLines(
      '1994;10000\n1995;10000\n1996;10000\n1997;10000\n1998;10000\n1999;10000\n2000;10000',
    );
    const result = convertMulti(entries, 2025, cpi);

    expect(result.nominalSum).toBe(70_000);
    expect(phpRound(result.realSum)).toBe(181_186);
  });

  it('a2: the overlapping example has 11 rows and a summed year 2005', () => {
    const { entries } = parseCanonicalValues('2000-2010:1000,2005:500');
    const result = convertMulti(entries, 2010, cpi);

    expect(result.rows).toHaveLength(11);
    expect(result.rows.find((row) => row.year === 2005)?.nominal).toBe(1500);
    expect(result.nominalSum).toBe(11_500);
  });

  it('a1: later amounts are converted down when the target is earlier', () => {
    const result = convertMulti([{ year: 2025, amount: 1000 }], 2000, cpi);

    expect(result.rows[0]?.k).toBeLessThan(1);
    expect(result.realSum).toBeCloseTo(466.2, 1);
  });

  it('a3: negative amounts can make the sum negative', () => {
    const result = convertMulti(
      [
        { year: 2000, amount: -500 },
        { year: 2001, amount: 100 },
      ],
      2010,
      cpi,
    );

    expect(result.nominalSum).toBe(-400);
    expect(result.realSum).toBeLessThan(0);
  });

  it('works for a level series', () => {
    const result = convertMulti([{ year: 2000, amount: 100 }], 2025, wage);

    expect(result.realSum).toBeCloseTo(400, 6);
    expect(result.rows[0]?.k).toBeCloseTo(4, 10);
  });

  it('has no difference when the nominal sum is zero', () => {
    const result = convertMulti(
      [
        { year: 2000, amount: 100 },
        { year: 2001, amount: -100 },
      ],
      2010,
      cpi,
    );

    expect(result.nominalSum).toBe(0);
    expect(result.diffPct).toBeNull();
  });

  it('returns zeros for no entries', () => {
    expect(convertMulti([], 2025, cpi)).toStrictEqual({
      nominalSum: 0,
      realSum: 0,
      diffPct: null,
      rows: [],
      hasForecast: false,
      forecastYears: [],
    });
  });

  it('reports the forecast years between the entries and the target', () => {
    expect(convertMulti([{ year: 2024, amount: 1 }], 2027, cpi).forecastYears).toStrictEqual([
      { year: 2026, status: 'forecast' },
      { year: 2027, status: 'assumption' },
    ]);
  });

  it('throws RangeError for years outside the series', () => {
    expect(() => convertMulti([{ year: 1900, amount: 1 }], 2025, cpi)).toThrow(RangeError);
    expect(() => convertMulti([{ year: 2000, amount: 1 }], 2999, cpi)).toThrow(RangeError);
    expect(() => convertMulti([], 2999, cpi)).toThrow(RangeError);
  });

  it('is independent of the entry order and of canonicalisation', () => {
    const entries = parseLines('2005;1\n2000;2\n2005;3\n2001;4').entries;
    const again = parseCanonicalValues(canonicalValues(entries)).entries;

    expect(convertMulti(again, 2020, cpi)).toStrictEqual(convertMulti(entries, 2020, cpi));
  });
});

describe('parity with the legacy PHP calculator', () => {
  it.each(PHP_MULTI.map((c) => [c.id, c] as const))('%s', (_id, php) => {
    const { entries, errors } = parseLines(php.text);

    expect(errors).toStrictEqual([]);

    const result = convertMulti(entries, php.target, cpi);

    expect(result.nominalSum).toBeCloseTo(php.nominalSum, 9);
    expect(result.realSum).toBeCloseTo(php.realSum, 6);
    expect(phpRound(result.realSum)).toBe(php.roundedRealSum);

    // PHP rows are per input line; compare with the merged per-year rows.
    const merged = mergeEntries(php.rows.map((r) => ({ year: r.year, amount: r.real })));
    const kOfYear = new Map(php.rows.map((r) => [r.year, r.k] as const));

    expect(result.rows.map(({ year, k, real }) => ({ year, k, real }))).toStrictEqual(
      merged.map(({ year, amount }) => ({
        year,
        k: expect.closeTo(Number(kOfYear.get(year)), 12) as unknown,
        real: expect.closeTo(amount, 6) as unknown,
      })),
    );
  });
});
