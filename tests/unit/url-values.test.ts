import { describe, expect, it } from 'vitest';
import type { SeriesMeta } from '../../src/calc/validate';
import { mergeEntries } from '../../src/calc/multi';
import {
  MAX_ENTRIES,
  MAX_LENGTH,
  canonicalValues,
  duplicateYears,
  formatAmount,
  parseCanonicalValues,
  parseLines,
  validateEntries,
} from '../../src/url/values';

const canon = (text: string): string => canonicalValues(parseCanonicalValues(text).entries);

describe('canonicalValues (AC-02.5)', () => {
  it.each([
    ['2005:1,2000:1', '2000:1,2005:1'],
    ['2000:1000,2001:1000,2002:1000', '2000-2002:1000'],
    ['2000-2010:1000,2005:500', '2000-2004:1000,2005:1500,2006-2010:1000'],
    ['2000:1,2000:2', '2000:3'],
  ])('%s -> %s', (input, expected) => {
    expect(canon(input)).toBe(expected);
  });

  it('keeps the table of the overlapping example at 11 years', () => {
    const { entries } = parseCanonicalValues('2000-2010:1000,2005:500');

    expect(mergeEntries(entries)).toHaveLength(11);
    expect(duplicateYears(entries)).toStrictEqual([2005]);
  });

  it('keeps zero amounts and joins them', () => {
    expect(canon('2001:0,2000:0,2003:0')).toBe('2000-2001:0,2003:0');
    expect(canon('2000:1,2000:-1')).toBe('2000:0');
  });

  it('does not join years with a gap or different amounts', () => {
    expect(canon('2000:1,2002:1,2003:2')).toBe('2000:1,2002:1,2003:2');
  });

  it('joins a single-year range into one year', () => {
    expect(canon('2000-2000:5')).toBe('2000:5');
  });

  it('uses the number format of 4.5 (dot, no zeros, no noise)', () => {
    expect(canon('2000:1200.50,2001:1 000,2002:-300')).toBe('2000:1200.5,2001:1000,2002:-300');
    expect(canon('2000:0.1,2000:0.2')).toBe('2000:0.3');
    expect(canon('2000:1000.00')).toBe('2000:1000');
  });

  it('is empty for no entries', () => {
    expect(canonicalValues([])).toBe('');
  });

  it('is the same for any input order and splitting of ranges', () => {
    expect(canon('2002:5,2000-2001:5')).toBe(canon('2000:5,2001:5,2002:5'));
  });
});

describe('formatAmount', () => {
  it.each([
    [1000, '1000'],
    [1200.5, '1200.5'],
    [-300, '-300'],
    [0, '0'],
    [0.1 + 0.2, '0.3'],
    [1e-7, '0.0000001'],
    [-1e-7, '-0.0000001'],
    [1e15, '1000000000000000'],
  ])('%s -> %s', (amount, expected) => {
    expect(formatAmount(amount)).toBe(expected);
  });

  it('rejects non-finite numbers', () => {
    expect(() => formatAmount(Number.NaN)).toThrow(RangeError);
    expect(() => formatAmount(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('parseCanonicalValues', () => {
  it('expands ranges without merging', () => {
    expect(parseCanonicalValues('2000-2001:10,2001:5')).toStrictEqual({
      entries: [
        { year: 2000, amount: 10 },
        { year: 2001, amount: 10 },
        { year: 2001, amount: 5 },
      ],
      errors: [],
    });
  });

  it('accepts negative and decimal amounts and spaces around items', () => {
    expect(parseCanonicalValues(' 2000:-300 , 2001:1200.5 ').entries).toStrictEqual([
      { year: 2000, amount: -300 },
      { year: 2001, amount: 1200.5 },
    ]);
  });

  it('treats empty text as no entries', () => {
    expect(parseCanonicalValues('')).toStrictEqual({ entries: [], errors: [] });
    expect(parseCanonicalValues('  ')).toStrictEqual({ entries: [], errors: [] });
  });

  it.each([
    ['2000', 'format'],
    ['2000-2005', 'format'],
    ['20:5', 'bad_year'],
    ['20x0:5', 'bad_year'],
    ['2000:', 'empty'],
    ['2000:abc', 'invalid'],
    ['2000:1.000.5', 'ambiguous'],
    ['2000:1e3', 'invalid'],
    ['2000:2000000000000000', 'too_large'],
    ['2010-2000:5', 'range_order'],
    ['0000-9999:5', 'too_many'],
    ['', 'format'],
  ])('reports %j as %s', (item, reason) => {
    const parsed = parseCanonicalValues(`2020:1,${item}`);

    expect(parsed.errors).toStrictEqual([{ item: 2, reason, text: item }]);
    expect(parsed.entries).toStrictEqual([{ year: 2020, amount: 1 }]);
  });

  it('accepts ranges overlapping each other (summed later)', () => {
    expect(canon('2000-2003:1,2002-2005:1')).toBe('2000-2001:1,2002-2003:2,2004-2005:1');
  });

  it('stops when the expanded size exceeds the limit', () => {
    const parsed = parseCanonicalValues('2000-2999:1,3000-3010:1,4000:1');

    expect(parsed.entries).toHaveLength(1000);
    expect(parsed.errors).toStrictEqual([{ item: 2, reason: 'too_many', text: '3000-3010:1' }]);
  });

  it('accepts exactly the maximum number of years', () => {
    const parsed = parseCanonicalValues('2000-2999:1');

    expect(parsed.entries).toHaveLength(MAX_ENTRIES);
    expect(parsed.errors).toStrictEqual([]);
  });

  it('rejects too long text', () => {
    const parsed = parseCanonicalValues(`2000:${'1'.repeat(MAX_LENGTH)}`);

    expect(parsed).toStrictEqual({
      entries: [],
      errors: [{ item: 0, reason: 'too_long', text: '' }],
    });
  });

  it('works for 100 items (AC-02.6)', () => {
    const text = Array.from({ length: 100 }, (_, i) => `${String(1900 + i)}:${String(i)}`).join(
      ',',
    );

    expect(parseCanonicalValues(text).entries).toHaveLength(100);
    expect(canon(text)).toBe(text);
  });
});

describe('duplicateYears', () => {
  it('lists each repeated year once, ascending', () => {
    const entries = [2005, 2000, 2005, 2000, 2005, 2010].map((year) => ({ year, amount: 1 }));

    expect(duplicateYears(entries)).toStrictEqual([2000, 2005]);
    expect(duplicateYears([])).toStrictEqual([]);
  });
});

describe('validateEntries', () => {
  const meta: SeriesMeta = { id: 'cpi', firstYear: 1993, lastFinalYear: 2025, maxYear: 2033 };

  it('accepts years in range', () => {
    expect(validateEntries([{ year: 1993, amount: 1 }], 2033, meta)).toStrictEqual([]);
  });

  it('leaves the range of legacy years to validation', () => {
    const { entries } = parseLines('99;1\n20000;1');

    expect(validateEntries(entries, 2000, meta).map((e) => e.code)).toStrictEqual([
      'YEAR_OUT_OF_RANGE',
      'YEAR_OUT_OF_RANGE',
    ]);
  });

  it('reports each out-of-range year once and the target', () => {
    const entries = [1990, 1990, 2040, 2000].map((year) => ({ year, amount: 1 }));
    const errors = validateEntries(entries, 2999, meta);

    expect(errors.map((e) => [e.code, e.field])).toStrictEqual([
      ['YEAR_OUT_OF_RANGE', 'values'],
      ['YEAR_OUT_OF_RANGE', 'values'],
      ['YEAR_OUT_OF_RANGE', 'target'],
    ]);
  });
});
