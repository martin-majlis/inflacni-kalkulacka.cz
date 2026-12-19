/**
 * The chain behind a coefficient (the "how we calculated it" section): the same `Series` the result
 * is computed from, laid out year by year. Pure, no formatting.
 */
import type { SeriesKind, ValueStatus } from '../data/types';
import type { Series } from './series';

interface StepYear {
  readonly year: number;
  readonly status: ValueStatus;
  /** The index level of the year; for a `rate` series it is relative (the first year is 100). */
  readonly level: number;
  /** Change of the year in %: the published rate for `rate` series, the ratio of levels otherwise. */
  readonly changePct: number;
  /** `level(year) / level(year − 1)`, which is `1 + rate/100` for a `rate` series. */
  readonly factor: number;
}

interface Steps {
  readonly kind: SeriesKind;
  readonly from: number;
  readonly to: number;
  /** Going back in time: `k` is the inverse of the chain. */
  readonly reversed: boolean;
  /** The earlier of the two years; its own change is not used. */
  readonly base: { readonly year: number; readonly status: ValueStatus; readonly level: number };
  /** The years after `base` up to the later of the two, ascending. */
  readonly years: readonly StepYear[];
  readonly fromLevel: number;
  readonly toLevel: number;
  /** The product of the factors of `years`, always from the earlier year to the later one. */
  readonly chain: number;
  /** `level(to) / level(from)`, as `coefficient` computes it. */
  readonly k: number;
  /** What the chain gives for `k`: `chain`, or its inverse when `reversed`; equals `k`. */
  readonly product: number;
}

/** The chain of factors between two years of the series. Throws RangeError outside the series. */
function conversionSteps(series: Series, from: number, to: number): Steps {
  const first = Math.min(from, to);
  const last = Math.max(from, to);
  const years: StepYear[] = [];
  for (let year = first + 1; year <= last; year += 1) {
    const level = series.level(year);
    years.push({
      year,
      status: series.status(year),
      level,
      changePct: series.changePct(year) ?? 0,
      factor: level / series.level(year - 1),
    });
  }
  const chain = years.reduce((product, step) => product * step.factor, 1);
  const reversed = from > to;
  const fromLevel = series.level(from);
  const toLevel = series.level(to);
  return {
    kind: series.kind,
    from,
    to,
    reversed,
    base: { year: first, status: series.status(first), level: series.level(first) },
    years,
    fromLevel,
    toLevel,
    chain,
    k: toLevel / fromLevel,
    product: reversed ? 1 / chain : chain,
  };
}

export { conversionSteps };
export type { StepYear, Steps };
