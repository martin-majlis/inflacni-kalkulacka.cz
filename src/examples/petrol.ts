import { ANNUAL_CPI, csu } from './sources';
import type { Example } from './types';

/** Research 4.6: Natural 95 petrol, annual average of monthly prices (ČSÚ CEN0101J). */
const PETROL: Example = {
  id: 'benzin',
  title: 'Benzin Natural 95 v letech 2001 a 2025',
  shows:
    'Jak se od roku 2001 změnila průměrná cena litru benzinu Natural 95 v korunách a po započtení inflace. Reálná změna vychází z inflace celého spotřebního koše, ne z vývoje samotné ceny paliv.',
  unit: 'Kč/l',
  definition: 'Průměrná cena benzinu automobilového bezolovnatého Natural 95 v Kč za litr, Česko.',
  sources: [csu('CEN0101J', 'Průměrné spotřebitelské ceny pohonných hmot, měsíční')],
  derived:
    'Roční hodnota je prostý průměr 12 měsíčních cen, který z dat ČSÚ spočítal autor stránky. ČSÚ ji takto nezveřejňuje.',
  caveats: [
    'Výsledek hodně závisí na zvolených letech, například rok 2022 měl cenu výrazně vyšší než okolní roky.',
    'Metodika zjišťování nebyla dostupná, definice vychází jen z názvu sady.',
    'Od roku 2026 pokračuje jiná sada (CEN0101O), jejíž shodu definice autor stránky neověřil.',
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    {
      id: 'cpi',
      label: 'Po započtení inflace',
      series: 'cpi',
      values: [
        { year: 2001, amount: 27.25 },
        { year: 2025, amount: 34.76 },
      ],
      title: 'Benzin Natural 95 v letech 2001 a 2025 (Kč za litr)',
      desc: 'Roční průměr měsíčních cen benzinu Natural 95 (odvozeno z dat ČSÚ, sada CEN0101J). Reálná změna je vůči inflaci celého spotřebního koše a závisí na zvolených letech.',
    },
  ],
};

export { PETROL };
