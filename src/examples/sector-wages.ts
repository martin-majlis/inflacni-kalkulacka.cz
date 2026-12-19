import { ANNUAL_CPI, csu } from './sources';
import type { Example } from './types';

/** Research 4.3: average gross monthly wage by industry (ČSÚ MZDR, the series `wage`). */
const SECTOR_WAGES: Example = {
  id: 'mzdy-odvetvi',
  title: 'Mzdy v pohostinství a ve financích 2000 a 2025',
  shows:
    'Jak se od roku 2000 změnila průměrná mzda ve dvou odvětvích: v ubytování, stravování a pohostinství a v peněžnictví a pojišťovnictví. V roce 2025 bylo pohostinství odvětvím s nejnižší průměrnou mzdou. Odkazy ukazují změnu v korunách i po započtení inflace.',
  unit: 'Kč/měsíc',
  definition:
    'Průměrná hrubá měsíční mzda v odvětví (CZ-NACE I a K) v Kč, přepočtené počty zaměstnanců, zaokrouhleno na celé koruny.',
  sources: [csu('MZDR', 'Průměrné mzdy podle odvětví')],
  caveats: [
    'Roky 2012 a 2013 se jako počáteční ani koncový rok nepoužívají: ve financích mzda mezi nimi klesla, příčinu autor stránky neověřil.',
    'ČSÚ může údaje posledních let revidovat, například hodnota za rok 2025 se od zveřejnění změnila.',
    'Řada podle CZ-NACE není srovnatelná se staršími daty podle OKEČ, proto začíná rokem 2000.',
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    {
      id: 'pohostinstvi',
      label: 'Ubytování, stravování a pohostinství',
      series: 'cpi',
      values: [
        { year: 2000, amount: 7526 },
        { year: 2025, amount: 28_467 },
      ],
      title: 'Mzda v pohostinství 2000 a 2025 (Kč za měsíc)',
      desc: 'Průměrná hrubá měsíční mzda v ubytování, stravování a pohostinství (CZ-NACE I), zdroj ČSÚ, sada MZDR. Údaje posledních let může ČSÚ revidovat.',
    },
    {
      id: 'penezni',
      label: 'Peněžnictví a pojišťovnictví',
      series: 'cpi',
      values: [
        { year: 2000, amount: 25_125 },
        { year: 2025, amount: 80_041 },
      ],
      title: 'Mzda v peněžnictví 2000 a 2025 (Kč za měsíc)',
      desc: 'Průměrná hrubá měsíční mzda v peněžnictví a pojišťovnictví (CZ-NACE K), zdroj ČSÚ, sada MZDR. Údaje posledních let může ČSÚ revidovat.',
    },
  ],
};

export { SECTOR_WAGES };
