/**
 * The page of the embed (UC-10): the result card, the chart of the scenario, the source and the
 * link to the calculator. No form and no controls; the charts are those of the calculator.
 */
import { LOAD_FAILED } from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import { createAuthorNotes } from '../ui/author-note';
import { element } from '../ui/dom';
import { renderNotice } from '../ui/errors';
import { createCard, fillCard } from '../ui/single-result';
import type { ViewModel } from '../ui/store';
import { createCharts, showChart } from './charts';
import { embedView } from './model';
import { applyView } from './page';
import { readEmbedParams } from './params';
import type { EmbedResult } from './model';

const OPEN_LINK = 'Otevřít v kalkulačce';

const errorNotice = (messages: readonly ErrorMessage[]): HTMLElement =>
  renderNotice({ kind: 'error', title: 'Chyba', lines: messages.map(({ text }) => text) });

function createOpenLink(): HTMLAnchorElement {
  const link = element('a', 'btn btn--secondary', OPEN_LINK);
  // A new tab: the page of the site must not replace the article around the embed.
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}

interface Page {
  readonly content: HTMLElement;
  readonly errors: HTMLElement;
  readonly card: ReturnType<typeof createCard>;
  readonly charts: ReturnType<typeof createCharts>;
  readonly source: HTMLElement;
  readonly open: HTMLAnchorElement;
}

function createPage(): Page {
  const card = createCard('embed-result-label');
  const errors = element('div', 'stack');
  const charts = createCharts();
  const source = element('p', 'embed__source muted');
  const open = createOpenLink();
  const footer = element('div', 'embed__footer');
  footer.append(source, open);
  const content = element('div', 'stack');
  content.append(
    errors,
    card.card,
    charts.single.element,
    charts.multi.element,
    charts.growth.element,
    footer,
  );
  return { content, errors, card, charts, source, open };
}

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- the DOM is mutable
function showResult({ card, source }: Page, view: EmbedResult): void {
  fillCard(card, {
    label: view.label,
    headline: view.headline,
    sentence: view.sentence,
    secondary: null,
    forecastNote: view.tag === null ? null : { label: view.tag },
    comparison: null,
  });
  source.textContent = view.source;
}

/** Returns the listener of the store. */
function createEmbedRenderer(root: HTMLElement, href: string): (model: ViewModel) => void {
  const page = createPage();
  applyView(root.ownerDocument, readEmbedParams(new URL(href).search).chartOnly);
  const notes = createAuthorNotes();
  return (model) => {
    if (page.content.parentElement !== root) {
      root.replaceChildren(page.content);
    }
    const view = embedView(model, href);
    const failed = view.kind === 'errors';
    page.card.card.hidden = failed;
    page.source.hidden = failed;
    page.errors.replaceChildren(...(failed ? [errorNotice(view.messages)] : []));
    page.open.href = view.open;
    if (view.kind === 'result') {
      showResult(page, view);
      notes(model, page.content);
    }
    showChart(page.charts, model, !failed);
  };
}

/** The data could not be loaded: the notice, and the way to the calculator. */
function renderLoadFailure(root: HTMLElement): void {
  document.querySelector('[data-placeholder]')?.remove();
  root.replaceChildren(renderNotice({ kind: 'error', title: 'Chyba', lines: [LOAD_FAILED] }));
}

export { createEmbedRenderer, renderLoadFailure };
