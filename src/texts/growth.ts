/**
 * Czech texts of UC-04 (growth / real change), UC-07 A4. "reálně", "inflace" and "ceny" belong to
 * `prices` series only. Pure functions.
 */
import type { FlaggedYear } from '../calc/convert';
import type { GrowthResult } from '../calc/growth';
import type { Terms } from '../data/types';
import { fmtKc, fmtPercent } from '../format/number';
import { forecastNoteOf } from './sentences';
import type { ForecastNote, TextSeries } from './sentences';

interface GrowthTexts {
  /** The big number: the real change in %, in crowns when there is no percentage. */
  readonly headline: string;
  /** Citable sentence; carries its own forecast note. */
  readonly sentence: string;
  readonly nominalLine: string;
  readonly realLine: string;
  /** Average yearly real change; null when there is none. */
  readonly averageLine: string | null;
  /** Null when no forecast or assumption year influences any of the numbers. */
  readonly forecastNote: ForecastNote | null;
  readonly explanation: string;
}

type Direction = 'up' | 'down' | 'none';

// Past tense also for estimated years: the two values are given ones.
const VERBS = { up: 'vzrostla', down: 'klesla' } as const;

interface Wording {
  /** Adverb of the adjusted change; '' when the context alone says it. */
  readonly realAdverb: string;
  /** What is taken into account, followed by the real change. */
  readonly context: (series: TextSeries, priceChange: number, estimate: boolean) => string;
  /** How one year's change is called, where nominal and real are the same. */
  readonly sameYear: string;
  readonly realLabel: string;
  readonly averageLabel: string;
  /** "v cenách roku 2025" / "při úrovni roku 2025". */
  readonly inYear: (year: number) => string;
  readonly explanation: (series: TextSeries) => string;
}

/** `+53,3 %`, `−1,4 %`, `0,0 %`. */
function signed(value: number, format: (value: number) => string): string {
  const text = format(value);
  return value > 0 && text !== format(0) ? `+${text}` : text;
}

const WORDINGS: Readonly<Record<Terms, Wording>> = {
  prices: {
    realAdverb: 'reálně',
    context: (_series, priceChange, estimate) =>
      `po započtení ${estimate ? 'odhadované ' : ''}inflace (ceny ${signed(priceChange, fmtPercent)})`,
    sameYear: 'reálně i nominálně',
    realLabel: 'Reálná změna',
    averageLabel: 'Průměrná roční reálná změna',
    inYear: (year) => `v cenách roku ${year}`,
    explanation: () =>
      'Nominální změna porovnává částky tak, jak jsou. Reálná změna nejdřív přepočítá obě na ceny stejného roku, takže ukazuje, o kolik víc nebo méně zboží a služeb se za ně dá koupit.',
  },
  level_growth: {
    realAdverb: '',
    context: ({ short_name: name }, levelChange, estimate) => {
      const course = levelChange < 0 ? 'vývoji' : 'růstu';
      return `vzhledem k ${estimate ? 'odhadovanému ' : ''}${course} ${name} (${signed(levelChange, fmtPercent)})`;
    },
    sameYear: 'nominálně',
    realLabel: 'Změna po zohlednění vývoje řady',
    averageLabel: 'Průměrná roční změna po zohlednění vývoje řady',
    inYear: (year) => `při úrovni roku ${year}`,
    explanation: ({ short_name: name }) =>
      `Nominální změna porovnává částky tak, jak jsou. Druhé srovnání nejdřív obě upraví podle vývoje ${name} do stejného roku, takže ukazuje, zda hodnota rostla rychleji, nebo pomaleji než ${name}.`,
  },
};

function directionOf(value: number, format: (value: number) => string): Direction {
  if (format(value) === format(0)) {
    return 'none';
  }
  return value > 0 ? 'up' : 'down';
}

/** `reálně klesla o 1,4 %`, or `se reálně prakticky nezměnila`; the adverb may be ''. */
function clause(value: number, format: (value: number) => string, adverb: string): string {
  const direction = directionOf(value, format);
  const still = value === 0 ? 'nezměnila' : 'prakticky nezměnila';
  const words =
    direction === 'none'
      ? ['se', adverb, still]
      : [adverb, `${VERBS[direction]} o ${format(Math.abs(value))}`];
  return words.filter((word) => word !== '').join(' ');
}

interface SentenceInput {
  readonly result: GrowthResult;
  readonly series: TextSeries;
  readonly wording: Wording;
  readonly estimate: boolean;
}

