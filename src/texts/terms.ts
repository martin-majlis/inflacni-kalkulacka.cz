/**
 * The two vocabularies of the result sentences (architecture 6.4): words such as "inflace",
 * "reálně" or "kupní síla" belong to `prices` only.
 */
import type { Terms } from '../data/types';
import { fmtPercent, fmtTimes } from '../format/number';
import { plural } from '../format/plural';

interface SingleWording {
  readonly amount: string;
  readonly result: string;
  readonly from: number;
  readonly to: number;
  readonly name: string;
  /** The result depends on forecast or assumption years. */
  readonly estimate: boolean;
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
}

/** Wording that depends on the meaning of the series. "inflace", "reálně" etc. only for prices. */
interface Dictionary {
  /** Phrase of an assumption given as a yearly rate. */
  readonly assumedRate: (rate: string) => string;
  /** Past or present; `suffix` is the forecast parenthetical (with its leading space) or ''. */
  readonly single: (words: SingleWording, suffix: string) => string;
  readonly singleSecondary: (change: Change) => string;
  readonly singleExplanation: (words: SingleWording) => string;
  readonly multi: (words: MultiWording, suffix: string) => string;
  readonly multiExplanation: (words: MultiWording) => string;
}

const NO_CHANGE = fmtPercent(0);
const YEAR_FORMS = ['rok', 'roky', 'let'] as const;

function yearlyAverage({ first, last, k }: Change): string {
  return fmtPercent((k ** (1 / (last - first)) - 1) * 100);
}

function priceChange(change: Change): string {
  const { first, last, k, estimate } = change;
  const percent = (k - 1) * 100;
  let verb: string;
  if (fmtPercent(percent) === NO_CHANGE) {
    verb = `se prakticky ${estimate ? 'nezmění' : 'nezměnily'}`;
  } else if (k > 1) {
    verb = `${estimate ? 'vzrostou' : 'vzrostly'} ${fmtTimes(k)} (o ${fmtPercent(percent)})`;
  } else {
    verb = `${estimate ? 'klesnou' : 'klesly'} o ${fmtPercent(-percent)}`;
  }
  const hedge = estimate ? ' podle odhadu' : '';
  return `Ceny mezi lety ${first} a ${last}${hedge} ${verb}. Průměrná roční inflace v tomto období ${estimate ? 'bude' : 'byla'} ${yearlyAverage(change)}.`;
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
  return `${title} ${name} ${span}: ${size}, v průměru ${yearlyAverage(change)} ročně.`;
}

const PRICES: Dictionary = {
  assumedRate: (rate) => `při předpokládané inflaci ${rate}`,
  single: ({ amount, result, from, to, estimate }, suffix) => {
    if (!estimate) {
      return `${amount} v roce ${from} mělo stejnou kupní sílu jako ${result} v roce ${to}.`;
    }
    return to > from
      ? `${amount} z roku ${from} bude v roce ${to} odpovídat přibližně ${result}${suffix}.`
      : `${amount} v roce ${from} má stejnou kupní sílu jako přibližně ${result} v roce ${to}${suffix}.`;
  },
  singleSecondary: priceChange,
  singleExplanation: ({ amount, result, from, to, estimate }) => {
    const years = Math.abs(to - from);
    const about = estimate ? 'podle odhadu přibližně' : 'přibližně';
    return `Kupní síla říká, kolik zboží a služeb se dá za peníze koupit. Za ${result} v roce ${to} je to ${about} tolik jako za ${amount} v roce ${from}. Rozdíl mezi oběma roky: ${years} ${plural(years, YEAR_FORMS)}.`;
  },
  multi: ({ period, nominal, real, diff, target }, suffix) => {
    const tail = diff === null ? `odpovídají ${real}` : `ale odpovídají ${real} (${diff})`;
    return `Částky ${period} dávají nominálně ${nominal}, v cenách roku ${target} ${tail}${suffix}.`;
  },
  multiExplanation: ({ target }) =>
    `Koruny z různých let nemají stejnou kupní sílu, proto je prostý (nominální) součet zavádějící. Součet v cenách roku ${target} nejdřív každou částku přepočítá na ceny tohoto roku a teprve potom je sečte.`,
};

const LEVEL_GROWTH: Dictionary = {
  assumedRate: (rate) => `při předpokládaném růstu ${rate}`,
  single: ({ amount, result, from, to, name, estimate }, suffix) => {
    const about = estimate ? 'přibližně ' : '';
    return `${amount} v roce ${from} odpovídá vzhledem k růstu ${name} ${about}${result} v roce ${to}${suffix}.`;
  },
  singleSecondary: levelChange,
  singleExplanation: ({ amount, from, to, name }) => {
    const years = Math.abs(to - from);
    return `Výsledek ukazuje, na kolik by se částka ${amount} z roku ${from} změnila do roku ${to}, kdyby se vyvíjela stejně jako výše ${name}. Rozdíl mezi oběma roky: ${years} ${plural(years, YEAR_FORMS)}.`;
  },
  multi: ({ period, nominal, real, target, name }, suffix) =>
    `Částky ${period} (nominálně ${nominal}) odpovídají vzhledem k růstu ${name} ${real} v roce ${target}${suffix}.`,
  multiExplanation: ({ target, name }) =>
    `Nominální součet sčítá částky tak, jak byly. Druhý součet každou z nich nejdřív upraví podle toho, jak se do roku ${target} změnila výše ${name}, a teprve potom je sečte.`,
};

const DICTIONARIES: Readonly<Record<Terms, Dictionary>> = {
  prices: PRICES,
  level_growth: LEVEL_GROWTH,
};

export { DICTIONARIES, NO_CHANGE };
export type { Change, Dictionary, MultiWording, SingleWording };
