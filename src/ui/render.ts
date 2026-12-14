/**
 * Renders the view model into the page shell. The scenario switcher and the form are built once
 * and then only updated; chart and table tasks add their parts to the result column.
 */
import {
  describeDuplicateYear,
  describeError,
  describeIgnored,
  describeMissingVersion,
  LOAD_FAILED,
} from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import type { ParsedQuery } from '../url/types';
import { element } from './dom';
import { renderNotice, showErrors } from './errors';
import type { OnFix } from './errors';
import { forecastNote, renderFooter } from './footer';
import { getLayoutSlots } from './layout';
import { createScenarioSwitch, modeOf } from './scenario-switch';
import { createSingleScenario, pinTarget, SINGLE_FIELDS } from './single';
import type { OnChange } from './single-form';
import type { Change, ViewModel } from './store';

const REPO_URL = 'https://github.com/martin-majlis/inflacni-kalkulacka.cz';
const TITLE_WARNING = 'Upozornění';
const MULTI_SOON = 'Přepočet částek po jednotlivých letech právě připravujeme.';

function warningNotices({ warnings, duplicateYears }: ParsedQuery): HTMLElement[] {
  const nodes: HTMLElement[] = [];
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

/**
 * The missing data version of a link is reported until another state is loaded: the first change
 * rewrites `data`, but the numbers still are not those of the link (UC-03 A2).
 */
function versionNotice(): (model: ViewModel, change: Change) => HTMLElement[] {
  let line: string | undefined;
  return ({ parsed: { version } }, change) => {
    if (version.status === 'missing-used-newer') {
      line = describeMissingVersion(version.requested ?? '', version.versionId);
    } else if (change === 'load') {
      line = undefined;
    }
    return line === undefined
      ? []
      : [renderNotice({ kind: 'warning', title: TITLE_WARNING, lines: [line] })];
  };
}

/** Replaces the notices only when they differ, so that screen readers do not hear them again. */
function showAlerts(root: HTMLElement, nodes: readonly Element[], errors: HTMLElement): void {
  const signature = [...nodes, errors].map((node) => node.textContent).join('\n');
  if (root.dataset.signature !== signature) {
    root.dataset.signature = signature;
    root.replaceChildren(...nodes, ...errors.children);
  }
}

/** The footer describes the data version and the series the result is computed from. */
function footerFor({ parsed, version, series }: ViewModel): HTMLElement | undefined {
  const file =
    series.find((item) => item.id === parsed.state?.series) ??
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

function updateFooter(model: ViewModel): void {
  const current = getLayoutSlots().footer;
  const footer = footerFor(model);
  if (footer !== undefined && footer.textContent !== current.textContent) {
    current.replaceWith(footer);
  }
}

/** A fix button disappears once applied: focus moves to the control it changes. */
function focusControl(param: string): void {
  const { calculator, switcher } = getLayoutSlots();
  const control = [
    calculator.querySelector<HTMLElement>(`[name="${param}"]`),
    calculator.querySelector<HTMLElement>('[name="value"]'),
    switcher.querySelector<HTMLElement>('input:checked'),
  ].find((node) => node !== null && node.closest('[hidden]') === null);
  control?.focus();
}

/** Returns the listener of the store; `onChange` gets what the user changes. */
function createRenderer(onChange: OnChange): (model: ViewModel, change: Change) => void {
  let latest: ViewModel | undefined;
  const apply: OnChange = (patch, change) => {
    onChange(pinTarget(latest, patch), change);
  };
  const scenario = createScenarioSwitch((patch) => {
    apply(patch, 'commit');
  });
  const single = createSingleScenario(apply);
  const multi = element('p', 'panel muted', MULTI_SOON);
  const missingVersion = versionNotice();
  const onFix: OnFix = ({ param, value }) => {
    focusControl(param);
    apply({ [param]: value }, 'commit');
  };

  return (model, change) => {
    latest = model;
    const { alerts, switcher, calculator } = getLayoutSlots();
    if (!switcher.contains(scenario.element)) {
      switcher.replaceChildren(scenario.element);
      calculator.replaceChildren(single.element, multi);
    }
    const isSingle = modeOf(model) === 'single';
    single.element.hidden = !isSingle;
    multi.hidden = isSingle;

    const seriesName = (id: string): string =>
      model.series.find((file) => file.id === id)?.name ?? id;
    const messages = model.parsed.errors.map((error) => describeError(error, seriesName));
    const inForm = (message: ErrorMessage): boolean => isSingle && SINGLE_FIELDS.has(message.field);
    const others = element('div');
    showErrors(
      others,
      messages.filter((message) => !inForm(message)),
      onFix,
    );
    showAlerts(alerts, [...missingVersion(model, change), ...warningNotices(model.parsed)], others);

    scenario.update(model);
    single.update(model, change, {
      messages: messages.filter((message) => inForm(message)),
      onFix,
    });
    updateFooter(model);
  };
}

/** The data could not be loaded; the static footer and the last rendered state stay. */
function renderLoadFailure(): void {
  // Nothing is coming when the first load failed.
  document.querySelector('[data-placeholder]')?.remove();
  const { alerts } = getLayoutSlots();
  delete alerts.dataset.signature;
  alerts.replaceChildren(renderNotice({ kind: 'error', title: 'Chyba', lines: [LOAD_FAILED] }));
}

export { createRenderer, renderLoadFailure };
