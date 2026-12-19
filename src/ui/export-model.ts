/** What the picture of a chart says (UC-09), derived from the view model. No DOM here. */
import type { ExportContent } from '../chart/export';
import { exportData } from '../texts/chart';
import { PRICES_LEGEND } from '../texts/series';
import { authorOf, citationOf } from './citation-model';
import { comparisonOf } from './comparison-model';
import { formatDate } from './footer';
import { exportFilename } from './export-filename';
import { shareUrl, withoutAuthor } from './share';
import { resultTexts } from './result-texts';
import type { ViewModel } from './store';

/** The picture and the name of its file. */
interface ExportInfo {
  readonly content: Omit<ExportContent, 'legend'>;
  readonly filename: string;
}

const BASED_ON = 'podle prognózy ';

/** `podle prognózy ČNB z listopadu 2026` is `Prognóza ČNB z listopadu 2026`. */
function estimateLine(detail: string): string {
  return detail.startsWith(BASED_ON) && !detail.includes(', ')
    ? `Prognóza ${detail.slice(BASED_ON.length)}`
    : `Odhad: ${detail}`;
}

/** Undefined without a result on screen. */
function exportInfoOf(model: ViewModel, href: string): ExportInfo | undefined {
  const { state } = model.parsed;
  const url = shareUrl(model, href);
  const texts = resultTexts(model);
  if (state === undefined || url === undefined || texts === undefined) {
    return undefined;
  }
  const { version } = model;
  const estimate = texts.forecastNote;
  const headline = estimate === null ? texts.headline : `${texts.headline} (${estimate.label})`;
  const sentence = texts.label === null ? texts.sentence : `${texts.label}. ${texts.sentence}`;
  const prices = comparisonOf(model)?.cpi;
  const source = [
    citationOf(model, url)?.short,
    texts.extraSource ?? undefined,
    estimate === null ? undefined : estimateLine(estimate.detail),
    prices === undefined ? undefined : `${PRICES_LEGEND}: ${prices.source.institution}`,
    exportData(version.id, formatDate(version.published)),
  ].filter((line) => line !== undefined);
  return {
    // The printed address is that of the result: the text of the author is in the note already, and
    // a description of 300 characters would fill the picture with its percent-encoding.
    content: { headline, sentence, source, url: withoutAuthor(url), author: authorOf(model) },
    filename: exportFilename(headline, state.target),
  };
}

export { exportInfoOf };
export type { ExportInfo };