/** The sentence about two different years with percentages. */
function percentSentence(
  { result, series, wording, estimate }: SentenceInput,
  nominalPct: number,
  realPct: number,
): string {
  const nominal = directionOf(nominalPct, fmtPercent);
  const real = directionOf(realPct, fmtPercent);
  // "se" and the verb go around the adverb: "vzrostla nominálně o", "se nominálně nezměnila".
  const first =
    nominal === 'none'
      ? clause(nominalPct, fmtPercent, 'nominálně')
      : `${VERBS[nominal]} nominálně o ${fmtPercent(Math.abs(nominalPct))}`;
  let joint = 'ale';
  if (nominal === real) {
    joint = real === 'up' ? 'a i' : 'a';
  }
  const context = wording.context(series, result.priceChangePct, estimate);
  return `Hodnota ${first}, ${joint} ${context} ${clause(realPct, fmtPercent, wording.realAdverb)}`;
}

/** Two values of one year: there is nothing to adjust for, and no estimate is involved. */
function sameYearSentence({ result, wording }: SentenceInput): string {
  const { a, nominalPct, nominalAbs } = result;
  const opening = `Obě částky jsou z roku ${a.year}, proto se porovnávají přímo`;
  // Crowns of that year: the target year may express the same difference by another number.
  if (nominalPct === null) {
    return `${opening} v korunách roku ${a.year}: hodnota ${clause(nominalAbs, fmtKc, '')}`;
  }
  const both = wording.realAdverb === '' ? 'nominálně' : `${wording.realAdverb} i nominálně`;
  return `${opening}: hodnota ${clause(nominalPct, fmtPercent, both)}`;
}

/** Without percentages (A is not positive) the change is given in crowns. */
function amountSentence(
  { result, series, wording, estimate }: SentenceInput,
  target: number,
): string {
  const nominal = clause(result.nominalAbs, fmtKc, 'nominálně');
  const real = clause(result.realAbs, fmtKc, wording.realAdverb);
  const context = wording.context(series, result.priceChangePct, estimate);
  return `Hodnota ${nominal}; ${context} ${real} ${wording.inYear(target)}`;
}

/** Why there is no percentage, as a second sentence; '' when there is one. */
function noPercentNote({ a, nominalPct }: GrowthResult): string {
  if (nominalPct !== null) {
    return '';
  }
  let reason = a.amount < 0 ? 'záporná' : 'příliš malá';
  if (a.amount === 0) {
    reason = 'nulová';
  }
  return ` Procentní změnu nelze spočítat, protože výchozí částka je ${reason}.`;
}

function realLineOf(result: GrowthResult, target: number, wording: Wording): string {
  const { a, b } = result;
  const where = wording.inYear(target);
  const before = `${fmtKc(a.amount)} z roku ${a.year} = ${fmtKc(result.aInTargetPrices)}`;
  const after =
    target === b.year
      ? ''
      : `, ${fmtKc(b.amount)} z roku ${b.year} = ${fmtKc(result.bInTargetPrices)}`;
  const amount = signed(result.realAbs, fmtKc);
  const share = result.realPct === null ? '' : ` (${signed(result.realPct, fmtPercent)})`;
  return `${where.charAt(0).toUpperCase()}${where.slice(1)}: ${before}${after}. ${wording.realLabel}: ${amount}${share}.`;
}

const yearsOfNote = (
  series: TextSeries,
  years: readonly FlaggedYear[],
): { readonly note: ForecastNote | null; readonly suffix: string } => {
  const note = forecastNoteOf(series, years);
  return { note, suffix: note === null ? '' : ` (${note.detail})` };
};

/** Texts of UC-04 for the result of `growth`; `target` is the one it was computed with. */
function growthTexts(result: GrowthResult, target: number, series: TextSeries): GrowthTexts {
  const wording = WORDINGS[series.terms ?? 'prices'];
  const { a, b, nominalPct, realPct } = result;
  const sameYear = a.year === b.year;
  // A sentence with amounts depends on the target year too, unless both are of one year.
  const shown =
    nominalPct === null && !sameYear ? result.forecastYears : result.percentForecastYears;
  const { suffix } = yearsOfNote(series, shown);
  const input: SentenceInput = { result, series, wording, estimate: shown.length > 0 };
  let sentence: string;
  if (sameYear) {
    sentence = sameYearSentence(input);
  } else if (nominalPct === null || realPct === null) {
    sentence = amountSentence(input, target);
  } else {
    sentence = percentSentence(input, nominalPct, realPct);
  }
  const nominalShare = nominalPct === null ? 'nelze spočítat %' : signed(nominalPct, fmtPercent);
  const nominalAmount = signed(result.nominalAbs, fmtKc);
  const average = result.avgAnnualRealPct;
  return {
    headline: realPct === null ? signed(result.realAbs, fmtKc) : signed(realPct, fmtPercent),
    sentence: `${sentence}${suffix}.${noPercentNote(result)}`,
    nominalLine: `Nominální změna: ${nominalAmount} (${nominalShare}).`,
    realLine: realLineOf(result, target, wording),
    averageLine:
      average === null ? null : `${wording.averageLabel}: ${signed(average, fmtPercent)}.`,
    forecastNote: yearsOfNote(series, result.forecastYears).note,
    explanation: wording.explanation(series),
  };
}

export { growthTexts, signed };
export type { GrowthTexts };
