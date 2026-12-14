import { describe, expect, it } from 'vitest';
import { parseQuery } from '../../src/url/state';
import type { AppState } from '../../src/url/types';
import { toCanonicalQuery } from '../../src/url/serialise';
import { V0_ID } from '../fixtures/v0';
import { LATER_ID, contextFor, defined } from './url-helpers';

const parse = (search: string) => parseQuery(search, contextFor(search));
const stateOf = (search: string): AppState | undefined => parse(search).state;
const codes = (search: string): string[] => parse(search).errors.map((e) => e.code);

describe('parseQuery defaults (UC-12 row "parameter missing")', () => {
  it('fills value, year and target from the data version, not from the clock', () => {
    expect(stateOf(`mode=single&data=${V0_ID}`)).toStrictEqual({
      mode: 'single',
      series: 'cpi',
      data: V0_ID,
      value: 1000,
      year: 2000,
      target: 2025,
    });
  });

  it('uses last_final_year of the chosen series as target default', () => {
    expect(stateOf(`mode=single&series=wage&data=${LATER_ID}`)).toMatchObject({
      series: 'wage',
      target: 2024,
    });
  });

  it('resolves a missing data parameter to the current version (UC-03 A3)', () => {
    const parsed = parse('mode=single');

    expect(parsed.state?.data).toBe(LATER_ID);
    expect(parsed.version.status).toBe('absent-default');
  });

  it('reports a missing data version and uses the nearest newer one (UC-03 A2)', () => {
    const parsed = parse('mode=single&data=2026-12-15');

    expect(parsed.state?.data).toBe(LATER_ID);
    expect(parsed.version).toStrictEqual({
      versionId: LATER_ID,
      status: 'missing-used-newer',
      requested: '2026-12-15',
    });
  });

  it('does not depend on the clock', () => {
    const search = `mode=single&data=${V0_ID}`;
    const before = parse(search);
    const realNow = Date.now;
    Date.now = () => Date.UTC(2099, 0, 1);
    try {
      expect(parse(search)).toStrictEqual(before);
    } finally {
      Date.now = realNow;
    }
  });

  it('accepts a leading ? and URLSearchParams', () => {
    const search = `mode=single&year=2010&data=${V0_ID}`;

    expect(parseQuery(`?${search}`, contextFor(search)).state).toStrictEqual(stateOf(search));
    expect(parseQuery(new URLSearchParams(search), contextFor(search)).state).toStrictEqual(
      stateOf(search),
    );
  });

  it('treats a query without mode as single but tells so (legacy is IKA-12)', () => {
    const parsed = parse(`year=2000&data=${V0_ID}`);

    expect(parsed).toMatchObject({ hasMode: false });
    expect(parsed.state?.mode).toBe('single');
    expect(parse(`mode=single&data=${V0_ID}`)).toMatchObject({ hasMode: true });
  });
});

describe('parseQuery single', () => {
  it('reads Czech and plain amounts (AC-01.5)', () => {
    expect(stateOf('mode=single&value=12345.67')).toMatchObject({ value: 12_345.67 });
    expect(stateOf('mode=single&value=12%20345%2C67')).toMatchObject({ value: 12_345.67 });
  });

  it('allows zero and negative amounts (UC-12)', () => {
    expect(stateOf('mode=single&value=0')).toMatchObject({ value: 0 });
    expect(stateOf('mode=single&value=-1000')).toMatchObject({ value: -1000 });
  });

  it('accepts the boundaries of the series', () => {
    expect(codes('mode=single&year=1993&target=2033')).toStrictEqual([]);
  });

  it('ignores multi-only parameters in single mode', () => {
    expect(stateOf('mode=single&values=abc')).toBeDefined();
  });
});

