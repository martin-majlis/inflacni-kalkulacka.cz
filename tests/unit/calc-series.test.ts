import { describe, expect, it } from 'vitest';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile } from '../../src/data/types';
import { cpi, cpiFile, wage, wageFile } from '../fixtures/calc';

describe('buildSeries', () => {
  it('exposes the bounds and metadata of the V0 cpi series', () => {
    expect([cpi.id, cpi.kind, cpi.firstYear, cpi.lastFinalYear, cpi.maxYear]).toStrictEqual([
      'cpi',
      'rate',
      1993,
      2025,
      2033,
    ]);
  });

  it('builds a rate series with level(first_year) = 100 and chained growth', () => {
    expect(cpi.level(1993)).toBe(100);
    expect(cpi.level(1994)).toBeCloseTo(110, 9);
    expect(cpi.level(1995)).toBeCloseTo(110 * 1.091, 9);
  });

  it('does not offer years above max_year, even though the data contain 2034', () => {
    expect(cpiFile.values['2034']).toBeDefined();
    expect([cpi.hasYear(2033)]).toStrictEqual([true]);
    expect([cpi.hasYear(2034)]).toStrictEqual([false]);
    expect(() => cpi.level(2034)).toThrow(RangeError);
  });

  it('rejects out-of-range, fractional and NaN years', () => {
    expect([cpi.hasYear(1992)]).toStrictEqual([false]);
    expect([cpi.hasYear(2000.5)]).toStrictEqual([false]);
    expect([cpi.hasYear(Number.NaN)]).toStrictEqual([false]);
    expect(() => cpi.level(1992)).toThrow(RangeError);
    expect(() => cpi.status(1992)).toThrow(RangeError);
  });

  it('throws RangeError from changePct outside the range', () => {
    expect(() => cpi.changePct(1992)).toThrow(RangeError);
  });

  it('flags years: final by default, forecast for 2026, assumption for 2027+', () => {
    expect(cpi.status(2025)).toBe('final');
    expect(cpi.status(1993)).toBe('final');
    expect(cpi.status(2026)).toBe('forecast');
    expect(cpi.status(2027)).toBe('assumption');
    expect(cpi.status(2033)).toBe('assumption');
  });

  it('changePct returns the given rate for rate series and null for the base year', () => {
    expect(cpi.changePct(1993)).toBeNull();
    expect(cpi.changePct(2000)).toBe(3.9);
    expect(cpi.changePct(2022)).toBe(15.1);
  });

  it('uses values directly for kind level and derives the change from the ratio', () => {
    expect(wage.kind).toBe('level');
    expect(wage.level(2000)).toBe(10_000);
    expect(wage.level(2025)).toBe(40_000);
    expect(wage.changePct(2000)).toBeNull();
    expect(wage.changePct(2001)).toBeCloseTo(12, 9);
  });

  it('throws when a year within the range has no value', () => {
    const { '2002': _removed, ...values } = wageFile.values;
    const broken: SeriesFile = { ...wageFile, values };

    expect(() => buildSeries(broken)).toThrow(/2002/u);
  });

  it('throws on a non-positive level of a level series', () => {
    const bad: SeriesFile = { ...wageFile, values: { ...wageFile.values, '2010': { v: 0 } } };

    expect(() => buildSeries(bad)).toThrow(/2010/u);
  });
});
