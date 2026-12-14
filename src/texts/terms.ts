/**
 * The two vocabularies of the result sentences (architecture 6.4): words such as "inflace",
 * "reálně" or "kupní síla" belong to `prices` only.
 */
import type { Terms } from '../data/types';
import { fmtKc, fmtPercent, fmtTimes } from '../format/number';
import { plural } from '../format/plural';

interface SingleWording {
  readonly amount: string;
  /** The unformatted amount. */
  readonly value: number;
  readonly result: string;
  readonly from: number;
  readonly to: number;
  readonly name: string;
  /** The result depends on forecast or assumption years. */
  readonly estimate: boolean;
  /** The year itself is forecast or assumed, so it is spoken of in the future tense. */
  readonly fromEstimated: boolean;
  readonly toEstimated: boolean;
  /** The series did not fall between the two years. */
  readonly grew: boolean;
}

interface Change {
  /** Years of the span, `first < last`. */
  readonly first: number;
  readonly last: number;
  /** Coefficient from `first` to `last`. */
  readonly k: number;
  readonly name: string;
  readonly estimate: boolean;
}

interface MultiWording {
  /** `z let 2000–2026` or `z roku 2000`. */
  readonly period: string;
  readonly nominal: string;
  readonly real: string;
  /** `o 61,6 % více`; null when there is no meaningful difference. */
  readonly diff: string | null;
  readonly target: number;
  readonly name: string;
  readonly estimate: boolean;
  /** The series did not fall between any year of the amounts and the target. */
  readonly grew: boolean;
  /** Some amount is of a year after the target. */
  readonly backwards: boolean;
}

/** Wording that depends on the meaning of the series. "inflace", "reálně" etc. only for prices. */
interface Dictionary {
  /** Phrase of an assumption given as a yearly rate. */
  readonly assumedRate: (rate: string) => string;
  /** Past or present; `suffix` is the forecast parenthetical (with its leading space) or ''. */
  readonly single: (words: SingleWording, suffix: string) => string;
  readonly singleSecondary: (change: Change) => string;
  readonly singleExplanation: (words: SingleWording) => string | null;
  readonly multi: (words: MultiWording, suffix: string) => string;
  readonly multiExplanation: (words: MultiWording) => string;
}

const NO_CHANGE = fmtPercent(0);
const YEAR_FORMS = ['rok', 'roky', 'let'] as const;

function yearlyAverage({ first, last, k }: Change): string {
  return fmtPercent((k ** (1 / (last - first)) - 1) * 100);
}

function priceSentences(change: Change, predicate: string): string {
  const { first, last, estimate } = change;
  return `Ceny mezi lety ${first} a ${last} ${predicate}. Průměrná roční inflace v tomto období ${estimate ? 'bude' : 'byla'} ${yearlyAverage(change)}.`;
}

function priceChange(change: Change): string {
  const { k, estimate } = change;
  const percent = (k - 1) * 100;
  let verb: string;
  if (fmtPercent(percent) === NO_CHANGE) {
    // The reflexive "se" stands before the hedge.
    const unchanged = estimate ? 'se podle odhadu prakticky nezmění' : 'se prakticky nezměnily';
    return priceSentences(change, unchanged);
  } else if (k > 1) {
    verb = `${estimate ? 'vzrostou' : 'vzrostly'} ${fmtTimes(k)} (o ${fmtPercent(percent)})`;
  } else {
    verb = `${estimate ? 'klesnou' : 'klesly'} o ${fmtPercent(-percent)}`;
  }
  return priceSentences(change, `${estimate ? 'podle odhadu ' : ''}${verb}`);
}

function levelChange(change: Change): string {
  const { first, last, k, name, estimate } = change;
  const percent = (k - 1) * 100;
  const span = `mezi lety ${first} a ${last}`;
  if (fmtPercent(percent) === NO_CHANGE) {
    const subject = estimate ? 'Odhadovaný vývoj' : 'Vývoj';
    return `${subject} ${name} ${span}: prakticky beze změny.`;
  }
  const [plainTitle, hedgedTitle] =
    k > 1 ? ['Růst', 'Odhadovaný růst'] : ['Pokles', 'Odhadovaný pokles'];
  const title = estimate ? hedgedTitle : plainTitle;
  const size =
    k > 1 ? `${fmtTimes(k)} (o ${fmtPercent(percent)})` : `o ${fmtPercent(Math.abs(percent))}`;
  // "Pokles o" already carries the sign.
  const average = fmtPercent(Math.abs((k ** (1 / (last - first)) - 1) * 100));
  return `${title} ${name} ${span}: ${size}, v průměru o ${average} ročně.`;
}

