import { coefficient, conversionEstimates, flaggedYears } from './convert';
import type { EstimateStatus, FlaggedYear } from './convert';
import type { Series } from './series';

/** An amount of one year (UC-02). */
interface Entry {
  readonly year: number;
  readonly amount: number;
}

interface MultiRow {
  readonly year: number;
  /** Nominal amount of the year (duplicates summed). */
  readonly nominal: number;
  /** Coefficient k(year → target). */
  readonly k: number;
  /** `nominal · k`, unrounded. */
  readonly real: number;
  /** Unofficial data `real` depends on (use-cases 4.4); empty when it is exact. */
  readonly estimates: readonly EstimateStatus[];
}

interface MultiResult {
  readonly nominalSum: number;
  /** Sum in prices of the target year. */
  readonly realSum: number;
  /** `(realSum / nominalSum − 1)·100`; null when the nominal sum is 0. */
  readonly diffPct: number | null;
  /** One row per year, ascending. */
  readonly rows: readonly MultiRow[];
  readonly hasForecast: boolean;
  /** Forecast or assumption years influencing any of the conversions, ascending. */
  readonly forecastYears: readonly FlaggedYear[];
}

/** Sums amounts of the same year and sorts by year (`-0` cannot appear: sums start from +0). */
function mergeEntries(entries: readonly Entry[]): Entry[] {
  const sums = new Map<number, number>();
  for (const { year, amount } of entries) {
    sums.set(year, (sums.get(year) ?? 0) + amount);
  }
  const years = [...sums.keys()].toSorted((a, b) => a - b);
  return years.map((year) => ({ year, amount: Number(sums.get(year)) }));
}

/**
 * Amounts per year expressed in prices of year `target` (UC-02). Throws RangeError when a year
 * or the target is outside the series (validate first with `validateRequest`).
 */
function convertMulti(entries: readonly Entry[], target: number, series: Series): MultiResult {
  const rows = mergeEntries(entries).map(({ year, amount }: Entry): MultiRow => {
    const k = coefficient(series, year, target);
    const estimates = conversionEstimates(series, year, target);
    return { year, nominal: amount, k, real: amount * k, estimates };
  });
  // Validates the target also for an empty list.
  series.level(target);
  const nominalSum = rows.reduce((sum: number, row: MultiRow) => sum + row.nominal, 0);
  const realSum = rows.reduce((sum: number, row: MultiRow) => sum + row.real, 0);
  // All conversions end in `target`, so their spans together cover one interval.
  const years = [target, ...rows.map((row: MultiRow) => row.year)];
  const forecastYears = flaggedYears(series, Math.min(...years), Math.max(...years));
  return {
    nominalSum,
    realSum,
    diffPct: nominalSum === 0 ? null : (realSum / nominalSum - 1) * 100,
    rows,
    hasForecast: forecastYears.length > 0,
    forecastYears,
  };
}

export { convertMulti, mergeEntries };
export type { Entry, MultiResult, MultiRow };
