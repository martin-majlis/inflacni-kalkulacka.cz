/**
 * Rows of the table of "amounts by year" (UC-02 mode b): from and to `values`, pasted text and the
 * error of a row. A row keeps the typed texts, so that nothing is lost. No DOM here.
 */
import type { SeriesFile } from '../data/types';
import { fmtAmountInput } from '../format/number';
import { parseAmount } from '../format/parse';
import { describeError } from '../texts/errors';
import { escapeCell, unescapeCell } from '../url/cells';
import { LEGACY_LINES } from '../url/legacy';
import {
  MAX_ENTRIES,
  MAX_LENGTH,
  PASTED,
  amountCell,
  canonicalValues,
  formatAmount,
  normaliseAmount,
  parseCanonicalValues,
  parseLine,
} from '../url/values';
import type { LineFormat } from '../url/values';

interface Row {
  readonly year: string;
  readonly amount: string;
}

/** The cell of a row an error belongs to. */
interface RowProblem {
  readonly cell: 'year' | 'amount';
  readonly text: string;
}

const EMPTY_ROW: Row = { year: '', amount: '' };
const LINE_BREAK = /\r\n|\n|\r/u;
const LINK = /^(?:https?:\/\/[^\s?]*\?|\?)/u;
const BULK = /[;\t\r\n]/u;
const UNIT = /\s*Kč\s*$/iu;

/** `1 200,50 Kč`, a cell in the currency format of a spreadsheet, without the unit. */
function withoutUnit(text: string): string {
  const bare = text.replace(UNIT, '');
  return parseAmount(bare).ok ? bare : text;
}

/** Cells pasted from a spreadsheet. */
const CELLS: LineFormat = {
  split: PASTED.split,
  amount: (text) => parseAmount(withoutUnit(text)),
};

/** `1000.5` -> `1 000,50`, but never another number. */
function shownAmount(amount: number): string {
  const text = fmtAmountInput(amount);
  const parsed = parseAmount(text);
  return parsed.ok && normaliseAmount(parsed.value) === normaliseAmount(amount)
    ? text
    : formatAmount(amount).replace('.', ',');
}

/** The item of `values` of one row; empty for a row with nothing in it. */
function itemOf({ year, amount }: Row): string {
  if (year.trim() === '' && amount.trim() === '') {
    return '';
  }
  return `${escapeCell(year.trim())}:${amountCell(withoutUnit(amount.trim()))}`;
}

function valuesOfRows(rows: readonly Row[]): string {
  return rows
    .map((row) => itemOf(row))
    .filter((item) => item !== '')
    .join(',');
}

/** Rows of one item of the canonical format: a range gives a row per year. */
function rowsOfItem(item: string): Row[] {
  const { entries } = parseCanonicalValues(item);
  if (entries.length > 0) {
    return entries.map(({ year, amount }) => ({ year: String(year), amount: shownAmount(amount) }));
  }
  const colon = item.indexOf(':');
  return [
    {
      year: unescapeCell(colon === -1 ? item : item.slice(0, colon)),
      amount: colon === -1 ? '' : unescapeCell(item.slice(colon + 1)),
    },
  ];
}

/** The row of a line `rok;hodnota`; an invalid line is split at its first separator. */
function rowOfLine(line: string, format: LineFormat): Row {
  const parsed = parseLine(line, format);
  if (typeof parsed !== 'string') {
    return { year: String(parsed.year), amount: shownAmount(parsed.amount) };
  }
  const [year = ''] = format.split(line);
  return { year: year.trim(), amount: line.slice(year.length + 1).trim() };
}

function rowsOfLines(text: string, format: LineFormat): Row[] {
  return text
    .split(LINE_BREAK)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => rowOfLine(line, format));
}

/**
 * Rows of the `values` of the URL; `legacy` for the lines of an old link. Undefined when it is too
 * long to be edited without losing a part of it.
 */
