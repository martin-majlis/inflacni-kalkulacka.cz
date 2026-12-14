/**
 * Renders the view model into the page shell. The result is a JSON placeholder until the form,
 * result, chart and table tasks replace it.
 */
import {
  describeDuplicateYear,
  describeError,
  describeIgnored,
  describeMissingVersion,
  LOAD_FAILED,
  UNSUPPORTED_LEGACY,
} from '../texts/errors';
import type { ParsedQuery } from '../url/types';
import { renderNotice, showErrors } from './errors';
import type { OnFix } from './errors';
import { forecastNote, renderFooter } from './footer';
import { getLayoutSlots } from './layout';
import type { ViewModel } from './store';

const REPO_URL = 'https://github.com/martin-majlis/inflacni-kalkulacka.cz';
const TITLE_WARNING = 'Upozornění';

function alerts({ version, warnings, duplicateYears }: ParsedQuery): HTMLElement[] {
  const nodes: HTMLElement[] = [];
  if (version.status === 'missing-used-newer') {
    const line = describeMissingVersion(version.requested ?? '', version.versionId);
    nodes.push(renderNotice({ kind: 'warning', title: TITLE_WARNING, lines: [line] }));
  }
  if (warnings.length > 0) {
    const lines = [
      describeIgnored(warnings.length),
      ...warnings.map((warning) => describeError(warning).text),
    ];
    nodes.push(renderNotice({ kind: 'warning', title: TITLE_WARNING, lines }));
  }
  if (duplicateYears.length > 0) {
    const lines = duplicateYears.map((duplicate) => describeDuplicateYear(duplicate));
    nodes.push(renderNotice({ kind: 'info', title: 'Informace', lines }));
  }
  return nodes;
}

function placeholder({ parsed, result }: ViewModel): HTMLElement {
  const pre = document.createElement('pre');
  pre.textContent = JSON.stringify({ state: parsed?.state, result }, undefined, 2);
  // Long lines scroll inside the box, never the page.
  const box = document.createElement('div');
  box.className = 'table-wrap';
  box.append(pre);
  return box;
}

function renderCalculator(root: HTMLElement, model: ViewModel, onFix: OnFix): void {
  const { parsed, series } = model;
  if (parsed === undefined) {
    root.replaceChildren(
      renderNotice({ kind: 'error', title: 'Chyba', lines: [UNSUPPORTED_LEGACY] }),
    );
    return;
  }
  root.replaceChildren(...(parsed.state === undefined ? [] : [placeholder(model)]));
  const seriesName = (id: string): string => series.find((file) => file.id === id)?.name ?? id;
  const messages = parsed.errors.map((error) => describeError(error, seriesName));
  showErrors(root, messages, onFix);
}

/** The footer describes the data version and the series the result is computed from. */
function footerFor({ parsed, version, series }: ViewModel): HTMLElement | undefined {
  const file =
    series.find((item) => item.id === parsed?.state?.series) ??
    series.find((item) => item.id === 'cpi');
  if (file === undefined) {
    return undefined;
  }
  return renderFooter({
    dataVersionId: version.id,
    updatedAt: version.published,
    sources: [file.source],
    repoUrl: REPO_URL,
    lastFinalYear: file.last_final_year,
    forecastNote: forecastNote(file.values),
  });
}

function render(model: ViewModel, onFix: OnFix): void {
  const slots = getLayoutSlots();
  slots.alerts.replaceChildren(...(model.parsed === undefined ? [] : alerts(model.parsed)));
  renderCalculator(slots.calculator, model, onFix);
  const footer = footerFor(model);
  if (footer !== undefined) {
    slots.footer.replaceWith(footer);
  }
}

/** The data could not be loaded; the static footer and the last rendered state stay. */
function renderLoadFailure(): void {
  getLayoutSlots().alerts.replaceChildren(
    renderNotice({ kind: 'error', title: 'Chyba', lines: [LOAD_FAILED] }),
  );
}

export { render, renderLoadFailure };
