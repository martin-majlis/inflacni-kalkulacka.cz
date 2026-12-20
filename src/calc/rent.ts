/**
 * Rent raised by an inflation clause (IKA-98): one clearly described variant. In the year `t` the
 * rent is raised by the average annual rate of inflation of the year `t − 1` as the Czech
 * Statistical Office publishes it. Only final years are used: no forecast, no extrapolation.
 *
 * Rounding rule: the rent of every year is rounded to whole crowns (half up) before the next year
 * builds on it, because that is the amount the landlord writes to the tenant and the tenant pays.
 * The rates are published with one decimal, so the calculation is done in tenths of a percent on
 * the rent itself: `rent · (1000 + tenths) / 1000`. Pure.
 */
import type { Series } from './series';

interface RentRequest {
  /** Rent valid since the year `from` (before the first raise). */
  readonly amount: number;
  /** Year of the last raise: the first raise uses its rate. */
  readonly from: number;
  /** Year of the last raise to compute: it uses the rate of `to − 1`. */
  readonly to: number;
}

/** One raise. */
interface RentStep {
  /** Year the rent is raised in. */
  readonly year: number;
  /** Year whose average annual rate of inflation is used (`year − 1`). */
  readonly rateYear: number;
  /** The rate as published, in percent. */
  readonly ratePct: number;
  /** Rent before the raise, whole crowns except the entered amount. */
  readonly before: number;
  /** Rent after the raise, whole crowns. */
  readonly after: number;
  /** `after − before`. */
  readonly increase: number;
  /** `before · (1 + rate / 100)`, not rounded: what the rounding started from. */
  readonly exact: number;
}

interface RentResult {
  readonly amount: number;
  readonly from: number;
  readonly to: number;
  readonly steps: readonly RentStep[];
  /** Rent after the last raise. */
  readonly final: number;
  /** `final − amount`. */
  readonly totalIncrease: number;
  /** `(final / amount − 1) · 100`. */
  readonly totalPct: number;
}

const TENTHS = 10;
const PER_MILLE = 1000;

/** Whole crowns, half up. */
const roundKc = (value: number): number => Math.round(value);

/**
 * The rent after one raise by `ratePct`. The rate is taken in tenths of a percent (the precision
 * of the publication), so that `0.1 + 0.2`-like noise cannot move a half crown to the wrong side.
 */
function raised(
  before: number,
  ratePct: number,
): { readonly exact: number; readonly after: number } {
  const exact = (before * (PER_MILLE + Math.round(ratePct * TENTHS))) / PER_MILLE;
  return { exact, after: roundKc(exact) };
}

/**
 * The raises of the years `from + 1 … to`, each by the rate of the year before it. Throws
 * RangeError when a rate is missing or not final (validate with `rentErrors` first).
 */
function rent({ amount, from, to }: RentRequest, series: Series): RentResult {
  const steps: RentStep[] = [];
  let before = amount;
  for (let year = from + 1; year <= to; year += 1) {
    const rateYear = year - 1;
    const ratePct = series.changePct(rateYear);
    if (ratePct === null || series.status(rateYear) !== 'final') {
      throw new RangeError(`Rate of the year ${String(rateYear)} is not a final one`);
    }
    const { exact, after } = raised(before, ratePct);
    steps.push({ year, rateYear, ratePct, before, after, increase: after - before, exact });
    before = after;
  }
  return {
    amount,
    from,
    to,
    steps,
    final: before,
    totalIncrease: before - amount,
    totalPct: (before / amount - 1) * 100,
  };
}

export { rent };
export type { RentRequest, RentResult, RentStep };
