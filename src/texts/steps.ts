/**
 * Czech texts of the section "Jak jsme to spočítali" (IKA-96): the formula and the chain of
 * the coefficient. The numbers come from the calculation and are only formatted here. Pure.
 */
import type { Steps } from '../calc/steps';
import type { SeriesFile } from '../data/types';
import { fmtAmountInput, fmtCoef, fmtKc, fmtKcDecimal } from '../format/number';
import { fmtPercentChange } from './table';

const SUMMARY = 'Jak jsme to spočítali';
const METHODOLOGY_LABEL = 'Podrobnosti v Metodice';
const METHODOLOGY_URL = '/metodika/';
const YEAR_HEADING = 'Rok';
const FORECAST_NOTE =
  'Řádky označené „prognóza“ nebo „odhad“ nejsou oficiální data. Výsledek na nich závisí, proto je také jen odhadem.';
const ROUNDING_NOTE =
  'Počítá se v plné přesnosti, zaokrouhluje se až při zobrazení: částky na celé koruny, koeficient na tři desetinná místa. Mezivýsledky v tabulce jsou zaokrouhlené jen pro čtení.';

/** The coefficient from a rate series is the product of the yearly factors, from a level series a ratio. */
const formulaOf = (file: SeriesFile): string =>
  file.terms === 'level_growth'
    ? `Koeficient k(Y → T) = H(T) / H(Y), kde H(rok) je hodnota řady „${file.name}“ v daném roce. Částka v roce Y se vynásobí koeficientem.`
    : 'Koeficient k(Y → T) = I(T) / I(Y), kde I(rok) je úroveň cen. Úroveň cen vzniká skládáním ročních měr inflace: každý rok se násobí činitelem 1 + míra / 100. Částka v roce Y se vynásobí koeficientem.';

const sameYear = (year: number): string =>
  `Výchozí i cílový rok je ${year}, proto je koeficient 1,000× a částka se nemění.`;

const heading = (file: SeriesFile, kind: Steps['kind'], lower: number): readonly string[] =>
  kind === 'level'
    ? [YEAR_HEADING, `Hodnota (${file.unit})`, 'Změna oproti předchozímu roku']
    : [YEAR_HEADING, 'Míra inflace', 'Činitel (1 + míra / 100)', `Součin od roku ${lower}`];

const levelCells = (level: number, changePct: number | null): readonly string[] => [
  fmtAmountInput(level),
  changePct === null ? '–' : fmtPercentChange(changePct),
];

/** `k(2025 → 2000) = 1 / 2,145 = 0,466×`, or the ratio of the two values of a level series. */
function coefficientLine({
  kind,
  from,
  to,
  reversed,
  chain,
  fromLevel,
  toLevel,
  k,
}: Steps): string {
  const head = `k(${from} → ${to}) =`;
  if (kind === 'level') {
    return `${head} ${fmtAmountInput(toLevel)} / ${fmtAmountInput(fromLevel)} = ${fmtCoef(k)}`;
  }
  return reversed
    ? `${head} 1 / ${fmtCoef(chain)} = ${fmtCoef(k)} (zpět v čase se řetěz dělí)`
    : `${head} součin činitelů = ${fmtCoef(k)}`;
}

/** `1 000 Kč × 2,145 = 2 144,98 Kč, po zaokrouhlení 2 145 Kč.` */
function resultLine(amount: number, k: number): string {
  const exact = amount * k;
  const product = `${fmtKc(amount)} × ${fmtCoef(k).replace('×', '')} = ${fmtKcDecimal(exact)}`;
  const whole = fmtKcDecimal(exact).endsWith(',00\u00A0Kč');
  return whole ? `${product}.` : `${product}, po zaokrouhlení ${fmtKc(exact)}.`;
}

export {
  coefficientLine,
  FORECAST_NOTE,
  formulaOf,
  heading,
  levelCells,
  METHODOLOGY_LABEL,
  METHODOLOGY_URL,
  resultLine,
  ROUNDING_NOTE,
  sameYear,
  SUMMARY,
};
