/**
 * The citable sentence with its source (UC-05): plain text, HTML with a link and the short
 * citation. Amounts are always whole crowns, the source comes from the metadata of the series.
 * Pure functions.
 */
import type { FlaggedYear, SingleRequest, SingleResult } from '../calc/convert';
import type { GrowthResult } from '../calc/growth';
import type { MultiResult } from '../calc/multi';
import type { RentResult } from '../calc/rent';
import type { SeriesSource } from '../data/types';
import { fmtKc, fmtPercent, fmtTimes } from '../format/number';
import { growthTexts } from './growth';
import { forecastNoteOf, yearList } from './sentences';
import type { TextSeries } from './sentences';
import { rentTexts } from './rent';
import { NO_CHANGE } from './terms';

type CitationSubject =
  | { readonly mode: 'single'; readonly request: SingleRequest; readonly result: SingleResult }
  | { readonly mode: 'multi'; readonly target: number; readonly result: MultiResult }
  | { readonly mode: 'rent'; readonly result: RentResult }
  | {
      readonly mode: 'growth';
      readonly target: number;
      readonly result: GrowthResult;
      /** The comparison with prices and the average wage (IKA-97), when there is one. */
      readonly raise?: CitedRaise | undefined;
    };

interface CitedRaise {
  /** The sentence about the needed amount and the wage. */
  readonly summary: string;
  /** Source of the wage; undefined when the wage is not compared. */
  readonly wageSource: CitedSeries['source'] | undefined;
}

type CitedSeries = TextSeries & {
  readonly source: Pick<SeriesSource, 'institution' | 'title' | 'dataset'>;
};

interface CitationContext {
  readonly series: CitedSeries;
  /** Date of the data version, already formatted (`14. 12. 2026`). */
  readonly published: string;
  /** Canonical address of the result. */
  readonly url: string;
  /** Title and description of the link (UC-13): text of its author, not ours. */
  readonly author?: AuthorText;
}

interface AuthorText {
  readonly title?: string | undefined;
  readonly desc?: string | undefined;
}

interface Citation {
  /** Sentence, source, data version and address. */
  readonly text: string;
  /** The same with the address as a link. */
  readonly html: string;
  /** Source only (A1). */
  readonly short: string;
}

const SITE = 'inflacni-kalkulacka.cz';

const isPrices = (series: TextSeries): boolean => (series.terms ?? 'prices') === 'prices';

/** "vzhledem k růstu průměrné mzdy", or "k vývoji" for a series that fell. */
const relationTo = (series: TextSeries, grew: boolean): string =>
  `vzhledem k ${grew ? 'růstu' : 'vývoji'} ${series.short_name}`;

/** The note on estimates, which always names its years (A2); null for official data only. */
function noteOf(series: TextSeries, years: readonly FlaggedYear[]): string | null {
  const note = forecastNoteOf(series, years);
  if (note === null) {
    return null;
  }
  // With more than one source of estimates each one already names its years.
  return note.detail.startsWith('rok')
    ? note.detail
    : `${yearList(years.map(({ year }: FlaggedYear) => year))} ${note.detail}`;
}

const parenthesis = (parts: readonly (string | null)[]): string => {
  const present = parts.filter((part) => part !== null);
  return present.length === 0 ? '' : ` (${present.join('; ')})`;
};

/** "ceny vzrostly 2,145krát": the change from the earlier year to the later one. */
function priceChange(request: SingleRequest, result: SingleResult): string {
  const { from, to } = request;
  const k = to > from ? result.k : 1 / result.k;
  const percent = (k - 1) * 100;
  const estimate = result.hasForecast;
  // The order of the years of the sentence does not say which way prices went.
  const span = to > from ? '' : ` mezi lety ${to} a ${from}`;
  const hedge = estimate ? ' podle odhadu' : '';
  if (fmtPercent(percent) === NO_CHANGE) {
    return `ceny${span}${estimate ? ' se podle odhadu' : ' se'} prakticky ${estimate ? 'nezmění' : 'nezměnily'}`;
  }
  if (k > 1) {
    return `ceny${span}${hedge} ${estimate ? 'vzrostou' : 'vzrostly'} ${fmtTimes(k)}`;
  }
  return `ceny${span}${hedge} ${estimate ? 'klesnou' : 'klesly'} o ${fmtPercent(-percent)}`;
}

function singleSentence(
  { request, result }: Extract<CitationSubject, { mode: 'single' }>,
  series: TextSeries,
): string {
  const { amount, from, to } = request;
  const opening = `${fmtKc(amount)} z roku ${from} odpovídá`;
  const about = result.hasForecast ? 'přibližně ' : '';
  const note = noteOf(series, result.forecastYears);
  if (!isPrices(series)) {
    const relation = relationTo(series, (to > from ? result.k : 1 / result.k) >= 1);
    return `${opening} ${relation} ${about}částce ${fmtKc(result.result)} v roce ${to}${parenthesis([note])}.`;
  }
  const change = from === to ? null : priceChange(request, result);
  return `${opening} v cenách roku ${to} ${about}částce ${fmtKc(result.result)}${parenthesis([change, note])}.`;
}

