/** The comparison with prices in the cases TEST-W cannot show: estimates and missing numbers. */
import { describe, expect, it } from 'vitest';
import { growthComparison, multiComparison, singleComparison } from '../../src/texts/comparison';
import { cpiFile } from '../fixtures/calc';
import { spaced } from './series-load-helpers';

const COMPARED = { series: { id: 'wage' }, cpi: cpiFile };

const entry = (year: number, amount: number) => ({ year, amount });

describe('comparison with prices', () => {
  it('is missing when CPI lacks a year, is absent or is the series itself', () => {
    const early = { a: entry(1990, 1), b: entry(2000, 1), target: 2025 };
    const covered = { amount: 1000, from: 2000, to: 2025 };

    expect(singleComparison(COMPARED, { ...covered, from: 1990 })).toBeNull();
    expect(multiComparison(COMPARED, [entry(1990, 1)], 2025)).toBeNull();
    expect(growthComparison(COMPARED, early)).toBeNull();
    expect(singleComparison({ ...COMPARED, cpi: undefined }, covered)).toBeNull();
    expect(singleComparison({ series: cpiFile, cpi: cpiFile }, covered)).toBeNull();
  });

  it('is missing when there is nothing to convert', () => {
    const sameYear = { a: entry(2000, 1), b: entry(2000, 2), target: 2025 };

    expect(singleComparison(COMPARED, { amount: 1, from: 2000, to: 2000 })).toBeNull();
    expect(multiComparison(COMPARED, [entry(2000, 1)], 2000)).toBeNull();
    expect(growthComparison(COMPARED, sameYear)).toBeNull();
  });

  it('marks numbers that depend on an estimate of prices', () => {
    const note =
      '(odhad: rok 2026 podle prognózy ČNB z listopadu 2024, rok 2027 při předpokládané inflaci 2 %)';
    // 1 000 · 1,022 · 1,02
    const expected = `Podle cen (inflace): 1 042 Kč ${note}`;

    const single = singleComparison(COMPARED, { amount: 1000, from: 2025, to: 2027 });
    const multi = multiComparison(COMPARED, [entry(2025, 1000)], 2027);

    expect(spaced(single)).toBe(expected);
    expect(spaced(multi)).toBe(expected);
  });

  it('says that the change of prices of a growth is an estimate', () => {
    const request = { a: entry(2025, 1000), b: entry(2027, 1000), target: 2027 };

    // Prices 1,022 · 1,02 = 1,04244; 1 / 1,04244 − 1
    expect(spaced(growthComparison(COMPARED, request))).toBe(
      'Po započtení odhadované inflace (ceny +4,2 %): −4,1 % (odhad: rok 2026 podle prognózy ČNB z listopadu 2024, rok 2027 při předpokládané inflaci 2 %)',
    );
  });

  it('gives crowns of the target year when there is no percentage', () => {
    const request = { a: entry(2000, 0), b: entry(2025, 3000), target: 2025 };

    expect(spaced(growthComparison(COMPARED, request))).toBe(
      'Po započtení inflace (ceny +114,5 %): +3 000 Kč v cenách roku 2025',
    );
  });
});
