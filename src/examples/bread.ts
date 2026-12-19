import { ANNUAL_CPI, csu } from './sources';
import type { Example } from './types';

/** Research 4.5: caraway bread, only the part 2021-2025 that lies after the breaks of the data. */
const BREAD: Example = {
  id: 'chleb',
  title: 'Chléb konzumní kmínový 2021 a 2025',
  shows:
    'Jak se od roku 2021 změnila průměrná cena kilogramu chleba v korunách a po započtení inflace. Příklad používá jen roky od 2021, protože starší data ČSÚ mají jinou strukturu.',
  unit: 'Kč/kg',
  definition: 'Průměrná spotřebitelská cena chleba konzumního kmínového v Kč za 1 kg, Česko.',
  sources: [csu('CEN0101D', 'Průměrné spotřebitelské ceny vybraných druhů zboží (do 2025)')],
  derived:
    'Roční hodnota je prostý průměr 12 měsíčních cen, který z dat ČSÚ spočítal autor stránky. ČSÚ ji takto nezveřejňuje.',
  caveats: [
    'Od ledna 2019 ČSÚ změnil strukturu publikovaných dat a uváděné ceny mají orientační charakter. V datech je další zlom v lednu 2021, proto příklad začíná rokem 2021.',
    'Šetření průměrných cen potravin bylo ke konci roku 2025 zrušeno a od roku 2026 je jiná sada (CEN0101N), která se s touto řadou nespojuje.',
    'Delší období od roku 2009 leží přes oba zlomy, proto se nenabízí. Příčinu zdražení stránka neuvádí.',
    ANNUAL_CPI,
  ],
  target: 2025,
  links: [
    {
      id: 'cpi',
      label: 'Po započtení inflace',
      series: 'cpi',
      values: [
        { year: 2021, amount: 29.15 },
        { year: 2025, amount: 44.39 },
      ],
      title: 'Chléb konzumní kmínový 2021 a 2025 (Kč za 1 kg)',
      desc: 'Roční průměr měsíčních cen (odvozeno z dat ČSÚ, sada CEN0101D). Ceny jsou orientační a řada se změnila v letech 2019 a 2021; šetření skončilo koncem roku 2025.',
    },
  ],
};

export { BREAD };
