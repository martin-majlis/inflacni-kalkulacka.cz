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
import { createMultiScenario, multiMessages, rowPatch } from './multi';
import { createScenarioSwitch, modeOf } from './scenario-switch';
import { createSingleScenario, pinTarget, SINGLE_FIELDS } from './single';
import type { Change, ParamPatch, ViewModel } from './store';

const REPO_URL = 'https://github.com/martin-majlis/inflacni-kalkulacka.cz';
const TITLE_WARNING = 'Upozornění';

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
  // Both scenarios are in the page: the control of the hidden one is skipped.
  const control = [
    ...calculator.querySelectorAll<HTMLElement>(`[name="${param}"]`),
    ...calculator.querySelectorAll<HTMLElement>('[name="value"]'),
    ...switcher.querySelectorAll<HTMLElement>('input:checked'),
  ].find((node) => node.closest('[hidden]') === null);
  control?.focus();
}

/** Splits the messages into those of the controls of the single form and page notices. */
function singleMessages(messages: readonly ErrorMessage[]) {
  return {
    form: messages.filter((message) => SINGLE_FIELDS.has(message.field)),
    page: messages.filter((message) => !SINGLE_FIELDS.has(message.field)),
  };
}

/** Opens a row of the multi table in the single scenario and moves the focus there. */
function createRowOpener(
  remember: (model: ViewModel) => void,
  apply: Parameters<typeof createSingleScenario>[0],
) {
  let pending = false;
  return {
    open: (model: ViewModel | undefined, patch: ParamPatch): void => {
      if (model !== undefined) {
        remember(model);
      }
      pending = true;
      apply(patch, 'commit');
    },
    /** The clicked row is hidden now; called after the single scenario is shown. */
    focus: (): void => {
      if (pending) {
        pending = false;
        focusControl('value');
      }
    },
  };
}

/** Returns the listener of the store; `onChange` gets what the user changes. */
function createRenderer(
  onChange: Parameters<typeof createSingleScenario>[0],
): (model: ViewModel, change: Change) => void {
  let latest: ViewModel | undefined;
  const apply: typeof onChange = (patch, change) => {
    onChange(pinTarget(latest, patch), change);
  };
  const scenario = createScenarioSwitch((patch) => {
    apply(patch, 'commit');
  });
  const single = createSingleScenario(apply);
  const rows = createRowOpener(scenario.remember, apply);
  const multi = createMultiScenario(apply, (row, target) => {
    rows.open(latest, rowPatch(row, target));
  });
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
      calculator.replaceChildren(single.element, multi.element);
    }
    const isSingle = modeOf(model) === 'single';
    single.element.hidden = !isSingle;
    multi.element.hidden = isSingle;

    const seriesName = (id: string): string =>
      model.series.find((file) => file.id === id)?.name ?? id;
    const { form: messages, page } = isSingle
      ? singleMessages(model.parsed.errors.map((error) => describeError(error, seriesName)))
      : multiMessages(model, seriesName);
    const others = element('div');
    showErrors(others, page, onFix);
    showAlerts(alerts, [...missingVersion(model, change), ...warningNotices(model.parsed)], others);

    scenario.update(model);
    single.update(model, change, { messages: isSingle ? messages : [], onFix });
    if (!isSingle) {
      multi.update(model, change, { messages, onFix });
    }
    updateFooter(model);
    rows.focus();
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
