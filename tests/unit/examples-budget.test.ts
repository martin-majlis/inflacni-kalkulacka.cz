/**
 * The budget examples (IKA-128): the figures shown on the page are the ones of
 * docs/budget-examples-research.md (chapter 4), copied by hand and checked against the code of
 * the calculator. A mismatch means the data or the research changed.
 */
import { describe, expect, it } from 'vitest';
import type { ExampleLink } from '../../src/examples';
import { linkQuery } from '../../src/examples/link';
import { growthView } from '../../src/ui/growth-model';
import { multiView } from '../../src/ui/multi-model';
import { ALL, linkNamed, modelOf } from './examples-helpers';

/** Link, nominal change %, real change %, the first amount in the prices of 2025 (bn Kč). */
const GROWTH = [
  { name: 'obrana/od-2014', nominal: 279.7, real: 143.9, converted: 63.93 },
  { name: 'obrana/od-2010', nominal: 206.7, real: 83.9, converted: 84.81 },
  { name: 'vysoke-skoly/cpi-2010-2025', nominal: 97.3, real: 18.3, converted: 53.88 },
  { name: 'vysoke-skoly/wage-2010-2025', nominal: 97.3, real: -3.3, converted: 65.87 },
  { name: 'vysoke-skoly/cpi-2017-2025', nominal: 88.6, real: 25.4, converted: 50.82 },
  { name: 'zdravotnictvi/cpi', nominal: 135, real: 44.4, converted: 516.6 },
  { name: 'zdravotnictvi/wage', nominal: 135, real: 22.9, converted: 631.58 },
];

/** The research states only the real change for these (end year 2024). */
const REAL_ONLY = [
  { name: 'vysoke-skoly/cpi-2010-2024', real: 2.7 },
  { name: 'vysoke-skoly/wage-2010-2024', real: -12.6 },
];

/** Nominal sum, sum in the prices of 2025 (bn Kč) and the difference in %. */
const SUMS = [
  { name: 'obrana/po-letech', nominal: 1161.7, real: 1512.6, diff: 30.2 },
  { name: 'vysoke-skoly/po-letech', nominal: 666, real: 907.4, diff: 36.2 },
  { name: 'zdravotnictvi/po-letech', nominal: 6664.5, real: 9132.6, diff: 37 },
];

/** The links hold whole crowns, the research billions of crowns. */
const BILLION = 1e9;

const billions = (crowns: number | undefined): number => (crowns ?? Number.NaN) / BILLION;

function budgetLinks(): (readonly [string, Exclude<ExampleLink, { readonly mode: 'rent' }>])[] {
  return ALL.filter(([name]) => /^(?:obrana|vysoke-skoly|zdravotnictvi)\//u.test(name)).flatMap(
    ([name, , link]) => ('values' in link ? [[name, link] as const] : []),
  );
}

const queryOf = (name: string): string => linkQuery(...linkNamed(name));

describe('budget examples: figures of the research', () => {
  it.each(GROWTH)('$name: nominal and real change', async ({ name, nominal, real, converted }) => {
    const view = growthView(await modelOf(queryOf(name)));

    expect([
      view?.result.nominalPct,
      view?.result.realPct,
      billions(view?.result.aInTargetPrices),
    ]).toStrictEqual([
      expect.closeTo(nominal, 1),
      expect.closeTo(real, 1),
      expect.closeTo(converted, 2),
    ]);
  });

  it.each(REAL_ONLY)('$name: real change', async ({ name, real }) => {
    const view = growthView(await modelOf(queryOf(name)));

    expect(view?.result.realPct).toBeCloseTo(real, 1);
  });

  it.each(SUMS)('$name: the sums by years', async ({ name, nominal, real, diff }) => {
    const view = multiView(await modelOf(queryOf(name)));

    expect([
      billions(view?.result.nominalSum),
      billions(view?.result.realSum),
      view?.result.diffPct,
    ]).toStrictEqual([
      expect.closeTo(nominal, 1),
      expect.closeTo(real, 1),
      expect.closeTo(diff, 1),
    ]);
  });
});

describe('budget examples: links with many values', () => {
  it('writes every year of the table into the link', () => {
    const query = queryOf('obrana/po-letech');

    expect(query).toContain('mode=multi&values=2010:50840000000,2011:45710000000,');
    expect(query).toContain(',2025:155950000000&target=2025');
  });
});

describe('budget examples: the amounts are whole crowns', () => {
  it.each(budgetLinks())('%s: every amount is a whole multiple of 10 million Kč', (_n, link) => {
    for (const { amount } of link.values) {
      expect(amount % 1e7).toBe(0);
      expect(amount).toBeGreaterThan(1e9);
    }
  });
});

describe('budget examples: the unit is unmistakable', () => {
  it.each(budgetLinks())(
    '%s: the title names the unit and the description starts with it',
    (_name, link) => {
      expect(link.title).toContain('(mld. Kč)');
      expect(link.desc).toMatch(/^Zdroj uvádí mld\. Kč, odkaz má celé koruny\. /u);
    },
  );
});
