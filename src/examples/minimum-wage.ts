import { ANNUAL_CPI, MPSV_LICENCE, RETRIEVED } from './sources';
import type { Example } from './types';

const VALUES = [
  { year: 2001, amount: 5000 },
  { year: 2025, amount: 20_800 },
] as const;

/** Research 4.1: minimum wage, MPSV, value valid on 1 January. */
const MINIMUM_WAGE: Example = {
  id: 'minimalni-mzda',
  title: 'Minimální mzda 2001 a 2025',
  shows:
    'Jak se změnila minimální mzda od roku 2001 v korunách, po započtení inflace a ve srovnání s růstem průměrné mzdy. Podobně lze porovnat jakoukoli řadu, která se mění po skocích.',
  definition:
    'Minimální mzda v Kč za měsíc (týdenní doba 40 hodin), platná k 1. lednu daného roku.',
  sources: [
    {
      institution: 'MPSV',
      name: 'Přehled o vývoji částek minimální mzdy',
      url: 'https://mpsv.gov.cz/web/cz/prehled-o-vyvoji-castek-minimalni-mzdy',
      retrieved: RETRIEVED,
      licence: MPSV_LICENCE,
    },
  ],
  caveats: [
    'Použita je hodnota k 1. lednu a porovnává se s ročním průměrem inflace, což je zjednodušení. Tabulka MPSV uvádí i změny uprostřed roku (1999, 2000, 2006 a 2013).',
    'Začátek v roce 2001 následuje po roce 2000, kdy se minimální mzda zvyšovala dvakrát. Výsledek závisí na zvolených letech.',
    'Rok 2026 se jako koncový nepoužívá: inflace pro něj je prognóza ČNB.',
    'Výslovné potvrzení licence MPSV chybí, použitelnost vychází z toho, že jde o obsah právního předpisu.',
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    {
      id: 'cpi',
      label: 'Po započtení inflace',
      series: 'cpi',
      values: VALUES,
      title: 'Minimální mzda 2001 a 2025 (Kč za měsíc)',
      desc: 'Minimální mzda platná k 1. lednu, zdroj MPSV. Roční průměr inflace se porovnává s lednovou hodnotou, což je zjednodušení. Ukázka dat, ne doporučení.',
    },
    {
      id: 'wage',
      label: 'Vůči růstu průměrné mzdy',
      series: 'wage',
      values: VALUES,
      title: 'Minimální mzda 2001 a 2025 vůči průměrné mzdě',
      desc: 'Minimální mzda k 1. lednu (MPSV) upravená podle růstu průměrné mzdy (ČSÚ) místo inflace. Hodnota k jednomu dni se porovnává s ročním průměrem, což je zjednodušení.',
    },
  ],
};

export { MINIMUM_WAGE };
