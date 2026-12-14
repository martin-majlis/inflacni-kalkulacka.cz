import { describe, expect, it } from 'vitest';
import { convertSingle } from '../../src/calc/convert';
import { convertMulti } from '../../src/calc/multi';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile, SeriesValue } from '../../src/data/types';
import { multiTexts, singleTexts } from '../../src/texts/sentences';
import type { ResultTexts } from '../../src/texts/sentences';
import { cpiFile as v0Cpi } from '../fixtures/calc';

const spaced = (text: string): string => text.replaceAll('\u00A0', ' ');
const optional = (text: string | null): string | null => (text === null ? null : spaced(text));

/** Texts with plain spaces instead of U+00A0, for readable expectations. */
function plain(texts: ResultTexts | null): ResultTexts {
  if (texts === null) {
    throw new Error('No texts');
  }
  const note = texts.forecastNote;
  return {
    headline: spaced(texts.headline),
    sentence: spaced(texts.sentence),
    secondary: optional(texts.secondary),
    forecastNote: note === null ? null : { ...note, detail: spaced(note.detail) },
    explanation: optional(texts.explanation),
  };
}

interface Request {
  readonly amount: number;
  readonly from: number;
  readonly to: number;
}

function convert(request: Request, file: SeriesFile = v0Cpi): ResultTexts {
  const result = convertSingle(buildSeries(file), request);
  return plain(singleTexts(result, request, file));
}

const single = (from: number, to: number, file?: SeriesFile): ResultTexts =>
  convert({ amount: 1000, from, to }, file);

function multi(
  entries: readonly (readonly [number, number])[],
  target: number,
  file: SeriesFile = v0Cpi,
): ResultTexts {
  const list = entries.map(([year, amount]) => ({ year, amount }));
  const result = convertMulti(list, target, buildSeries(file));
  return plain(multiTexts(result, target, file));
}

const everyYear = (from: number, to: number): [number, number][] =>
  Array.from({ length: to - from + 1 }, (_, index) => [from + index, 1000]);

const withValue = (year: number, value: SeriesValue): SeriesFile => ({
  ...v0Cpi,
  values: { ...v0Cpi.values, [String(year)]: value },
});

const wage: SeriesFile = {
  ...v0Cpi,
  id: 'wage',
  short_name: 'průměrné mzdy',
  kind: 'level',
  terms: 'level_growth',
  first_year: 2000,
  last_final_year: 2002,
  max_year: 2002,
  values: { 2000: { v: 10_000 }, 2001: { v: 9000 }, 2002: { v: 40_000 } },
};

describe('single amount', () => {
  it('uses the exact sentences of UC-01', () => {
    const texts = single(2000, 2025);

    expect(texts.headline).toBe('2 145 Kč');
    expect(texts.sentence).toBe(
      '1 000 Kč v roce 2000 mělo stejnou kupní sílu jako 2 145 Kč v roce 2025.',
    );

    expect(texts.secondary).toBe(
      'Ceny mezi lety 2000 a 2025 vzrostly 2,145krát (o 114,5 %). Průměrná roční inflace v tomto období byla 3,1 %.',
    );

    expect(texts.forecastNote).toBeNull();
    expect(texts.explanation).toContain('Rozdíl mezi oběma roky: 25 let.');
  });

  it('works back in time (A1)', () => {
    const texts = single(2025, 2000);

    expect(texts.sentence).toBe(
      '1 000 Kč v roce 2025 mělo stejnou kupní sílu jako 466 Kč v roce 2000.',
    );

    expect(texts.secondary).toContain('vzrostly 2,145krát (o 114,5 %)');
  });

  it('says that the same year changes nothing (A3)', () => {
    expect(single(2030, 2030)).toStrictEqual({
      headline: '1 000 Kč',
      sentence: 'Stejný rok – hodnota se nemění.',
      secondary: null,
      forecastNote: null,
      explanation: null,
    });
  });

  it.each([
    [1, '1 rok'],
    [2, '2 roky'],
    [5, '5 let'],
    [21, '21 let'],
    [22, '22 let'],
    [25, '25 let'],
  ])('declines the number of years (%i)', (span, words) => {
    expect(single(2000, 2000 + span).explanation).toContain(`roky: ${words}.`);
  });

  it('keeps the minus sign of negative amounts', () => {
    expect(convert({ amount: -1000, from: 2000, to: 2025 }).sentence).toContain(
      '−1 000 Kč v roce 2000',
    );
    expect(convert({ amount: -1000, from: 2000, to: 2025 }).headline).toBe('−2 145 Kč');
  });

  it('describes falling and unchanged prices', () => {
    const falling = withValue(2001, { v: -5 });

    expect(single(2000, 2001, falling).secondary).toBe(
      'Ceny mezi lety 2000 a 2001 klesly o 5,0 %. Průměrná roční inflace v tomto období byla −5,0 %.',
    );

    const flat = withValue(2001, { v: 0 });

    expect(single(2000, 2001, flat).secondary).toContain('se prakticky nezměnily.');
  });
});

