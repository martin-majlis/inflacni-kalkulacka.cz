/** Largest accepted absolute amount (UC-12). */
const MAX_AMOUNT = 1e15;

/** Series metadata needed for validation (taken from the data file of the version). */
interface SeriesMeta {
  readonly id: string;
  readonly firstYear: number;
  readonly lastFinalYear: number;
  readonly maxYear: number;
  /** False for a series usable only for `express`: it is no value of `series` (AC-07.2). */
  readonly convertible?: boolean;
}

interface ValidationContext {
  /** Series available in the requested data version, by id. */
  readonly series: Readonly<Record<string, SeriesMeta>>;
  /** Ids (YYYY-MM-DD) of the versions containing the series, by series id; supplied by the caller. */
  readonly versionsWithSeries: Readonly<Record<string, readonly string[]>>;
}

interface YearInput {
  /** Name of the form field / URL parameter the year belongs to. */
  readonly field: string;
  readonly year: number;
}

interface CalcRequest {
  readonly series: string;
  /** Omitted when there is no single amount (multi mode validates its rows elsewhere). */
  readonly amount?: number;
  readonly years: readonly YearInput[];
}

/** Errors are data; Czech texts live in texts/errors (IKA-11). */
type CalcError =
  | {
      readonly code: 'YEAR_OUT_OF_RANGE';
      readonly field: string;
      readonly params: {
        readonly year: number;
        readonly first: number;
        readonly max: number;
        readonly series: string;
      };
    }
  | {
      readonly code: 'SERIES_NOT_IN_VERSION';
      readonly field: 'series';
      readonly params: {
        readonly series: string;
        /** Oldest data version that contains the series, null when none is known. */
        readonly oldestVersionWithSeries: string | null;
      };
    }
  | {
      readonly code: 'AMOUNT_TOO_LARGE';
      /** `values`: the sum of one year in multi mode (set by url/state). */
      readonly field: 'value' | 'values';
      readonly params: { readonly amount: number; readonly max: number };
    };

/** Validates series, years and amount of a request against the data version (UC-12, AC-07.8). */
function validateRequest(request: CalcRequest, context: ValidationContext): CalcError[] {
  const meta = context.series[request.series];
  if (meta === undefined) {
    // Ids are ISO dates, so the lexicographic minimum is the oldest version.
    const oldest = (context.versionsWithSeries[request.series] ?? []).toSorted()[0] ?? null;
    return [
      {
        code: 'SERIES_NOT_IN_VERSION',
        field: 'series',
        params: { series: request.series, oldestVersionWithSeries: oldest },
      },
    ];
  }

  const errors: CalcError[] = [];
  for (const { field, year } of request.years) {
    if (!Number.isInteger(year) || year < meta.firstYear || year > meta.maxYear) {
      errors.push({
        code: 'YEAR_OUT_OF_RANGE',
        field,
        params: { year, first: meta.firstYear, max: meta.maxYear, series: meta.id },
      });
    }
  }
  if (request.amount !== undefined && Math.abs(request.amount) > MAX_AMOUNT) {
    errors.push({
      code: 'AMOUNT_TOO_LARGE',
      field: 'value',
      params: { amount: request.amount, max: MAX_AMOUNT },
    });
  }
  return errors;
}

export { MAX_AMOUNT, validateRequest };
export type { CalcError, CalcRequest, SeriesMeta, ValidationContext, YearInput };
