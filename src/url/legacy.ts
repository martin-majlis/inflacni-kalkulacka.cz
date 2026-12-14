/**
 * Legacy URLs of the old PHP site (no `mode`; docs/use-cases.md 6.1, 6.2): `year`, `value`,
 * `target`, `values` (`rok;hodnota` lines) and `format` (ignored). The parameters are converted to
 * the canonical spelling and checked by the same rules as canonical URLs, so the result is the same
 * `ParsedQuery`. Invalid rows of `values` stay in it as warnings. Pure: defaults come from the data
 * version, never from today's date.
 */
import { validateRequest } from '../calc/validate';
import type { SeriesMeta } from '../calc/validate';
import { MAX_AMOUNT, parseAmount } from '../format/parse';
import type { AmountResult } from '../format/parse';
import type { UrlContext } from './context';
import { evaluate, parseQuery } from './state';
import type { Search } from './state';
import { DEFAULT_SERIES } from './types';
import type { ParsedQuery, UrlError } from './types';
import { formatAmount, parseLegacyYear, parseLines, withoutUnit } from './values';
import type { LineFormat } from './values';

/** `value` of a legacy URL without one (the old `DEFAULT_VALUE_SINGLE`). */
const LEGACY_VALUE = '10000';
/** Stands for any amount over the limit (`1e99`), so that it is reported as too large. */
const TOO_LARGE = String(10 * MAX_AMOUNT);
/** Old `LOOKAHEAD_YEARS`: the default target is this many years before (or after) `year`. */
const TARGET_DISTANCE = 5;
/** Any of these (or `values`, or their array forms) makes a query without `mode` an old link. */
const LEGACY_PARAMS = new Set(['value', 'values', 'year', 'target', 'format']);
/** `year[]=2000` and the like: PHP made an array of it and crashed. */
const ARRAY_PARAM = /^(?<name>value|values|year|target)\[/u;
const EXPONENT = /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)e[+-]?\d+$/iu;
const SPACES = /\p{Zs}+/gu;

/** Parameters by name; like PHP, the last occurrence wins and an array is no valid value. */
function readLegacy(search: Search): Readonly<Record<string, string | undefined>> {
  const params = new Map<string, string>();
  for (const [key, value] of new URLSearchParams(search)) {
    const name = ARRAY_PARAM.exec(key)?.groups?.name;
    params.set(name ?? key, name === undefined ? value : '[]');
  }
  return Object.fromEntries(params);
}

/** Czech numbers as `parseAmount`, plus the exponent notation PHP `is_numeric` accepted (`1e3`). */
function legacyAmount(text: string): AmountResult {
  const trimmed = text.trim();
  const compact = trimmed.replaceAll(SPACES, '');
  if (!EXPONENT.test(compact)) {
    return parseAmount(trimmed);
  }
  const value = Number(compact.replace(',', '.'));
  return Math.abs(value) > MAX_AMOUNT
    ? { ok: false, code: 'too_large' }
    : { ok: true, value: value + 0 };
}

/** The old rows: `;` only (a tab was never a separator). */
const LEGACY_LINES: LineFormat = {
  split: (line) => line.split(';'),
  amount: (text) => legacyAmount(withoutUnit(text)),
};

/** `value` in the canonical spelling; an invalid text is kept, to be reported. */
function canonicalValue(raw: string | undefined): string {
  if (raw === undefined || raw.trim() === '') {
    return LEGACY_VALUE;
  }
  const amount = legacyAmount(raw);
  if (amount.ok) {
    return formatAmount(amount.value);
  }
  return amount.code === 'too_large' ? TOO_LARGE : raw;
}

interface Years {
  readonly year: string | undefined;
  readonly target: string | undefined;
  /** Set when `target` cannot be derived because `year` is invalid or outside the series. */
  readonly error: UrlError | undefined;
}

/** A year in the canonical spelling; an invalid text is kept, to be reported. */
function canonicalYear(raw: string): string {
  const year = parseLegacyYear(raw);
  return Number.isNaN(year) ? raw : String(year);
}

