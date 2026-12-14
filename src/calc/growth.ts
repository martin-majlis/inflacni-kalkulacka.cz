/** Nominal and real change between two values (UC-04, docs/architecture.md 5.2). Pure. */
import { coefficient, flaggedYears } from './convert';
import type { FlaggedYear } from './convert';
import type { Entry } from './multi';
import type { Series } from './series';

interface GrowthRequest {
  readonly a: Entry;
  readonly b: Entry;
  /** Year in whose prices the amounts are compared. */
  readonly target: number;
}

/**
 * All numbers are unrounded; percentages are in percent. A is the value of the earlier year and B of
 * the later one, whatever their order in the request; values of one year keep their order.
 */
interface GrowthResult {
  readonly a: Entry;
  readonly b: Entry;
  /** `B − A`, in the crowns of the two values. */
  readonly nominalAbs: number;
  /** `(B − A) / A`; null when `hasPercent` is false. */
  readonly nominalPct: number | null;
  /** A in prices of the target year. */
  readonly aInTargetPrices: number;
  /** B in prices of the target year (B itself when the target is the year of B). */
  readonly bInTargetPrices: number;
  /** `bInTargetPrices − aInTargetPrices`. */
  readonly realAbs: number;
  /** `B / (A · k(A→B)) − 1`; independent of the target; null when `hasPercent` is false. */
  readonly realPct: number | null;
  /**
   * Geometric average of the real change per year; null without percentages, for two values of the
   * same year and when the sign of the value changed.
   */
  readonly avgAnnualRealPct: number | null;
  /** `k(A→B) − 1`. */
  readonly priceChangePct: number;
  /** False when A is zero or negative: a percentage of it would be meaningless. */
  readonly hasPercent: boolean;
  /** Some number (the amounts in target prices included) depends on unofficial data. */
  readonly hasForecast: boolean;
  /** Forecast or assumption years between the years of A, B and the target. */
  readonly forecastYears: readonly FlaggedYear[];
  /** Those between the years of A and B only: the percentages depend on them. */
  readonly percentForecastYears: readonly FlaggedYear[];
}

/** Flagged years of the conversions between the given years; none when they are all the same. */
function flaggedBetween(series: Series, ...years: readonly number[]): FlaggedYear[] {
  const first = Math.min(...years);
  const last = Math.max(...years);
  return first === last ? [] : flaggedYears(series, first, last);
}

interface Percentages {
  readonly nominalPct: number;
  readonly realPct: number;
  readonly avgAnnualRealPct: number | null;
}

/** The two values from the earlier year to the later one (UC-04 A4). */
function byYear({ a, b, target }: GrowthRequest): GrowthRequest {
  return a.year > b.year ? { a: b, b: a, target } : { a, b, target };
}

/** Null when A is not positive or so small that the percentages overflow. */
function percentages({ a, b }: GrowthRequest, k: number): Percentages | null {
  const ratio = b.amount / (a.amount * k);
  const nominalPct = ((b.amount - a.amount) / a.amount) * 100;
  const realPct = (ratio - 1) * 100;
  if (a.amount <= 0 || !Number.isFinite(nominalPct) || !Number.isFinite(realPct)) {
    return null;
  }
  const span = b.year - a.year;
  const annual = span === 0 || ratio < 0 ? null : (ratio ** (1 / span) - 1) * 100;
  return { nominalPct, realPct, avgAnnualRealPct: annual };
}

/**
 * Change from value `a` to value `b`, compared in prices of year `target` (UC-04). Throws RangeError
 * for years outside the series (validate first with `validateRequest`).
 */
function growth(request: GrowthRequest, series: Series): GrowthResult {
  const ordered = byYear(request);
  const { a, b, target } = ordered;
  const k = coefficient(series, a.year, b.year);
  const aInTargetPrices = a.amount * coefficient(series, a.year, target);
  const bInTargetPrices = b.amount * coefficient(series, b.year, target);
  const percent = percentages(ordered, k);
  const forecastYears = flaggedBetween(series, a.year, b.year, target);
  return {
    a,
    b,
    nominalAbs: b.amount - a.amount,
    nominalPct: percent?.nominalPct ?? null,
    aInTargetPrices,
    bInTargetPrices,
    realAbs: bInTargetPrices - aInTargetPrices,
    realPct: percent?.realPct ?? null,
    avgAnnualRealPct: percent?.avgAnnualRealPct ?? null,
    priceChangePct: (k - 1) * 100,
    hasPercent: percent !== null,
    hasForecast: forecastYears.length > 0,
    forecastYears,
    percentForecastYears: flaggedBetween(series, a.year, b.year),
  };
}

export { growth };
export type { GrowthRequest, GrowthResult };
