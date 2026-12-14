import { describe, expect, it } from 'vitest';
import { describeDuplicateYear, describeError, describeIgnored } from '../../src/texts/errors';
import { parseQuery } from '../../src/url/state';
import type { UrlError } from '../../src/url/types';
import { V0_ID } from '../fixtures/v0';
import { LATER_ID, contextFor, defined } from './url-helpers';

const errorsOf = (search: string): UrlError[] => [...parseQuery(search, contextFor(search)).errors];
const first = (search: string): UrlError => defined(errorsOf(search)[0]);
const NAME = (id: string): string => (id === 'cpi' ? 'Inflace' : id);

describe('describeError (UC-12 texts)', () => {
  it('year out of range: the text of the use case and the nearest valid year', () => {
    const message = describeError(first(`mode=single&year=1980&data=${V0_ID}`), NAME);

    expect(message).toStrictEqual({
      field: 'year',
      text: 'Rok 1980 není podporován. Data řady Inflace jsou v této datové verzi k dispozici pro roky 1993–2033.',
      fix: { label: 'Použít rok 1993', param: 'year', value: '1993' },
    });
  });

  it('offers the last year for a year above the range, and for target', () => {
    expect(describeError(first('mode=single&target=2040'), NAME).fix).toStrictEqual({
      label: 'Použít rok 2033',
      param: 'target',
      value: '2033',
    });
  });

  it('values years have a message but no single-year fix', () => {
    const message = describeError(first('mode=multi&values=1980:1'));

    expect(message.field).toBe('values');
    expect(message.text).toContain('Rok 1980 není podporován. Data řady cpi');
    expect(message).not.toHaveProperty('fix');
  });

  it('invalid amount', () => {
    expect(describeError(first('mode=single&value=abc')).text).toBe(
      '„abc“ není platná částka. Příklady: 12345; 12 345,67.',
    );
    expect(describeError(first('mode=single&value=')).text).toBe(
      'Částka chybí. Příklady: 12345; 12 345,67.',
    );
    expect(describeError(first('mode=single&value=1,000.50')).text).toContain('nejednoznačná');
  });

  it('too large amount', () => {
    const tooLarge = '9'.repeat(17);

    expect(describeError(first(`mode=single&value=${tooLarge}`))).toStrictEqual({
      field: 'value',
      text: 'Částka je příliš velká.',
    });
  });

  it('invalid year', () => {
    expect(describeError(first('mode=single&year=abc')).text).toBe(
      '„abc“ není platný rok. Zadejte rok číslicemi, například 2000.',
    );
  });

  it('unknown mode, series, express and view offer the default', () => {
    for (const [query, field, name, value] of [
      ['mode=x', 'mode', 'scénář (mode)', 'single'],
      ['mode=single&series=x', 'series', 'řada (series)', undefined],
      ['mode=single&express=x', 'express', 'vyjádření (express)', undefined],
      ['mode=single&view=x', 'view', 'zobrazení (view)', undefined],
    ] as const) {
      expect(describeError(first(query))).toStrictEqual({
        field,
        text: `Hodnota „x“ parametru ${name} není známá.`,
        fix: { label: 'Použít výchozí hodnotu', param: field, value },
      });
    }
  });

  it('series missing in the version, with and without a version that has it', () => {
    expect(describeError(first(`mode=single&series=wage&data=${V0_ID}`)).text).toBe(
      'Řada wage v této datové verzi není k dispozici. Je k dispozici od datové verze 10. 3. 2027.',
    );
    expect(
      describeError({
        code: 'SERIES_NOT_IN_VERSION',
        field: 'series',
        params: { series: 'wage', oldestVersionWithSeries: null },
      }).text,
    ).toBe('Řada wage v této datové verzi není k dispozici.');
    expect(LATER_ID).toBe('2027-03-10');
  });

  it('values items, every reason has a sentence', () => {
    expect(describeError(first('mode=multi&values=x')).text).toBe(
      'Položka 1 („x“): očekávaný tvar je rok:částka nebo od-do:částka.',
    );
    expect(describeError(first('mode=multi&values=2010-2000:1')).text).toContain('počáteční rok');
    expect(describeError(first('mode=multi&values=2000:abc')).text).toContain('částka není platná');

    const tooLong = '1'.repeat(20_001);

    expect(describeError(first(`mode=multi&values=${tooLong}`)).text).toBe(
      'Zadání je neplatné: zadání je příliš dlouhé.',
    );
  });

  it('the ignored-rows warning uses the Czech plural (UC-02/A5)', () => {
    expect([1, 2, 5].map((count) => describeIgnored(count))).toStrictEqual([
      '1 řádek byl ignorován.',
      '2 řádky byly ignorovány.',
      '5 řádků bylo ignorováno.',
    ]);
  });

  it('a duplicate year has a notice (UC-02/A2)', () => {
    expect(describeDuplicateYear({ year: 2005, count: 2 })).toBe(
      'Rok 2005 je zadán 2×, částky byly sečteny.',
    );
  });

  it('empty values', () => {
    expect(describeError(first('mode=multi'))).toStrictEqual({
      field: 'values',
      text: 'Zadejte aspoň jednu částku s rokem.',
    });
  });

  it('every message is non-empty Czech text with a field', () => {
    const queries = [
      'mode=x',
      'mode=single&value=abc&year=abc&target=1',
      'mode=multi&values=a,2010-2000:1,2000:,2000:1.2.3',
    ];
    for (const error of queries.flatMap((query) => errorsOf(query))) {
      const message = describeError(error);

      expect(message.text.length).toBeGreaterThan(10);
      expect(message.field).toBe(error.field);
    }
  });
});
