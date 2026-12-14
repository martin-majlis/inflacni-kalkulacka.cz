import { describe, expect, it, vi } from 'vitest';
import { toCanonicalQuery } from '../../src/url/serialise';
import { parseQuery } from '../../src/url/state';
import type { AppState } from '../../src/url/types';
import { LEGACY_URLS } from '../fixtures/legacy-urls';
import { V0_ID } from '../fixtures/v0';
import { LATER_ID, contextFor, defined } from './url-helpers';

const roundTrip = (state: AppState): AppState | undefined => {
  const query = toCanonicalQuery(state);
  return parseQuery(query, contextFor(query)).state;
};

const SINGLE: AppState = {
  mode: 'single',
  series: 'cpi',
  data: V0_ID,
  value: 1000,
  year: 2000,
  target: 2025,
};
const MULTI: AppState = {
  mode: 'multi',
  series: 'cpi',
  data: V0_ID,
  values: [
    { year: 2000, amount: 1000 },
    { year: 2001, amount: 1000 },
    { year: 2005, amount: -300.5 },
  ],
  target: 2020,
};

const keys = (query: string): string[] => [...new URLSearchParams(query).keys()];

describe('toCanonicalQuery (use-cases 4.5)', () => {
  it('single: mode, value, year, target, data; default series omitted', () => {
    expect(toCanonicalQuery(SINGLE)).toBe(
      `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`,
    );
  });

  it('multi: mode, values, target, data; no value/year', () => {
    expect(toCanonicalQuery(MULTI)).toBe(
      `mode=multi&values=2000-2001:1000,2005:-300.5&target=2020&data=${V0_ID}`,
    );
  });

  it('writes series only when it is not cpi, right after mode', () => {
    expect(toCanonicalQuery({ ...SINGLE, series: 'wage', data: LATER_ID })).toBe(
      `mode=single&series=wage&value=1000&year=2000&target=2025&data=${LATER_ID}`,
    );
  });

  it('puts express and view before data, in the fixed order', () => {
    const query = toCanonicalQuery({
      ...MULTI,
      series: 'wage',
      express: 'item:maslo',
      view: 'drawer',
    });

    expect(keys(query)).toStrictEqual([
      'mode',
      'series',
      'values',
      'target',
      'express',
      'view',
      'data',
    ]);
    expect(query).toContain('express=item:maslo');
  });

  it('writes numbers with a dot and without needless zeros', () => {
    expect(toCanonicalQuery({ ...SINGLE, value: 1200.5 })).toContain('value=1200.5&');
    expect(toCanonicalQuery({ ...SINGLE, value: 12_345.67 })).toContain('value=12345.67&');
    expect(toCanonicalQuery({ ...SINGLE, value: 0.1 + 0.2 })).toContain('value=0.3&');
    expect(toCanonicalQuery({ ...SINGLE, value: -0 })).toContain('value=0&');
  });

  it('is ASCII, does not end with . or ) and never contains a space', () => {
    for (const state of [SINGLE, MULTI]) {
      const query = toCanonicalQuery(state);

      expect(query).toMatch(/^[\u0021-\u007E]+$/u);
      expect(query).not.toMatch(/[.)]$/u);
    }

    expect(toCanonicalQuery({ ...SINGLE, express: 'a b' })).toContain('express=a%20b');
  });

  it('is deterministic and does not read the clock', () => {
    const before = toCanonicalQuery(SINGLE);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2099-01-01T00:00:00Z'));
    try {
      expect(toCanonicalQuery(SINGLE)).toBe(before);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('round trip parse(serialise(s)) = s', () => {
  const states: AppState[] = [
    SINGLE,
    { ...SINGLE, value: -12_345.67, year: 1993, target: 2033 },
    { ...SINGLE, value: 0 },
    { ...SINGLE, value: 1e15 },
    { ...SINGLE, value: 1e-6 },
    { ...SINGLE, series: 'wage', data: LATER_ID, target: 2024 },
    { ...SINGLE, express: 'wage', view: 'drawer' },
    MULTI,
    { ...MULTI, series: 'wage', data: LATER_ID, express: 'item:maslo' },
    { ...MULTI, values: [{ year: 2000, amount: 0 }] },
  ];

  it.each(states.map((state) => [toCanonicalQuery(state), state] as const))(
    '%s',
    (query, state) => {
      const back = defined(roundTrip(state));

      expect(back).toStrictEqual(state);
      expect(toCanonicalQuery(back)).toBe(query);
    },
  );

  it.each([
    ['multi', 'values=2000:0.1,2000:0.2', 'values=2000:0.3'],
    ['single', 'value=123456789012345.67', 'value=123456789012346'],
    ['single', 'value=0.0000000000000000000000001', 'value=0.0000000000000000000000001'],
    ['single', 'value=-0.000000125', 'value=-0.000000125'],
    ['multi', 'values=2000:0.0000000000000000000000001', 'values=2000:0.0000000000000000000000001'],
    ['multi', 'values=2000:999999999999999.9', 'values=2000:1000000000000000'],
  ])('%s %s is normalised once and then stable', (mode, input, written) => {
    const search = `mode=${mode}&${input}&data=${V0_ID}`;
    const state = defined(parseQuery(search, contextFor(search)).state);

    expect(toCanonicalQuery(state)).toContain(`&${written}&`);
    expect(roundTrip(state)).toStrictEqual(state);
  });

  it('serialise(parse(q)) = q for canonical queries', () => {
    for (const query of [
      `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`,
      `mode=multi&values=2000-2005:100,2007:5.5&target=2025&data=${V0_ID}`,
    ]) {
      const { state } = parseQuery(query, contextFor(query));

      expect(toCanonicalQuery(defined(state))).toBe(query);
    }
  });

  it('normalises a non-canonical query: order, defaults, unknown parameters', () => {
    const search = `data=${V0_ID}&utm_source=x&target=2025&year=2000&value=1000&series=cpi&view=value&mode=single`;
    const parsed = parseQuery(search, contextFor(search));

    expect(toCanonicalQuery(defined(parsed.state))).toBe(
      `mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`,
    );
  });

  it('is stable for 1000 random single states', () => {
    let seed = 7;
    const random = (): number => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
    for (let i = 0; i < 1000; i += 1) {
      const state: AppState = {
        ...SINGLE,
        value: Math.round((random() - 0.3) * 1e9) / 100,
        year: 1993 + Math.floor(random() * 41),
        target: 1993 + Math.floor(random() * 41),
      };

      expect(roundTrip(state)).toStrictEqual(state);
    }
  });
});

describe('golden file (IKA-47): canonical queries', () => {
  const v0 = contextFor(`data=${V0_ID}`);
  const valid = LEGACY_URLS.filter((c) => c.expectedCanonicalQuery !== null);
  const invalid = LEGACY_URLS.filter((c) => c.expectedCanonicalQuery === null);

  it('has cases of both kinds', () => {
    expect(valid.length).toBeGreaterThan(30);
    expect(invalid.length).toBeGreaterThan(5);
  });

  it.each(valid.map((c) => [c.query, c] as const))(
    'canonical output of %s parses without errors and serialises to itself',
    (_query, c) => {
      const canonical = String(c.expectedCanonicalQuery);
      const parsed = parseQuery(canonical, v0);

      expect(parsed.errors).toStrictEqual([]);
      expect(parsed.unknownParams).toStrictEqual([]);
      expect(parsed.state?.mode).toBe(c.expectedMode);
      expect(toCanonicalQuery(defined(parsed.state))).toBe(canonical);
    },
  );

  // The legacy query of an erroneous single-mode case, with `mode=single` added, is a canonical
  // query with the same bad input; it must report errors and show no result.
  const single = invalid.filter(
    (c) => c.expectedMode === 'single' && !c.query.startsWith('year%5B%5D'),
  );

  it.each(single.map((c) => [c.query, c] as const))(
    'erroneous %s has errors, no state',
    (_q, c) => {
      const parsed = parseQuery(`mode=single&${c.query}`, v0);

      expect(parsed.errors.length).toBeGreaterThan(0);
      expect(parsed.state).toBeUndefined();
    },
  );
});
