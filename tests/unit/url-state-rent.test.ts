import { describe, expect, it } from 'vitest';
import { describeError } from '../../src/texts/errors';
import { toCanonicalQuery } from '../../src/url/serialise';
import { parseQuery } from '../../src/url/state';
import type { ParsedQuery } from '../../src/url/types';
import { V0_ID } from '../fixtures/v0';
import { V0_MANIFEST, contextFor, defined } from './url-helpers';

const parse = (query: string): ParsedQuery => parseQuery(query, contextFor(query, V0_MANIFEST));
const rentQuery = (rest: string): string => `mode=rent&${rest}&data=${V0_ID}`;
const codes = (rest: string) => parse(rentQuery(rest)).errors.map((error) => error.code);

describe('mode=rent (IKA-98)', () => {
  it('reads the example and writes it back in the canonical order', () => {
    const query = rentQuery('value=15000&year=2022&target=2026');
    const { state, errors } = parse(query);

    expect(errors).toStrictEqual([]);
    expect(state).toStrictEqual({
      mode: 'rent',
      series: 'cpi',
      data: V0_ID,
      value: 15_000,
      year: 2022,
      target: 2026,
    });
    expect(toCanonicalQuery(defined(state))).toBe(query);
  });

  it('puts title and desc before data like the other modes and keeps them', () => {
    const query = `mode=rent&value=15000&year=2022&target=2026&title=N%C3%A1jem&desc=Dolo%C5%BEka&data=${V0_ID}`;
    const { state } = parse(query);

    expect(state).toMatchObject({ title: 'Nájem', desc: 'Doložka' });
    expect(toCanonicalQuery(defined(state))).toBe(query);
  });

  it('defaults to one raise by the last final rate', () => {
    expect(parse(rentQuery('value=15000')).state).toMatchObject({ year: 2025, target: 2026 });
  });

  it('takes the year after the last raise as the default target', () => {
    expect(parse(rentQuery('value=15000&year=2023')).state).toMatchObject({
      year: 2023,
      target: 2024,
    });
  });

  it('refuses a year without a final rate with an explanation and a fix (UC-12)', () => {
    const { errors, state } = parse(rentQuery('value=15000&year=2022&target=2027'));

    const message = describeError(defined(errors[0]));

    expect(state).toBeUndefined();
    expect(errors.map((error) => error.code)).toStrictEqual(['RENT_TARGET']);
    expect(message).toMatchObject({ field: 'target', fix: { value: '2026' } });
    expect(message.text).toContain('za rok 2026');
    expect(message.text).toContain('do roku 2025');
  });

  it('reports an order, a year, an amount and a foreign series', () => {
    expect(codes('value=15000&year=2022&target=2022')).toStrictEqual(['RENT_TARGET']);
    expect(codes('value=15000&year=1990&target=2020')).toStrictEqual(['RENT_YEAR']);
    expect(codes('value=-5&year=2022&target=2026')).toStrictEqual(['RENT_AMOUNT']);
    expect(codes('value=x&year=2022&target=2026')).toStrictEqual(['INVALID_AMOUNT']);
    expect(codes('series=wage&value=1&year=2022&target=2026')).toContain('RENT_SERIES');
  });

  it('reports a year that is no number as the other scenarios do', () => {
    const { state, errors } = parse(rentQuery('value=15000&year=abc&target=2026'));

    expect(state).toBeUndefined();
    expect(errors.map((error) => error.code)).toStrictEqual(['INVALID_YEAR']);
  });
});
