/** Texts of the rent scenario (IKA-98): the errors with their fixes, the page title and the changes. */
import { describe, expect, it } from 'vitest';
import { rent } from '../../src/calc/rent';
import type { RentError } from '../../src/calc/rent-validate';
import { buildSeries } from '../../src/calc/series';
import { ID } from './rent-helpers';
import type { SeriesFile } from '../../src/data/types';
import { describeRentError, isRentError } from '../../src/texts/rent-errors';
import { rentTexts } from '../../src/texts/rent';

const flat = (text: string | null | undefined): string => (text ?? '').replaceAll('\u00A0', ' ');

const target = (
  reason: 'order' | 'not_final',
  extra: Partial<{ target: number; year: number }> = {},
): RentError => ({
  code: 'RENT_TARGET',
  field: 'target',
  params: { reason, target: 2027, year: 2022, last: 2026, lastFinal: 2025, ...extra },
});

describe('errors of the rent', () => {
  it('knows its own codes only', () => {
    expect(
      [{ code: 'RENT_YEAR' }, { code: 'YEAR_RANGE' }].map((error) => isRentError(error)),
    ).toStrictEqual([true, false]);
  });

  it('offers the consumer prices when another series is asked for', () => {
    const message = describeRentError({
      code: 'RENT_SERIES',
      field: 'series',
      params: { series: 'wage' },
    });

    expect(message).toStrictEqual({
      field: 'series',
      text: 'Inflační doložka se počítá z průměrné roční míry inflace, jiná řada se nepoužije.',
      fix: { label: 'Použít inflaci', param: 'series', value: undefined },
    });
  });

  it('says that the rent has to be positive, without a fix', () => {
    const message = describeRentError({ code: 'RENT_AMOUNT', field: 'value', params: {} });

    expect(message).toStrictEqual({ field: 'value', text: 'Nájemné musí být kladná částka.' });
  });

  it.each([
    [1990, '1994'],
    [2030, '2025'],
  ])('moves the year of the last raise %i to the nearest allowed one', (year, nearest) => {
    const message = describeRentError({
      code: 'RENT_YEAR',
      field: 'year',
      params: { year, first: 1994, last: 2025 },
    });

    expect(message.text).toContain('z let 1994–2025');
    expect(message.fix).toStrictEqual({
      label: `Použít rok ${nearest}`,
      param: 'year',
      value: nearest,
    });
  });

  it('moves a year that is not after the last raise to the year after it', () => {
    const message = describeRentError(target('order', { target: 2021 }));

    expect(message.text).toBe('Rok výpočtu musí být pozdější než rok poslední úpravy (2022).');
    expect(message.fix).toStrictEqual({ label: 'Použít rok 2023', param: 'target', value: '2023' });
  });

  it('offers no year when the one after the last raise cannot be computed either', () => {
    const message = describeRentError(target('order', { target: 2026, year: 2026 }));

    expect(message.fix).toBeUndefined();
  });

  it('explains which rate is missing and offers the last year with a final one', () => {
    const message = describeRentError(target('not_final'));

    expect(message.text).toContain('Úpravu v roce 2027');
    expect(message.text).toContain('za rok 2026');
    expect(message.text).toContain('do roku 2025');
    expect(message.fix).toStrictEqual({ label: 'Použít rok 2026', param: 'target', value: '2026' });
  });
});

/** A series of three years with the given rates (the first year is the base without a rate). */
const seriesOf = (...rates: number[]) => {
  const file: SeriesFile = {
    schema: 1,
    id: 'cpi',
    name: 'Inflace',
    short_name: 'CPI',
    kind: 'rate',
    unit: '%',
    period: 'year',
    source: { institution: 'ČSÚ', title: 'Inflace', retrieved: ID },
    first_year: 2000,
    last_final_year: 2000 + rates.length,
    max_year: 2000 + rates.length,
    notes: [],
    values: Object.fromEntries([0, ...rates].map((v, index) => [String(2000 + index), { v }])),
  };
  return buildSeries(file);
};

describe('texts of the result', () => {
  it('says that the rent falls when the prices fall', () => {
    const texts = rentTexts(rent({ amount: 10_000, from: 2002, to: 2003 }, seriesOf(5, -10, 0)));

    expect(flat(texts.sentence)).toContain('9 000');
    expect(flat(texts.sentence)).toContain('o 1 000 Kč méně (−10,0 %)');
    expect(flat(texts.letter)).toContain('o 1 000 Kč méně');
  });

  it('says that nothing changes when the rate is zero', () => {
    const texts = rentTexts(rent({ amount: 10_000, from: 2002, to: 2003 }, seriesOf(5, 0, 0)));

    expect(flat(texts.sentence)).toContain('tedy beze změny');
  });

  it('names one raise in the singular', () => {
    const texts = rentTexts(rent({ amount: 10_000, from: 2001, to: 2002 }, seriesOf(5, 10, 0)));

    expect(flat(texts.sentence)).toContain('po 1 úpravě');
    expect(flat(texts.letter)).toContain('použité míry inflace za rok 2001 (5,0 %)');
  });
});
