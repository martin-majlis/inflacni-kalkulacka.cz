import { describe, expect, it } from 'vitest';
import { growth } from '../../src/calc/growth';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile } from '../../src/data/types';
import { growthTexts } from '../../src/texts/growth';
import type { GrowthTexts } from '../../src/texts/growth';
import { cpiFile, wageFile } from '../fixtures/calc';

const spaced = (text: string): string => text.replaceAll(' ', ' ');

const wage: SeriesFile = { ...wageFile, short_name: 'průměrné mzdy', terms: 'level_growth' };

const fallingWage: SeriesFile = {
  ...wage,
  values: Object.fromEntries(
    Array.from({ length: 26 }, (_, i): [string, { v: number }] => [
      String(2000 + i),
      { v: 40_000 - i * 1200 },
    ]),
  ),
};

type Value = readonly [year: number, amount: number];

interface Options {
  readonly target?: number;
  readonly file?: SeriesFile;
}

/** `pair` is A and B as `[year, amount]`; the target is the year of B unless given. */
function texts(pair: readonly [Value, Value], options: Options = {}): GrowthTexts {
  const [[yearA, amountA], [yearB, amountB]] = pair;
  const { target, file } = { target: yearB, file: cpiFile, ...options };
  const request = {
    a: { year: yearA, amount: amountA },
    b: { year: yearB, amount: amountB },
    target,
  };
  return growthTexts(growth(request, buildSeries(file)), target, file);
}

const sentence = (...input: Parameters<typeof texts>): string => spaced(texts(...input).sentence);

