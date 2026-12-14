import { describe, expect, it } from 'vitest';
import { convertMulti } from '../../src/calc/multi';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile, SeriesValue } from '../../src/data/types';
import { multiTexts } from '../../src/texts/sentences';
import { cpiFile as v0Cpi } from '../fixtures/calc';
import { convert, everyYear, multi, single } from '../fixtures/texts';

const POWER = 'Kupní síla říká, kolik zboží a služeb se dá za peníze koupit.';

const withValue = (year: number, value: SeriesValue): SeriesFile => ({
  ...v0Cpi,
  values: { ...v0Cpi.values, [String(year)]: value },
});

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
    expect(texts.explanation).toBe(
      `${POWER} Za 2 145 Kč se v roce 2025 dalo koupit přibližně tolik co za 1 000 Kč v roce 2000. Rozdíl mezi oběma roky: 25 let.`,
    );
  });

  it('works back in time (A1)', () => {
    const texts = single(2025, 2000);

    expect(texts.sentence).toBe(
      '1 000 Kč v roce 2025 mělo stejnou kupní sílu jako 466 Kč v roce 2000.',
    );

    expect(texts.secondary).toBe(
      'Ceny mezi lety 2000 a 2025 vzrostly 2,145krát (o 114,5 %). Průměrná roční inflace v tomto období byla 3,1 %.',
    );
    expect(texts.explanation).toBe(
      `${POWER} Za 466 Kč se v roce 2000 dalo koupit přibližně tolik co za 1 000 Kč v roce 2025. Rozdíl mezi oběma roky: 25 let.`,
    );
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

    expect(single(2000, 2001, flat).secondary).toBe(
      'Ceny mezi lety 2000 a 2001 se prakticky nezměnily. Průměrná roční inflace v tomto období byla 0,0 %.',
    );
  });

  it('describes falling and unchanged prices in the future', () => {
    const flat = withValue(2027, { v: 0, status: 'assumption' });
    const falling = withValue(2027, { v: -5, status: 'assumption' });

    expect(single(2026, 2027, flat).secondary).toBe(
      'Ceny mezi lety 2026 a 2027 se podle odhadu prakticky nezmění. Průměrná roční inflace v tomto období bude 0,0 %.',
    );
    expect(single(2026, 2027, falling).secondary).toBe(
      'Ceny mezi lety 2026 a 2027 podle odhadu klesnou o 5,0 %. Průměrná roční inflace v tomto období bude −5,0 %.',
    );
  });

  it('speaks of an estimated target year in the future tense', () => {
    const texts = single(2025, 2030);

    expect(texts.secondary).toBe(
      'Ceny mezi lety 2025 a 2030 podle odhadu vzrostou 1,106krát (o 10,6 %). Průměrná roční inflace v tomto období bude 2,0 %.',
    );
    expect(texts.explanation).toBe(
      `${POWER} Za 1 106 Kč se v roce 2030 podle odhadu dá koupit přibližně tolik co za 1 000 Kč v roce 2025. Rozdíl mezi oběma roky: 5 let.`,
    );
  });

  it.each([0, -1000, 0.1])('explains no purchase for the amount %d', (amount) => {
    expect(convert({ amount, from: 2000, to: 2025 }).explanation).toBeNull();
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
    const texts = single(2030, 2025);
    const detail =
      'rok 2026 podle prognózy ČNB z listopadu 2024, roky 2027–2030 při předpokládané inflaci 2 %';

    expect(texts.sentence).toBe(
      `1 000 Kč v roce 2030 bude mít stejnou kupní sílu jako přibližně 904 Kč v roce 2025 (${detail}).`,
    );
    expect(texts.explanation).toBe(
      `${POWER} Za 904 Kč se v roce 2025 dalo koupit přibližně tolik, kolik se podle odhadu dá koupit za 1 000 Kč v roce 2030. Rozdíl mezi oběma roky: 5 let.`,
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

  it('gives no percentage for a negative sum', () => {
    const texts = multi([[2000, -1000]], 2025);

    expect(texts.sentence).toBe(
      'Částky z roku 2000 dávají nominálně −1 000 Kč, v cenách roku 2025 odpovídají −2 145 Kč.',
    );
    expect(texts.secondary).toBe('Nominální součet −1 000 Kč, rozdíl −1 145 Kč.');
  });

  it('gives no percentage for a zero sum', () => {
    const texts = multi([[2000, 0]], 2025);

    expect(texts.sentence).toBe(
      'Částky z roku 2000 dávají nominálně 0 Kč, v cenách roku 2025 odpovídají 0 Kč.',
    );
    expect(texts.secondary).toBe('Nominální součet 0 Kč, rozdíl 0 Kč.');
  });

  it('returns null without rows', () => {
    const result = convertMulti([], 2025, buildSeries(v0Cpi));

    expect(multiTexts(result, 2025, v0Cpi)).toBeNull();
  });
});
