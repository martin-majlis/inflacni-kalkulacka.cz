/**
 * Czech texts of UC-04 (growth / real change), UC-07 A4. "reálně", "inflace" and "ceny" belong to
 * `prices` series only. Pure functions.
 */
import type { FlaggedYear } from '../calc/convert';
import type { GrowthRequest, GrowthResult } from '../calc/growth';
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

/** Past, or future when the change depends on estimated years. */
interface Verbs {
  readonly up: string;
  readonly down: string;
}

const PAST: Verbs = { up: 'vzrostla', down: 'klesla' };
const FUTURE: Verbs = { up: 'vzroste', down: 'klesne' };

interface Wording {
  /** The real change after "hodnota", e.g. "reálně klesla o 1,4 %". */
  readonly real: (change: string) => string;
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
    real: (change) => `reálně ${change}`,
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
    real: (change) => change,
    context: ({ short_name: name }, levelChange, estimate) => {
      const course = levelChange < 0 ? 'vývoji' : 'růstu';
      return `vzhledem k ${estimate ? 'odhadovanému ' : ''}${course} ${name} (${signed(levelChange, fmtPercent)})`;
    },
    sameYear: 'nominálně',
    realLabel: 'Změna po zohlednění vývoje řady',
    averageLabel: 'Průměrná roční změna po zohlednění vývoje řady',
    inYear: (year) => `při úrovni roku ${year}`,
    explanation: ({ short_name: name }) =>
      `Nominální změna porovnává částky tak, jak jsou. Druhé srovnání nejdřív obě upraví podle vývoje ${name} do stejného roku, takže ukazuje, zda hodnota rostla rychleji, nebo pomaleji.`,
  },
};

function directionOf(value: number, format: (value: number) => string): Direction {
  if (format(value) === format(0)) {
    return 'none';
  }
  return value > 0 ? 'up' : 'down';
}

/** `vzrostla o 53,3 %`; `still` is used when there is no change. */
function changed(
  value: number,
  format: (value: number) => string,
  { verbs, still }: { readonly verbs: Verbs; readonly still: string },
): string {
  const direction = directionOf(value, format);
  return direction === 'none' ? still : `${verbs[direction]} o ${format(Math.abs(value))}`;
}

interface SentenceInput {
  readonly result: GrowthResult;
  readonly series: TextSeries;
  readonly wording: Wording;
  readonly estimate: boolean;
}

/** "beze změny" when nothing moved at all, "prakticky" when it only rounds to zero. */
function stillPhrases(value: number, estimate: boolean) {
  const verb = estimate ? 'nezmění' : 'nezměnila';
  return value === 0 ? verb : `prakticky ${verb}`;
}

/** The sentence about two different years with percentages. */
function percentSentence(
  { result, series, wording, estimate }: SentenceInput,
  nominalPct: number,
  realPct: number,
): string {
  const verbs = estimate ? FUTURE : PAST;
  const nominal = directionOf(nominalPct, fmtPercent);
  const real = directionOf(realPct, fmtPercent);
  const first =
    nominal === 'none'
      ? `Hodnota se nominálně ${stillPhrases(nominalPct, estimate)}`
      : `Hodnota ${verbs[nominal]} nominálně o ${fmtPercent(Math.abs(nominalPct))}`;
  let joint = 'ale';
  if (nominal === real) {
    joint = real === 'up' ? 'a i' : 'a';
  }
  const still = `se ${wording.real(stillPhrases(realPct, estimate))}`;
  const context = wording.context(series, result.priceChangePct, estimate);
  const second = wording.real(changed(realPct, fmtPercent, { verbs, still: '' }));
  return `${first}, ${joint} ${context} ${real === 'none' ? still : second}`;
}

function whyNoPercent(amount: number): string {
  if (amount === 0) {
    return 'nulová';
  }
  return amount < 0 ? 'záporná' : 'příliš malá';
}

/** Two values of one year: there is nothing to adjust for. */
function sameYearSentence({ result, wording }: SentenceInput, { a }: GrowthRequest): string {
  const [value, format] =
    result.nominalPct === null ? [result.nominalAbs, fmtKc] : [result.nominalPct, fmtPercent];
  const still = value === 0 ? 'nezměnila' : 'prakticky nezměnila';
  const both = wording.sameYear;
  const change =
    directionOf(value, format) === 'none'
      ? `se ${both} ${still}`
      : `${both} ${changed(value, format, { verbs: PAST, still })}`;
  const reason =
    result.nominalPct === null
      ? `. Procentní změnu nelze spočítat, protože výchozí částka je ${whyNoPercent(a.amount)}`
      : '';
  return `Obě částky jsou z roku ${a.year}, proto se porovnávají přímo: hodnota ${change}${reason}`;
}

/** Without percentages (A is not positive) the change is given in crowns. */
function amountSentence(
  { result, series, wording, estimate }: SentenceInput,
  { a, target }: GrowthRequest,
): string {
  const verbs = estimate ? FUTURE : PAST;
  const describe = (value: number): string => {
    const still = `se ${stillPhrases(value, estimate)}`;
    return changed(value, fmtKc, { verbs, still });
  };
  const nominal = describe(result.nominalAbs);
  const real = describe(result.realAbs);
  const context = wording.context(series, result.priceChangePct, estimate);
  const reason = whyNoPercent(a.amount);
  return `Hodnota ${nominal} nominálně; ${context} ${wording.real(real)} (${wording.inYear(target)}). Procentní změnu nelze spočítat, protože výchozí částka je ${reason}`;
}

function realLineOf(
  result: GrowthResult,
  { a, b, target }: GrowthRequest,
  wording: Wording,
): string {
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

/** Texts of UC-04 for the result of `growth`. */
function growthTexts(
  result: GrowthResult,
  request: GrowthRequest,
  series: TextSeries,
): GrowthTexts {
  const { a, b } = request;
  const wording = WORDINGS[series.terms ?? 'prices'];
  const { nominalPct, realPct } = result;
  // A sentence with amounts depends on the target year too.
  const shown = nominalPct === null ? result.forecastYears : result.percentForecastYears;
  const { suffix } = yearsOfNote(series, shown);
  const input: SentenceInput = { result, series, wording, estimate: shown.length > 0 };
  let sentence: string;
  if (a.year === b.year) {
    sentence = sameYearSentence(input, request);
  } else if (nominalPct === null || realPct === null) {
    sentence = amountSentence(input, request);
  } else {
    sentence = percentSentence(input, nominalPct, realPct);
  }
  const nominalShare = nominalPct === null ? 'nelze spočítat %' : signed(nominalPct, fmtPercent);
  const nominalAmount = signed(result.nominalAbs, fmtKc);
  const average = result.avgAnnualRealPct;
  return {
    headline: realPct === null ? signed(result.realAbs, fmtKc) : signed(realPct, fmtPercent),
    sentence: `${sentence}${suffix}.`,
    nominalLine: `Nominální změna: ${nominalAmount} (${nominalShare}).`,
    realLine: realLineOf(result, request, wording),
    averageLine:
      average === null ? null : `${wording.averageLabel}: ${signed(average, fmtPercent)}.`,
    forecastNote: yearsOfNote(series, result.forecastYears).note,
    explanation: wording.explanation(series),
  };
}

export { growthTexts };
export type { GrowthTexts };