describe('forecast labelling', () => {
  it('labels 2025 -> 2030 as an estimate (AC-06.0, AC-06.1)', () => {
    const texts = single(2025, 2030);
    const detail =
      'rok 2026 podle prognózy ČNB z listopadu 2024, roky 2027–2030 při předpokládané inflaci 2 %';

    expect(texts.sentence).toBe(
      `1 000 Kč z roku 2025 bude v roce 2030 odpovídat přibližně 1 106 Kč (${detail}).`,
    );

    expect(texts.forecastNote).toStrictEqual({ label: 'odhad', detail });
    expect(texts.secondary).toContain('podle odhadu vzrostou');
    expect(texts.secondary).toContain('inflace v tomto období bude');
  });

  it('names the forecast with the month of issue', () => {
    const file = withValue(2026, { v: 2.2, status: 'forecast', source: 'ČNB', issued: '2026-11' });

    expect(single(2025, 2026, file).forecastNote?.detail).toBe(
      'podle prognózy ČNB z listopadu 2026',
    );

    const august = withValue(2026, { v: 2, status: 'forecast', source: 'ČNB', issued: '2026-08' });

    expect(single(2025, 2026, august).forecastNote?.detail).toContain('ze srpna 2026');
  });

  it('omits the date when `issued` is missing', () => {
    const file = withValue(2026, { v: 2.2, status: 'forecast', source: 'ČNB' });

    expect(single(2025, 2026, file).sentence).toContain('(podle prognózy ČNB).');
  });

  it('states the assumption alone when only assumed years count', () => {
    expect(single(2026, 2028).forecastNote?.detail).toBe('při předpokládané inflaci 2 %');
  });

  it('marks a conversion from a future year', () => {
    expect(single(2030, 2025).sentence).toContain(
      'v roce 2030 má stejnou kupní sílu jako přibližně',
    );
  });
});

describe('amounts by year', () => {
  it('uses the sentence of UC-02', () => {
    const texts = multi(everyYear(2000, 2026), 2026);

    expect(texts.headline).toBe('43 628 Kč');
    expect(texts.sentence).toBe(
      'Částky z let 2000–2026 dávají nominálně 27 000 Kč, v cenách roku 2026 ale odpovídají 43 628 Kč (o 61,6 % více) (podle prognózy ČNB z listopadu 2024).',
    );

    expect(texts.secondary).toBe('Nominální součet 27 000 Kč, rozdíl 16 628 Kč (61,6 %).');
    expect(texts.forecastNote?.label).toBe('odhad');
  });

  it('handles a single year, a lower sum and no difference', () => {
    expect(multi([[2025, 1000]], 2000).sentence).toBe(
      'Částky z roku 2025 dávají nominálně 1 000 Kč, v cenách roku 2000 ale odpovídají 466 Kč (o 53,4 % méně).',
    );

    expect(multi([[2025, 1000]], 2025).sentence).toBe(
      'Částky z roku 2025 dávají nominálně 1 000 Kč, v cenách roku 2025 odpovídají 1 000 Kč.',
    );
  });

  it('gives no percentage for a negative or zero sum', () => {
    expect(multi([[2000, -1000]], 2025).sentence).not.toContain('%');
    expect(multi([[2000, 0]], 2025).secondary).toBe('Nominální součet 0 Kč, rozdíl 0 Kč.');
  });

  it('returns null without rows', () => {
    const result = convertMulti([], 2025, buildSeries(v0Cpi));

    expect(multiTexts(result, 2025, v0Cpi)).toBeNull();
  });
});

describe('level_growth series', () => {
  it('names the series instead of prices', () => {
    expect(single(2000, 2002, wage).sentence).toBe(
      '1 000 Kč v roce 2000 odpovídá vzhledem k růstu průměrné mzdy 4 000 Kč v roce 2002.',
    );

    expect(single(2000, 2002, wage).secondary).toBe(
      'Růst průměrné mzdy mezi lety 2000 a 2002: 4,000krát (o 300,0 %), v průměru 100,0 % ročně.',
    );

    expect(single(2000, 2001, wage).secondary).toContain('Pokles průměrné mzdy');
    expect(multi(everyYear(2000, 2001), 2002, wage).sentence).toContain(
      '(nominálně 2 000 Kč) odpovídají vzhledem k růstu průměrné mzdy',
    );
  });

  it('never speaks about inflation, real values or purchasing power', () => {
    const results = [
      single(2000, 2002, wage),
      single(2002, 2001, wage),
      multi(everyYear(2000, 2002), 2002, wage),
    ];
    const all = JSON.stringify(results);

    expect(all).not.toMatch(/inflac|reáln|kupní|cen[aáuy]/iu);
  });
});
