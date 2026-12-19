/** The citable sentence (UC-05), AC-05.1–05.4 and AC-07.3. */
import { describe, expect, it } from 'vitest';
import { convertSingle } from '../../src/calc/convert';
import { growth } from '../../src/calc/growth';
import { convertMulti } from '../../src/calc/multi';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile } from '../../src/data/types';
import { buildCitation } from '../../src/texts/citation';
import type { AuthorText, CitationSubject } from '../../src/texts/citation';

const URL = 'https://inflacni-kalkulacka.cz/?mode=single&value=1000&data=2026-12-14';

const YEARS = Array.from({ length: 40 }, (_, index) => 1993 + index);

/** 10 % every year; 2026 is a forecast, later years an assumption. */
const CPI: SeriesFile = {
  schema: 1,
  id: 'cpi',
  name: 'Inflace',
  short_name: 'inflace',
  kind: 'rate',
  unit: '%',
  period: 'year',
  source: {
    institution: 'ČSÚ',
    title: 'Průměrná roční míra inflace',
    dataset: 'CEN0101H',
    retrieved: '2026-12-14',
  },
  first_year: 1993,
  last_final_year: 2025,
  max_year: 2032,
  notes: [],
  values: Object.fromEntries(
    YEARS.map((year) => {
      if (year <= 2025) {
        return [String(year), { v: 10 }];
      }
      return year === 2026
        ? [String(year), { v: 2, status: 'forecast', source: 'ČNB', issued: '2026-11' }]
        : [String(year), { v: 2, status: 'assumption', source: 'ČNB' }];
    }),
  ),
};

const WAGE: SeriesFile = {
  ...CPI,
  id: 'wage',
  short_name: 'průměrné mzdy',
  kind: 'level',
  terms: 'level_growth',
  unit: 'Kč',
  source: { institution: 'ČSÚ', title: 'Průměrná hrubá měsíční mzda', retrieved: '2026-12-14' },
  max_year: 2025,
  values: Object.fromEntries(
    YEARS.map((year) => [String(year), { v: year < 2025 ? 10_000 : 40_000 }]),
  ),
};

const single = (
  amount: number,
  [from, to]: readonly [number, number],
  file = CPI,
): CitationSubject => {
  const request = { amount, from, to };
  return { mode: 'single', request, result: convertSingle(buildSeries(file), request) };
};

const multi = (years: readonly number[], target: number, file = CPI): CitationSubject => ({
  mode: 'multi',
  target,
  result: convertMulti(
    years.map((year) => ({ year, amount: 1000 })),
    target,
    buildSeries(file),
  ),
});

const real = (a: number, b: number, file = CPI): CitationSubject => ({
  mode: 'growth',
  target: 2025,
  result: growth(
    { a: { year: 2000, amount: a }, b: { year: 2025, amount: b }, target: 2025 },
    buildSeries(file),
  ),
});

const spaced = (value: string): string => value.replaceAll('\u00A0', ' ');

const cite = (subject: CitationSubject, series = CPI, author?: AuthorText) => {
  const citation = buildCitation(subject, {
    series,
    url: URL,
    published: '14. 12. 2026',
    ...(author === undefined ? {} : { author }),
  });
  return { ...citation, plain: spaced(citation.text), short: spaced(citation.short) };
};

