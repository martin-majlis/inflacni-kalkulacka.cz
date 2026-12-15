/** What the picture of a chart says (UC-09), derived from the view model. No DOM here. */
import type { ExportContent } from '../chart/export';
import { exportData } from '../texts/chart';
import { PRICES_LEGEND } from '../texts/series';
import { citationOf } from './citation-model';
import { comparisonOf } from './comparison-model';
import { formatDate } from './footer';
import { exportFilename } from './export-filename';
import { shareUrl } from './share';
import { resultTexts } from './result-texts';
import type { ViewModel } from './store';

/** The picture and the name of its file. */
interface ExportInfo {
  readonly content: Omit<ExportContent, 'legend'>;
  readonly filename: string;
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
  const prices = comparisonOf(model)?.cpi;
  const source = [
    citationOf(model, url)?.short,
    prices === undefined ? undefined : `${PRICES_LEGEND}: ${prices.source.institution}`,
    exportData(version.id, formatDate(version.published)),
  ].filter((line) => line !== undefined);
  return {
    content: { headline: texts.headline, sentence: texts.sentence, source, url },
    filename: exportFilename(texts.headline, state.target),
  };
}

export { exportInfoOf };
export type { ExportInfo };
