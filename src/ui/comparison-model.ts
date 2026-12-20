/**
 * The consumer prices a result of another series is compared with (UC-07): the number under the
 * result, the second series of the chart and the second source of the footer. No DOM here.
 */
import { conversionEstimates, yearTable } from '../calc/convert';
import { growth } from '../calc/growth';
import { convertMulti } from '../calc/multi';
import { buildSeries } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { growthComparison, multiComparison, singleComparison } from '../texts/comparison';
import type { AppState } from '../url/types';
import type { ViewModel } from './store';

interface Comparison {
  readonly cpi: SeriesFile;
  /** Line under the result; null when there is nothing to compare (one and the same year). */
  readonly text: string | null;
}

/** A number by consumer prices; `estimated` when it depends on a forecast or an assumption. */
interface PriceValue {
  readonly amount: number;
  readonly estimated: boolean;
}

/** By year. */
type PricesByYear = Readonly<Partial<Record<number, PriceValue>>>;

/** The years CPI has to have. */
function yearsOf(state: AppState): readonly number[] {
  if (state.mode === 'single' || state.mode === 'rent') {
    return [state.year, state.target];
  }
  return [...state.values.map((entry) => entry.year), state.target];
}

function textOf(state: AppState, series: SeriesFile, cpi: SeriesFile): string | null {
  const compared = { series, cpi };
  if (state.mode === 'single') {
    const request = { amount: state.value, from: state.year, to: state.target };
    return singleComparison(compared, request);
  }
  if (state.mode === 'multi') {
    return multiComparison(compared, state.values, state.target);
  }
  if (state.mode === 'rent') {
    return null;
  }
  const [a, b] = state.values;
  return growthComparison(compared, { a, b, target: state.target });
}

/** Undefined for CPI itself, without a result and when CPI lacks one of the years. */
function comparisonOf({ parsed: { state }, series }: ViewModel): Comparison | undefined {
  const file = series.find((item) => item.id === state?.series);
  const cpi = series.find((item) => item.id === 'cpi');
  // The rent clause (IKA-98) is computed from consumer prices only: there is nothing to compare.
  if (
    state === undefined ||
    state.mode === 'rent' ||
    file === undefined ||
    cpi === undefined ||
    file.id === cpi.id
  ) {
    return undefined;
  }
  const built = buildSeries(cpi);
  if (!yearsOf(state).every((year) => built.hasYear(year))) {
    return undefined;
  }
  return { cpi, text: textOf(state, file, cpi) };
}

/** UC-01: what the amount of `from` is by prices in every year CPI has. */
function pricesByYear(
  cpi: SeriesFile,
  { amount, from }: { readonly amount: number; readonly from: number },
): PricesByYear {
  const series = buildSeries(cpi);
  return Object.fromEntries(
    yearTable(series, amount, from).map((row) => [
      row.year,
      { amount: row.amount, estimated: conversionEstimates(series, from, row.year).length > 0 },
    ]),
  );
}

/** UC-02: every amount converted to the target year by prices. */
function pricesByRow(cpi: SeriesFile, state: AppState): PricesByYear {
  if (state.mode !== 'multi') {
    return {};
  }
  const { rows } = convertMulti(state.values, state.target, buildSeries(cpi));
  return Object.fromEntries(
    rows.map((row) => [row.year, { amount: row.real, estimated: row.estimates.length > 0 }]),
  );
}

/** UC-04: the two values in prices of the target year, the earlier one first. */
function pricesOfPair(cpi: SeriesFile, state: AppState): readonly PriceValue[] {
  if (state.mode !== 'growth') {
    return [];
  }
  const [a, b] = state.values;
  const series = buildSeries(cpi);
  const result = growth({ a, b, target: state.target }, series);
  const value = (year: number, amount: number): PriceValue => ({
    amount,
    estimated: conversionEstimates(series, year, state.target).length > 0,
  });
  return [
    value(result.a.year, result.aInTargetPrices),
    value(result.b.year, result.bInTargetPrices),
  ];
}

export { comparisonOf, pricesByRow, pricesByYear, pricesOfPair };
export type { PricesByYear, PriceValue };
