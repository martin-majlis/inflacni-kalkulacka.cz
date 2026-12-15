import { describe, expect, it } from 'vitest';
import { LEGACY_URLS } from '../fixtures/legacy-urls';
import { V0_ID } from '../fixtures/v0';

const NGINX_QUERIES = [
  'year=2000&value=1000&target=2025',
  'values=1994%3B10000%0A1995%3B10000&target=2025',
  'year=2000&value=1000&values=&target=2025',
  'values=1994%3B10000%0D%0A1995%3B10000&target=2025',
  'year=2000&value=1%20000&target=2025',
  'year=2000&value=1000,50&target=2025',
  'year=2000&target=2025',
  'year=2000&value=1000',
  'value=1000',
  'target=2025',
  'values=1994%3B10000&target=2020',
  'year=2000&value=1000&target=2025&format=html',
  'year=2000&value=1000&target=2025&format=json',
  'year=2000&value=1000&target=2025&format=xml',
  'year=abc&value=xyz',
  'year=2025&value=1000&target=2020',
  'year=1990&value=1000&target=2025',
];
const SEVEN_ROWS =
  'values=1994%3B10000%0A1995%3B10000%0A1996%3B10000%0A1997%3B10000%0A1998%3B10000%0A1999%3B10000%0A2000%3B10000&target=2025';

const mainOf = (query: string): number | null | undefined =>
  LEGACY_URLS.find((c) => c.query === query)?.expectedMain;

type Case = (typeof LEGACY_URLS)[number];

const MODES = new Set(['single', 'multi']);
const RESPONSES = new Set(['html', 'json', 'redirect', 'fatal']);
const keyOrder = (query: string): string => [...new URLSearchParams(query).keys()].join(',');
const queriesOf = (cases: readonly Case[]): string[] => cases.map((c) => c.query);

const isMalformed = (c: Case): boolean =>
  !MODES.has(c.expectedMode) ||
  !MODES.has(c.php.tab) ||
  !RESPONSES.has(c.php.response) ||
  c.note.length === 0 ||
  !Number.isInteger(c.php.status) ||
  !Array.isArray(c.php.errors);

const expectedKeys = (c: Case): string =>
  c.expectedMode === 'single' ? 'mode,value,year,target,data' : 'mode,values,target,data';

const hasBadCanonical = (c: Case): boolean =>
  c.expectedCanonicalQuery !== null &&
  (keyOrder(c.expectedCanonicalQuery) !== expectedKeys(c) ||
    !c.expectedCanonicalQuery.startsWith(`mode=${c.expectedMode}&`) ||
    !c.expectedCanonicalQuery.endsWith(`&data=${V0_ID}`));

const mainMismatchesCanonical = (c: Case): boolean =>
  (c.expectedMain === null) !== (c.expectedCanonicalQuery === null);

const mainMismatchesErrors = (c: Case): boolean =>
  (c.expectedMain === null) !== (c.php.errors.length > 0 || c.php.response === 'fatal');

describe('legacy golden fixture (recorded from the old PHP site)', () => {
  it('has at least 15 records with unique queries', () => {
    expect(LEGACY_URLS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(queriesOf(LEGACY_URLS)).size).toBe(LEGACY_URLS.length);
  });

  it('covers every nginx-proposal legacy URL with parameters', () => {
    const queries = new Set(queriesOf(LEGACY_URLS));

    expect(NGINX_QUERIES.filter((q) => !queries.has(q))).toStrictEqual([]);
  });

  it('has well-formed records', () => {
    expect(queriesOf(LEGACY_URLS.filter((c) => isMalformed(c)))).toStrictEqual([]);
  });

  it('has canonical queries in the 4.5 order for data version V0', () => {
    expect(queriesOf(LEGACY_URLS.filter((c) => hasBadCanonical(c)))).toStrictEqual([]);
  });

  it('expects a main result exactly when there is a canonical URL', () => {
    expect(queriesOf(LEGACY_URLS.filter((c) => mainMismatchesCanonical(c)))).toStrictEqual([]);
  });

  it('expects no main result exactly when the legacy page reported an error or crashed', () => {
    expect(queriesOf(LEGACY_URLS.filter((c) => mainMismatchesErrors(c)))).toStrictEqual([]);
  });

  it('keeps the known legacy anchor values (AC-01, AC-02.2)', () => {
    expect([mainOf('year=2000&value=1000&target=2025'), mainOf(SEVEN_ROWS)]).toStrictEqual([
      2145, 181_186,
    ]);
  });
});
