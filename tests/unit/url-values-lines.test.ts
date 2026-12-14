import { describe, expect, it } from 'vitest';
import { MAX_ENTRIES, MAX_LENGTH, parseLines, parseValuesParam } from '../../src/url/values';

describe('parseLines', () => {
  it('aC-02.3: three rows copied from Excel', () => {
    const { entries, errors } = parseLines('2000\t1000\r\n2001\t1 200,50\r\n2002\t900');

    expect(errors).toStrictEqual([]);
    expect(entries).toStrictEqual([
      { year: 2000, amount: 1000 },
      { year: 2001, amount: 1200.5 },
      { year: 2002, amount: 900 },
    ]);
  });

  it('accepts semicolons, all line breaks, empty lines and a trailing newline', () => {
    const { entries, errors } = parseLines('1994;10000\n\n1995;5\r1996 ; 7,5 \n');

    expect(errors).toStrictEqual([]);
    expect(entries.map((e) => e.year)).toStrictEqual([1994, 1995, 1996]);
  });

  it('accepts non-breaking spaces in numbers', () => {
    expect(parseLines('2000;1 000 500').entries).toStrictEqual([{ year: 2000, amount: 1_000_500 }]);
  });

  it('aC-02.4: an invalid year is reported, the other rows are kept', () => {
    expect(parseLines('20x0;1000\n2001;5')).toStrictEqual({
      entries: [{ year: 2001, amount: 5 }],
      errors: [{ line: 1, reason: 'bad_year', text: '20x0;1000' }],
    });
  });

  it.each([
    ['2000', 'format'],
    ['2000;1;2', 'format'],
    ['2000\t1\t2', 'format'],
    ['2000;', 'empty'],
    ['2000;x', 'invalid'],
    ['2000;1,000.5', 'ambiguous'],
    ['2000;1e20', 'invalid'],
    ['2000;2000000000000000', 'too_large'],
    ['x2000;5', 'bad_year'],
    ['2000,5;5', 'bad_year'],
    ['1e999;5', 'bad_year'],
    ['-;5', 'bad_year'],
    ['.;5', 'bad_year'],
    [';5', 'bad_year'],
  ])('reports %j as %s with its line number', (line, reason) => {
    const parsed = parseLines(`\n2020;1\n${line}`);

    expect(parsed.errors).toStrictEqual([{ line: 3, reason, text: line }]);
    expect(parsed.entries).toHaveLength(1);
  });

  it('limits the number of rows', () => {
    const rows = Array.from({ length: MAX_ENTRIES + 5 }, () => '2000;1').join('\n');
    const parsed = parseLines(rows);

    expect(parsed.entries).toHaveLength(MAX_ENTRIES);
    expect(parsed.errors).toStrictEqual([
      { line: MAX_ENTRIES + 1, reason: 'too_many', text: '2000;1' },
    ]);
  });

  it('accepts exactly the maximum number of rows', () => {
    const rows = Array.from({ length: MAX_ENTRIES }, () => '2000;1').join('\n');

    expect(parseLines(rows).errors).toStrictEqual([]);
  });

  it('rejects too long text', () => {
    expect(parseLines('2'.repeat(MAX_LENGTH + 1)).errors).toStrictEqual([
      { line: 0, reason: 'too_long', text: '' },
    ]);
  });
});

describe('parseValuesParam', () => {
  it('recognises the legacy format (also URL-decoded %3B and %0A)', () => {
    const raw = decodeURIComponent('1994%3B10000%0A1995%3B10000');

    expect(parseValuesParam(raw)).toStrictEqual({
      format: 'legacy',
      entries: [
        { year: 1994, amount: 10_000 },
        { year: 1995, amount: 10_000 },
      ],
      errors: [],
    });
  });

  it('recognises tabs and a single legacy row', () => {
    expect(parseValuesParam('2000\t5').format).toBe('legacy');
    expect(parseValuesParam('2000;5').format).toBe('legacy');
  });

  it('treats everything else as canonical, empty values as no entries', () => {
    expect(parseValuesParam('2000-2001:5').format).toBe('canonical');
    expect(parseValuesParam('')).toStrictEqual({ format: 'canonical', entries: [], errors: [] });
    expect(parseValuesParam('\n')).toStrictEqual({ format: 'canonical', entries: [], errors: [] });
  });

  it('keeps errors of both formats', () => {
    expect(parseValuesParam('x').errors).toStrictEqual([{ item: 1, reason: 'format', text: 'x' }]);
    expect(parseValuesParam('x;1').errors).toStrictEqual([
      { line: 1, reason: 'bad_year', text: 'x;1' },
    ]);
  });
});

describe('parseLines legacy years (PHP is_numeric + intval)', () => {
  it.each([
    ['2000.0;1000', 2000],
    ['2000.9;1000', 2000],
    ['2000.;1000', 2000],
    ['02000;1000', 2000],
    [' 2000 ;1000', 2000],
    ['2 000;1000', 2000],
    ['+2000;1000', 2000],
    ['2e3;1000', 2000],
    ['2000.5e0;1000', 2000],
    ['-0.5;1000', 0],
    ['99;1000', 99],
    ['20000;1000', 20_000],
    ['-5;1000', -5],
  ])('accepts %j as year %s', (line, year) => {
    expect(parseLines(line)).toStrictEqual({ entries: [{ year, amount: 1000 }], errors: [] });
  });

  it('accepts amounts like PHP: .5, ,5, 5. and 1000,', () => {
    const { entries, errors } = parseLines('2000;,5\r\n2001;.5\r\n2002;5.\r\n2003;1000,');

    expect(errors).toStrictEqual([]);
    expect(entries.map((e) => e.amount)).toStrictEqual([0.5, 0.5, 5, 1000]);
  });
});