/** "Částky z let 2000–2026 v nominálním součtu 27 000 Kč odpovídají" (A3). */
function multiSubject({ rows, nominalSum }: MultiResult): string {
  const first = rows.at(0)?.year;
  const last = rows.at(-1)?.year;
  if (rows.length === 1) {
    return `Částka ${fmtKc(nominalSum)} z roku ${first} odpovídá`;
  }
  return `Částky z let ${first}–${last} v nominálním součtu ${fmtKc(nominalSum)} odpovídají`;
}

function multiSentence(
  { result, target }: Extract<CitationSubject, { mode: 'multi' }>,
  series: TextSeries,
): string {
  const about = result.hasForecast ? 'přibližně ' : '';
  const real = `částce ${fmtKc(result.realSum)}`;
  const note = parenthesis([noteOf(series, result.forecastYears)]);
  if (isPrices(series)) {
    return `${multiSubject(result)} v cenách roku ${target} ${about}${real}${note}.`;
  }
  const grew = result.rows.every(({ year, k }) => (year < target ? k >= 1 : k <= 1));
  return `${multiSubject(result)} ${relationTo(series, grew)} ${about}${real} v roce ${target}${note}.`;
}

/** Both values with their years, then the sentence of the result (A4). */
function growthSentence(
  { result, target, raise }: Extract<CitationSubject, { mode: 'growth' }>,
  series: TextSeries,
): string {
  const { a, b } = result;
  const { sentence } = growthTexts(result, target, series);
  const values = `${fmtKc(a.amount)} z roku ${a.year} a ${fmtKc(b.amount)} z roku ${b.year}`;
  const own = `${values}: ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`;
  return raise === undefined ? own : `${own} ${raise.summary}`;
}

function sentenceOf(subject: CitationSubject, series: TextSeries): string {
  if (subject.mode === 'single') {
    return singleSentence(subject, series);
  }
  if (subject.mode === 'rent') {
    return rentTexts(subject.result).letter;
  }
  return subject.mode === 'multi'
    ? multiSentence(subject, series)
    : growthSentence(subject, series);
}

/** "Průměrná roční míra inflace" inside a sentence; an abbreviation keeps its capitals. */
function inSentence(title: string): string {
  const second = title.charAt(1);
  return second === second.toLowerCase()
    ? `${title.charAt(0).toLowerCase()}${title.slice(1)}`
    : title;
}

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const QUOTES = /["'„“”‚‘’«»‹›「」『』]+/gu;

/** Quotes of the author's text become one apostrophe: it cannot close ours and go on as the citation. */
const unquoted = (text: string): string => text.replaceAll(QUOTES, "'");

/** "Autor odkazu uvádí: název „X“, popis „Y“. ": said as the author's, so it is not taken for ours. */
function authorLine({ title, desc }: AuthorText): string {
  const parts = [
    title === undefined ? null : `název „${unquoted(title)}“`,
    desc === undefined ? null : `popis „${unquoted(desc)}“`,
  ].filter((part) => part !== null);
  return parts.length === 0 ? '' : `Autor odkazu uvádí: ${parts.join(', ')}. `;
}

function buildCitation(subject: CitationSubject, context: CitationContext): Citation {
  const { series, published, url, author = {} } = context;
  const { institution, title, dataset } = series.source;
  const name = inSentence(title);
  const code = dataset === undefined ? '' : ` (${dataset})`;
  const wage = subject.mode === 'growth' ? subject.raise?.wageSource : undefined;
  const wageCode = wage?.dataset === undefined ? '' : ` (${wage.dataset})`;
  const wageSource =
    wage === undefined ? '' : `; ${wage.institution}, ${inSentence(wage.title)}${wageCode}`;
  const lead = `${authorLine(author)}${sentenceOf(subject, series)} Zdroj: ${institution}, ${name}${code}${wageSource}; výpočet ${SITE} (data ze dne ${published}), `;
  return {
    text: `${lead}${url}`,
    html: `<p>${escapeHtml(lead)}<a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>`,
    // Another series than consumer prices is always named (AC-07.3).
    short: isPrices(series)
      ? `Zdroj: ${institution}, výpočet ${SITE}`
      : `Zdroj: ${institution}, ${name}; výpočet ${SITE}`,
  };
}

export { buildCitation };
export type { AuthorText, Citation, CitationContext, CitationSubject, CitedRaise };
