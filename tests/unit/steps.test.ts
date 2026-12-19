/** IKA-96: the chain of the section "Jak jsme to spočítali" gives the same numbers as the result. */
// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { convertSingle } from '../../src/calc/convert';
import { growth } from '../../src/calc/growth';
import { convertMulti } from '../../src/calc/multi';
import { conversionSteps } from '../../src/calc/steps';
import { fmtCoef, fmtKc, fmtPercent } from '../../src/format/number';
import { createSteps, growthSteps, multiSteps, singleSteps } from '../../src/ui/steps';
import type { StepsView } from '../../src/ui/steps';
import { defined } from './url-helpers';
import { cpi, cpiFile, wage, wageFile } from '../fixtures/calc';

const plain = (text: string | undefined): string => (text ?? '').replaceAll(' ', ' ');
const number = (text: string | undefined): number =>
  Number(plain(text).replaceAll(' ', '').replace(',', '.').replace('−', '-').replace('×', ''));

function tableOf(view: StepsView) {
  const table = view.blocks[0]?.table;
  if (table === null || table === undefined) {
    throw new Error('no table');
  }
  return table;
}

const rowOf = (view: StepsView, year: number) =>
  tableOf(view).rows.find((row) => row.cells[0] === String(year));
/** The cell of the `column` of the row of `year`. */
const cellOf = (view: StepsView, year: number, column: number): string =>
  plain(rowOf(view, year)?.cells[column]);
const linesOf = (view: StepsView, block = 0): string => plain(view.blocks[block]?.lines.join('\n'));
const notesOf = (view: StepsView): string => view.notes.join(' ');

const SINGLE = { amount: 1000, from: 2000, to: 2025 };
const firstOf = (root: HTMLElement, selector: string): HTMLElement =>
  defined(root.querySelector<HTMLElement>(selector) ?? undefined);
const open = (element: HTMLElement): void => {
  element.setAttribute('open', '');
  element.dispatchEvent(new Event('toggle'));
};

describe('conversionSteps', () => {
  it.each([
    [2000, 2025],
    [2025, 2000],
    [2010, 2010],
    [2020, 2033],
    [2033, 1993],
    [1993, 1994],
  ])('chain of cpi %d -> %d multiplies to k', (from, to) => {
    const steps = conversionSteps(cpi, from, to);

    expect(steps.product).toBeCloseTo(steps.k, 12);
    expect(steps.k).toBe(convertSingle(cpi, { amount: 1, from, to }).k);
    expect(steps.years).toHaveLength(Math.abs(to - from));
  });

  it('works for a level series: the chain telescopes to the ratio', () => {
    const steps = conversionSteps(wage, 2000, 2025);

    expect(steps.k).toBe(4);
    expect(steps.product).toBeCloseTo(4, 12);
    expect([steps.fromLevel, steps.toLevel]).toStrictEqual([10_000, 40_000]);
  });
});

describe('singleSteps', () => {
  const view = singleSteps(cpiFile, SINGLE);
  const { k, result } = convertSingle(cpi, SINGLE);

  it('ac-96.1: lists every year of the chain', () => {
    expect(tableOf(view).rows.map((row) => row.cells[0])).toStrictEqual(
      Array.from({ length: 25 }, (_, index) => String(2001 + index)),
    );
  });

  it('ac-96.1: the product of the shown factors is the coefficient of the result', () => {
    const factors = tableOf(view).rows.map((row) => number(row.cells[2]));
    const product = factors.reduce((total, factor) => total * factor, 1);

    expect(product).toBeCloseTo(k, 9);
    expect(tableOf(view).foot?.at(-1)).toBe(fmtCoef(k));
  });

  it('shows the coefficient and the amount of the result', () => {
    expect(view.blocks[0]?.lines.join('\n')).toContain(fmtCoef(k));
    expect(view.blocks[0]?.lines.join('\n')).toContain(fmtKc(result));
    expect(number(cellOf(view, 2025, 3))).toBeCloseTo(k, 3);
  });

  it('shows the rate and the factor of a year as the data have them', () => {
    const first = singleSteps(cpiFile, { amount: 1, from: 2000, to: 2001 });

    expect(tableOf(first).rows[0]?.cells.map((cell) => plain(cell))).toStrictEqual([
      '2001',
      '+4,7 %',
      '1,047',
      '1,047×',
    ]);
  });

  it('ac-96.2: marks forecast and assumption years', () => {
    const forecast = singleSteps(cpiFile, { amount: 1000, from: 2024, to: 2033 });

    expect(rowOf(forecast, 2025)?.tag).toBe('');
    expect(rowOf(forecast, 2026)?.tag).toBe('prognóza');
    expect(tableOf(forecast).rows.map((row) => row.tag)).toContain('odhad');
    expect(notesOf(forecast)).toContain('nejsou oficiální data');
  });

  it('has no forecast note for official years', () => {
    expect(notesOf(view)).not.toContain('nejsou oficiální data');
  });

  it('going back divides by the chain', () => {
    const back = singleSteps(cpiFile, { amount: 1000, from: 2025, to: 2000 });
    const inverse = convertSingle(cpi, { amount: 1000, from: 2025, to: 2000 }).k;

    expect(linesOf(back)).toContain(`1 / ${plain(fmtCoef(1 / inverse))}`);
    expect(linesOf(back)).toContain(plain(fmtCoef(inverse)));
  });

  it('says that the same year changes nothing', () => {
    const same = singleSteps(cpiFile, { amount: 1000, from: 2010, to: 2010 });

    expect(same.blocks[0]?.table).toBeNull();
    expect(linesOf(same)).toContain('1,000×');
  });

  it('rounds only at the end and shows the unrounded value', () => {
    const rounding = singleSteps(wageFile, { amount: 0.125, from: 2000, to: 2025 });

    expect(linesOf(rounding)).toContain('0 Kč × 4,000 = 0,50 Kč, po zaokrouhlení 1 Kč.');
  });

  it('does not say "rounded" for a whole number of crowns', () => {
    const whole = singleSteps(wageFile, { amount: 1000, from: 2000, to: 2025 });

    expect(linesOf(whole)).toContain('1 000 Kč × 4,000 = 4 000,00 Kč.');
  });
});