const PRICES: Dictionary = {
  assumedRate: (rate) => `při předpokládané inflaci ${rate}`,
  single: ({ amount, result, from, to, estimate }, suffix) => {
    if (!estimate) {
      return `${amount} v roce ${from} mělo stejnou kupní sílu jako ${result} v roce ${to}.`;
    }
    return to > from
      ? `${amount} z roku ${from} bude v roce ${to} odpovídat přibližně ${result}${suffix}.`
      : `${amount} v roce ${from} bude mít stejnou kupní sílu jako přibližně ${result} v roce ${to}${suffix}.`;
  },
  singleSecondary: priceChange,
  singleExplanation: (words) => {
    const { amount, result, from, to, fromEstimated, toEstimated } = words;
    // "Za 0 Kč" or a negative price cannot buy anything.
    if (words.value <= 0 || result === fmtKc(0)) {
      return null;
    }
    const years = Math.abs(to - from);
    const verb = toEstimated ? 'podle odhadu dá' : 'dalo';
    const same =
      fromEstimated && !toEstimated
        ? `, kolik se podle odhadu dá koupit za ${amount}`
        : ` co za ${amount}`;
    return `Kupní síla říká, kolik zboží a služeb se dá za peníze koupit. Za ${result} se v roce ${to} ${verb} koupit přibližně tolik${same} v roce ${from}. Rozdíl mezi oběma roky: ${years} ${plural(years, YEAR_FORMS)}.`;
  },
  multi: ({ period, nominal, real, diff, target }, suffix) => {
    const tail = diff === null ? `odpovídají ${real}` : `ale odpovídají ${real} (${diff})`;
    return `Částky ${period} dávají nominálně ${nominal}, v cenách roku ${target} ${tail}${suffix}.`;
  },
  multiExplanation: ({ target }) =>
    `Koruny z různých let nemají stejnou kupní sílu, proto je prostý (nominální) součet zavádějící. Součet v cenách roku ${target} nejdřív každou částku přepočítá na ceny tohoto roku a teprve potom je sečte.`,
};

/** "vzhledem k růstu", or "k vývoji" for a series that fell. */
const course = (grew: boolean): string => (grew ? 'růstu' : 'vývoji');

const LEVEL_GROWTH: Dictionary = {
  assumedRate: (rate) => `při předpokládaném růstu ${rate}`,
  single: ({ amount, result, from, to, name, estimate, grew }, suffix) => {
    const relation = `vzhledem k ${course(grew)} ${name}`;
    if (estimate && to > from) {
      return `${amount} z roku ${from} bude v roce ${to} ${relation} odpovídat přibližně ${result}${suffix}.`;
    }
    // An estimate of an earlier year is not spoken of in the future tense.
    const value = estimate ? `přibližně ${result}` : result;
    return `${amount} v roce ${from} odpovídá ${relation} ${value} v roce ${to}${suffix}.`;
  },
  singleSecondary: levelChange,
  singleExplanation: ({ amount, from, to, name }) => {
    const years = Math.abs(to - from);
    return `Výsledek ukazuje, jaká částka v roce ${to} by vůči výši ${name} znamenala totéž co ${amount} v roce ${from}. Rozdíl mezi oběma roky: ${years} ${plural(years, YEAR_FORMS)}.`;
  },
  multi: ({ period, nominal, real, target, name, estimate, grew, backwards }, suffix) => {
    const relation = `vzhledem k ${course(grew)} ${name}`;
    let predicate = `odpovídají ${relation}`;
    if (estimate) {
      predicate = backwards ? `${predicate} přibližně` : `budou ${relation} odpovídat přibližně`;
    }
    return `Částky ${period} (nominálně ${nominal}) ${predicate} ${real} v roce ${target}${suffix}.`;
  },
  multiExplanation: ({ target, name, estimate, backwards }) => {
    const hedged = backwards ? 'podle odhadu změnila' : 'podle odhadu změní';
    return `Nominální součet sčítá částky tak, jak byly. Druhý součet každou z nich nejdřív upraví podle toho, jak se do roku ${target} ${estimate ? hedged : 'změnila'} výše ${name}, a teprve potom je sečte.`;
  },
};

const DICTIONARIES: Readonly<Record<Terms, Dictionary>> = {
  prices: PRICES,
  level_growth: LEVEL_GROWTH,
};

export { DICTIONARIES, NO_CHANGE };
export type { Change, Dictionary, MultiWording, SingleWording };