describe('invalid input: every row of the UC-12 table (AC-12.1)', () => {
  it('value that cannot be parsed: INVALID_AMOUNT, no result', () => {
    const parsed = parse('mode=single&value=abc');

    expect(parsed.state).toBeUndefined();
    expect(parsed.errors).toStrictEqual([
      { code: 'INVALID_AMOUNT', field: 'value', params: { text: 'abc', reason: 'invalid' } },
    ]);
  });

  it('empty and ambiguous amounts are errors, not defaults', () => {
    expect(parse('mode=single&value=').errors[0]).toMatchObject({
      params: { reason: 'empty' },
    });
    expect(parse('mode=single&value=1,000.50').errors[0]).toMatchObject({
      params: { reason: 'ambiguous' },
    });
  });

  it('year outside the series: YEAR_OUT_OF_RANGE with the range of the version', () => {
    const parsed = parse(`mode=single&year=1980&data=${V0_ID}`);

    expect(parsed.state).toBeUndefined();
    expect(parsed.errors).toStrictEqual([
      {
        code: 'YEAR_OUT_OF_RANGE',
        field: 'year',
        params: { year: 1980, first: 1993, max: 2033, series: 'cpi' },
      },
    ]);
  });

  it('target outside the series, both sides', () => {
    expect(parse('mode=single&target=2034').errors).toMatchObject([
      { code: 'YEAR_OUT_OF_RANGE', field: 'target' },
    ]);
    expect(parse('mode=single&target=1992').errors).toMatchObject([
      { code: 'YEAR_OUT_OF_RANGE', field: 'target' },
    ]);
  });

  it('years with the wrong number of digits go through the range check', () => {
    expect(codes('mode=single&year=99')).toStrictEqual(['YEAR_OUT_OF_RANGE']);
    expect(codes('mode=single&year=20000')).toStrictEqual(['YEAR_OUT_OF_RANGE']);
  });

  it('non-numeric years are INVALID_YEAR', () => {
    for (const bad of ['abc', '', '2000.5', '-1', '2 000']) {
      expect(parse(`mode=single&year=${encodeURIComponent(bad)}`).errors).toStrictEqual([
        { code: 'INVALID_YEAR', field: 'year', params: { text: bad } },
      ]);
    }

    expect(codes('mode=single&target=x')).toStrictEqual(['INVALID_YEAR']);
  });

  it('?year=abc&value=xyz: 2 errors and no result (AC-12.2)', () => {
    const parsed = parse('year=abc&value=xyz');

    expect(parsed.errors.map((e) => e.field)).toStrictEqual(['value', 'year']);
    expect(parsed.state).toBeUndefined();
  });

  it('values with bad rows: one error per item with its number', () => {
    const parsed = parse('mode=multi&values=2000:1000,x,2010-2005:1,2001:abc');

    expect(parsed.state).toBeUndefined();
    expect(parsed.errors).toStrictEqual([
      { code: 'VALUES_ITEM', field: 'values', params: { item: 2, reason: 'format', text: 'x' } },
      {
        code: 'VALUES_ITEM',
        field: 'values',
        params: { item: 3, reason: 'range_order', text: '2010-2005:1' },
      },
      {
        code: 'VALUES_ITEM',
        field: 'values',
        params: { item: 4, reason: 'invalid', text: '2001:abc' },
      },
    ]);
  });

  it('legacy lines inside canonical values are rejected, not converted', () => {
    expect(parse('mode=multi&values=2000%3B1000').errors).toMatchObject([
      { code: 'VALUES_ITEM', params: { reason: 'format' } },
    ]);
  });

  it('values with years outside the series are validated before use (IKA-10 note)', () => {
    expect(parse('mode=multi&values=1980:1000,2000:5').errors).toMatchObject([
      { code: 'YEAR_OUT_OF_RANGE', field: 'values', params: { year: 1980 } },
    ]);
    // Not four digits: the canonical format rejects it before any range check.
    expect(parse('mode=multi&values=99:1000').errors).toMatchObject([
      { code: 'VALUES_ITEM', params: { reason: 'format' } },
    ]);
    expect(parse('mode=multi&values=2000:1&target=2034').errors).toMatchObject([
      { code: 'YEAR_OUT_OF_RANGE', field: 'target' },
    ]);
  });

  it('an unparsable target in multi mode is one INVALID_YEAR, nothing else', () => {
    expect(parse('mode=multi&values=2000:1&target=x').errors).toMatchObject([
      { code: 'INVALID_YEAR', field: 'target' },
    ]);
  });

  it('missing or empty values in multi mode is VALUES_EMPTY', () => {
    expect(codes('mode=multi')).toStrictEqual(['VALUES_EMPTY']);
    expect(codes('mode=multi&values=')).toStrictEqual(['VALUES_EMPTY']);
  });

  it('unknown mode, series, express and view are errors, never replaced (AC-12.4)', () => {
    for (const [query, field] of [
      ['mode=growth', 'mode'],
      ['mode=single&series=bitcoin', 'series'],
      ['mode=single&express=banana', 'express'],
      ['mode=single&view=3d', 'view'],
      ['mode=single&series=constructor', 'series'],
    ] as const) {
      const parsed = parse(query);

      expect(parsed.state).toBeUndefined();
      expect(parsed.errors).toMatchObject([{ code: 'UNKNOWN_VALUE', field }]);
    }
  });

  it('amount above 10^15: AMOUNT_TOO_LARGE from calc/validate', () => {
    expect(parse('mode=single&value=1e16').errors).toMatchObject([{ code: 'INVALID_AMOUNT' }]);
    expect(parse(`mode=single&value=${'9'.repeat(17)}`).errors).toMatchObject([
      { code: 'AMOUNT_TOO_LARGE', field: 'value' },
    ]);
    expect(stateOf('mode=single&value=1000000000000000')).toMatchObject({ value: 1e15 });
  });

  it('unknown parameters are listed once and ignored', () => {
    const parsed = parse(`mode=single&utm_source=x&fbclid=y&utm_source=z&data=${V0_ID}`);

    expect(parsed.unknownParams).toStrictEqual(['utm_source', 'fbclid']);
    expect(parsed.errors).toStrictEqual([]);
    expect(toCanonicalQuery(defined(parsed.state))).not.toContain('utm');
  });

  it('series not in the requested data version: SERIES_NOT_IN_VERSION with the oldest version', () => {
    const parsed = parse(`mode=single&series=wage&data=${V0_ID}`);

    expect(parsed.state).toBeUndefined();
    expect(parsed.errors).toStrictEqual([
      {
        code: 'SERIES_NOT_IN_VERSION',
        field: 'series',
        params: { series: 'wage', oldestVersionWithSeries: LATER_ID },
      },
    ]);
    expect(codes(`mode=multi&series=wage&values=2000:1&data=${V0_ID}`)).toStrictEqual([
      'SERIES_NOT_IN_VERSION',
    ]);
  });

  it('an unknown series in multi mode is reported once', () => {
    expect(codes('mode=multi&series=bitcoin&values=2000:1')).toStrictEqual(['UNKNOWN_VALUE']);
  });

  it('validates years against the series of the version (wage is shorter than cpi)', () => {
    expect(codes(`mode=single&series=wage&year=1995&data=${LATER_ID}`)).toStrictEqual([
      'YEAR_OUT_OF_RANGE',
    ]);
  });
});

describe('parseQuery multi', () => {
  it('expands ranges, merges duplicate years and defaults target', () => {
    expect(stateOf(`mode=multi&values=2000-2002:10,2001:5,1999:1&data=${V0_ID}`)).toStrictEqual({
      mode: 'multi',
      series: 'cpi',
      data: V0_ID,
      values: [
        { year: 1999, amount: 1 },
        { year: 2000, amount: 10 },
        { year: 2001, amount: 15 },
        { year: 2002, amount: 10 },
      ],
      target: 2025,
    });
  });

  it('keeps express and view when valid', () => {
    expect(stateOf('mode=multi&values=2000:1&express=wage&view=drawer')).toMatchObject({
      express: 'wage',
      view: 'drawer',
    });
    expect(stateOf('mode=multi&values=2000:1&express=item:maslo&view=value')).not.toHaveProperty(
      'view',
    );
  });
});
