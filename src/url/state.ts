/**
 * URL state (UC-03, UC-12, docs/use-cases.md 4.5): the query string is the only store of the
 * application state. `parseQuery` turns it into an `AppState` or into errors (as data, never a
 * silent replacement of an invalid value - AC-12.4); `toCanonicalQuery` (serialise.ts) is the
 * inverse. Pure: no `Date`, no I/O; defaults come from the data version (AC-03.6).
 *
 * `parseQuery` reads the canonical format; `parseUrl` (legacy.ts) also takes URLs without `mode`.
 */
import { mergeEntries } from '../calc/multi';
import { validateRequest } from '../calc/validate';
import type { SeriesMeta, ValidationContext, YearInput } from '../calc/validate';
import { resolveVersion } from '../data/loader';
import type { ResolvedVersion } from '../data/loader';
import type { Manifest } from '../data/types';
import { parseAmount } from '../format/parse';
import type { UrlContext } from './context';
import { DEFAULT_SERIES, DEFAULT_VALUE, DEFAULT_YEAR, MODES, PARAMS, VIEWS } from './types';
import type {
  AppState,
  CommonState,
  DuplicateYear,
  ParamError,
  ParsedQuery,
  UrlError,
  ValuesItemError,
  View,
} from './types';
import { countDuplicates, itemErrors, multiTarget, sumErrors } from './multi';
import { normaliseAmount, parseCanonicalValues, validateEntries } from './values';

/** Documented values of `express` (use-cases 8): series, `eur`, `item:<id>`. */
const EXPRESS = /^(?:wage|wage_median|min_wage|gdp|pension|eur|item:[a-z0-9_]+)$/u;
const DIGITS = /^\d+$/u;

type Search = string | Readonly<URLSearchParams>;
type Mode = (typeof MODES)[number];

/** First value of every parameter in the query. Only fixed, known names are looked up. */
type Query = Readonly<Record<string, string | undefined>>;

/** A parsed piece with the errors found while parsing it. */
interface Piece<T> {
  readonly value: T;
  readonly errors: readonly UrlError[];
}

const NO_ERRORS: readonly UrlError[] = [];

function readQuery(search: Search): Query {
  // Reversed, so that the first occurrence of a repeated parameter wins.
  return Object.fromEntries([...new URLSearchParams(search)].toReversed());
}

/** Resolves the `data` parameter against the manifest (UC-03 A1-A3); do this before loading series. */
function resolveDataParam(search: Search, manifest: Manifest): ResolvedVersion {
  return resolveVersion(readQuery(search).data, manifest);
}

/** Series id -> ids of the data versions that contain it. */
function versionsWithSeries(manifest: Manifest): Readonly<Record<string, readonly string[]>> {
  const result = new Map<string, string[]>();
  for (const version of manifest.versions) {
    for (const id of version.series) {
      result.set(id, [...(result.get(id) ?? []), version.id]);
    }
  }
  return Object.fromEntries(result);
}

function unknownValue(field: 'mode' | 'series' | 'express' | 'view', value: string): ParamError {
  return { code: 'UNKNOWN_VALUE', field, params: { value } };
}

/** Value of an enumerated parameter; an unknown one is reported and the default used for the rest. */
function parseEnum<T extends string>(
  raw: string | undefined,
  field: 'mode' | 'view',
  allowed: readonly [T, ...(readonly T[])],
): Piece<T> {
  // The first allowed value is the default.
  const [fallback] = allowed;
  if (raw === undefined) {
    return { value: fallback, errors: NO_ERRORS };
  }
  const found = allowed.find((item) => item === raw);
  if (found === undefined) {
    return { value: fallback, errors: [unknownValue(field, raw)] };
  }
  return { value: found, errors: NO_ERRORS };
}

/** A year or target: digits only (range is checked by `calc/validate`); NaN after an error. */
function parseYear(
  raw: string | undefined,
  field: 'year' | 'target',
  fallback: number,
): Piece<number> {
  if (raw === undefined) {
    return { value: fallback, errors: NO_ERRORS };
  }
  if (!DIGITS.test(raw)) {
    return {
      value: Number.NaN,
      errors: [{ code: 'INVALID_YEAR', field, params: { text: raw } }],
    };
  }
  return { value: Number(raw), errors: NO_ERRORS };
}

/** Amount of `value`; NaN after an error, `Infinity` for an absurdly large one (`validateRequest` reports it). */
function parseValue(raw: string | undefined): Piece<number> {
  if (raw === undefined) {
    return { value: DEFAULT_VALUE, errors: NO_ERRORS };
  }
  const result = parseAmount(raw);
  if (result.ok) {
    return { value: normaliseAmount(result.value), errors: NO_ERRORS };
  }
  if (result.code === 'too_large') {
    return { value: Number.POSITIVE_INFINITY, errors: NO_ERRORS };
  }
  return {
    value: Number.NaN,
    errors: [
      { code: 'INVALID_AMOUNT', field: 'value', params: { text: raw, reason: result.code } },
    ],
  };
}

interface Common {
  readonly series: string;
  /** The series exists in some data version (otherwise `UNKNOWN_VALUE` was reported). */
  readonly seriesKnown: boolean;
  readonly express: string | undefined;
  readonly view: View;
  readonly errors: readonly UrlError[];
}

function parseCommon(query: Query, ctx: UrlContext): Common {
  const series = query.series ?? DEFAULT_SERIES;
  const seriesKnown = ctx.manifest.versions.some((version) => version.series.includes(series));
  const express = query.express;
  const view = parseEnum(query.view, 'view', VIEWS);
  return {
    series,
    seriesKnown,
    express,
    view: view.value,
    errors: [
      ...(seriesKnown ? NO_ERRORS : [unknownValue('series', series)]),
      ...(express === undefined || EXPRESS.test(express)
        ? NO_ERRORS
        : [unknownValue('express', express)]),
      ...view.errors,
    ],
  };
}

