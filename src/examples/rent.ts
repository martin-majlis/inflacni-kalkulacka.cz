import { csu } from './sources';
import type { Example } from './types';

/** IKA-98: the rent clause. The rent is an invented round amount, only the rates are real. */
const RENT: Example = {
  id: 'najem',
  title: 'Nájemné s inflační doložkou 2022 až 2026',
  shows:
    'Jak by se zvýšilo nájemné 15\u00A0000\u00A0Kč za měsíc, naposledy upravené v roce 2022, kdyby se každý rok zvyšovalo o průměrnou roční míru inflace předchozího roku. Částka je smyšlená, aby šel vidět postup. Jde o pomůcku k výpočtu, ne o právní radu.',
  unit: 'Kč/měsíc',
  definition:
    'Měsíční nájemné v Kč. Zvýšení v roce t je průměrná roční míra inflace roku t − 1 podle ČSÚ, výsledek se po každém roce zaokrouhlí na celé koruny.',
  sources: [csu('CEN0101H', 'Míry inflace, průměrná roční míra inflace')],
  caveats: [
    'Znění inflační doložky ve smlouvě může být jiné: jiný ukazatel (například prosincová inflace), strop zvýšení nebo jiný měsíc úpravy. Ověřte znění své smlouvy.',
    'Počítají se jen roky s konečnou mírou inflace, nic se nedopočítává z prognózy.',
    'Použitá je průměrná roční míra inflace ČSÚ za celý spotřební koš. Smlouva se jí řídí jen tehdy, když to v doložce stojí.',
  ],
  target: 2026,
  links: [
    {
      id: 'dolozka',
      label: 'Nájemné 15 000 Kč upravené v roce 2022, zvýšení do roku 2026',
      mode: 'rent',
      series: 'cpi',
      amount: 15_000,
      year: 2022,
      title: 'Nájemné s inflační doložkou, 15 000 Kč z roku 2022',
      desc: 'Zvýšení podle průměrné roční míry inflace ČSÚ za předchozí rok, 2023 až 2026. Smyšlená částka; ověřte znění své smlouvy.',
    },
  ],
};

export { RENT };
