/** Types and constants of the URL state (see state.ts, serialise.ts). */
import type { Entry } from '../calc/multi';
import type { RentError } from '../calc/rent-validate';
import type { CalcError } from '../calc/validate';
import type { ResolvedVersion } from '../data/loader';
import type { AmountErrorCode } from '../format/parse';
import type { parseCanonicalValues } from './values';

const MODES = ['single', 'multi', 'growth', 'rent'] as const;

const VIEWS = ['value', 'drawer'] as const;
type View = (typeof VIEWS)[number];

const DEFAULT_SERIES = 'cpi';
const DEFAULT_VALUE = 1000;
const DEFAULT_YEAR = 2000;

/** Parameters of the canonical URL in their canonical order (rule 4.5.5). */
const PARAMS = [
  'mode',
  'series',
  'value',
  'values',
  'year',
  'target',
  'express',
  'view',
  'title',
  'desc',
  'data',
] as const;

interface CommonState {
  readonly series: string;
  /** Resolved data version id (YYYY-MM-DD), always present. */
  readonly data: string;
  /** Not used in MVP-1; undefined means "none". */
  readonly express?: string;
  /** Undefined means the default `value`. */
  readonly view?: Exclude<View, 'value'>;
  /** Optional name and description of the calculation, cleaned (`url/text`); undefined: none. */
  readonly title?: string;
  readonly desc?: string;
}

interface SingleState extends CommonState {
  readonly mode: 'single';
  readonly value: number;
  readonly year: number;
  readonly target: number;
}

interface MultiState extends CommonState {
  readonly mode: 'multi';
  /** Merged (same years summed) and ascending, as `canonicalValues` writes them. */
  readonly values: readonly Entry[];
  readonly target: number;
}

interface GrowthState extends CommonState {
  readonly mode: 'growth';
  /** A and B in the order given; the same year twice is kept as two values (UC-04). */
  readonly values: readonly [Entry, Entry];
  /** Year in whose prices the amounts are compared. */
  readonly target: number;
}

/** Rent raised by an inflation clause (IKA-98): `year` is the last raise, `target` the one asked for. */
interface RentState extends CommonState {
  readonly mode: 'rent';
  readonly value: number;
  readonly year: number;
  readonly target: number;
}

type AppState = SingleState | MultiState | GrowthState | RentState;

type ValuesItemReason = ReturnType<typeof parseCanonicalValues>['errors'][number]['reason'];

/** Errors found by the URL parser itself; the calculation errors come from `calc/validate`. */
type ParamError =
  | {
      readonly code: 'INVALID_AMOUNT';
      readonly field: 'value';
      readonly params: {
        readonly text: string;
        readonly reason: Exclude<AmountErrorCode, 'too_large'>;
      };
    }
  | {
      readonly code: 'INVALID_YEAR';
      readonly field: 'year' | 'target';
      readonly params: { readonly text: string };
    }
  | {
      readonly code: 'UNKNOWN_VALUE';
      readonly field: 'mode' | 'series' | 'express' | 'view';
      readonly params: { readonly value: string };
    }
  | {
      readonly code: 'VALUES_ITEM';
      readonly field: 'values';
      /** `item` is 1-based; 0 for errors of the whole text. */
      readonly params: {
        readonly item: number;
        readonly reason: ValuesItemReason;
        readonly text: string;
        /** Set when the item is a line `rok;hodnota` of a legacy URL. */
        readonly unit?: 'line';
      };
    }
  | {
      readonly code: 'VALUES_EMPTY';
      readonly field: 'values';
      readonly params: Readonly<Record<string, never>>;
    }
  | {
      /** `mode=growth` needs exactly `expected` values. */
      readonly code: 'VALUES_COUNT';
      readonly field: 'values';
      readonly params: { readonly count: number; readonly expected: number };
    };

type UrlError = CalcError | ParamError | RentError;

/** A year entered `count` times; the amounts were summed (UC-02/A2). */
interface DuplicateYear {
  readonly year: number;
  readonly count: number;
}

type ValuesItemError = Extract<ParamError, { code: 'VALUES_ITEM' }>;

interface ParsedQuery<S extends AppState = AppState> {
  /** Undefined when there are errors: no result is shown then (UC-12). */
  readonly state: S | undefined;
  /** Blocking errors. */
  readonly errors: readonly UrlError[];
  /**
   * Non-blocking errors: items of `values` that were ignored while other items are valid
   * (UC-02/A5). The caller must show them with the "N ignored" warning and must not rewrite the
   * URL from `state`, so that the bad items are not silently lost.
   */
  readonly warnings: readonly ValuesItemError[];
  /** Years of `values` entered more than once (UC-02/A2), ascending. */
  readonly duplicateYears: readonly DuplicateYear[];
  /** Names of parameters that are not part of the canonical URL (`utm_*`, `fbclid`, ...). */
  readonly unknownParams: readonly string[];
  /** The query had a `mode` (otherwise it is a legacy URL, IKA-12). */
  readonly hasMode: boolean;
  readonly version: ResolvedVersion;
}

export { DEFAULT_SERIES, DEFAULT_VALUE, DEFAULT_YEAR, MODES, PARAMS, VIEWS };
export type {
  AppState,
  CommonState,
  DuplicateYear,
  ParamError,
  ParsedQuery,
  RentState,
  UrlError,
  ValuesItemError,
  ValuesItemReason,
  View,
};
