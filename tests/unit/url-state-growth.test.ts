import { describe, expect, it } from 'vitest';
import { parseUrl } from '../../src/url/legacy';
import { toCanonicalQuery } from '../../src/url/serialise';
import { parseQuery } from '../../src/url/state';
import type { ParsedQuery } from '../../src/url/types';
import { describeError } from '../../src/texts/errors';
import { V0_ID } from '../fixtures/v0';
import { V0_MANIFEST, contextFor, defined } from './url-helpers';

const parse = (query: string): ParsedQuery => parseQuery(query, contextFor(query, V0_MANIFEST));
const growthQuery = (rest: string): string => `mode=growth&${rest}&data=${V0_ID}`;
const codes = (rest: string) =>
  parse(growthQuery(rest)).errors.map((error) => [error.code, error.field]);

describe('mode=growth', () => {
  it('reads the example of UC-04 and writes it back', () => {
    const query = growthQuery('values=2015:30000,2025:46000&target=2025');
    const { state, errors } = parse(query);

    expect(errors).toStrictEqual([]);
    expect(state).toStrictEqual({
      mode: 'growth',
      series: 'cpi',
      data: V0_ID,
      values: [
        { year: 2015, amount: 30_000 },
        { year: 2025, amount: 46_000 },
      ],
      target: 2025,
    });
    expect(toCanonicalQuery(defined(state))).toBe(query);
    expect(parseUrl(query, contextFor(query, V0_MANIFEST)).state).toStrictEqual(state);
  });

  it('takes the year of B as the default target', () => {
    const { state } = parse(growthQuery('values=2025:46000,2015:30000'));

    expect(state?.target).toBe(2015);
  });

  it.each([
    'values=2025:46000,2015:30000&target=2015',
    'values=2025:100,2025:150&target=2025',
    'values=2024:100,2025:100&target=2025',
  ])('does not sort, merge or join the two values: %s', (rest) => {
    const query = growthQuery(rest);
    const { state } = parse(query);

    expect(toCanonicalQuery(defined(state))).toBe(query);
  });

  it('takes a range of two years as two values', () => {
    const { state } = parse(growthQuery('values=2024-2025:100'));

    expect(toCanonicalQuery(defined(state))).toBe(
      growthQuery('values=2024:100,2025:100&target=2025'),
    );
  });

  it.each([
    ['values=2015:1', 1],
    ['values=2015:1,2016:2,2017:3', 3],
    ['values=2015-2017:1', 3],
  ])('needs exactly two values: %s', (rest, count) => {
    const { state, errors } = parse(growthQuery(rest));

    expect(state).toBeUndefined();
    expect(errors).toStrictEqual([
      { code: 'VALUES_COUNT', field: 'values', params: { count, expected: 2 } },
    ]);
    expect(describeError(defined(errors[0])).text).toBe(
      `Zadejte právě dvě částky s rokem (zadáno: ${count}).`,
    );
  });

  it('blocks on a bad item instead of ignoring it', () => {
    expect(codes('values=2015:1,2025:2,x')).toStrictEqual([['VALUES_ITEM', 'values']]);
    expect(parse(growthQuery('values=2015:1,2025:2,x')).warnings).toStrictEqual([]);
  });

  it('asks for values when there are none', () => {
    expect(codes('target=2025')).toStrictEqual([['VALUES_EMPTY', 'values']]);
  });

  it('reports years outside the series once', () => {
    expect(codes('values=2015:1,1900:2')).toStrictEqual([['YEAR_OUT_OF_RANGE', 'values']]);
    expect(codes('values=2015:1,2025:2&target=1900')).toStrictEqual([
      ['YEAR_OUT_OF_RANGE', 'target'],
    ]);
    expect(codes('values=2015:1,2025:2&target=x')).toStrictEqual([['INVALID_YEAR', 'target']]);
  });

  it('checks the series', () => {
    // With both versions in the manifest, `wage` is known but not part of V0.
    const query = growthQuery('series=wage&values=2015:1,2025:2');

    expect(parseQuery(query, contextFor(query)).errors).toMatchObject([
      { code: 'SERIES_NOT_IN_VERSION' },
    ]);
    expect(codes('series=nonsense&values=2015:1,2025:2')).toStrictEqual([
      ['UNKNOWN_VALUE', 'series'],
    ]);
  });
});
