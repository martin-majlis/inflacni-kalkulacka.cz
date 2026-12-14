/**
 * The `values` URL parameter (UC-02): parsing of the canonical format (`2000-2010:1000,2005:500`),
 * parsing of pasted lines (`rok;hodnota`, Excel tabs, legacy URLs) and canonicalisation
 * (docs/use-cases.md 4.5 and UC-02). Pure functions; Czech messages live in texts/errors.
 */
import { mergeEntries } from '../calc/multi';
import type { Entry } from '../calc/multi';
import { validateRequest } from '../calc/validate';
import type { CalcError, SeriesMeta } from '../calc/validate';
import { parseAmount } from '../format/parse';
import type { AmountErrorCode, AmountResult } from '../format/parse';
import { escapeCell, unescapeCell } from './cells';

/** Longest accepted `values` text (about 1 000 items). */
const MAX_LENGTH = 20_000;
/** Most years (after expanding ranges) / rows accepted. */
const MAX_ENTRIES = 1000;

type ValuesErrorCode =
  AmountErrorCode | 'bad_year' | 'format' | 'range_order' | 'too_long' | 'too_many';

/** Error of one pasted line; `line` is 1-based, `text` the offending text (empty for global errors). */
interface LineError {
  readonly line: number;
  readonly reason: ValuesErrorCode;
  readonly text: string;
}

/** Error of one item of the canonical format; `item` is 1-based. */
interface ItemError {
  readonly item: number;
  readonly reason: ValuesErrorCode;
  readonly text: string;
}

interface ParsedValues<E> {
  /** One entry per year of each valid item/line, in input order, not merged. */
  readonly entries: Entry[];
  readonly errors: E[];
}

interface ParsedParam {
  /** `legacy` for pasted lines (`rok;hodnota`), `canonical` otherwise (also for empty input). */
  readonly format: 'canonical' | 'legacy';
  readonly entries: Entry[];
  readonly errors: (ItemError | LineError)[];
}

/** PHP `is_numeric` for a year (spaces already removed). */
const LEGACY_YEAR = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu;
const YEARS = /^(?<from>\d{4})(?:-(?<to>\d{4}))?$/u;
const LINE_BREAK = /\r\n|\n|\r/u;
const WHITESPACE = /\s+/gu;
const LEGACY_MARK = /[;\t\r\n]/u;

const UNIT = /\s*Kč\s*$/iu;

/**
 * An amount of a list without its unit: `1 200,50 Kč`, the currency format of a spreadsheet. Any
 * other text stays, to be reported as typed. Table and links must agree on it.
 */
function withoutUnit(text: string): string {
  const bare = text.replace(UNIT, '');
  return parseAmount(bare).ok ? bare : text;
}

const parseCellAmount = (text: string): AmountResult => parseAmount(withoutUnit(text));

/**
 * The precision of the canonical URL (15 significant digits), which drops floating point noise such
 * as 0.1 + 0.2. The URL state holds amounts in this form, so that it survives a round trip.
 */
function normaliseAmount(amount: number): number {
  return Number(amount.toPrecision(15));
}

/** Number as in rule 4.5.6: dot, no spaces, no needless zeros, no exponent. */
function formatAmount(amount: number): string {
  if (!Number.isFinite(amount)) {
    throw new RangeError(`Amount ${String(amount)} is not finite`);
  }
  const clean = normaliseAmount(amount);
  if (Math.abs(clean) >= 1e-6 || clean === 0) {
    return String(clean);
  }
  // `String` writes an exponent here (`-1.25e-25`): spell out the zeros instead.
  const [digits = '', exponent] = String(Math.abs(clean)).split('e');
  const zeros = '0'.repeat(-Number(exponent) - 1);
  return `${clean < 0 ? '-' : ''}0.${zeros}${digits.replace('.', '')}`;
}

/** The amount of an item: canonical when `text` is one, otherwise the text itself, escaped. */
function amountCell(text: string): string {
  const parsed = parseCellAmount(text);
  return parsed.ok ? formatAmount(parsed.value) : escapeCell(text);
}

function itemError(item: number, reason: ValuesErrorCode, text: string): ItemError {
  return { item, reason, text: unescapeCell(text) };
}

/** Parses one canonical item into entries, or an error code. */
function parseItem(text: string): Entry[] | { readonly reason: ValuesErrorCode } {
  const colon = text.indexOf(':');
  if (colon === -1) {
    return { reason: 'format' };
  }
  const groups = YEARS.exec(text.slice(0, colon))?.groups;
  if (groups === undefined) {
    return { reason: 'bad_year' };
  }
  const from = Number(groups.from);
  const to = groups.to === undefined ? from : Number(groups.to);
  if (to < from) {
    return { reason: 'range_order' };
  }
  if (to - from + 1 > MAX_ENTRIES) {
    return { reason: 'too_many' };
  }
  const amount = parseCellAmount(unescapeCell(text.slice(colon + 1)));
  if (!amount.ok) {
    return { reason: amount.code };
  }
  return Array.from({ length: to - from + 1 }, (_, i) => ({
    year: from + i,
    amount: amount.value,
  }));
}

/**
 * Parses the canonical `values` (`2000-2010:1000,2005:500`): ranges are expanded, nothing is
 * merged (see `duplicateYears`, `canonicalValues`). Invalid items are reported and skipped.
 */
