/**
 * URL state (UC-03, UC-12, docs/use-cases.md 4.5): the query string is the only store of the
 * application state. `parseQuery` turns it into an `AppState` or into errors (as data, never a
 * silent replacement of an invalid value - AC-12.4); `toCanonicalQuery` (serialise.ts) is the
 * inverse. Pure: no `Date`, no I/O; defaults come from the data version (AC-03.6).
 *
 * `parseQuery` reads the canonical format; `parseUrl` (legacy.ts) also takes URLs without `mode`.
 */
import { mergeEntries } from '../calc/multi';
import type { Entry } from '../calc/multi';
import { validateRequest } from '../calc/validate';
import type { YearInput } from '../calc/validate';
import { resolveVersion } from '../data/loader';
import type { ResolvedVersion } from '../data/loader';
import type { Manifest } from '../data/types';
import type { UrlContext } from './context';
import { countDuplicates, itemErrors, multiTarget, sumErrors } from './multi';
import {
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
} from './params';
import type { Common, ParsedState, Piece, Query, Search } from './params';
import { parseRent } from './rent';
import { DEFAULT_YEAR, MODES, PARAMS } from './types';
import type { ParsedQuery, UrlError } from './types';
import { normaliseAmount, parseCanonicalValues, validateEntries } from './values';

type Mode = (typeof MODES)[number];

/** Resolves the `data` parameter against the manifest (UC-03 A1-A3); do this before loading series. */
function resolveDataParam(search: Search, manifest: Manifest): ResolvedVersion {
  return resolveVersion(readQuery(search).data, manifest);
}

/** Years (finite ones only) to check against the series; see `calc/validate`. */
function yearInputs(year: number, target: number): readonly YearInput[] {
  const inputs: readonly YearInput[] = [
    { field: 'year', year },
    { field: 'target', year: target },
  ];
  return inputs.filter((input) => !Number.isNaN(input.year));
}

function parseSingle(query: Query, ctx: UrlContext, common: Common): ParsedState {
  const meta = metaOf(ctx, common.series);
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
  const meta = metaOf(ctx, common.series);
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

/** The two values of `growth`, A and B, or the errors: every bad item blocks. */
function growthPair(parsed: ParsedItems): Piece<readonly [Entry, Entry] | undefined> {
  const items = parsed.errors.map((params): UrlError => ({
    code: 'VALUES_ITEM',
    field: 'values',
    params,
  }));
  const [a, b, ...rest] = parsed.entries.map(({ year, amount }) => ({
    year,
    amount: normaliseAmount(amount),
  }));
  if (items.length > 0) {
    return { value: undefined, errors: items };
  }
  if (a !== undefined && b !== undefined && rest.length === 0) {
    return { value: [a, b], errors: NO_ERRORS };
  }
  const count = parsed.entries.length;
  const error: UrlError =
    count === 0
      ? { code: 'VALUES_EMPTY', field: 'values', params: {} }
      : { code: 'VALUES_COUNT', field: 'values', params: { count, expected: 2 } };
  return { value: undefined, errors: [error] };
}

function parseGrowth(
  query: Query,
  ctx: UrlContext,
  { common, parsed }: { readonly common: Common; readonly parsed: ParsedItems },
): ParsedState {
  const meta = metaOf(ctx, common.series);
  const pair = growthPair(parsed);
  // The default target is the year of B (UC-04).
  const target = targetOf(query, pair.value?.[1].year);
  let checked: readonly UrlError[] = NO_ERRORS;
  if (meta !== undefined) {
    // A default target repeats the year of B, which must not be reported twice.
    const given = query.target !== undefined && !Number.isNaN(target.value);
    checked = validateEntries(parsed.entries, given ? target.value : meta.firstYear, meta);
  } else if (common.seriesKnown) {
    checked = validateRequest({ series: common.series, years: [] }, validationContext(ctx));
  }
  return {
    // Without a pair there are errors, so the placeholder is never used.
    state: {
      mode: 'growth',
      ...commonState(common, ctx),
      values: pair.value ?? [
        { year: Number.NaN, amount: Number.NaN },
        { year: Number.NaN, amount: Number.NaN },
      ],
      target: target.value,
    },
    errors: [...target.errors, ...pair.errors, ...checked],
    warnings: [],
    duplicateYears: [],
  };
}

/** The state of the scenario given by `mode`. */
function parseMode({ query, mode, items }: Input, common: Common, ctx: UrlContext): ParsedState {
  if (mode.value === 'single') {
    return parseSingle(query, ctx, common);
  }
  if (mode.value === 'rent') {
    return parseRent(query, ctx, common);
  }
  const parsed = items(query.values ?? '');
  const parse = mode.value === 'multi' ? parseMulti : parseGrowth;
  return parse(query, ctx, { common, parsed });
}

/** A query of either format, ready to be checked. */
interface Input {
  /** Parameters in the canonical spelling; `values` is read by `items`. */
  readonly query: Query;
  readonly mode: Piece<Mode>;
  readonly items: (values: string) => ParsedItems;
  readonly hasMode: boolean;
}

function evaluate(input: Input, ctx: UrlContext): ParsedQuery {
  const { query, mode, hasMode } = input;
  const common = parseCommon(query, ctx);
  const parsed = parseMode(input, common, ctx);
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
export type { Search } from './params';
