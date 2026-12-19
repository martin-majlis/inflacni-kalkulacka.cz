import { ANNUAL_CPI, csu } from './sources';
import type { Example } from './types';

const VALUES = [
  { year: 2010, amount: 10_138 },
  { year: 2025, amount: 21_175 },
] as const;

/** Research 4.2: average full old-age pension, solo, December (ČSÚ WSZB03, data of ČSSZ). */
const PENSION: Example = {
  id: 'duchod',
  title: 'Průměrný starobní důchod 2010 a 2025',
  shows:
    'Jak se změnil průměrný plný starobní důchod od roku 2010 v korunách, po započtení inflace a ve srovnání s růstem průměrné mzdy. Dvě srovnání mohou dopadnout různě.',
  unit: 'Kč/měsíc',
  definition:
    'Průměrná měsíční výše plného starobního důchodu vyplaceného samostatně (sólo), vždy za prosinec daného roku.',
  sources: [csu('WSZB03', 'Průměrná měsíční výše důchodů a příjemci důchodu (data ČSSZ)')],
  caveats: [
    'Jde o prosincovou hodnotu, která se porovnává s ročním průměrem inflace. To je zjednodušení.',
    'Zahrnuje jen důchody vyplácené ČSSZ (civilní sektor, bez ozbrojených složek) a jen plný starobní důchod, nikoli poměrný.',
    'Z dat je vidět skok v letech 2022 a 2023. Jeho příčinu autor stránky z otevřených zdrojů nepotvrdil, proto ji stránka neuvádí.',
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    {
      id: 'cpi',
      label: 'Po započtení inflace',
      series: 'cpi',
      values: VALUES,
      title: 'Průměrný starobní důchod 2010 a 2025 (Kč za měsíc)',
      desc: 'Průměrný plný starobní důchod (sólo) za prosinec, zdroj ČSÚ (data ČSSZ). Prosincová hodnota se porovnává s ročním průměrem inflace, což je zjednodušení.',
    },
    {
      id: 'wage',
      label: 'Vůči růstu průměrné mzdy',
      series: 'wage',
      values: VALUES,
      title: 'Průměrný starobní důchod 2010 a 2025 vůči průměrné mzdě',
      desc: 'Průměrný plný starobní důchod (sólo) za prosinec, zdroj ČSÚ (data ČSSZ), upravený podle růstu průměrné mzdy. Prosincová hodnota se porovnává s ročním průměrem.',
    },
  ],
};

export { PENSION };
