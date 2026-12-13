import { describe, expect, it } from 'vitest';
import { coefficient, convertSingle, yearTable } from '../../src/calc/convert';
import { buildSeries } from '../../src/calc/series';
import { cpi, phpRound, wage, wageFile } from '../fixtures/calc';
import { PHP_PARITY } from '../fixtures/php-parity';

describe('coefficient', () => {
  it('ac-01.1: k(2000 -> 2025) = 2.144984', () => {
    expect(coefficient(cpi, 2000, 2025)).toBeCloseTo(2.144984, 6);
  });

  it('ac-01.2: 1000 * k(2025 -> 2000) rounds to 466', () => {
    expect(Math.round(1000 * coefficient(cpi, 2025, 2000))).toBe(466);
  });

  it('is exactly 1 for the same year', () => {
    expect(coefficient(cpi, 2010, 2010)).toBe(1);
  });

  it('ac-01.3: k(Y->T) * k(T->Y) = 1 for all pairs of years', () => {
    for (let y = cpi.firstYear; y <= cpi.maxYear; y += 1) {
      for (let t = cpi.firstYear; t <= cpi.maxYear; t += 1) {
        expect(coefficient(cpi, y, t) * coefficient(cpi, t, y)).toBeCloseTo(1, 12);
      }
    }
  });

  it('throws for a year outside the series', () => {
    expect(() => coefficient(cpi, 1980, 2000)).toThrow(RangeError);
    expect(() => coefficient(cpi, 2000, 2034)).toThrow(RangeError);
  });

  it('ac-07.4: a level series works without any change of the code (4000 for 1000 CZK)', () => {
    expect(coefficient(wage, 2000, 2025)).toBe(4);
    expect(convertSingle(wage, { amount: 1000, from: 2000, to: 2025 }).result).toBe(4000);
  });
});

describe('convertSingle: use-case examples', () => {
  it('ac-01.1: 1000 CZK from 2000 to 2025 = 2145 after rounding, k = 2.144984', () => {
    const r = convertSingle(cpi, { amount: 1000, from: 2000, to: 2025 });

    expect(Math.round(r.result)).toBe(2145);
    expect(r.k).toBeCloseTo(2.144984, 6);
    expect(r.cumulativePct).toBeCloseTo(114.49838, 4);
    expect(r.avgAnnualPct).toBeCloseTo(3.1, 1);
    expect(r.forecastYears).toStrictEqual([]);
  });

  it('ac-01.2 / uc-01 a1: 1000 CZK from 2025 to 2000 = 466 (reverse direction)', () => {
    const r = convertSingle(cpi, { amount: 1000, from: 2025, to: 2000 });

    expect(Math.round(r.result)).toBe(466);
    expect(r.result).toBeCloseTo(466.2, 1);
    expect(r.cumulativePct).toBeLessThan(0);
    expect(r.avgAnnualPct).toBeLessThan(0);
  });

  it('k(2015 -> 2025) = 1.555047', () => {
    expect(coefficient(cpi, 2015, 2025)).toBeCloseTo(1.555047, 6);
  });

  it('ac-06.0 / ac-06.3: 1000 CZK from 2025 to 2030 = 1106, flagged as estimate', () => {
    const r = convertSingle(cpi, { amount: 1000, from: 2025, to: 2030 });

    expect(Math.round(r.result)).toBe(1106);
    expect(r.result).toBeCloseTo(1106.25, 2);
    expect([r.hasForecast]).toStrictEqual([true]);
    expect(r.forecastYears.map(({ year }) => year)).toStrictEqual([2026, 2027, 2028, 2029, 2030]);
    expect(r.forecastYears.map(({ status }) => status)).toStrictEqual([
      'forecast',
      'assumption',
      'assumption',
      'assumption',
      'assumption',
    ]);
  });

  it('flags 2026 as a forecast when it is the target year', () => {
    const r = convertSingle(cpi, { amount: 1000, from: 2000, to: 2026 });

    expect(r.forecastYears).toStrictEqual([{ year: 2026, status: 'forecast' }]);
    expect([r.hasForecast]).toStrictEqual([true]);
  });

  it('flags the forecast also in the reverse direction (starting in 2026)', () => {
    const r = convertSingle(cpi, { amount: 1000, from: 2026, to: 2025 });

    expect(r.forecastYears).toStrictEqual([{ year: 2026, status: 'forecast' }]);
    expect(r.result).toBeCloseTo(1000 / 1.022, 9);
  });

  it('does not flag the base year of a rate series, whose own rate is unused', () => {
    expect(convertSingle(cpi, { amount: 1000, from: 2026, to: 2027 }).forecastYears).toStrictEqual([
      { year: 2027, status: 'assumption' },
    ]);
    expect([convertSingle(cpi, { amount: 1000, from: 2025, to: 2026 }).hasForecast]).toStrictEqual([
      true,
    ]);
  });

  it('flags both endpoints for a level series', () => {
    const forecastLevel = buildSeries({
      ...wageFile,
      last_final_year: 2024,
      values: { ...wageFile.values, '2025': { v: 40_000, status: 'forecast', source: 'test' } },
    });
    const flagged = [{ year: 2025, status: 'forecast' }];

    expect(
      convertSingle(forecastLevel, { amount: 1, from: 2020, to: 2025 }).forecastYears,
    ).toStrictEqual(flagged);
    expect(
      convertSingle(forecastLevel, { amount: 1, from: 2025, to: 2020 }).forecastYears,
    ).toStrictEqual(flagged);
  });

  it('a3: same year returns the input amount, no average, no forecast', () => {
    const r = convertSingle(cpi, { amount: 1234.5, from: 2026, to: 2026 });

    expect(r.result).toBe(1234.5);
    expect(r.k).toBe(1);
    expect(r.cumulativePct).toBe(0);
    expect(r.avgAnnualPct).toBeNull();
    expect([r.hasForecast]).toStrictEqual([false]);
  });

  it('computes the geometric average (k^(1/n) - 1) * 100', () => {
    const r = convertSingle(cpi, { amount: 1, from: 2000, to: 2025 });

    expect(r.avgAnnualPct).toBeCloseTo((r.k ** (1 / 25) - 1) * 100, 12);
  });
});

