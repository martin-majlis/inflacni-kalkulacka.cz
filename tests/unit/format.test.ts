import { describe, expect, it } from 'vitest';
import { fmtCoef, fmtKc, fmtKcDecimal, fmtPercent, fmtShort } from '../../src/format/number';
import { parseAmount } from '../../src/format/parse';
import { plural } from '../../src/format/plural';

const NB = ' ';
const MINUS = '−';

describe('fmtKc', () => {
  it.each([
    [2145, `2${NB}145${NB}Kč`],
    [1_234_567, `1${NB}234${NB}567${NB}Kč`],
    [45_678_901_234, `45${NB}678${NB}901${NB}234${NB}Kč`],
    [0, `0${NB}Kč`],
    [999, `999${NB}Kč`],
    [1000, `1${NB}000${NB}Kč`],
    [-3500, `${MINUS}3${NB}500${NB}Kč`],
    [2144.5, `2${NB}145${NB}Kč`],
    [2144.49, `2${NB}144${NB}Kč`],
    [0.5, `1${NB}Kč`],
    [-0.5, `${MINUS}1${NB}Kč`],
    [-1.5, `${MINUS}2${NB}Kč`],
    [-0.4, `0${NB}Kč`],
    [-0, `0${NB}Kč`],
    [1e21, `1${NB}000${NB}000${NB}000${NB}000${NB}000${NB}000${NB}000${NB}Kč`],
  ])('formats %s', (input, expected) => {
    expect(fmtKc(input)).toBe(expected);
  });

  it('rejects non-finite numbers', () => {
    expect(() => fmtKc(Number.NaN)).toThrow(RangeError);
    expect(() => fmtKc(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});

describe('fmtKcDecimal', () => {
  it('uses two decimals by default', () => {
    expect(fmtKcDecimal(12_345.67)).toBe(`12${NB}345,67${NB}Kč`);
    expect(fmtKcDecimal(5)).toBe(`5,00${NB}Kč`);
    expect(fmtKcDecimal(-0.005)).toBe(`${MINUS}0,01${NB}Kč`);
    expect(fmtKcDecimal(1.005)).toBe(`1,01${NB}Kč`);
    expect(fmtKcDecimal(-0.001)).toBe(`0,00${NB}Kč`);
  });

  it('supports custom decimals', () => {
    expect(fmtKcDecimal(1.23456, 3)).toBe(`1,235${NB}Kč`);
    expect(fmtKcDecimal(1234.5, 0)).toBe(`1${NB}235${NB}Kč`);
  });
});

describe('fmtPercent', () => {
  it.each([
    [-3.2, `${MINUS}3,2${NB}%`],
    [15.1, `15,1${NB}%`],
    [2.6, `2,6${NB}%`],
    [0, `0,0${NB}%`],
    [15.05, `15,1${NB}%`],
    [-0.04, `0,0${NB}%`],
    [1234.56, `1${NB}234,6${NB}%`],
  ])('formats %s', (input, expected) => {
    expect(fmtPercent(input)).toBe(expected);
  });
});

describe('fmtCoef', () => {
  it.each([
    [2.145, '2,145×'],
    [1, '1,000×'],
    [0.5, '0,500×'],
    [-1.2345, `${MINUS}1,235×`],
    [1234.5678, `1${NB}234,568×`],
  ])('formats %s', (input, expected) => {
    expect(fmtCoef(input)).toBe(expected);
  });
});

describe('fmtShort', () => {
  it.each([
    [1_230_000, `1,23${NB}mil.${NB}Kč`],
    [1_000_000, `1${NB}mil.${NB}Kč`],
    [12_340_000, `12,3${NB}mil.${NB}Kč`],
    [123_400_000, `123${NB}mil.${NB}Kč`],
    [999_499_999, `999${NB}mil.${NB}Kč`],
    [999_500_000, `1${NB}mld.${NB}Kč`],
    [45_678_901_234, `45,7${NB}mld.${NB}Kč`],
    [1_234_000_000, `1,23${NB}mld.${NB}Kč`],
    [123_456_000_000, `123${NB}mld.${NB}Kč`],
    [1_234_567_000_000, `1${NB}235${NB}mld.${NB}Kč`],
    [-1_230_000, `${MINUS}1,23${NB}mil.${NB}Kč`],
    [999_999.6, `1${NB}mil.${NB}Kč`],
    [999_999.4, `999${NB}999${NB}Kč`],
    [2145, `2${NB}145${NB}Kč`],
    [0, `0${NB}Kč`],
  ])('formats %s', (input, expected) => {
    expect(fmtShort(input)).toBe(expected);
  });

  it('rejects non-finite numbers', () => {
    expect(() => fmtShort(Number.NaN)).toThrow(RangeError);
  });
});

describe('parseAmount', () => {
  it.each([
    ['1000', 1000],
    ['1 000', 1000],
    ['1 000', 1000],
    ['1 000', 1000],
    ['1 000 000', 1_000_000],
    ['1000,50', 1000.5],
    ['1000.50', 1000.5],
    ['12 345,67', 12_345.67],
    ['12345.67', 12_345.67],
    ['12 345,67', 12_345.67],
    ['  42  ', 42],
    ['0', 0],
    ['0,5', 0.5],
    ['-5', -5],
    [`${MINUS}5,5`, -5.5],
    ['+7', 7],
    ['-0', 0],
    ['-0,0', 0],
    ['1000000000000000', 1e15],
    ['1,000', 1],
    ['.5', 0.5],
    [',5', 0.5],
    ['5.', 5],
    ['1000,', 1000],
    ['-.5', -0.5],
  ])('accepts %j', (input, value) => {
    expect(parseAmount(input)).toStrictEqual({ ok: true, value });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['abc', 'invalid'],
    ['NaN', 'invalid'],
    ['Infinity', 'invalid'],
    ['1e5', 'invalid'],
    ['12 Kč', 'invalid'],
    ['.', 'invalid'],
    [',', 'invalid'],
    ['-', 'invalid'],
    ['.5.', 'ambiguous'],
    ['--5', 'invalid'],
    ['1,000.50', 'ambiguous'],
    ['1.000,50', 'ambiguous'],
    ['1,000,000', 'ambiguous'],
    ['1.000.000', 'ambiguous'],
    ['1000000000000001', 'too_large'],
    ['-1000000000000001', 'too_large'],
    ['99999999999999999999', 'too_large'],
  ])('rejects %j with %s', (input, code) => {
    expect(parseAmount(input)).toStrictEqual({ ok: false, code });
  });
});

describe('plural', () => {
  const forms = ['rok', 'roky', 'let'] as const;

  it.each([
    [0, 'let'],
    [1, 'rok'],
    [2, 'roky'],
    [3, 'roky'],
    [4, 'roky'],
    [5, 'let'],
    [11, 'let'],
    [12, 'let'],
    [21, 'let'],
    [22, 'let'],
    [25, 'let'],
    [100, 'let'],
    [101, 'let'],
    [1_000_000, 'let'],
  ])('picks the form for %i', (n, expected) => {
    expect(plural(n, forms)).toBe(expected);
  });

  it('treats negative numbers by their absolute value', () => {
    expect(plural(-1, forms)).toBe('rok');
    expect(plural(-2, forms)).toBe('roky');
    expect(plural(-5, forms)).toBe('let');
  });

  it('uses the last form for fractions', () => {
    expect(plural(1.5, forms)).toBe('let');
    expect(plural(2.5, forms)).toBe('let');
  });
});