/** Metadata of the series in the resolved version; own keys only (`constructor` is no series). */
function metaOf(ctx: UrlContext, common: Common): SeriesMeta | undefined {
  return Object.hasOwn(ctx.series, common.series) ? ctx.series[common.series] : undefined;
}

function validationContext(ctx: UrlContext): ValidationContext {
  return { series: ctx.series, versionsWithSeries: versionsWithSeries(ctx.manifest) };
}

/** Fields shared by both modes, omitting the defaults (`view=value`, no `express`). */
function commonState(common: Common, ctx: UrlContext): CommonState {
  return {
    series: common.series,
    data: ctx.version.versionId,
    ...(common.express === undefined ? {} : { express: common.express }),
    ...(common.view === 'drawer' ? { view: 'drawer' } : {}),
  };
}

/** Years (finite ones only) to check against the series; see `calc/validate`. */
function yearInputs(year: number, target: number): readonly YearInput[] {
  const inputs: readonly YearInput[] = [
    { field: 'year', year },
    { field: 'target', year: target },
  ];
  return inputs.filter((input) => !Number.isNaN(input.year));
}

interface ParsedState {
  /** Only meaningful when `errors` is empty. */
  readonly state: AppState;
  readonly errors: readonly UrlError[];
  readonly warnings: readonly ValuesItemError[];
  readonly duplicateYears: readonly DuplicateYear[];
}

function targetOf(query: Query, fallback: number | undefined): Piece<number> {
  return parseYear(query.target, 'target', fallback ?? Number.NaN);
}

function parseSingle(query: Query, ctx: UrlContext, common: Common): ParsedState {
  const meta = metaOf(ctx, common);
  const value = parseValue(query.value);
  const year = parseYear(query.year, 'year', DEFAULT_YEAR);
  const target = targetOf(query, meta?.lastFinalYear);
  const amount = Number.isNaN(value.value) ? {} : { amount: value.value };
  const checked = common.seriesKnown
    ? validateRequest(
        {
          series: common.series,
          ...amount,
          years: yearInputs(year.value, target.value),
        },
        validationContext(ctx),
      )
    : NO_ERRORS;
  return {
    state: {
      mode: 'single',
      ...commonState(common, ctx),
      value: value.value,
      year: year.value,
      target: target.value,
    },
    errors: [...value.errors, ...year.errors, ...target.errors, ...checked],
    warnings: [],
    duplicateYears: [],
  };
}

/** Items of `values` in either format, not merged. */
type ParsedItems = Parameters<typeof itemErrors>[0];

function parseMulti(
  query: Query,
  ctx: UrlContext,
  { common, parsed }: { readonly common: Common; readonly parsed: ParsedItems },
): ParsedState {
  const meta = metaOf(ctx, common);
  const values = mergeEntries(parsed.entries).map(({ year, amount }) => ({
    year,
    amount: normaliseAmount(amount),
  }));
  const target = targetOf(query, meta && multiTarget(parsed.entries, meta));
  const items = itemErrors(parsed);
  let checked: readonly UrlError[] = NO_ERRORS;
  if (meta !== undefined) {
    // Always validate before canonicalValues (years outside 4 digits, see IKA-10 note).
    const targetYear = Number.isNaN(target.value) ? meta.firstYear : target.value;
    checked = [...validateEntries(parsed.entries, targetYear, meta), ...sumErrors(values)];
  } else if (common.seriesKnown) {
    checked = validateRequest({ series: common.series, years: [] }, validationContext(ctx));
  }
  return {
    state: { mode: 'multi', ...commonState(common, ctx), values, target: target.value },
    errors: [...target.errors, ...items.errors, ...checked],
    warnings: items.warnings,
    duplicateYears: countDuplicates(parsed.entries),
  };
}

/** A query of either format, ready to be checked. */
interface Input {
  /** Parameters in the canonical spelling; `values` is read by `items`. */
  readonly query: Query;
  readonly mode: Piece<Mode>;
  readonly items: (values: string) => ParsedItems;
  readonly hasMode: boolean;
}

function evaluate({ query, mode, items, hasMode }: Input, ctx: UrlContext): ParsedQuery {
  const common = parseCommon(query, ctx);
  const parsed =
    mode.value === 'single'
      ? parseSingle(query, ctx, common)
      : parseMulti(query, ctx, { common, parsed: items(query.values ?? '') });
  const errors = [...mode.errors, ...common.errors, ...parsed.errors];
  const known = new Set<string>(PARAMS);
  return {
    state: errors.length === 0 ? parsed.state : undefined,
    errors,
    warnings: parsed.warnings,
    duplicateYears: parsed.duplicateYears,
    unknownParams: Object.keys(query).filter((name) => !known.has(name)),
    hasMode,
    version: ctx.version,
  };
}

/**
 * Parses a query string (with or without the leading `?`). `state` is set only when there are no
 * errors. Unknown parameters are reported in `unknownParams` and otherwise ignored.
 */
function parseQuery(search: Search, ctx: UrlContext): ParsedQuery {
  const query = readQuery(search);
  const mode = parseEnum(query.mode, 'mode', MODES);
  const hasMode = query.mode !== undefined;
  return evaluate({ query, mode, items: parseCanonicalValues, hasMode }, ctx);
}

export { evaluate, parseQuery, resolveDataParam };
export type { Search };
