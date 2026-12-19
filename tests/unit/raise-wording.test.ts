/** Wording of "Stačilo zvýšení?" (IKA-97) for every pair of directions of the two changes. */
import { describe, expect, it } from 'vitest';
import { growth } from '../../src/calc/growth';
import { raise } from '../../src/calc/raise';
import type { RaiseResult } from '../../src/calc/raise';
import { raiseTexts } from '../../src/texts/raise';
import { cpi, wage } from '../fixtures/calc';
import { defined } from './url-helpers';

const plain = (text: string | null | undefined): string => (text ?? '').replaceAll('\u00A0', ' ');

/** The own value 100 → `own` over 2015–2025, the wage moving to `to` % of its start. */
function sentence(own: number, to: number): string | null {
  const entries = { a: { year: 2015, amount: 100 }, b: { year: 2025, amount: own }, target: 2025 };
  const result = growth(entries, cpi);
  const from = wage.level(2015);
  const base = defined(raise(result, cpi, wage) ?? undefined);
  const moved: RaiseResult = { ...base, wage: { from, to: (from * to) / 100, pct: to - 100 } };
  return raiseTexts(result, moved, { estimate: false, wageName: 'Průměrná mzda' }).compareLine;
}

const WAGE = { up: 105, down: 95, flat: 100, bigUp: 110, bigDown: 90 } as const;

describe('comparison sentence', () => {
  it.each([
    [105, WAGE.up, 'Vaše hodnota rostla stejně rychle jako průměrná mzda.'],
    [105, WAGE.bigUp, 'Vaše hodnota rostla pomaleji než průměrná mzda.'],
    [110, WAGE.up, 'Vaše hodnota rostla rychleji než průměrná mzda.'],
    [105, WAGE.down, 'Vaše hodnota vzrostla, zatímco průměrná mzda klesla.'],
    [105, WAGE.flat, 'Vaše hodnota vzrostla, zatímco průměrná mzda se prakticky nezměnila.'],
    [95, WAGE.up, 'Vaše hodnota klesla, zatímco průměrná mzda vzrostla.'],
    [95, WAGE.down, 'Vaše hodnota klesla stejně jako průměrná mzda.'],
    [95, WAGE.bigDown, 'Vaše hodnota klesla méně než průměrná mzda.'],
    [90, WAGE.down, 'Vaše hodnota klesla více než průměrná mzda.'],
    [95, WAGE.flat, 'Vaše hodnota klesla, zatímco průměrná mzda se prakticky nezměnila.'],
    [100, WAGE.up, 'Vaše hodnota se prakticky nezměnila, zatímco průměrná mzda vzrostla.'],
    [100, WAGE.down, 'Vaše hodnota se prakticky nezměnila, zatímco průměrná mzda klesla.'],
    [100, WAGE.flat, 'Vaše hodnota i průměrná mzda se prakticky nezměnily.'],
  ])('own %s, wage %s', (own, to, expected) => {
    expect(sentence(own, to)).toBe(expected);
  });
});

describe('needed amount when prices fell', () => {
  it('says "méně" for a coefficient below one', () => {
    const entries = { a: { year: 2015, amount: 100 }, b: { year: 2025, amount: 90 }, target: 2025 };
    const raised: RaiseResult = { neededAmount: 98, neededExtraPct: -2, shortfall: 8, wage: null };
    const { neededLine } = raiseTexts(growth(entries, cpi), raised, {
      estimate: false,
      wageName: '',
    });

    expect(plain(neededLine)).toContain('potřeba 98 Kč, tedy o 2,0 % méně');
  });
});
