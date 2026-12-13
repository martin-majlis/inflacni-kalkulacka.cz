import type { SeriesFile, SeriesKind, ValueStatus } from '../data/types';

/** A series prepared for calculation: index level, year status and bounds. Pure, no I/O. */
interface Series {
  readonly id: string;
  readonly kind: SeriesKind;
  readonly firstYear: number;
  readonly lastFinalYear: number;
  readonly maxYear: number;
  /** True for an integer year within `firstYear … maxYear`. */
  readonly hasYear: (year: number) => boolean;
  /** Index level of the year; only ratios of levels matter. Throws RangeError outside the range. */
  readonly level: (year: number) => number;
  /** Status flag of the year (`final` by default). Throws RangeError outside the range. */
  readonly status: (year: number) => ValueStatus;
  /**
   * Change of the year against the previous one in %: the given rate for `rate` series,
   * the ratio of levels for `level` series; null for the base year. Throws RangeError outside the range.
   */
  readonly changePct: (year: number) => number | null;
}

interface YearRow {
  readonly level: number;
  readonly status: ValueStatus;
  readonly changePct: number | null;
}

const RATE_BASE_LEVEL = 100;

/** Index level of a year from its raw value and the level of the previous year. */
function nextLevel(file: SeriesFile, value: number, previous: number | undefined): number {
  if (file.kind === 'level') {
    return value;
  }
  return previous === undefined ? RATE_BASE_LEVEL : previous * (1 + value / 100);
}

/** One row per year `first_year … max_year`; throws when a value is missing or a level is not positive. */
function buildRows(file: SeriesFile): YearRow[] {
  const rows: YearRow[] = [];
  for (let year = file.first_year; year <= file.max_year; year += 1) {
    const entry = file.values[String(year)];
    if (entry === undefined) {
      throw new Error(`Series ${file.id}: missing value for year ${String(year)}`);
    }
    const previous = rows.at(-1);
    const level = nextLevel(file, entry.v, previous?.level);
    if (!(level > 0)) {
      throw new Error(`Series ${file.id}: non-positive level in year ${String(year)}`);
    }
    let changePct: number | null = null;
    if (previous !== undefined) {
      changePct = file.kind === 'rate' ? entry.v : (level / previous.level - 1) * 100;
    }
    rows.push({ level, status: entry.status ?? 'final', changePct });
  }
  return rows;
}

/** Builds a `Series` from a data file (docs/architecture.md 5.1). */
function buildSeries(file: SeriesFile): Series {
  const rows = buildRows(file);
  const { first_year: firstYear } = file;

  /** Row of an integer year within the range; fractional, NaN and outside years have no row. */
  function find(year: number): YearRow | undefined {
    return rows[year - firstYear];
  }

  function rowOf(year: number): YearRow {
    const row = find(year);
    if (row === undefined) {
      throw new RangeError(
        `Series ${file.id}: year ${String(year)} is outside ${String(firstYear)}–${String(file.max_year)}`,
      );
    }
    return row;
  }

  return {
    id: file.id,
    kind: file.kind,
    firstYear,
    lastFinalYear: file.last_final_year,
    maxYear: file.max_year,
    hasYear: (year) => find(year) !== undefined,
    level: (year) => rowOf(year).level,
    status: (year) => rowOf(year).status,
    changePct: (year) => rowOf(year).changePct,
  };
}

export { buildSeries };
export type { Series };