describe('singleSteps of a level series', () => {
  const view = singleSteps(wageFile, SINGLE);

  it('shows the values of every year with the two selected years named', () => {
    expect(tableOf(view).rows).toHaveLength(26);
    expect(rowOf(view, 2000)?.role).toBe('výchozí rok');
    expect(rowOf(view, 2025)?.role).toBe('cílový rok');
    expect(tableOf(view).foot).toBeNull();
  });

  it('shows the ratio of the two values', () => {
    expect(linesOf(view)).toContain('k(2000 → 2025) = 40 000 / 10 000 = 4,000×');
  });
});

describe('multiSteps', () => {
  const entries = [
    { year: 2000, amount: 1000 },
    { year: 2020, amount: 2500.5 },
  ];
  const result = convertMulti(entries, 2025, cpi);
  const view = multiSteps(cpiFile, result, 2025);

  it('has an item per year with the numbers of the table', () => {
    expect(view.items).toHaveLength(2);
    expect(view.items.map((item) => item.summary)).toStrictEqual(
      result.rows.map(
        (row) =>
          `${row.year}: ${fmtKc(row.nominal)} × ${fmtCoef(row.k).replace('×', '')} = ${fmtKc(row.real)}`,
      ),
    );
  });

  it('builds the chain of an item on demand, equal to the coefficient of the year', () => {
    const table = view.items[0]?.block().table;

    expect(table?.foot?.at(-1)).toBe(fmtCoef(conversionSteps(cpi, 2000, 2025).chain));
    expect(table?.rows).toHaveLength(25);
  });

  it('states the unrounded sum', () => {
    expect(view.notes[0]).toContain(fmtKc(result.realSum));
  });

  it('labels an item that depends on a forecast', () => {
    const later = multiSteps(cpiFile, convertMulti([{ year: 2030, amount: 1 }], 2020, cpi), 2020);

    expect(later.items[0]?.tag).not.toBe('');
    expect(view.items[0]?.tag).toBe('');
  });
});

describe('growthSteps', () => {
  const request = {
    a: { year: 2015, amount: 30_000 },
    b: { year: 2025, amount: 46_000 },
    target: 2025,
  };
  const result = growth(request, cpi);
  const view = growthSteps(cpiFile, result, 2025);
  const real = plain(fmtPercent(Number(result.realPct)));
  const nominal = plain(fmtPercent(Number(result.nominalPct)));

  it('shows the formulas with the numbers of the result', () => {
    expect(linesOf(view, 1)).toContain(`= ${real}`);
    expect(linesOf(view, 1)).toContain(`= ${nominal}`);
  });

  it('shows the amounts in the prices of the target year', () => {
    expect(linesOf(view, 1)).toContain(plain(fmtKc(result.aInTargetPrices)));
    expect(view.blocks[0]?.table?.rows).toHaveLength(10);
  });

  it('says why there is no percentage for a zero amount', () => {
    const zero = growth({ ...request, a: { year: 2015, amount: 0 } }, cpi);

    expect(growthSteps(cpiFile, zero, 2025).blocks[1]?.lines[0]).toContain('není kladná');
  });
});

describe('createSteps', () => {
  const view = singleSteps(cpiFile, SINGLE);

  it('is hidden until there is a result and closed when there is', () => {
    const panel = createSteps();

    expect(panel.element).toHaveProperty('hidden', true);

    panel.show(view);

    expect(panel.element).toHaveProperty('hidden', false);
    expect(panel.element).toHaveProperty('open', false);
    expect(panel.element.querySelector('summary')?.textContent).toBe('Jak jsme to spočítali');
  });

  it('builds its content when opened and follows later results', () => {
    const panel = createSteps();
    panel.show(view);

    expect(panel.element.querySelector('table')).toBeNull();

    open(panel.element);

    expect(panel.element.querySelectorAll('tbody tr')).toHaveLength(25);
    expect(panel.element.querySelector('a')?.getAttribute('href')).toBe('/metodika/');

    panel.show(singleSteps(cpiFile, { amount: 1, from: 2000, to: 2002 }));

    expect(panel.element.querySelectorAll('tbody tr')).toHaveLength(2);
  });

  it('builds the chain of a row of the multi scenario only when the row is opened', () => {
    const panel = createSteps();
    panel.show(multiSteps(cpiFile, convertMulti([{ year: 2000, amount: 1 }], 2025, cpi), 2025));
    open(panel.element);
    const item = firstOf(panel.element, '.steps__item');

    expect(item.querySelector('table')).toBeNull();

    open(item);

    expect(item.querySelectorAll('tbody tr')).toHaveLength(25);
  });

  it('is opened for printing and closed again afterwards', () => {
    const panel = createSteps();
    panel.show(view);
    document.body.append(panel.element);
    window.dispatchEvent(new Event('beforeprint'));

    expect(panel.element).toHaveProperty('open', true);
    expect(panel.element.querySelectorAll('tbody tr')).toHaveLength(25);

    window.dispatchEvent(new Event('afterprint'));

    expect(panel.element).toHaveProperty('open', false);
  });
});
