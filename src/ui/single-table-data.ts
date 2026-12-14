/** Rows of the table of the "one amount" scenario, derived from the request. No DOM here. */
import { yearTable } from '../calc/convert';
import type { SingleRequest, YearRow } from '../calc/convert';
import { buildSeries } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { fmtShort } from '../format/number';
import {
  changeHeading,
  cumulativeHeading,
  fmtPercentChange,
  NO_VALUE,
  SOURCE_YEAR,
  STATUS_TAGS,
  tableCaption,
  TARGET_YEAR,
} from '../texts/table';

/** Years shown around the source and target year on a phone before "show all". */
const NEARBY_YEARS = 2;

interface TableRow {
  readonly year: number;
  readonly amount: string;
  readonly change: string;
  readonly cumulative: string;
  /** Empty for official data. */
  readonly tag: string;
  /** Which of the selected years the row is, for screen readers; empty otherwise. */
  readonly role: string;
  readonly isTarget: boolean;
  /** Within reach of the source or target year: stays in the collapsed table. */
  readonly near: boolean;
}

interface SingleTableView {
  readonly caption: string;
  readonly changeHeading: string;
  readonly cumulativeHeading: string;
  readonly rows: readonly TableRow[];
}

function roleOf(year: number, { from, to }: SingleRequest): string {
  const roles = [...(year === from ? [SOURCE_YEAR] : []), ...(year === to ? [TARGET_YEAR] : [])];
  return roles.join(', ');
}

function toRow(row: YearRow, request: SingleRequest): TableRow {
  const { year, amount, inflationPct, cumulativePct, status } = row;
  const distance = Math.min(Math.abs(year - request.from), Math.abs(year - request.to));
  return {
    year,
    amount: fmtShort(amount),
    change: inflationPct === null ? NO_VALUE : fmtPercentChange(inflationPct),
    cumulative: fmtPercentChange(cumulativePct),
    tag: STATUS_TAGS[status],
    role: roleOf(year, request),
    isTarget: year === request.to,
    near: distance <= NEARBY_YEARS,
  };
}

function singleTableView(file: SeriesFile, request: SingleRequest): SingleTableView {
  const { amount, from } = request;
  return {
    caption: tableCaption(amount, from),
    changeHeading: changeHeading(file.terms),
    cumulativeHeading: cumulativeHeading(from),
    rows: yearTable(buildSeries(file), amount, from).map((row) => toRow(row, request)),
  };
}

export { singleTableView };
export type { SingleTableView, TableRow };