function rowsOfValues(values: string, legacy: boolean): Row[] | undefined {
  const text = values.trim();
  if (text.length > MAX_LENGTH) {
    return undefined;
  }
  let rows: Row[] = [];
  if (legacy) {
    rows = rowsOfLines(text, LEGACY_LINES);
  } else if (text !== '') {
    rows = text.split(',').flatMap((item) => rowsOfItem(item.trim()));
  }
  return rows.length > MAX_ENTRIES ? undefined : rows;
}

/** The `values` of a pasted link of the calculator, new or old. */
function rowsOfLink(link: string): Row[] | undefined {
  const params = new URLSearchParams(link.slice(link.indexOf('?')));
  const values = params.get('values');
  return values === null ? undefined : rowsOfValues(values, !params.has('mode'));
}

/** More than the text of one cell: rows of a spreadsheet, `rok;hodnota` or a link. */
function isBulk(text: string): boolean {
  const trimmed = text.trim();
  return BULK.test(trimmed) || (LINK.test(trimmed) && trimmed.includes('values='));
}

function rowsOfPaste(text: string): Row[] {
  const trimmed = text.trim();
  const linked = LINK.test(trimmed) ? rowsOfLink(trimmed) : undefined;
  return linked ?? rowsOfLines(trimmed, CELLS);
}

function yearProblem(year: string, reason: 'bad_year' | 'range_order'): RowProblem {
  if (reason === 'range_order') {
    return { cell: 'year', text: 'počáteční rok je větší než koncový.' };
  }
  const text = year.trim() === '' ? 'chybí rok.' : `rok „${year.trim()}“ není platný.`;
  return { cell: 'year', text };
}

function itemProblem(row: Row, item: string): RowProblem | undefined {
  const [error] = parseCanonicalValues(item).errors;
  if (error === undefined) {
    return undefined;
  }
  const { reason } = error;
  if (reason === 'empty' || reason === 'invalid' || reason === 'ambiguous') {
    const { text } = describeError({
      code: 'INVALID_AMOUNT',
      field: 'value',
      params: { text: row.amount.trim(), reason },
    });
    return { cell: 'amount', text };
  }
  if (reason === 'too_large') {
    return { cell: 'amount', text: 'částka je příliš velká.' };
  }
  if (reason === 'bad_year' || reason === 'range_order') {
    return yearProblem(row.year, reason);
  }
  return { cell: 'year', text: 'rok není platný.' };
}

/** Why the row does not count, or why its year blocks the result; undefined when it is fine. */
function rowProblem(row: Row, file: SeriesFile): RowProblem | undefined {
  const item = itemOf(row);
  if (item === '') {
    return undefined;
  }
  const problem = itemProblem(row, item);
  if (problem !== undefined) {
    return problem;
  }
  const { first_year: first, max_year: max, name } = file;
  const year = parseCanonicalValues(item)
    .entries.map((entry) => entry.year)
    .find((one) => one < first || one > max);
  if (year === undefined) {
    return undefined;
  }
  const { text } = describeError(
    { code: 'YEAR_OUT_OF_RANGE', field: 'values', params: { year, first, max, series: name } },
    String,
  );
  return { cell: 'year', text };
}

/** The highest year of the rows that the series has; 0 when there is none. */
function highestYear(values: string, { first_year: first, max_year: max }: SeriesFile): number {
  const years = parseCanonicalValues(values)
    .entries.map((entry) => entry.year)
    .filter((year) => year >= first && year <= max);
  return Math.max(0, ...years);
}

/** Whether two `values` without errors stand for the same amounts. */
function sameAmounts(one: string, other: string): boolean {
  const [a, b] = [one, other].map((text) => parseCanonicalValues(text));
  if (a === undefined || b === undefined || a.errors.length + b.errors.length > 0) {
    return false;
  }
  return canonicalValues(a.entries) === canonicalValues(b.entries);
}

export {
  EMPTY_ROW,
  highestYear,
  isBulk,
  rowProblem,
  rowsOfPaste,
  rowsOfValues,
  sameAmounts,
  valuesOfRows,
};
export type { Row };
