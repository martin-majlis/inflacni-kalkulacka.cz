import { DRAFT_2025, SZU_DERIVED, SZU_SOURCES, UNIT_NOTE, pair, sumLink } from './budget';
import type { Table } from './budget';
import { ANNUAL_CPI } from './sources';
import type { Example, GrowthLink } from './types';

/** Section 321 Vysokoškolské vzdělávání of the state budget, billions of crowns (research 4.2). */
const TABLE: Table = [
  [2010, 32.3],
  [2011, 34.19],
  [2012, 34.28],
  [2013, 34.26],
  [2014, 32.82],
  [2015, 33.72],
  [2016, 31.94],
  [2017, 33.8],
  [2018, 47.49],
  [2019, 46.39],
  [2020, 45.64],
  [2021, 47.71],
  [2022, 45.93],
  [2023, 47.81],
  [2024, 53.97],
  [2025, 63.73],
];

interface Variant {
  readonly from: number;
  readonly to: number;
  readonly series: 'cpi' | 'wage';
  readonly label: string;
}

function growth({ from, to, series, label }: Variant): GrowthLink {
  const [a, b] = pair(TABLE, from, to);
  return {
    id: `${series}-${from}-${to}`,
    label,
    series,
    values: [a, b],
    title:
      series === 'wage'
        ? `Státní výdaje na vysoké školy vůči mzdám ${from}–${to} (mld. Kč)`
        : `Státní výdaje na vysokoškolské vzdělávání ${from}–${to} (mld. Kč)`,
    desc: `Zdroj uvádí mld. Kč, odkaz má celé koruny. Skutečné výdaje státního rozpočtu (§ 321, vysokoškolské vzdělávání).${series === 'wage' ? ' Srovnání s průměrnou mzdou.' : ''}${to === 2025 ? ' Rok 2025: vládní návrh závěrečného účtu.' : ''}`,
  };
}

/** Research 4.2: state expenditure on tertiary education. */
const UNIVERSITIES: Example = {
  group: 'budget',
  id: 'vysoke-skoly',
  title: 'Státní výdaje na vysokoškolské vzdělávání 2010–2025',
  shows:
    'Skutečné výdaje státního rozpočtu na vysokoškolské vzdělávání (§ 321) v nominální i reálné podobě. Odkazy končí jednou v roce 2024 a jednou v roce 2025, protože výsledek na koncovém roce výrazně závisí.',
  unit: 'mld. Kč',
  definition:
    'Skutečné výdaje celkem státního rozpočtu v odvětvovém třídění, řádek 321 Vysokoškolské vzdělávání, v miliardách korun. Zahrnuje celý státní rozpočet (nejen kapitolu MŠMT), výzkum na vysokých školách a výdaje hrazené z rozpočtu EU.',
  sources: SZU_SOURCES,
  derived: SZU_DERIVED,
  caveats: [
    'Výsledek závisí na koncovém roce: do roku 2024 vychází reálná změna řádově jinak než do roku 2025. Proto jsou uvedeny oba koncové roky.',
    'Mezi roky 2017 a 2018 výdaje skokem vzrostly (33,80 na 47,49 mld. Kč). Z toho asi 5 mld. Kč tvoří výzkum na vysokých školách; zbytek a příčinu stránka neuvádí. Proto je uvedena i varianta od roku 2017.',
    'Skok mezi roky 2024 a 2025 (53,97 na 63,73 mld. Kč) je jen ve vládním návrhu závěrečného účtu, jeho příčinu stránka neuvádí.',
    DRAFT_2025,
    UNIT_NOTE,
    ANNUAL_CPI,
    'Varianty „vůči mzdám“ srovnávají s růstem průměrné mzdy místo inflace.',
  ],
  target: 2025,
  links: [
    growth({ from: 2010, to: 2024, series: 'cpi', label: 'Od roku 2010 do roku 2024 (inflace)' }),
    growth({ from: 2010, to: 2025, series: 'cpi', label: 'Od roku 2010 do roku 2025 (inflace)' }),
    growth({
      from: 2010,
      to: 2024,
      series: 'wage',
      label: 'Od roku 2010 do roku 2024 (vůči mzdám)',
    }),
    growth({
      from: 2010,
      to: 2025,
      series: 'wage',
      label: 'Od roku 2010 do roku 2025 (vůči mzdám)',
    }),
    growth({ from: 2017, to: 2025, series: 'cpi', label: 'Od roku 2017 do roku 2025 (inflace)' }),
    sumLink(TABLE, [2010, 2025], {
      id: 'po-letech',
      label: 'Součet po letech 2010–2025',
      title: 'Státní výdaje na vysoké školy po letech 2010–2025 (mld. Kč)',
      desc: 'Zdroj uvádí mld. Kč, odkaz má celé koruny. Výdaje státního rozpočtu na vysokoškolské vzdělávání (§ 321) po letech, přepočtené do cen roku 2025 a sečtené. Rok 2025: vládní návrh závěrečného účtu.',
    }),
  ],
};

export { UNIVERSITIES };