describe('convertSingle: amounts', () => {
  it('handles zero', () => {
    expect(convertSingle(cpi, { amount: 0, from: 2000, to: 2025 }).result).toBe(0);
  });

  it('keeps the sign of negative amounts (uc-12)', () => {
    const r = convertSingle(cpi, { amount: -1000, from: 2000, to: 2025 });

    expect(r.result).toBeCloseTo(-2144.983802, 5);
    expect(r.k).toBeGreaterThan(0);
    expect(phpRound(r.result)).toBe(-2145);
    expect(phpRound(convertSingle(cpi, { amount: -0.5, from: 2020, to: 2020 }).result)).toBe(-1);
  });

  it('is linear in the amount', () => {
    const a = convertSingle(cpi, { amount: 3, from: 2005, to: 2018 }).result;
    const b = convertSingle(cpi, { amount: 1, from: 2005, to: 2018 }).result;

    expect(a).toBeCloseTo(3 * b, 12);
  });
});

describe('parity with the legacy PHP Calculator (VALUE_PURCHASE / COEF_PURCHASE)', () => {
  // At 10^15 a double has an ulp of 0.5, so only the relative tolerance applies there.
  const normal = PHP_PARITY.filter(({ result }) => Math.abs(result) < 1e12);
  const huge = PHP_PARITY.filter(({ result }) => Math.abs(result) >= 1e12);

  it.each(PHP_PARITY)('$amount from $from to $to', ({ amount, from, to, result, k }) => {
    const r = convertSingle(cpi, { amount, from, to });

    expect(r.k).toBeCloseTo(k, 12);
    expect(Math.abs(r.result - result)).toBeLessThanOrEqual(Math.abs(result) * 1e-12);
  });

  it.each(normal)('rounds like PHP round(): $amount from $from to $to', (row) => {
    const r = convertSingle(cpi, { amount: row.amount, from: row.from, to: row.to });

    expect(phpRound(r.result)).toBe(row.rounded);
  });

  it('covers both directions, the same year, forecast years, negative and huge amounts', () => {
    expect([
      PHP_PARITY.some(({ from, to }) => from < to),
      PHP_PARITY.some(({ from, to }) => from > to),
      PHP_PARITY.some(({ from, to }) => from === to),
      PHP_PARITY.some(({ to }) => to >= 2026),
      PHP_PARITY.some(({ amount }) => amount < 0),
    ]).toStrictEqual([true, true, true, true, true]);
    expect(huge).toHaveLength(1);
  });
});

describe('yearTable', () => {
  const rows = yearTable(cpi, 1000, 2000);
  const row = (year: number) => rows.find((candidate) => candidate.year === year);

  it('has one row per year of the series, 1993..2033', () => {
    expect(rows).toHaveLength(41);
    expect(rows[0]?.year).toBe(1993);
    expect(rows.at(-1)?.year).toBe(2033);
  });

  it('computes the corresponding amount V * k(Y -> x) and the cumulative change', () => {
    expect(row(2025)?.amount).toBeCloseTo(2144.983802, 5);
    expect(row(2025)?.cumulativePct).toBeCloseTo(114.49838, 4);
    expect(row(2000)?.amount).toBe(1000);
    expect(row(2000)?.cumulativePct).toBe(0);
    expect(row(1999)?.amount).toBeLessThan(1000);
  });

  it('gives the inflation of the year (null for the base year) and the status', () => {
    expect(rows[0]?.inflationPct).toBeNull();
    expect(row(2022)?.inflationPct).toBe(15.1);
    expect(row(2025)?.status).toBe('final');
    expect(row(2026)?.status).toBe('forecast');
    expect(row(2030)?.status).toBe('assumption');
  });

  it('agrees with convertSingle for every row', () => {
    for (const { year, amount } of rows) {
      expect(amount).toBeCloseTo(
        convertSingle(cpi, { amount: 1000, from: 2000, to: year }).result,
        9,
      );
    }
  });

  it('throws for a base year outside the series', () => {
    expect(() => yearTable(cpi, 1000, 1980)).toThrow(RangeError);
  });
});
