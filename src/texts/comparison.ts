/**
 * The comparison with consumer prices shown under a result of another series (UC-07). It exists
 * only when CPI has every year of the request. Pure functions.
 */
import { convertSingle } from '../calc/convert';
import type { FlaggedYear, SingleRequest } from '../calc/convert';
import { growth } from '../calc/growth';
import type { GrowthRequest } from '../calc/growth';
import { convertMulti } from '../calc/multi';
import type { Entry } from '../calc/multi';
import { buildSeries } from '../calc/series';
import type { Series } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { fmtKc } from '../format/number';
import { signed } from './growth';
import { forecastNoteOf } from './sentences';
import { fmtPercentChange } from './table';

/** The series of the result, and the CPI of the same data version (when it has one). */
interface Compared {
  readonly series: Pick<SeriesFile, 'id'>;
  readonly cpi: SeriesFile | undefined;
}

interface Prices {
  readonly file: SeriesFile;
  readonly series: Series;
}

/** Null for CPI itself and when it lacks one of the years: nothing is compared then. */
function pricesFor({ series, cpi }: Compared, years: readonly number[]): Prices | null {
  if (cpi === undefined || cpi.id === series.id) {
    return null;
  }
  const built = buildSeries(cpi);
  return years.every((year) => built.hasYear(year)) ? { file: cpi, series: built } : null;
}

/** An estimated number is marked (use-cases 4.4). */
function line(value: string, file: SeriesFile, estimated: readonly FlaggedYear[]): string {
  const note = forecastNoteOf(file, estimated);
  const mark = note === null ? '' : ` (${note.label}: ${note.detail})`;
  return `Podle cen (inflace): ${value}${mark}`;
}

/** UC-01: the amount by prices. Null also for one and the same year. */
function singleComparison(compared: Compared, request: SingleRequest): string | null {
  const { from, to } = request;
  const prices = from === to ? null : pricesFor(compared, [from, to]);
  if (prices === null) {
    return null;
  }
  const { result, forecastYears } = convertSingle(prices.series, request);
  return line(fmtKc(result), prices.file, forecastYears);
}

/** UC-02: the sum by prices of the target year. Null also when every amount is of that year. */
function multiComparison(
  compared: Compared,
  entries: readonly Entry[],
  target: number,
): string | null {
  const years = entries.map((entry) => entry.year);
  if (years.every((year) => year === target)) {
    return null;
  }
  const prices = pricesFor(compared, [...years, target]);
  if (prices === null) {
    return null;
  }
  const { realSum, forecastYears } = convertMulti(entries, target, prices.series);
  return line(fmtKc(realSum), prices.file, forecastYears);
}

/**
 * UC-04: the change after prices, in percent, or in crowns of the target year when there is no
 * percentage. Null also for two values of one year.
 */
function growthComparison(compared: Compared, request: GrowthRequest): string | null {
  const { a, b, target } = request;
  const prices = a.year === b.year ? null : pricesFor(compared, [a.year, b.year, target]);
  if (prices === null) {
    return null;
  }
  const result = growth(request, prices.series);
  return result.realPct === null
    ? line(signed(result.realAbs, fmtKc), prices.file, result.forecastYears)
    : line(fmtPercentChange(result.realPct), prices.file, result.percentForecastYears);
}

export { growthComparison, multiComparison, singleComparison };
export type { Compared };
