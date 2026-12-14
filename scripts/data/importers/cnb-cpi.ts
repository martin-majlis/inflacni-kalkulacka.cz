// Inflation: annual average rate from ČSÚ CEN0101H (CSV) and the ČNB forecast (JSON typed by
// hand from the ČNB forecast table). See docs/data-update.md.
import { parseCsv, yearValues } from './csv.ts';

/** IndicatorType of "Průměrná roční míra inflace" in CEN0101H. */
const ANNUAL_RATE = '6134J06';
const YEAR = /^\d{4}$/u;
const ISSUED = /^\d{4}-\d{2}(?:-\d{2})?$/u;

interface Assumption {
  readonly v: number;
  readonly source: string;
  /** Last year offered by the calculator; default: max_year of the previous version. */
  readonly maxYear: number | undefined;
}

interface Forecast {
  readonly source: string;
  readonly issued: string;
  /** Ascending, without gaps. */
  readonly values: ReadonlyMap<number, number>;
  readonly assumption: Assumption | undefined;
}

/** Year to annual rate in %; monthly rows and other indicators are ignored. */
function importCpi(csv: string): Map<number, number> {
  const rows = parseCsv(csv, ['IndicatorType', 'CASRMX', 'Hodnota'])
    .filter((row) => row.IndicatorType === ANNUAL_RATE && YEAR.test(row.CASRMX))
    .map((row) => ({ year: row.CASRMX, value: row.Hodnota }));
  return yearValues(rows, 'CPI');
}

function field(object: unknown, key: string): unknown {
  return typeof object === 'object' && object !== null
    ? (object as Record<string, unknown>)[key]
    : undefined;
}

function text(object: unknown, key: string): string {
  const value = field(object, key);
  if (typeof value !== 'string' || value === '') {
    throw new Error(`forecast: "${key}" must be a non-empty string`);
  }
  return value;
}

function finite(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`forecast: ${what} must be a number`);
  }
  return value;
}

/** A mistyped year would make the calculator offer (and the tool generate) centuries. */
function lastOfferedYear(value: unknown): number {
  const year = finite(value, '"assumption.max_year"');
  if (!Number.isInteger(year) || year > 2100) {
    throw new TypeError('forecast: "assumption.max_year" must be a year up to 2100');
  }
  return year;
}

function assumptionOf(json: unknown): Assumption | undefined {
  const assumption = field(json, 'assumption');
  if (assumption === undefined) {
    return undefined;
  }
  const maxYear = field(assumption, 'max_year');
  return {
    v: finite(field(assumption, 'v'), '"assumption.v"'),
    source: text(assumption, 'source'),
    maxYear: maxYear === undefined ? undefined : lastOfferedYear(maxYear),
  };
}

function importForecast(content: string): Forecast {
  const json = JSON.parse(content) as unknown;
  const issued = text(json, 'issued');
  if (!ISSUED.test(issued)) {
    throw new Error('forecast: "issued" must be YYYY-MM or YYYY-MM-DD');
  }
  const values = field(json, 'values');
  const rows = Object.entries(typeof values === 'object' && values !== null ? values : {}).map(
    ([year, value]: readonly [string, unknown]) => {
      if (!YEAR.test(year)) {
        throw new Error(`forecast: "${year}" is not a year`);
      }
      return { year, value: String(finite(value, `year ${year}`)) };
    },
  );
  return {
    source: text(json, 'source'),
    issued,
    values: yearValues(rows, 'forecast'),
    assumption: assumptionOf(json),
  };
}

export { importCpi, importForecast };
export type { Forecast };