/** Why no target can be derived from `year`; undefined when it is a year of the series. */
function yearError(year: string, meta: SeriesMeta): UrlError | undefined {
  const base = parseLegacyYear(year);
  if (Number.isNaN(base)) {
    return { code: 'INVALID_YEAR', field: 'year', params: { text: year } };
  }
  const [error] = validateRequest(
    { series: meta.id, years: [{ field: 'year', year: base }] },
    { series: { [meta.id]: meta }, versionsWithSeries: {} },
  );
  return error;
}

/** 6.2: the target of an old link without one, 5 years before `year` (or after it). */
function legacyTarget(year: number, firstYear: number): number {
  const before = year - TARGET_DISTANCE;
  return before < firstYear ? year + TARGET_DISTANCE : before;
}

/** 6.2: `year` defaults to the last final year, `target` to 5 years before it (or after). */
function legacyYears(
  raw: { readonly year: string | undefined; readonly target: string | undefined },
  ctx: UrlContext,
): Years {
  // Legacy links have no `series`: they mean consumer prices.
  const meta = ctx.series[DEFAULT_SERIES];
  const lastFinal = meta === undefined ? undefined : String(meta.lastFinalYear);
  const year = raw.year === undefined ? lastFinal : canonicalYear(raw.year);
  if (raw.target !== undefined) {
    return { year, target: canonicalYear(raw.target), error: undefined };
  }
  if (meta === undefined || year === undefined) {
    return { year, target: undefined, error: undefined };
  }
  const error = yearError(year, meta);
  if (error !== undefined) {
    return { year, target: undefined, error };
  }
  const target = legacyTarget(parseLegacyYear(year), meta.firstYear);
  return { year, target: String(target), error: undefined };
}

/**
 * Converts and checks a legacy URL (6.1, 6.2). `ctx` is built as for `parseQuery`. An empty query
 * gives the defaults of the old page.
 */
function parseLegacy(search: Search, ctx: UrlContext): ParsedQuery {
  const { format: _ignored, values, value, year, target, ...rest } = readLegacy(search);
  const mode = values === undefined || values.trim() === '' ? 'single' : 'multi';
  const years = legacyYears({ year, target }, ctx);
  // In single mode the bad `year` is reported anyway.
  const errors = mode === 'multi' && years.error !== undefined ? [years.error] : [];
  const query = {
    ...rest,
    ...(mode === 'multi' ? { values: values?.trim() } : { value: canonicalValue(value) }),
    year: years.year,
    target: years.target,
  };
  return evaluate(
    {
      query,
      mode: { value: mode, errors },
      // A bad row is reported by its line number.
      items: (text) => {
        const lines = parseLines(text, LEGACY_LINES);
        return {
          entries: lines.entries,
          errors: lines.errors.map(({ line, reason, text: row }) => ({
            item: line,
            reason,
            text: row,
            unit: 'line' as const,
          })),
        };
      },
      hasMode: false,
    },
    ctx,
  );
}

/**
 * The single entry point of the application: canonical URLs (with `mode`) go to `parseQuery`, old
 * links to `parseLegacy`. A query with neither `mode` nor a legacy parameter is the home page and
 * gets the defaults of the new application (4.2), whatever else it carries (`utm_*`, `fbclid`).
 *
 * `hasMode` false means the address is to be rewritten to `toCanonicalQuery(state)`, but never while
 * `state` is undefined or `warnings` are not empty.
 */
function parseUrl(search: Search, ctx: UrlContext): ParsedQuery {
  const result = parseQuery(search, ctx);
  const isLegacy =
    !result.hasMode && Object.keys(readLegacy(search)).some((name) => LEGACY_PARAMS.has(name));
  return isLegacy ? parseLegacy(search, ctx) : result;
}

export { LEGACY_LINES, legacyTarget, parseLegacy, parseUrl };
