import type { ValueStatus } from '../data/types';
import type { Series } from './series';

interface FlaggedYear {
  readonly year: number;
  readonly status: Exclude<ValueStatus, 'final'>;
}

interface SingleResult {
  /** Unrounded; rounding happens only at display time. */
  readonly result: number;
  /** Coefficient k(from → to). */
  readonly k: number;
  /** `(k − 1)·100`; negative when going back in time. */
  readonly cumulativePct: number;
  /** Geometric average per year `(k^(1/|to−from|) − 1)·100`; null when `from === to`. */
  readonly avgAnnualPct: number | null;
  readonly hasForecast: boolean;
  /** Years of the span that are forecast or assumption, ascending. */
  readonly forecastYears: readonly FlaggedYear[];
}

interface YearRow {
  readonly year: number;
  /** `V · k(base → year)`, unrounded. */
  readonly amount: number;
  /** Change in the year in % (null for the first year of the series). */
  readonly inflationPct: number | null;
  /** `k(base → year) − 1` in %. */
  readonly cumulativePct: number;
  readonly status: ValueStatus;
}

/** `k(from → to) = level(to) / level(from)`; valid for both directions. Throws RangeError for years outside the series. */
function coefficient(series: Series, from: number, to: number): number {
  return series.level(to) / series.level(from);
}

/**
 * Years whose value influences the conversion and is not final. For a `rate` series the rate of
 * the earlier endpoint is only the base and is not used; for a `level` series both endpoints count.
 */
function flaggedYears(series: Series, from: number, to: number): FlaggedYear[] {
  const first = Math.min(from, to) + (series.kind === 'rate' ? 1 : 0);
  const last = Math.max(from, to);
  const flagged: FlaggedYear[] = [];
  for (let year = first; year <= last; year += 1) {
    const status = series.status(year);
    if (status !== 'final') {
      flagged.push({ year, status });
    }
  }
  return flagged;
}

type EstimateStatus = FlaggedYear['status'];

/**
 * Kinds of unofficial data the converted amount depends on (use-cases 4.4); empty for an exact one.
 * A conversion into the same year changes nothing, so it is always exact.
 */
function conversionEstimates(series: Series, from: number, to: number): EstimateStatus[] {
  const flagged = from === to ? [] : flaggedYears(series, from, to);
  return [...new Set(flagged.map((year: FlaggedYear) => year.status))];
}

/** The status to label a row with: an assumption is weaker than a forecast. */
function weakestStatus(statuses: readonly ValueStatus[]): ValueStatus {
  if (statuses.includes('assumption')) {
    return 'assumption';
  }
  return statuses.includes('forecast') ? 'forecast' : 'final';
}

interface SingleRequest {
  readonly amount: number;
  /** Year of the amount. */
  readonly from: number;
  /** Year whose prices are wanted. */
  readonly to: number;
}

/** Converts one amount from year `from` to prices of year `to` (UC-01). */
function convertSingle(series: Series, { amount, from, to }: SingleRequest): SingleResult {
  const k = coefficient(series, from, to);
  const span = Math.abs(to - from);
  const forecastYears = flaggedYears(series, from, to);
  return {
    result: amount * k,
    k,
    cumulativePct: (k - 1) * 100,
    avgAnnualPct: span === 0 ? null : (k ** (1 / span) - 1) * 100,
    hasForecast: forecastYears.length > 0,
    forecastYears,
  };
}

/** Table of UC-01: a row for every year of the series, relative to the base year `from`. */
function yearTable(series: Series, amount: number, from: number): YearRow[] {
  const rows: YearRow[] = [];
  for (let year = series.firstYear; year <= series.maxYear; year += 1) {
    const k = coefficient(series, from, year);
    rows.push({
      year,
      amount: amount * k,
      inflationPct: series.changePct(year),
      cumulativePct: (k - 1) * 100,
      status: series.status(year),
    });
  }
  return rows;
}

export { coefficient, conversionEstimates, convertSingle, flaggedYears, weakestStatus, yearTable };
export type { EstimateStatus, FlaggedYear, SingleRequest, SingleResult, YearRow };
