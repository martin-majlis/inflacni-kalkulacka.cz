/**
 * Parsing of the single parameters and of what all modes share (see state.ts). Pure.
 */
import type { SeriesMeta, ValidationContext } from '../calc/validate';
import type { Manifest } from '../data/types';
import { parseAmount } from '../format/parse';
import type { UrlContext } from './context';
import { DEFAULT_SERIES, DEFAULT_VALUE, VIEWS } from './types';
import type {
  AppState,
  CommonState,
  DuplicateYear,
  ParamError,
  UrlError,
  ValuesItemError,
  View,
} from './types';
import { DESC_LIMIT, TITLE_LIMIT, cleanText } from './text';
import { normaliseAmount } from './values';

/** Documented values of `express` (use-cases 8): series, `eur`, `item:<id>`. */
const EXPRESS = /^(?:wage|wage_median|min_wage|gdp|pension|eur|item:[a-z0-9_]+)$/u;
const DIGITS = /^\d+$/u;

type Search = string | Readonly<URLSearchParams>;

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
  /** The series exists in some data version and converts (otherwise `UNKNOWN_VALUE` was reported). */
  readonly seriesKnown: boolean;
  readonly express: string | undefined;
  readonly view: View;
  readonly title: string | undefined;
  readonly desc: string | undefined;
  readonly errors: readonly UrlError[];
}

function parseCommon(query: Query, ctx: UrlContext): Common {
  const series = query.series ?? DEFAULT_SERIES;
  const seriesKnown =
    ctx.manifest.versions.some((version) => version.series.includes(series)) &&
    metaOf(ctx, series)?.convertible !== false;
  const express = query.express;
  const view = parseEnum(query.view, 'view', VIEWS);
  return {
    series,
    seriesKnown,
    express,
    view: view.value,
    title: cleanText(query.title, TITLE_LIMIT),
    desc: cleanText(query.desc, DESC_LIMIT),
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
function metaOf(ctx: UrlContext, series: string): SeriesMeta | undefined {
  return Object.hasOwn(ctx.series, series) ? ctx.series[series] : undefined;
}

function validationContext(ctx: UrlContext): ValidationContext {
  return { series: ctx.series, versionsWithSeries: versionsWithSeries(ctx.manifest) };
}

/** Fields shared by all modes, omitting the defaults (`view=value`, no `express`). */
function commonState(common: Common, ctx: UrlContext): CommonState {
  return {
    series: common.series,
    data: ctx.version.versionId,
    ...(common.express === undefined ? {} : { express: common.express }),
    ...(common.view === 'drawer' ? { view: 'drawer' } : {}),
    ...(common.title === undefined ? {} : { title: common.title }),
    ...(common.desc === undefined ? {} : { desc: common.desc }),
  };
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

export {
  NO_ERRORS,
  commonState,
  metaOf,
  parseCommon,
  parseEnum,
  parseValue,
  parseYear,
  readQuery,
  targetOf,
  validationContext,
};
export type { Common, ParsedState, Piece, Query, Search };
