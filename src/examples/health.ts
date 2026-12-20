import { EUROSTAT_LICENCE, ANNUAL_CPI, RETRIEVED } from './sources';
import { UNIT_NOTE, pair, sumLink } from './budget';
import type { Table } from './budget';
import type { Example, GrowthLink } from './types';

/** COFOG GF07 Health, sector S13, billions of crowns (research 4.0, 4.3). */
const TABLE: Table = [
  [2010, 309.68],
  [2011, 311.12],
  [2012, 315.41],
  [2013, 314.26],
  [2014, 328.62],
  [2015, 348.95],
  [2016, 356.24],
  [2017, 377.95],
  [2018, 405.41],
  [2019, 437.82],
  [2020, 533.63],
  [2021, 601.12],
  [2022, 618.72],
  [2023, 677.87],
  [2024, 727.67],
];

function growth(series: 'cpi' | 'wage', label: string): GrowthLink {
  return {
    id: series,
    label,
    series,
    values: pair(TABLE, 2010, 2024),
    title:
      series === 'wage'
        ? 'Veřejné výdaje na zdravotnictví vůči mzdám 2010–2024 (mld. Kč)'
        : 'Veřejné výdaje na zdravotnictví 2010–2024 (mld. Kč)',
    desc: `Zdroj uvádí mld. Kč, odkaz má celé koruny. Výdaje sektoru vládních institucí na zdravotnictví (COFOG GF07, Eurostat).${series === 'wage' ? ' Srovnání s průměrnou mzdou.' : ''} Řada končí rokem 2024.`,
  };
}

/** Research 4.3: general government expenditure on health, COFOG GF07. */
const HEALTH: Example = {
  group: 'budget',
  id: 'zdravotnictvi',
  title: 'Veřejné výdaje na zdravotnictví 2010–2024',
  shows:
    'Výdaje sektoru vládních institucí na zdravotnictví podle klasifikace COFOG v nominální i reálné podobě a ve srovnání s růstem průměrné mzdy.',
  unit: 'mld. Kč',
  definition:
    'Celkové výdaje sektoru vládních institucí (S13) na funkci GF07 Zdravotnictví klasifikace COFOG, v miliardách korun (Eurostat, tabulka gov_10a_exp).',
  sources: [
    {
      institution: 'Eurostat',
      name: 'COFOG, tabulka gov_10a_exp (GF07 Health, sektor S13, celkové výdaje, mil. Kč)',
      url: 'https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table',
      retrieved: RETRIEVED,
      licence: EUROSTAT_LICENCE,
    },
  ],
  derived:
    'Hodnota v miliardách korun je údaj Eurostatu v milionech dělený tisícem, což spočítal autor stránky.',
  caveats: [
    'Řada končí rokem 2024, protože Eurostat k 19. 12. 2026 údaj za rok 2025 nezveřejnil. Cílový rok přepočtu je 2025, aby šlo příklady porovnávat; reálná změna na něm nezávisí.',
    'Mezi roky 2019 a 2020 výdaje vzrostly ze 437,82 na 533,63 mld. Kč. Příčinu stránka neuvádí.',
    'Jde o sektor vládních institucí (stát, obce, kraje a fondy sociálního zabezpečení). Zda do něj spadají i zdravotní pojišťovny, autor stránky neověřil. Eurostat může hodnoty zpětně upravit.',
    'Nejde o výdaje kapitoly Ministerstvo zdravotnictví, ta je jen zlomkem těchto výdajů.',
    UNIT_NOTE,
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    growth('cpi', 'Od roku 2010 do roku 2024 (inflace)'),
    growth('wage', 'Od roku 2010 do roku 2024 (vůči mzdám)'),
    sumLink(TABLE, [2010, 2024], {
      id: 'po-letech',
      label: 'Součet po letech 2010–2024',
      title: 'Veřejné výdaje na zdravotnictví po letech 2010–2024 (mld. Kč)',
      desc: 'Zdroj uvádí mld. Kč, odkaz má celé koruny. Výdaje sektoru vládních institucí na zdravotnictví (COFOG GF07, Eurostat) po letech, přepočtené do cen roku 2025 a sečtené.',
    }),
  ],
};

export { HEALTH };
