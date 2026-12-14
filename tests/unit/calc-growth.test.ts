import { describe, expect, it } from 'vitest';
import { growth } from '../../src/calc/growth';
import { cpi, wage } from '../fixtures/calc';

const A = { year: 2015, amount: 30_000 };
const B = { year: 2025, amount: 46_000 };

describe('growth (UC-04)', () => {
  it('computes the nominal change of AC-04.1', () => {
    const result = growth({ a: A, b: B, target: 2025 }, cpi);

    expect(result.nominalAbs).toBe(16_000);
    expect(result.nominalPct).toBeCloseTo(53.333, 3);
    expect(result.priceChangePct).toBeCloseTo(55.505, 2);
    expect(result).toMatchObject({ hasPercent: true, hasForecast: false });
  });

  it('computes the real change of AC-04.1', () => {
    const result = growth({ a: A, b: B, target: 2025 }, cpi);

    expect(result.aInTargetPrices).toBeCloseTo(46_651.4, 0);
    expect(result.realAbs).toBeCloseTo(-651.4, 0);
    expect(result.realPct).toBeCloseTo(-1.396, 2);
    expect(result.avgAnnualRealPct).toBeCloseTo(-0.1405, 3);
    expect(result.bInTargetPrices).toBe(46_000);
  });

  it('keeps the percentages when the target changes (AC-04.3)', () => {
    const inB = growth({ a: A, b: B, target: 2025 }, cpi);
    const inA = growth({ a: A, b: B, target: 2015 }, cpi);
    const { nominalPct, realPct, avgAnnualRealPct } = inB;

    expect(inA).toMatchObject({ nominalPct, realPct, avgAnnualRealPct, aInTargetPrices: 30_000 });
  });

  it('expresses the amounts in prices of the target', () => {
    const inA = growth({ a: A, b: B, target: 2015 }, cpi);

    // 46 000 / 1.555047
    expect(inA.bInTargetPrices).toBeCloseTo(29_581.1, 0);
    expect(inA.realAbs).toBeCloseTo(-418.9, 0);
  });

  it('gives real = nominal for one year (A2)', () => {
    const result = growth(
      { a: { year: 2025, amount: 100 }, b: { year: 2025, amount: 150 }, target: 2025 },
      cpi,
    );

    expect(result).toMatchObject({
      nominalPct: 50,
      realPct: 50,
      nominalAbs: 50,
      realAbs: 50,
      priceChangePct: 0,
      avgAnnualRealPct: null,
      hasForecast: false,
    });
  });

  it.each([0, -100, 1e-320])('has no percentages for A = %s (A3)', (amount) => {
    const result = growth({ a: { year: 2015, amount }, b: B, target: 2025 }, cpi);

    expect(result).toMatchObject({
      hasPercent: false,
      nominalPct: null,
      realPct: null,
      avgAnnualRealPct: null,
    });
    expect(result.realAbs).toBeCloseTo(46_000 - amount * 1.555047, 0);
  });

  it('has no yearly average when the sign changes', () => {
    const result = growth({ a: A, b: { year: 2025, amount: -100 }, target: 2025 }, cpi);

    expect(result.avgAnnualRealPct).toBeNull();
    expect(result.realPct).toBeLessThan(-100);
  });

  it('computes from the earlier year to the later one (A4)', () => {
    const reversed = growth({ a: B, b: A, target: 2015 }, cpi);

    expect(reversed).toStrictEqual(growth({ a: A, b: B, target: 2015 }, cpi));
    expect(reversed).toMatchObject({ a: A, b: B });
  });

  it('keeps the order of two values of one year', () => {
    const a = { year: 2025, amount: 150 };
    const result = growth({ a, b: { year: 2025, amount: 100 }, target: 2025 }, cpi);

    expect(result).toMatchObject({ a, nominalAbs: -50 });
  });

  it('flags only the amounts when just the target is estimated', () => {
    const result = growth({ a: A, b: B, target: 2027 }, cpi);

    expect(result).toMatchObject({ hasForecast: true });
    expect(result.percentForecastYears).toStrictEqual([]);
    expect(result.forecastYears.map((flagged) => flagged.year)).toStrictEqual([2026, 2027]);
  });

  it('flags the percentages over estimated years', () => {
    const request = { a: { year: 2025, amount: 1000 }, b: { year: 2027, amount: 1100 } };
    const result = growth({ ...request, target: 2027 }, cpi);

    expect(result.percentForecastYears.map((flagged) => flagged.year)).toStrictEqual([2026, 2027]);
    // k = 1.022 · 1.02
    expect(result.priceChangePct).toBeCloseTo(4.244, 3);
    expect(result.realPct).toBeCloseTo(5.522, 2);
  });

  it('uses the levels of another series (AC-07.7)', () => {
    const result = growth(
      { a: { year: 2000, amount: 1000 }, b: { year: 2025, amount: 3000 }, target: 2025 },
      wage,
    );

    expect(result).toMatchObject({ nominalPct: 200, priceChangePct: 300, realPct: -25 });
  });

  it('rejects years outside the series', () => {
    expect(() => growth({ a: A, b: B, target: 1900 }, cpi)).toThrow(RangeError);
  });
});
