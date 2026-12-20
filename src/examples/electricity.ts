import { ANNUAL_CPI, csu } from './sources';
import type { Example } from './types';

/** Research 4.7: household electricity, list price and realised price (ČSÚ CEN0101K). */
const ELECTRICITY: Example = {
  id: 'elektrina',
  title: 'Elektřina pro domácnosti: ceníková a realizovaná cena',
  shows:
    'Že cena není jedna věc. Ve dvou řadách téhož zdroje, ceníkové a realizované ceně elektřiny, se rok 2022 liší výrazně. Odkazy ukazují změnu mezi lety 2021 a 2022 i mezi lety 2021 a 2025.',
  unit: 'Kč/MWh',
  definition:
    'Cena elektřiny pro domácnosti v Kč za MWh, Česko, všechna pásma spotřeby, dvě řady: ceníková a realizovaná.',
  sources: [csu('CEN0101K', 'Ceny elektřiny pro domácnosti')],
  derived:
    'Roční hodnota je nevážený průměr dvou půlročních hodnot, který z dat ČSÚ spočítal autor stránky. ČSÚ ji takto nezveřejňuje.',
  caveats: [
    'Definice realizované ceny a jejího vztahu ke státním opatřením nebyla ověřena a stránka ji nevysvětluje.',
    'Řada má jen 5 let (od roku 2021) a roční hodnota je prostý, nevážený průměr půlroků.',
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    {
      id: 'list-2022',
      note: 'Odvozeno autorem stránky: roky 2021 a 2022 zvolil autor z dat ČSÚ, výzkum uvádí jen změnu 2021 až 2025.',
      label: 'Ceníková cena, 2021 a 2022',
      series: 'cpi',
      values: [
        { year: 2021, amount: 5015.5 },
        { year: 2022, amount: 8567.5 },
      ],
      title: 'Ceníková cena elektřiny pro domácnosti 2021 a 2022 (Kč za MWh)',
      desc: 'Roční průměr dvou půlročních ceníkových cen (odvozeno z dat ČSÚ, sada CEN0101K). Definici realizované ceny, kterou ukazuje druhý odkaz, se nepodařilo ověřit.',
    },
    {
      id: 'real-2022',
      note: 'Odvozeno autorem stránky: roky 2021 a 2022 zvolil autor z dat ČSÚ, výzkum uvádí jen změnu 2021 až 2025.',
      label: 'Realizovaná cena, 2021 a 2022',
      series: 'cpi',
      values: [
        { year: 2021, amount: 4735.4 },
        { year: 2022, amount: 4742.8 },
      ],
      title: 'Realizovaná cena elektřiny pro domácnosti 2021 a 2022 (Kč za MWh)',
      desc: 'Roční průměr dvou půlročních realizovaných cen (odvozeno z dat ČSÚ, sada CEN0101K). Definice realizované ceny a její vztah ke státním opatřením nebyly ověřeny.',
    },
    {
      id: 'list-2025',
      label: 'Ceníková cena, 2021 a 2025',
      series: 'cpi',
      values: [
        { year: 2021, amount: 5015.5 },
        { year: 2025, amount: 7671.5 },
      ],
      title: 'Ceníková cena elektřiny pro domácnosti 2021 a 2025 (Kč za MWh)',
      desc: 'Roční průměr dvou půlročních ceníkových cen (odvozeno z dat ČSÚ, sada CEN0101K). Řada má jen 5 let a výsledek závisí na zvolených letech.',
    },
    {
      id: 'real-2025',
      label: 'Realizovaná cena, 2021 a 2025',
      series: 'cpi',
      values: [
        { year: 2021, amount: 4735.4 },
        { year: 2025, amount: 7791.35 },
      ],
      title: 'Realizovaná cena elektřiny pro domácnosti 2021 a 2025 (Kč za MWh)',
      desc: 'Roční průměr dvou půlročních realizovaných cen (odvozeno z dat ČSÚ, sada CEN0101K). Definice realizované ceny nebyla ověřena; řada má jen 5 let.',
    },
  ],
};

export { ELECTRICITY };
