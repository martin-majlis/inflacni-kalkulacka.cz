import { describe, expect, it } from 'vitest';
import type { SeriesFile } from '../../src/data/types';
import { cpiFile as v0Cpi } from '../fixtures/calc';
import { everyYear, multi, single } from '../fixtures/texts';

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

describe('level_growth series', () => {
  it('describes a rise', () => {
    const texts = single(2000, 2002, wage);

    expect(texts.sentence).toBe(
      'Vzhledem k vývoji průměrné mzdy odpovídá 1 000 Kč z roku 2000 částce 4 000 Kč v roce 2002.',
    );
    expect(texts.secondary).toBe(
      'Růst průměrné mzdy mezi lety 2000 a 2002: 4,000krát (o 300,0 %), v průměru o 100,0 % ročně.',
    );
    expect(texts.explanation).toBe(
      'Výsledek ukazuje, jaká částka v roce 2002 by vůči výši průměrné mzdy znamenala totéž co 1 000 Kč v roce 2000. Rozdíl mezi oběma roky: 2 roky.',
    );
  });

  it('describes a fall without a double negative', () => {
    const texts = single(2000, 2001, wage);

    expect(texts.sentence).toBe(
      'Vzhledem k vývoji průměrné mzdy odpovídá 1 000 Kč z roku 2000 částce 900 Kč v roce 2001.',
    );
    expect(texts.secondary).toBe(
      'Pokles průměrné mzdy mezi lety 2000 a 2001: o 10,0 %, v průměru o 10,0 % ročně.',
    );
  });

  it('describes no change', () => {
    const flat = { ...wage, values: { ...wage.values, 2001: { v: 10_000 } } };

    expect(single(2000, 2001, flat).secondary).toBe(
      'Vývoj průměrné mzdy mezi lety 2000 a 2001: prakticky beze změny.',
    );
  });

  it('sums amounts by year', () => {
    const texts = multi(everyYear(2000, 2001), 2002, wage);

    expect(texts.sentence).toBe(
      'Vzhledem k vývoji průměrné mzdy odpovídají částky z let 2000–2001 (nominálně 2 000 Kč) částce 8 444 Kč v roce 2002.',
    );
    expect(texts.explanation).toBe(
      'Nominální součet sčítá částky tak, jak byly. Druhý součet každou z nich nejdřív upraví podle toho, jak se do roku 2002 změnila výše průměrné mzdy, a teprve potom je sečte.',
    );
  });

  it('uses the future tense for estimated years', () => {
    const forecast: SeriesFile = {
      ...wage,
      last_final_year: 2001,
      values: { ...wage.values, 2002: { v: 40_000, status: 'forecast', source: 'MF' } },
    };

    expect(single(2000, 2002, forecast).sentence).toBe(
      'Vzhledem k vývoji průměrné mzdy bude 1 000 Kč z roku 2000 odpovídat přibližně částce 4 000 Kč v roce 2002 (podle prognózy MF).',
    );
    expect(multi(everyYear(2000, 2001), 2002, forecast).sentence).toBe(
      'Vzhledem k vývoji průměrné mzdy budou částky z let 2000–2001 (nominálně 2 000 Kč) odpovídat přibližně částce 8 444 Kč v roce 2002 (podle prognózy MF).',
    );
    expect(multi(everyYear(2000, 2001), 2002, forecast).explanation).toContain(
      'jak se do roku 2002 podle odhadu změní výše průměrné mzdy',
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
