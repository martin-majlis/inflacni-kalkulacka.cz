/** Shared licences and the date of the research (docs/examples-research.md). */
import type { ExampleSource, Licence } from './types';

/** The data version the verified links point to; the values were checked against it. */
const DATA_VERSION = '2026-12-15';
/** The values of the examples were downloaded and checked on this day. */
const RETRIEVED = '2026-12-19';

const CSU_LICENCE: Licence = {
  text: 'CC BY 4.0, podmínky ČSÚ',
  url: 'https://csu.gov.cz/podminky_pro_vyuzivani_a_dalsi_zverejnovani_statistickych_udaju_csu',
};

const MPSV_LICENCE: Licence = {
  text: 'Stránka MPSV licenci neuvádí. Výše minimální mzdy je ustanovení právního předpisu (nařízení vlády č. 567/2006 Sb.), který podle § 3 písm. a) zákona č. 121/2000 Sb. není chráněn autorským právem.',
};

const MF_LICENCE: Licence = {
  text: 'Licenci souborů MF ČR autor stránky neověřil; jde o veřejné rozpočtové údaje.',
};

const EUROSTAT_LICENCE: Licence = {
  text: 'Podmínky opakovaného použití Eurostatu',
  url: 'https://ec.europa.eu/eurostat/web/main/help/copyright-notice',
};

/** MF ČR, Státní závěrečný účet: the page of the state budget execution (`path` narrows it to a year). */
function szu(name: string, path = ''): ExampleSource {
  return {
    institution: 'MF ČR',
    name,
    url: `https://www.mfcr.cz/cs/rozpoctova-politika/statni-rozpocet/plneni-statniho-rozpoctu${path}`,
    retrieved: RETRIEVED,
    licence: MF_LICENCE,
  };
}

/** A dataset of ČSÚ (open data), by its code and name. */
function csu(code: string, name: string): ExampleSource {
  return {
    institution: 'ČSÚ',
    name: `sada ${code}, ${name}`,
    url: `https://data.csu.gov.cz/opendata/sady/${code}`,
    retrieved: RETRIEVED,
    licence: CSU_LICENCE,
  };
}

/** Appended to the caveats of every example: all real changes are against the annual inflation. */
const ANNUAL_CPI =
  'Reálná změna se počítá vůči průměrné roční míře inflace ČSÚ za celý spotřební koš.';

export { ANNUAL_CPI, DATA_VERSION, EUROSTAT_LICENCE, MPSV_LICENCE, RETRIEVED, csu, szu };