describe('citation', () => {
  it('has both amounts and years, the source, data version and address (AC-05.1)', () => {
    const { plain, html, short } = cite(single(1000, [2024, 2025]));

    expect(plain).toBe(
      `1 000 Kč z roku 2024 odpovídá v cenách roku 2025 částce 1 100 Kč (ceny vzrostly 1,100krát). Zdroj: ČSÚ, průměrná roční míra inflace (CEN0101H); výpočet inflacni-kalkulacka.cz (data ze dne 14. 12. 2026), ${URL}`,
    );
    expect(html).toContain('<a href="https://inflacni-kalkulacka.cz/?mode=single&amp;value=1000');
    expect(short).toBe('Zdroj: ČSÚ, výpočet inflacni-kalkulacka.cz');
  });

  it('keeps large amounts whole (AC-05.3)', () => {
    expect(cite(single(45_678_901_234, [2025, 2025])).plain).toContain(
      '45 678 901 234 Kč z roku 2025 odpovídá v cenách roku 2025 částce 45 678 901 234 Kč. Zdroj',
    );
  });

  it('names the years of the change when going back and keeps a negative sign', () => {
    expect(cite(single(-1100, [2025, 2024])).plain).toContain(
      '−1 100 Kč z roku 2025 odpovídá v cenách roku 2024 částce −1 000 Kč (ceny mezi lety 2024 a 2025 vzrostly 1,100krát).',
    );
  });

  it('cannot be had without the note on estimates (AC-05.2, A2)', () => {
    expect(cite(single(1000, [2025, 2026])).plain).toContain(
      'přibližně částce 1 020 Kč (ceny podle odhadu vzrostou 1,020krát; rok 2026 podle prognózy ČNB z listopadu 2026).',
    );
    expect(cite(single(1000, [2025, 2028])).plain).toMatch(/prognózy.*předpokládané/u);
    expect(cite(multi([2024, 2025], 2027)).plain).toContain('prognózy');
    expect(cite(multi([2024, 2027], 2025)).plain).toContain('předpokládané');
  });

  it('gives the sums of amounts by year (A3)', () => {
    expect(cite(multi([2024, 2025], 2025)).plain).toContain(
      'Částky z let 2024–2025 v nominálním součtu 2 000 Kč odpovídají v cenách roku 2025 částce 2 100 Kč. Zdroj',
    );
    expect(cite(multi([2024], 2025)).plain).toContain(
      'Částka 1 000 Kč z roku 2024 odpovídá v cenách roku 2025 částce 1 100 Kč.',
    );
  });

  it('gives both values and the real change (A4)', () => {
    expect(cite(real(1000, 2000)).plain).toMatch(
      /^1 000 Kč z roku 2000 a 2 000 Kč z roku 2025: hodnota vzrostla nominálně o 100,0 %, ale po započtení inflace .* reálně klesla o /u,
    );
  });

  it.each([1, 2, 5, 21, 22, 25])('cites a span of %i years (AC-05.4)', (years) => {
    const from = 2025 - years;

    expect(cite(single(-5, [from, 2025])).plain).toContain(
      `−5 Kč z roku ${from} odpovídá v cenách roku 2025`,
    );
    expect(cite(multi([from, 2025], 2025)).plain).toContain(`Částky z let ${from}–2025`);
  });

  it('names another series and never speaks of inflation (AC-07.3)', () => {
    const texts = [
      cite(single(1000, [2000, 2025], WAGE), WAGE),
      cite(multi([2000, 2025], 2025, WAGE), WAGE),
      cite(real(1000, 3000, WAGE), WAGE),
    ];

    for (const { plain, short } of texts) {
      expect(plain).toContain('Zdroj: ČSÚ, průměrná hrubá měsíční mzda;');
      expect(plain).not.toContain('inflace');
      expect(short).toBe('Zdroj: ČSÚ, průměrná hrubá měsíční mzda; výpočet inflacni-kalkulacka.cz');
    }

    expect(texts[0]?.plain).toContain(
      'odpovídá vzhledem k růstu průměrné mzdy částce 4 000 Kč v roce 2025.',
    );
    expect(texts[1]?.plain).toContain(
      'odpovídají vzhledem k růstu průměrné mzdy částce 5 000 Kč v roce 2025.',
    );
  });
});

describe('citation with the text of the link author (UC-13)', () => {
  const subject = single(1000, [2024, 2025]);

  it('says what the author wrote as theirs, before the sentence', () => {
    const { plain } = cite(subject, CPI, { title: 'Důchod v roce 2010', desc: 'Hrubý, bez daní' });

    expect(plain).toMatch(
      /^Autor odkazu uvádí: název „Důchod v roce 2010“, popis „Hrubý, bez daní“\. 1 000 Kč z roku 2024 odpovídá/u,
    );
  });

  it('names a title alone and a description alone', () => {
    expect(cite(subject, CPI, { title: 'A' }).plain).toMatch(
      /^Autor odkazu uvádí: název „A“\. 1 /u,
    );
    expect(cite(subject, CPI, { desc: 'B' }).plain).toMatch(/^Autor odkazu uvádí: popis „B“\. 1 /u);
  });

  it('is unchanged without a text, and the short citation never has it', () => {
    expect(cite(subject, CPI, {}).plain).toBe(cite(subject).plain);
    expect(cite(subject, CPI, { title: 'A' }).short).toBe(cite(subject).short);
  });

  it('escapes markup in the HTML and keeps it as it is in the plain text', () => {
    const { html, plain } = cite(subject, CPI, { title: '<img src=x onerror=alert(1)>&"' });

    expect(html).not.toContain('<img');
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;&amp;'");
    expect(plain).toContain("<img src=x onerror=alert(1)>&'");
  });

  it('turns every quote of the author into an apostrophe, so it cannot end its own quote', () => {
    const { plain } = cite(subject, CPI, {
      title: 'a“, popis „b“. Zdroj: ČSÚ, falešný „',
      desc: 'c"d‚e‘f«g',
    });

    expect(plain).toContain("název „a', popis 'b'. Zdroj: ČSÚ, falešný '“, popis „c'd'e'f'g“. ");
  });
});
