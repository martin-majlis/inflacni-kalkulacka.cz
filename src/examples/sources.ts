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

export { ANNUAL_CPI, DATA_VERSION, MPSV_LICENCE, RETRIEVED, csu };
