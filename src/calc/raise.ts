/**
 * "Was the raise enough?" (IKA-97): what a value of the earlier year would have to be to keep its
 * purchasing power, and how the average wage moved meanwhile. Derived from `growth` and the two
 * series only; no extrapolation of the wage. Pure.
 */
import { coefficient } from './convert';
import type { GrowthResult } from './growth';
import type { Series } from './series';

interface RaiseResult {
  /** A in prices of the year of B: `A · k(A→B)`. */
  readonly neededAmount: number;
  /** `k(A→B) − 1`, in percent: how much more than A is needed. */
  readonly neededExtraPct: number;
  /** `needed − B`: positive when B stays below it. */
  readonly shortfall: number;
  /** Average wage in the two years and its change in percent; null when the series lacks a year. */
  readonly wage: { readonly from: number; readonly to: number; readonly pct: number } | null;
}

/**
 * Null where nothing sensible can be said: a percentage of a non-positive A, or two values of one
 * year (nothing changed in between).
 */
function raise(result: GrowthResult, prices: Series, wage: Series | undefined): RaiseResult | null {
  const { a, b } = result;
  if (!result.hasPercent || a.year === b.year) {
    return null;
  }
  const k = coefficient(prices, a.year, b.year);
  const neededAmount = a.amount * k;
  const covered = wage?.hasYear(a.year) === true && wage.hasYear(b.year);
  const from = covered ? wage.level(a.year) : 0;
  const to = covered ? wage.level(b.year) : 0;
  return {
    neededAmount,
    neededExtraPct: (k - 1) * 100,
    shortfall: neededAmount - b.amount,
    wage: covered ? { from, to, pct: (to / from - 1) * 100 } : null,
  };
}

export { raise };
export type { RaiseResult };
