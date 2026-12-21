/**
 * Data of the pages "Inflace v roce RRRR" and `/inflace/` (IKA-99). Every number is computed with
 * the calculation module of the calculator from the series of the current data version, never
 * typed: the same `convertSingle` and the same canonical link as the calculator itself.
 */
import { convertSingle } from '../calc/convert';
import { buildSeries } from '../calc/series';
import type { SeriesFile, SeriesValue } from '../data/types';
import { toCanonicalQuery } from '../url/serialise';
import type { MethodologyData } from '../methodology/types';

/** The amount of the pages: what 1 000 Kč of the year is worth. */
const AMOUNT = 1000;

interface YearInfo {
  readonly year: number;
  /** Average annual inflation of the year in % (as in the data). */
  readonly ratePct: number;
  readonly value: SeriesValue;
  /** `AMOUNT` of the year in prices of the target year, unrounded. */
  readonly today: number;
  /** Rise of prices from the year to the target year in %; negative for a later year. */
  readonly cumulativePct: number;
  readonly avgAnnualPct: number | null;
  /** True when the conversion depends on a forecast or an assumption. */
  readonly estimated: boolean;
  /** Query of the calculator (canonical, without `?`). */
  readonly query: string;
}

interface InflationModel {
  readonly file: SeriesFile;
  /** One row for every year `first_year … max_year`. */
  readonly years: readonly YearInfo[];
  /** Year in whose prices the amounts are given: the last year with final data. */
  readonly target: number;
  /** The current data version. */
  readonly version: string;
  readonly published: string;
}

function yearInfo(file: SeriesFile, year: number, version: string): YearInfo {
  const series = buildSeries(file);
  const target = file.last_final_year;
  const value = file.values[String(year)];
  if (value === undefined) {
    throw new Error(`Series ${file.id}: missing value for year ${String(year)}`);
  }
  const converted = convertSingle(series, { amount: AMOUNT, from: year, to: target });
  return {
    year,
    // The first year is the base of the index; its rate is carried in the data.
    ratePct: series.changePct(year) ?? value.v,
    value,
    today: converted.result,
    cumulativePct: converted.cumulativePct,
    avgAnnualPct: converted.avgAnnualPct,
    estimated: converted.hasForecast,
    query: toCanonicalQuery({
      mode: 'single',
      series: file.id,
      value: AMOUNT,
      year,
      target,
      data: version,
    }),
  };
}

/** The model from the data of the build; the series is `cpi` of the current version. */
function inflationModel(data: MethodologyData): InflationModel {
  const current = data.versions.at(-1);
  const file = data.series.find(({ id }) => id === 'cpi');
  if (current === undefined || file === undefined) {
    throw new Error('The data have no current version or no series cpi');
  }
  const years: YearInfo[] = [];
  for (let year = file.first_year; year <= file.max_year; year += 1) {
    years.push(yearInfo(file, year, current.meta.id));
  }
  return {
    file,
    years,
    target: file.last_final_year,
    version: current.meta.id,
    published: current.meta.published,
  };
}

export { AMOUNT, inflationModel };
export type { InflationModel, YearInfo };
