import { ANNUAL_CPI, csu } from './sources';
import type { Example } from './types';

const VALUES = [
  { year: 2019, amount: 39_306 },
  { year: 2025, amount: 72_410 },
] as const;

/** Research 4.4: average purchase price of flats (ČSÚ CEN0402, data of ČÚZK). */
const FLATS: Example = {
  id: 'byty',
  title: 'Průměrná kupní cena bytů 2019 a 2025',
  shows:
    'Jak se od roku 2019 změnila průměrná kupní cena metru čtverečního bytu v Česku v korunách, po započtení inflace a ve srovnání s růstem průměrné mzdy.',
  unit: 'Kč/m²',
  definition:
    'Průměrná kupní cena bytů v Kč za metr čtvereční, Česko, všechny obce, roční hodnota.',
  sources: [csu('CEN0402', 'Průměrné kupní ceny nemovitostí, zdroj dat ČÚZK (od 2019)')],
  caveats: [
    'Řada má jen 7 let. Starší údaje jsou z jiného zdroje (MF) a jsou tříletými průměry, proto se s touto řadou nespojují.',
    'Nejde o cenu konkrétního bytu, ale o průměr za metr čtvereční, a složení prodaných bytů se mění.',
    'Pokles mezi lety 2022 a 2023 je v datech skutečný.',
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    {
      id: 'cpi',
      label: 'Po započtení inflace',
      series: 'cpi',
      values: VALUES,
      title: 'Průměrná cena bytů 2019 a 2025 (Kč za metr čtvereční)',
      desc: 'Průměrná kupní cena bytů v Česku, zdroj ČSÚ (data ČÚZK). Jde o průměr za metr čtvereční, ne o cenu konkrétního bytu; složení prodaných bytů se mění.',
    },
    {
      id: 'wage',
      label: 'Vůči růstu průměrné mzdy',
      series: 'wage',
      values: VALUES,
      title: 'Průměrná cena bytů 2019 a 2025 vůči průměrné mzdě',
      desc: 'Průměrná kupní cena bytů v Česku (Kč za metr čtvereční, ČSÚ, data ČÚZK) upravená podle růstu průměrné mzdy. Jde o průměr, ne o cenu konkrétního bytu.',
    },
  ],
};

export { FLATS };
