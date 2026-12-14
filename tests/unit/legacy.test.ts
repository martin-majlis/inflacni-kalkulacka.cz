import { describe, expect, it, vi } from 'vitest';
import { describeError } from '../../src/texts/errors';
import { parseLegacy, parseUrl } from '../../src/url/legacy';
import type { ParsedQuery, UrlError } from '../../src/url/types';
import { LEGACY_URLS } from '../fixtures/legacy-urls';
import { V0_ID } from '../fixtures/v0';
import { canonical, outcome } from './legacy-helpers';
import { V0_MANIFEST, contextFor as contextOf, defined } from './url-helpers';

const contextFor = (search: string) => contextOf(search, V0_MANIFEST);

const legacy = (search: string): ParsedQuery => parseLegacy(search, contextFor(search));
const url = (search: string): ParsedQuery => parseUrl(search, contextFor(search));

const canonicalOf = (search: string): string | null => canonical(legacy(search));
const reported = (errors: readonly UrlError[]): string[] =>
  errors.map((error) => `${error.code}:${error.field}`);

describe.each(LEGACY_URLS)('legacy golden "$query"', (golden) => {
  const parsed = legacy(golden.query);

  it('gives the expected mode, canonical URL and main result', () => {
    expect(outcome(parsed, golden.expectedMode)).toStrictEqual({
      mode: golden.expectedMode,
      canonical: golden.expectedCanonicalQuery,
      main: golden.expectedMain,
    });
  });

  it('never ends empty: a result, or errors to show (AC-06C.3)', () => {
    expect(parsed.state === undefined).toBe(parsed.errors.length > 0);
    expect(parsed).toMatchObject({ warnings: [], hasMode: false });
  });
});

describe('parseLegacy', () => {
  it('does not depend on the date of today', () => {
    const queries = LEGACY_URLS.map((golden) => golden.query);
    const run = (now: string): (string | null)[] => {
      vi.useFakeTimers({ now: new Date(now) });
      return queries.map((query) => canonicalOf(query));
    };

    const past = run('1999-01-01');
    const future = run('2040-12-31');
    vi.useRealTimers();

    expect(past).toStrictEqual(future);
  });

  it('keeps bad rows as warnings, numbered by line, next to the valid ones', () => {
    const parsed = legacy('values=%0A2000%3B1000%0Agarbage%0A2001%091%0A2002%3Bx&target=2025');

    expect(parsed.state).toMatchObject({ mode: 'multi', values: [{ year: 2000, amount: 1000 }] });
    expect(parsed.warnings.map((warning) => warning.params)).toStrictEqual([
      { item: 2, reason: 'format', text: 'garbage', unit: 'line' },
      { item: 3, reason: 'format', text: '2001\t1', unit: 'line' },
      { item: 4, reason: 'invalid', text: '2002;x', unit: 'line' },
    ]);
  });

  it('describes bad rows as lines with the old format (AC-02.4)', () => {
    const parsed = legacy('values=20x0%3B1000%0Agarbage%0A2002%3Bx%0A2000%3B1&target=2025');

    expect(parsed.warnings.map((warning) => describeError(warning).text)).toStrictEqual([
      'Řádek 1: rok „20x0“ není platný.',
      'Řádek 2: „garbage“ – očekávaný tvar je rok;hodnota.',
      'Řádek 3: „2002;x“ – částka není platná.',
    ]);
    expect(parsed.state?.mode).toBe('multi');
  });

  it.each([
    'year=1980&value=100',
    'year=1980&values=2000%3B1',
    'year=2038&values=2000%3B1',
    'year=2038&value=100',
  ])('reports only the year when %s has no target', (query) => {
    const parsed = legacy(query);

    expect(reported(parsed.errors)).toStrictEqual(['YEAR_OUT_OF_RANGE:year']);
    expect(parsed.state).toBeUndefined();
  });

  it.each(['1e16', '1e99', '1e400', '1.0E%2B25', '-1e99', '10000000000000000'])(
    'reports value=%s as too large',
    (value) => {
      expect(reported(legacy(`value=${value}`).errors)).toStrictEqual(['AMOUNT_TOO_LARGE:value']);
    },
  );

  it('accepts exponent notation and odd years in rows, like PHP', () => {
    expect(canonicalOf('values=2e3%3B1e3%0A02001.9%3B2,5E1&target=2025')).toBe(
      `mode=multi&values=2000:1000,2001:25&target=2025&data=${V0_ID}`,
    );
  });

  it.each([
    ['values=2000%3B1e99', ['VALUES_ITEM:values']],
    ['value%5B%5D=1', ['INVALID_AMOUNT:value']],
    ['values%5B%5D=1', ['VALUES_ITEM:values']],
    ['target%5B%5D=1', ['INVALID_YEAR:target']],
    ['year=&value=1', ['INVALID_YEAR:year']],
    ['year=abc&values=2000%3B1', ['INVALID_YEAR:year']],
  ])('reports %s', (query, errors) => {
    expect(reported(legacy(query).errors)).toStrictEqual(errors);
  });

  it('ignores an invalid year in multi mode when the target is given', () => {
    expect(legacy('year=abc&values=2000%3B1&target=2025').state?.mode).toBe('multi');
  });

  it('derives a missing target from the given year in multi mode too', () => {
    expect(legacy('year=2010&values=2000%3B1').state?.target).toBe(2005);
  });

  it('reports a data version without consumer prices instead of guessing years', () => {
    const parsed = parseLegacy('values=2000%3B1', { ...contextFor(''), series: {} });

    expect(parsed.state).toBeUndefined();
    expect(reported(parsed.errors)).toStrictEqual(['SERIES_NOT_IN_VERSION:series']);
  });

  it('lists unknown parameters, not format', () => {
    expect(legacy('value=1&format=xml&utm_source=a').unknownParams).toStrictEqual(['utm_source']);
  });
});

describe.each(LEGACY_URLS.filter((golden) => golden.query !== ''))(
  'legacy golden through parseUrl "$query"',
  (golden) => {
    it('gives the expected mode, canonical URL and main result', () => {
      expect(outcome(url(golden.query), golden.expectedMode)).toStrictEqual({
        mode: golden.expectedMode,
        canonical: golden.expectedCanonicalQuery,
        main: golden.expectedMain,
      });
    });
  },
);

describe('parseUrl', () => {
  it('reads a query with mode as a canonical URL', () => {
    const parsed = url('mode=single&value=5&year=2000&target=2001');

    expect(parsed).toMatchObject({ hasMode: true, state: { value: 5, year: 2000, target: 2001 } });
  });

  it('converts an old link', () => {
    expect(defined(url('year=2000&value=1000').state)).toMatchObject({ target: 1995 });
    expect(url('values=2000%3B1').state?.mode).toBe('multi');
  });

  it.each(['', '?', 'utm_source=a&fbclid=b'])('gives the home page defaults for "%s"', (query) => {
    expect(defined(url(query).state)).toMatchObject({ value: 1000, year: 2000, target: 2025 });
  });
});
