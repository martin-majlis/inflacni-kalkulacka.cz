import { describe, expect, it } from 'vitest';
import { parseQuery } from '../../src/url/state';
import type { AppState } from '../../src/url/types';
import { V0_ID } from '../fixtures/v0';
import { contextFor } from './url-helpers';

const parse = (search: string) => parseQuery(search, contextFor(search));
const stateOf = (search: string): AppState | undefined => parse(search).state;
const codes = (search: string): string[] => parse(search).errors.map((e) => e.code);

describe('parseQuery multi', () => {
  it('defaults target to the highest entered year when it is later (UC-02 step 3)', () => {
    expect(stateOf(`mode=multi&values=2000-2026:1000&data=${V0_ID}`)).toMatchObject({
      target: 2026,
    });
    expect(stateOf(`mode=multi&values=2000:1000&data=${V0_ID}`)).toMatchObject({ target: 2025 });
  });

  it('ignores years outside the series for the target default', () => {
    expect(parse('mode=multi&values=2040:1').errors).toMatchObject([
      { code: 'YEAR_OUT_OF_RANGE', field: 'values' },
    ]);
  });

  it('reports years entered more than once (UC-02/A2)', () => {
    const parsed = parse('mode=multi&values=2000-2006:1,2005:2,2005:3,2000:1');

    expect(parsed.duplicateYears).toStrictEqual([
      { year: 2000, count: 2 },
      { year: 2005, count: 3 },
    ]);
    expect(parse('mode=single').duplicateYears).toStrictEqual([]);
  });

  it('expands ranges, merges duplicate years and defaults target', () => {
    expect(stateOf(`mode=multi&values=2000-2002:10,2001:5,1999:1&data=${V0_ID}`)).toStrictEqual({
      mode: 'multi',
      series: 'cpi',
      data: V0_ID,
      values: [
        { year: 1999, amount: 1 },
        { year: 2000, amount: 10 },
        { year: 2001, amount: 15 },
        { year: 2002, amount: 10 },
      ],
      target: 2025,
    });
  });

  it('keeps express and view when valid', () => {
    expect(stateOf('mode=multi&values=2000:1&express=wage&view=drawer')).toMatchObject({
      express: 'wage',
      view: 'drawer',
    });
    expect(stateOf('mode=multi&values=2000:1&express=item:maslo&view=value')).not.toHaveProperty(
      'view',
    );
  });
});

describe('invalid `values` (UC-12, UC-02/A5)', () => {
  it('values with bad rows: valid items are used, bad ones are warnings (UC-02/A5)', () => {
    const parsed = parse('mode=multi&values=2000:1000,x,2010-2005:1,2001:abc');

    expect(parsed.errors).toStrictEqual([]);
    expect(parsed.state).toMatchObject({ values: [{ year: 2000, amount: 1000 }] });
    expect(parsed.warnings).toStrictEqual([
      { code: 'VALUES_ITEM', field: 'values', params: { item: 2, reason: 'format', text: 'x' } },
      {
        code: 'VALUES_ITEM',
        field: 'values',
        params: { item: 3, reason: 'range_order', text: '2010-2005:1' },
      },
      {
        code: 'VALUES_ITEM',
        field: 'values',
        params: { item: 4, reason: 'invalid', text: '2001:abc' },
      },
    ]);
  });

  it('no valid item: the item errors block and there is no result', () => {
    const parsed = parse('mode=multi&values=x,2001:abc');

    expect(parsed.state).toBeUndefined();
    expect(parsed.warnings).toStrictEqual([]);
    expect(parsed.errors).toMatchObject([{ code: 'VALUES_ITEM' }, { code: 'VALUES_ITEM' }]);
  });

  it('too_many blocks: the items after the limit are not counted', () => {
    const parsed = parse('mode=multi&values=2000:1,1000-2999:1');

    expect(parsed.state).toBeUndefined();
    expect(parsed.errors).toMatchObject([{ params: { reason: 'too_many' } }]);
  });

  it('an out-of-range year stays blocking next to a bad item', () => {
    const parsed = parse('mode=multi&values=1980:1,x');

    expect(parsed.state).toBeUndefined();
    expect(parsed.errors).toMatchObject([{ code: 'YEAR_OUT_OF_RANGE' }]);
    expect(parsed.warnings).toHaveLength(1);
  });

  it('a merged sum above 10^15 is AMOUNT_TOO_LARGE on values', () => {
    for (const sign of ['', '-']) {
      const item = `2000:${sign}1000000000000000`;
      const parsed = parse(`mode=multi&values=${item},${item}`);

      expect(parsed.state).toBeUndefined();
      expect(parsed.errors).toMatchObject([{ code: 'AMOUNT_TOO_LARGE', field: 'values' }]);
    }
  });

  it('legacy lines inside canonical values are rejected, not converted', () => {
    expect(parse('mode=multi&values=2000%3B1000').errors).toMatchObject([
      { code: 'VALUES_ITEM', params: { reason: 'format' } },
    ]);
  });

  it('values with years outside the series are validated before use (IKA-10 note)', () => {
    expect(parse('mode=multi&values=1980:1000,2000:5').errors).toMatchObject([
      { code: 'YEAR_OUT_OF_RANGE', field: 'values', params: { year: 1980 } },
    ]);
    // Not four digits: the canonical format rejects it before any range check.
    expect(parse('mode=multi&values=99:1000').errors).toMatchObject([
      { code: 'VALUES_ITEM', params: { reason: 'bad_year' } },
    ]);
    expect(parse('mode=multi&values=2000:1&target=2034').errors).toMatchObject([
      { code: 'YEAR_OUT_OF_RANGE', field: 'target' },
    ]);
  });

  it('an unparsable target in multi mode is one INVALID_YEAR, nothing else', () => {
    expect(parse('mode=multi&values=2000:1&target=x').errors).toMatchObject([
      { code: 'INVALID_YEAR', field: 'target' },
    ]);
  });

  it('missing or empty values in multi mode is VALUES_EMPTY', () => {
    expect(codes('mode=multi')).toStrictEqual(['VALUES_EMPTY']);
    expect(codes('mode=multi&values=')).toStrictEqual(['VALUES_EMPTY']);
  });
});
