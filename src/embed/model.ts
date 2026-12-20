/** What the embed (UC-10) shows for a view model: the result, or why there is none. No DOM here. */
import type { ErrorMessage } from '../texts/errors';
import { inYearHeading } from '../texts/series';
import { exportInfoOf } from '../ui/export-model';
import { resultTexts } from '../ui/result-texts';
import { seriesFile } from '../ui/single-model';
import type { ViewModel } from '../ui/store';
import { shareQuery } from '../ui/share';
import { messagesOf } from './errors';
import { calculatorUrl } from './params';

interface EmbedResult {
  readonly kind: 'result';
  readonly label: string;
  readonly headline: string;
  readonly sentence: string;
  /** `odhad` where a forecast or an assumption is in the number; null otherwise. */
  readonly tag: string | null;
  readonly source: string;
  /** The same state in the calculator. */
  readonly open: string;
}

interface EmbedErrors {
  readonly kind: 'errors';
  readonly messages: readonly ErrorMessage[];
  readonly open: string;
}

type EmbedView = EmbedResult | EmbedErrors;

const SUMS = 'Součet částek';
/** The heading of the card: the series and year of the number, as the calculator names them. */
function labelOf(model: ViewModel, label: string | null): string {
  const { state } = model.parsed;
  if (label !== null) {
    return label;
  }
  if (state?.mode === 'multi') {
    return SUMS;
  }
  return state === undefined ? '' : inYearHeading(seriesFile(model)?.terms, state.target);
}

/** `href` is the address of the embed. */
function embedView(model: ViewModel, href: string): EmbedView {
  const texts = resultTexts(model);
  const info = exportInfoOf(model, href);
  const query = shareQuery(model, href);
  if (texts === undefined || info === undefined || query === undefined) {
    return { kind: 'errors', messages: messagesOf(model), open: calculatorUrl(href, model.query) };
  }
  return {
    kind: 'result',
    label: labelOf(model, texts.label),
    headline: texts.headline,
    sentence: texts.sentence,
    tag: texts.forecastNote?.label ?? null,
    source: info.content.source.join(' · '),
    open: calculatorUrl(href, query),
  };
}

export { embedView };
export type { EmbedErrors, EmbedResult };