describe('growth texts (UC-04)', () => {
  const main: readonly [Value, Value] = [
    [2015, 30_000],
    [2025, 46_000],
  ];

  it('writes the headline and the sentence of the main scenario', () => {
    const result = texts(main);

    expect(spaced(result.headline)).toBe('−1,4 %');
    expect(spaced(result.sentence)).toBe(
      'Hodnota vzrostla nominálně o 53,3 %, ale po započtení inflace (ceny +55,5 %) reálně klesla o 1,4 %.',
    );
    expect(result.forecastNote).toBeNull();
    expect(result.explanation).toContain('Reálná změna');
  });

  it('writes the lines of the main scenario', () => {
    const result = texts(main);

    expect(spaced(result.nominalLine)).toBe('Nominální změna: +16 000 Kč (+53,3 %).');
    expect(spaced(result.realLine)).toBe(
      'V cenách roku 2025: 30 000 Kč z roku 2015 = 46 651 Kč. Reálná změna: −651 Kč (−1,4 %).',
    );
    expect(spaced(String(result.averageLine))).toBe('Průměrná roční reálná změna: −0,1 %.');
  });

  it('shows both amounts for another target', () => {
    const result = texts(
      [
        [2015, 30_000],
        [2025, 46_000],
      ],
      { target: 2015 },
    );

    expect(spaced(result.realLine)).toBe(
      'V cenách roku 2015: 30 000 Kč z roku 2015 = 30 000 Kč, 46 000 Kč z roku 2025 = 29 581 Kč. Reálná změna: −419 Kč (−1,4 %).',
    );
  });

  it.each<[Value, Value, string]>([
    [
      [2015, 30_000],
      [2025, 60_000],
      'Hodnota vzrostla nominálně o 100,0 %, a i po započtení inflace (ceny +55,5 %) reálně vzrostla o 28,6 %.',
    ],
    [
      [2015, 30_000],
      [2025, 20_000],
      'Hodnota klesla nominálně o 33,3 %, a po započtení inflace (ceny +55,5 %) reálně klesla o 57,1 %.',
    ],
    [
      [2025, 46_000],
      [2015, 30_000],
      'Hodnota vzrostla nominálně o 53,3 %, ale po započtení inflace (ceny +55,5 %) reálně klesla o 1,4 %.',
    ],
    [
      [2015, 30_000],
      [2025, 30_000],
      'Hodnota se nominálně nezměnila, ale po započtení inflace (ceny +55,5 %) reálně klesla o 35,7 %.',
    ],
    [
      [2015, 30_000],
      [2025, 46_651],
      'Hodnota vzrostla nominálně o 55,5 %, ale po započtení inflace (ceny +55,5 %) se reálně prakticky nezměnila.',
    ],
  ])('matches the signs for %j → %j (AC-04.2)', (a, b, expected) => {
    expect(sentence([a, b])).toBe(expected);
  });

  it.each<[number, string]>([
    [150, 'hodnota reálně i nominálně vzrostla o 50,0 %.'],
    [50, 'hodnota reálně i nominálně klesla o 50,0 %.'],
    [100, 'hodnota se reálně i nominálně nezměnila.'],
  ])('compares one year directly (A2), B = %d', (amount, end) => {
    const result = texts([
      [2025, 100],
      [2025, amount],
    ]);

    expect(spaced(result.sentence)).toBe(
      `Obě částky jsou z roku 2025, proto se porovnávají přímo: ${end}`,
    );
    expect(result.averageLine).toBeNull();
  });

  it('gives crowns when A is zero (A3)', () => {
    const result = texts([
      [2015, 0],
      [2025, 46_000],
    ]);

    expect(spaced(result.headline)).toBe('+46 000 Kč');
    expect(spaced(result.sentence)).toBe(
      'Hodnota nominálně vzrostla o 46 000 Kč; po započtení inflace (ceny +55,5 %) reálně vzrostla o 46 000 Kč v cenách roku 2025. Procentní změnu nelze spočítat, protože výchozí částka je nulová.',
    );
    expect(spaced(result.nominalLine)).toBe('Nominální změna: +46 000 Kč (nelze spočítat %).');
    expect(spaced(result.realLine)).toContain('Reálná změna: +46 000 Kč.');
  });

  it('gives crowns for a zero A within one year', () => {
    expect(
      sentence([
        [2025, 0],
        [2025, 100],
      ]),
    ).toBe(
      'Obě částky jsou z roku 2025, proto se porovnávají přímo v korunách roku 2025: hodnota vzrostla o 100 Kč. Procentní změnu nelze spočítat, protože výchozí částka je nulová.',
    );
  });

  it('says that nothing changed from zero to zero', () => {
    expect(
      sentence([
        [2015, 0],
        [2025, 0],
      ]),
    ).toBe(
      'Hodnota se nominálně nezměnila; po započtení inflace (ceny +55,5 %) se reálně nezměnila v cenách roku 2025. Procentní změnu nelze spočítat, protože výchozí částka je nulová.',
    );
  });

  it('does not say "reálně" for wages of one year', () => {
    const pair = [
      [2025, 100],
      [2025, 150],
    ] as const;

    expect(sentence(pair, { file: wage })).toBe(
      'Obě částky jsou z roku 2025, proto se porovnávají přímo: hodnota nominálně vzrostla o 50,0 %.',
    );
  });

  it('calls a change that only rounds to zero "prakticky" none', () => {
    const pair = [
      [2015, 30_000],
      [2025, 30_001],
    ] as const;

    expect(sentence(pair)).toContain('Hodnota se nominálně prakticky nezměnila, ale');
  });

  it('names a negative A', () => {
    expect(
      sentence([
        [2015, -100],
        [2025, 100],
      ]),
    ).toContain('výchozí částka je záporná.');
  });

  it.each<[string, Value, Value]>([
    ['vzrostla nominálně o 60,0 %', [2015, 30_000], [2026, 48_000]],
    ['vzrostla nominálně o 10,0 %', [2025, 1000], [2027, 1100]],
  ])('keeps the past tense over estimated years: %s', (start, a, b) => {
    const result = sentence([a, b]);

    expect(result).toContain(`Hodnota ${start}, `);
    expect(result).toContain('po započtení odhadované inflace');
    expect(result).toMatch(/\(.*prognózy.*\)\.$/u);
  });

  it('adds no estimate to amounts of one year with another target (S1)', () => {
    const pair = [
      [2025, 0],
      [2025, 100],
    ] as const;
    const result = texts(pair, { target: 2030 });

    expect(spaced(result.sentence)).toBe(
      'Obě částky jsou z roku 2025, proto se porovnávají přímo v korunách roku 2025: hodnota vzrostla o 100 Kč. Procentní změnu nelze spočítat, protože výchozí částka je nulová.',
    );
    expect(spaced(result.realLine)).toContain('Reálná změna: +111 Kč.');
    expect(result.forecastNote).not.toBeNull();
  });

  it('ends the first sentence with the estimate when there is no percentage (S2)', () => {
    const pair = [
      [2025, 0],
      [2027, 100],
    ] as const;

    expect(sentence(pair)).toMatch(
      /v cenách roku 2027 \(rok 2026 podle prognózy .+\)\. Procentní změnu nelze spočítat, protože výchozí částka je nulová\.$/u,
    );
  });

  it('marks only the amounts when just the target is estimated', () => {
    const result = texts(
      [
        [2015, 30_000],
        [2025, 46_000],
      ],
      { target: 2030 },
    );

    expect(result.sentence).not.toContain('(rok');
    expect(result.forecastNote).not.toBeNull();
    // 46 651 · 1.10625 and 46 000 · 1.10625
    expect(spaced(result.realLine)).toContain('= 51 608 Kč');
    expect(spaced(result.realLine)).toContain('Reálná změna: −721 Kč (−1,4 %).');
  });

  it('never says "reálně" or "inflace" for wages (AC-07.3, AC-07.7)', () => {
    const result = texts(
      [
        [2000, 1000],
        [2025, 3000],
      ],
      { file: wage },
    );

    expect(spaced(result.sentence)).toBe(
      'Hodnota vzrostla nominálně o 200,0 %, ale vzhledem k růstu průměrné mzdy (+300,0 %) klesla o 25,0 %.',
    );
    expect(spaced(result.realLine)).toBe(
      'Při úrovni roku 2025: 1 000 Kč z roku 2000 = 4 000 Kč. Změna po zohlednění vývoje řady: −1 000 Kč (−25,0 %).',
    );
    expect(Object.values(result).join(' ')).not.toMatch(/reáln|inflac|cen/iu);
  });

  it('compares wages with the average wage in the explanation', () => {
    const pair = [
      [2000, 1000],
      [2025, 3000],
    ] as const;

    expect(texts(pair, { file: wage }).explanation).toContain(
      'rychleji, nebo pomaleji než průměrné mzdy.',
    );
  });

  it('speaks of the course of a falling series', () => {
    expect(
      sentence(
        [
          [2025, 1000],
          [2000, 1000],
        ],
        { file: fallingWage },
      ),
    ).toContain('vzhledem k vývoji průměrné mzdy (−75,0 %) vzrostla o 300,0 %');
  });
});
