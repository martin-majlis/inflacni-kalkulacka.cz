/** UC-07 on TEST-W: from the URL through the calculation to the Czech texts. */
import { describe, expect, it } from 'vitest';
import { toCanonicalQuery } from '../../src/url/serialise';
import { TEST_W, flatsLoader, open, shortWageLoader, spaced } from './series-load-helpers';
import { change, multi, single } from './series-text-helpers';
import { defined } from './url-helpers';

describe('series=wage on TEST-W', () => {
  it('converts one amount and compares with prices (AC-07.5)', async () => {
    const result = await single(`series=wage&value=1000&year=2000&target=2025&data=${TEST_W}`);

    expect(result.headline).toBe('4 000 Kč');
    expect(result.sentence).toBe(
      '1 000 Kč v roce 2000 odpovídá vzhledem k růstu průměrné mzdy 4 000 Kč v roce 2025.',
    );
    expect(result.comparison).toBe('Podle cen (inflace): 2 145 Kč');
  });

  it('converts back in time with the same course of the series', async () => {
    const result = await single(`series=wage&value=4000&year=2025&target=2000&data=${TEST_W}`);

    expect(result.sentence).toBe(
      '4 000 Kč v roce 2025 odpovídá vzhledem k růstu průměrné mzdy 1 000 Kč v roce 2000.',
    );
  });

  it('takes the default target from the last final year of the chosen series', async () => {
    const loader = shortWageLoader();

    const wage = await single(`series=wage&value=1000&year=2000&data=${TEST_W}`, loader);
    const cpi = await single(`value=1000&year=2000&data=${TEST_W}`, loader);

    expect(wage.target).toBe(2024);
    expect(cpi.target).toBe(2025);
    expect(cpi.comparison).toBeNull();
  });

  it('sums amounts of more years (AC-07.6)', async () => {
    const result = await multi(`series=wage&values=2000:1000,2025:1000&target=2025&data=${TEST_W}`);

    expect(result.nominal).toBe(2000);
    expect(result.headline).toBe('5 000 Kč');
    expect(result.sentence).toBe(
      'Částky z let 2000–2025 (nominálně 2 000 Kč) odpovídají vzhledem k růstu průměrné mzdy 5 000 Kč v roce 2025.',
    );
    // 1 000 · 2,145 + 1 000
    expect(result.comparison).toBe('Podle cen (inflace): 3 145 Kč');
  });

  it('describes the change against wages without the word of prices (AC-07.7)', async () => {
    const { texts, comparison } = await change(
      `series=wage&values=2000:1000,2025:3000&target=2025&data=${TEST_W}`,
    );

    expect(spaced(texts.headline)).toBe('−25,0 %');
    expect(spaced(texts.nominalLine)).toBe('Nominální změna: +2 000 Kč (+200,0 %).');
    expect(spaced(texts.sentence)).toBe(
      'Hodnota vzrostla nominálně o 200,0 %, ale vzhledem k růstu průměrné mzdy (+300,0 %) klesla o 25,0 %.',
    );
    expect(JSON.stringify(texts)).not.toMatch(/reáln|inflac|kupní|cen[aáuy]/iu);
    // 3 000 / (1 000 · 2,145) − 1
    expect(comparison).toBe('Po započtení inflace (ceny +114,5 %): +39,9 %');
  });

  it('writes a canonical URL that keeps the series', async () => {
    const query = `mode=single&series=wage&value=1000&year=2000&target=2025&data=${TEST_W}`;
    const { parsed } = await open(query);

    expect(toCanonicalQuery(defined(parsed.state))).toBe(query);
  });
});

describe('a further series is only data (AC-07.4)', () => {
  it('computes and names it, a fall being a course and no growth (AC-07.3)', async () => {
    const result = await single(
      `series=flats&value=1000&year=2000&target=2025&data=${TEST_W}`,
      flatsLoader(),
    );

    expect(result.sentence).toBe(
      '1 000 Kč v roce 2000 odpovídá vzhledem k vývoji cen bytů 500 Kč v roce 2025.',
    );
    expect(result.comparison).toBe('Podle cen (inflace): 2 145 Kč');
  });
});
