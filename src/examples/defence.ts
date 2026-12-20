import { DRAFT_2025, SZU_DERIVED, SZU_SOURCES, UNIT_NOTE, pair, sumLink } from './budget';
import type { Table } from './budget';
import { ANNUAL_CPI } from './sources';
import type { Example, GrowthLink } from './types';

/** Chapter 307 Ministerstvo obrany, billions of crowns (research 4.0, 4.1). */
const TABLE: Table = [
  [2010, 50.84],
  [2011, 45.71],
  [2012, 42.94],
  [2013, 41.46],
  [2014, 41.07],
  [2015, 47.34],
  [2016, 45.67],
  [2017, 52.91],
  [2018, 59.8],
  [2019, 68.32],
  [2020, 74.31],
  [2021, 84.94],
  [2022, 90.81],
  [2023, 100.7],
  [2024, 158.96],
  [2025, 155.95],
];

function growth(from: number, label: string, desc: string): GrowthLink {
  return {
    id: `od-${from}`,
    label,
    series: 'cpi',
    values: pair(TABLE, from, 2025),
    title: `Výdaje kapitoly Ministerstvo obrany ${from}–2025 (mld. Kč)`,
    desc: `Zdroj uvádí mld. Kč, odkaz má celé koruny. Skutečné výdaje kapitoly 307 (státní závěrečný účet). ${desc} Rok 2025: vládní návrh závěrečného účtu.`,
  };
}

/** Research 4.1: expenditure of the chapter of the Ministry of Defence. */
const DEFENCE: Example = {
  group: 'budget',
  id: 'obrana',
  title: 'Výdaje kapitoly Ministerstvo obrany 2010–2025',
  shows:
    'Skutečné výdaje kapitoly 307 Ministerstvo obrany ve státním rozpočtu v nominální i reálné podobě. Dva odkazy se liší jen počátečním rokem a ukazují, že výsledek na něm závisí.',
  unit: 'mld. Kč',
  definition:
    'Skutečné výdaje celkem (běžné i kapitálové) kapitoly 307 Ministerstvo obrany ve státním rozpočtu, v miliardách korun. Nejde o definici výdajů na obranu podle NATO.',
  sources: SZU_SOURCES,
  derived: SZU_DERIVED,
  caveats: [
    'Výsledek závisí na počátečním roce: rok 2014 je nejnižší hodnota řady, rok 2010 je výchozí rok celé řady. Proto jsou uvedeny oba.',
    'Od roku 2023 do roku 2024 se výdaje zvýšily ze 100,70 na 158,96 mld. Kč (kapitálové výdaje z 27,10 na 63,72 mld. Kč). Příčinu stránka neuvádí. V roce 2023 kapitola vyčerpala 92,5 % rozpočtu po změnách.',
    'Mezi roky 2024 a 2025 výdaje klesly ze 158,96 na 155,95 mld. Kč.',
    'Jde o výdaje kapitoly, ne o výdaje sektoru vládních institucí (COFOG). V roce 2024 se obě hodnoty liší o 54 mld. Kč a rozdíl z uvedených zdrojů nelze vysvětlit, proto se řady nemíchají.',
    DRAFT_2025,
    UNIT_NOTE,
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    growth(2014, 'Od roku 2014 (nejnižší hodnota řady)', 'Rok 2014 je nejnižší bod řady.'),
    growth(2010, 'Od roku 2010 (začátek řady)', 'Rok 2010 je začátek řady.'),
    sumLink(TABLE, [2010, 2025], {
      id: 'po-letech',
      label: 'Součet po letech 2010–2025',
      title: 'Výdaje kapitoly Ministerstvo obrany po letech 2010–2025 (mld. Kč)',
      desc: 'Zdroj uvádí mld. Kč, odkaz má celé koruny. Výdaje kapitoly 307 po letech přepočtené do cen roku 2025 a sečtené. Rok 2025: vládní návrh závěrečného účtu.',
    }),
  ],
};

export { DEFENCE };