function parseCanonicalValues(text: string): ParsedValues<ItemError> {
  if (text.length > MAX_LENGTH) {
    return { entries: [], errors: [itemError(0, 'too_long', '')] };
  }
  const entries: Entry[] = [];
  const errors: ItemError[] = [];
  const trimmed = text.trim();
  const items = trimmed === '' ? [] : trimmed.split(',');
  for (const [index, raw] of items.entries()) {
    const item = raw.trim();
    const parsed = parseItem(item);
    if (!Array.isArray(parsed)) {
      errors.push(itemError(index + 1, parsed.reason, item));
    } else if (entries.length + parsed.length > MAX_ENTRIES) {
      errors.push(itemError(index + 1, 'too_many', item));
      break;
    } else {
      entries.push(...parsed);
    }
  }
  return { entries, errors };
}

/**
 * Year of a pasted or legacy text, NaN when it is no number. Like PHP `is_numeric` + `intval`:
 * `2 000`, `2000.0`, `02000`, `2000.9` (truncated), `2e3`; the range is checked later.
 */
function parseLegacyYear(text: string): number {
  const compact = text.replaceAll(WHITESPACE, '');
  const year = LEGACY_YEAR.test(compact) ? Math.trunc(Number(compact)) + 0 : Number.NaN;
  return Number.isFinite(year) ? year : Number.NaN;
}

/** How a line is read; the default is the textarea (tab or `;`, Czech numbers). */
interface LineFormat {
  readonly split: (line: string) => string[];
  readonly amount: (text: string) => AmountResult;
}

const PASTED: LineFormat = {
  split: (line) => (line.includes('\t') ? line.split('\t') : line.split(';')),
  amount: parseCellAmount,
};

/** Parses one line; a string is the reason code of the failure. */
function parseLine(line: string, format: LineFormat): Entry | ValuesErrorCode {
  const parts = format.split(line);
  const [yearText, amountText] = parts;
  if (parts.length !== 2 || yearText === undefined || amountText === undefined) {
    return 'format';
  }
  // The range is checked later by `validateEntries`.
  const year = parseLegacyYear(yearText);
  if (Number.isNaN(year)) {
    return 'bad_year';
  }
  const amount = format.amount(amountText);
  return amount.ok ? { year, amount: amount.value } : amount.code;
}

/**
 * Parses text pasted into the textarea or taken from a legacy URL: one `rok;hodnota` (or
 * `rok<TAB>hodnota`, as copied from Excel) per line, Czech numbers, empty lines ignored.
 * Invalid lines are reported with their 1-based number and skipped (AC-02.4).
 */
function parseLines(text: string, format: LineFormat = PASTED): ParsedValues<LineError> {
  if (text.length > MAX_LENGTH) {
    return { entries: [], errors: [{ line: 0, reason: 'too_long', text: '' }] };
  }
  const entries: Entry[] = [];
  const errors: LineError[] = [];
  for (const [index, raw] of text.split(LINE_BREAK).entries()) {
    const line = raw.trim();
    const parsed = line === '' ? undefined : parseLine(line, format);
    if (typeof parsed === 'string') {
      errors.push({ line: index + 1, reason: parsed, text: line });
    } else if (parsed !== undefined && entries.length >= MAX_ENTRIES) {
      errors.push({ line: index + 1, reason: 'too_many', text: line });
      break;
    } else if (parsed !== undefined) {
      entries.push(parsed);
    }
  }
  return { entries, errors };
}

/** The value of the `values` URL parameter in either format; `;`, tab or a line break means legacy lines. */
function parseValuesParam(raw: string): ParsedParam {
  if (LEGACY_MARK.test(raw.trim())) {
    return { format: 'legacy', ...parseLines(raw) };
  }
  return { format: 'canonical', ...parseCanonicalValues(raw) };
}

/** Years entered more than once (ascending): their amounts are summed (A2). */
function duplicateYears(entries: readonly Entry[]): number[] {
  const seen = new Set<number>();
  const duplicates = new Set<number>();
  for (const { year } of entries) {
    if (seen.has(year)) {
      duplicates.add(year);
    }
    seen.add(year);
  }
  return [...duplicates].toSorted((a, b) => a - b);
}

/**
 * Canonical `values` (deterministic): ranges expanded, same years summed, ascending, consecutive
 * years with the same amount joined into `from-to:amount` (at least 2 years), items joined by commas.
 */
function canonicalValues(entries: readonly Entry[]): string {
  const items: string[] = [];
  let run: { from: number; to: number; amount: number } | undefined;
  const flush = (): void => {
    if (run !== undefined) {
      const years =
        run.from === run.to ? String(run.from) : `${String(run.from)}-${String(run.to)}`;
      items.push(`${years}:${formatAmount(run.amount)}`);
    }
  };
  for (const { year, amount } of mergeEntries(entries)) {
    const value = normaliseAmount(amount);
    if (run?.to === year - 1 && run.amount === value) {
      run.to = year;
    } else {
      flush();
      run = { from: year, to: year, amount: value };
    }
  }
  flush();
  return items.join(',');
}

/** Checks years of the entries (and the target) against a series; reuses `validateRequest`. */
function validateEntries(entries: readonly Entry[], target: number, meta: SeriesMeta): CalcError[] {
  const years = [...new Set(entries.map((entry) => entry.year))].map((year) => ({
    field: 'values',
    year,
  }));
  return validateRequest(
    { series: meta.id, years: [...years, { field: 'target', year: target }] },
    { series: { [meta.id]: meta }, versionsWithSeries: {} },
  );
}

export {
  MAX_ENTRIES,
  MAX_LENGTH,
  PASTED,
  amountCell,
  canonicalValues,
  duplicateYears,
  formatAmount,
  normaliseAmount,
  parseCanonicalValues,
  parseLegacyYear,
  parseLine,
  parseLines,
  parseValuesParam,
  validateEntries,
  withoutUnit,
};
export { unescapeCell } from './cells';
export type { LineFormat };
