/**
 * Czech texts of the section "Jak jsme to spočítali" (IKA-96): the formula and the chain of
 * the coefficient. The numbers come from the calculation and are only formatted here. Pure.
 */
import type { Steps } from '../calc/steps';
import type { SeriesFile } from '../data/types';
import { fmtAmountInput, fmtCoef, fmtDigits, fmtKc, fmtKcDecimal } from '../format/number';
import { fmtPercentChange } from './table';

const SUMMARY = 'Jak jsme to spočítali';
const METHODOLOGY_LABEL = 'Podrobnosti v Metodice';
/** Relative, so that it stays inside the alias /beta/. */
const METHODOLOGY_URL = './metodika/';
const MAX_DECIMALS = 10;
const YEAR_HEADING = 'Rok';
const FORECAST_NOTE =
  'Řádky označené „prognóza“ nebo „odhad“ nejsou oficiální data. Výsledek na nich závisí, proto je také jen odhadem.';
const ROUNDING_NOTE =
  'Počítá se v plné přesnosti, zaokrouhluje se až při zobrazení: částky na celé koruny, koeficient na tři desetinná místa. Hodnoty v tabulce jsou zaokrouhlené jen pro čtení. V řádku s násobením je koeficient uveden na tolik míst, aby součin vyšel na haléře (úplná hodnota má ještě další místa).';
const PRINT_NOTE =
  'Při tisku zůstávají řádky jednotlivých let sbalené, jejich částky jsou v nadpisech řádků.';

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
    : [YEAR_HEADING, 'Míra inflace', 'Činitel', `Součin od ${lower}`];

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

/**
 * The coefficient with enough decimals for the amount, so that `amount × k` is right to the
 * halíř: `2,14498` for 1 000 Kč. A hand calculation then agrees with the line.
 */
function coefficientFor(k: number, amount: number): string {
  const size = Math.max(Math.abs(amount), 1);
  const wanted = Math.ceil(Math.log10(size)) + 3;
  const text = fmtDigits(k, Math.min(wanted, MAX_DECIMALS));
  // Trailing zeros add nothing (`4,000000`), but three decimals stay, as in the result.
  return text.replace(/(?<=,\d{3,})0+$/u, '');
}

/** `1 000 Kč × 2,14498 = 2 144,98 Kč, po zaokrouhlení 2 145 Kč.` */
function resultLine(amount: number, k: number): string {
  const exact = amount * k;
  const product = `${fmtKc(amount)} × ${coefficientFor(k, amount)} = ${fmtKcDecimal(exact)}`;
  const whole = fmtKcDecimal(exact).endsWith(',00\u00A0Kč');
  return whole ? `${product}.` : `${product}, po zaokrouhlení ${fmtKc(exact)}.`;
}

export {
  coefficientFor,
  coefficientLine,
  FORECAST_NOTE,
  formulaOf,
  heading,
  levelCells,
  METHODOLOGY_LABEL,
  METHODOLOGY_URL,
  PRINT_NOTE,
  resultLine,
  ROUNDING_NOTE,
  sameYear,
  SUMMARY,
};
