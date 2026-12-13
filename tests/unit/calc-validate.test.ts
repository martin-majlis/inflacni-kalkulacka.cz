import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT, validateRequest } from '../../src/calc/validate';

const meta = {
  cpi: { id: 'cpi', firstYear: 1993, lastFinalYear: 2025, maxYear: 2033 },
  wage: { id: 'wage', firstYear: 2011, lastFinalYear: 2025, maxYear: 2025 },
};
const ctx = { series: meta, versionsWithSeries: { wage: ['2027-03-10', '2026-12-20'] } };
const request = { series: 'cpi', amount: 1000, years: [{ field: 'year', year: 2000 }] };

describe('validateRequest (uc-12)', () => {
  it('returns no errors for a valid request', () => {
    const years = [
      { field: 'year', year: 1993 },
      { field: 'target', year: 2033 },
    ];

    expect(validateRequest({ ...request, years }, ctx)).toStrictEqual([]);
  });

  it('reports YEAR_OUT_OF_RANGE below first_year', () => {
    const years = [{ field: 'year', year: 1980 }];

    expect(validateRequest({ ...request, years }, ctx)).toStrictEqual([
      {
        code: 'YEAR_OUT_OF_RANGE',
        field: 'year',
        params: { year: 1980, first: 1993, max: 2033, series: 'cpi' },
      },
    ]);
  });

  it('reports YEAR_OUT_OF_RANGE above max_year, per field', () => {
    const years = [
      { field: 'year', year: 2034 },
      { field: 'target', year: 2000 },
      { field: 'row3', year: 1900 },
    ];
    const errors = validateRequest({ ...request, years }, ctx);

    expect(errors.map((e) => [e.code, e.field])).toStrictEqual([
      ['YEAR_OUT_OF_RANGE', 'year'],
      ['YEAR_OUT_OF_RANGE', 'row3'],
    ]);
  });

  it('reports YEAR_OUT_OF_RANGE for a fractional year', () => {
    const years = [{ field: 'year', year: 2000.5 }];

    expect(validateRequest({ ...request, years }, ctx)).toHaveLength(1);
  });

  it('ac-07.8: wage with a target above its last_final_year is an error, no silent result', () => {
    const wageRequest = { series: 'wage', amount: 1, years: [{ field: 'target', year: 2026 }] };

    expect(validateRequest(wageRequest, ctx)).toStrictEqual([
      {
        code: 'YEAR_OUT_OF_RANGE',
        field: 'target',
        params: { year: 2026, first: 2011, max: 2025, series: 'wage' },
      },
    ]);
  });

  it('reports SERIES_NOT_IN_VERSION with the oldest version that has the series', () => {
    const withoutWage = { ...ctx, series: { cpi: meta.cpi } };

    expect(validateRequest({ series: 'wage', years: [] }, withoutWage)).toStrictEqual([
      {
        code: 'SERIES_NOT_IN_VERSION',
        field: 'series',
        params: { series: 'wage', oldestVersionWithSeries: '2026-12-20' },
      },
    ]);
  });

  it('reports SERIES_NOT_IN_VERSION without a known version and skips other checks', () => {
    const unknown = { series: 'nope', amount: 1e20, years: [{ field: 'year', year: 1 }] };

    expect(validateRequest(unknown, ctx)).toStrictEqual([
      {
        code: 'SERIES_NOT_IN_VERSION',
        field: 'series',
        params: { series: 'nope', oldestVersionWithSeries: null },
      },
    ]);
  });

  it('accepts exactly 10^15 in both signs', () => {
    expect(MAX_AMOUNT).toBe(1e15);
    expect(validateRequest({ ...request, amount: 1e15 }, ctx)).toStrictEqual([]);
    expect(validateRequest({ ...request, amount: -1e15 }, ctx)).toStrictEqual([]);
  });

  it.each([2e15, -1e16, Number.POSITIVE_INFINITY])('reports AMOUNT_TOO_LARGE for %d', (amount) => {
    expect(validateRequest({ ...request, amount }, ctx)).toStrictEqual([
      { code: 'AMOUNT_TOO_LARGE', field: 'value', params: { amount, max: 1e15 } },
    ]);
  });

  it('allows zero and negative amounts, and no amount at all', () => {
    expect(validateRequest({ ...request, amount: 0 }, ctx)).toStrictEqual([]);
    expect(validateRequest({ ...request, amount: -5 }, ctx)).toStrictEqual([]);
    expect(validateRequest({ series: 'cpi', years: [] }, ctx)).toStrictEqual([]);
  });

  it('collects several errors at once', () => {
    const bad = { series: 'cpi', amount: 1e30, years: [{ field: 'year', year: 1 }] };

    expect(validateRequest(bad, ctx).map((e) => e.code)).toStrictEqual([
      'YEAR_OUT_OF_RANGE',
      'AMOUNT_TOO_LARGE',
    ]);
  });
});
