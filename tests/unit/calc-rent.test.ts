import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rent } from '../../src/calc/rent';
import { rentErrors } from '../../src/calc/rent-validate';
import { buildSeries } from '../../src/calc/series';
import type { SeriesMeta } from '../../src/calc/validate';
import type { SeriesFile } from '../../src/data/types';

/** The published rates of data version 2026-12-15: 2022 15.1, 2023 10.7, 2024 2.4, 2025 2.5 (final). */
const text = await readFile(
  join(import.meta.dirname, '..', '..', 'public', 'data', '2026-12-15', 'cpi.json'),
  'utf8',
);
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const file = JSON.parse(text) as SeriesFile;
const cpi = buildSeries(file);
const meta: SeriesMeta = {
  id: 'cpi',
  firstYear: file.first_year,
  lastFinalYear: file.last_final_year,
  maxYear: file.max_year,
};

describe('rent raised by an inflation clause (IKA-98)', () => {
  // By hand, every year rounded to whole crowns before the next one builds on it:
  //   2023: 15 000 × 1,151 = 17 265            (rate of 2022: 15,1 %)
  //   2024: 17 265 × 1,107 = 19 112,355 → 19 112 (rate of 2023: 10,7 %)
  //   2025: 19 112 × 1,024 = 19 570,688 → 19 571 (rate of 2024: 2,4 %)
  //   2026: 19 571 × 1,025 = 20 060,275 → 20 060 (rate of 2025: 2,5 %)
  it('matches the hand-checked example of 15 000 Kč raised in 2023–2026', () => {
    const result = rent({ amount: 15_000, from: 2022, to: 2026 }, cpi);

    expect(
      result.steps.map(({ year, rateYear, ratePct, after }) => [year, rateYear, ratePct, after]),
    ).toStrictEqual([
      [2023, 2022, 15.1, 17_265],
      [2024, 2023, 10.7, 19_112],
      [2025, 2024, 2.4, 19_571],
      [2026, 2025, 2.5, 20_060],
    ]);
    expect(result.steps.map(({ increase }) => increase)).toStrictEqual([2265, 1847, 459, 489]);
    expect(result.final).toBe(20_060);
    expect(result.totalIncrease).toBe(5060);
    expect(result.totalPct).toBeCloseTo(33.733, 3);
  });

  it('keeps the exact value that the rounding started from', () => {
    const [, second] = rent({ amount: 15_000, from: 2022, to: 2026 }, cpi).steps;

    expect(second?.exact).toBeCloseTo(19_112.355, 6);
  });

  it('rounds half a crown up, in the direction of the higher rent', () => {
    // The raise of 2026 uses 2,5 %: 20 × 1,025 = 20,5 exactly, 1 010 × 1,025 = 1 035,25.
    expect(rent({ amount: 20, from: 2025, to: 2026 }, cpi).final).toBe(21);
    expect(rent({ amount: 1010, from: 2025, to: 2026 }, cpi).final).toBe(1035);
  });

  it('computes one raise from the rate of the year before it', () => {
    const result = rent({ amount: 10_000, from: 2024, to: 2025 }, cpi);

    expect(result.steps).toHaveLength(1);
    expect(result.final).toBe(10_240);
    expect(result.totalPct).toBeCloseTo(2.4, 10);
  });

  it('does not use the forecast: the raise of 2027 would need the rate of 2026', () => {
    expect(() => rent({ amount: 10_000, from: 2025, to: 2027 }, cpi)).toThrow(RangeError);
  });

  it('uses the rate of the year before, also a small one', () => {
    // The rate of 2002 is 1,8 %, the one of 2003 only 0,1 %.
    expect(rent({ amount: 10_000, from: 2002, to: 2003 }, cpi).final).toBe(10_180);
    expect(rent({ amount: 10_000, from: 2003, to: 2004 }, cpi).final).toBe(10_010);
  });
});

describe('rentErrors', () => {
  const ok = { amount: 15_000, year: 2022, target: 2026 };

  it('accepts the last final year as the rate of the last raise', () => {
    expect(rentErrors(ok, meta)).toStrictEqual([]);
  });

  it('refuses a year whose rate is not final: no extrapolation', () => {
    const [error] = rentErrors({ ...ok, target: 2027 }, meta);

    expect(error).toMatchObject({
      code: 'RENT_TARGET',
      params: { reason: 'not_final', target: 2027, last: 2026, lastFinal: 2025 },
    });
  });

  it('wants the target after the year of the last raise', () => {
    expect(rentErrors({ ...ok, target: 2022 }, meta)).toMatchObject([
      { code: 'RENT_TARGET', params: { reason: 'order', year: 2022 } },
    ]);
  });

  it('wants a year with a rate of its own and a positive rent', () => {
    expect(
      rentErrors({ amount: 0, year: 1993, target: 1994 }, meta).map((e) => e.code),
    ).toStrictEqual(['RENT_AMOUNT', 'RENT_YEAR']);
    expect(rentErrors({ ...ok, year: 2026, target: 2027 }, meta).map((e) => e.code)).toContain(
      'RENT_YEAR',
    );
  });

  it('skips what the parser already reported', () => {
    expect(rentErrors({ amount: 1, year: Number.NaN, target: Number.NaN }, meta)).toStrictEqual([]);
  });
});
