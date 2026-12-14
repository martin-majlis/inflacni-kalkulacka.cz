/**
 * Renders the view model into the page shell. The scenario switcher and the form are built once
 * and then only updated; chart and table tasks add their parts to the result column.
 */
import { describeError, LOAD_FAILED } from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import { createVersionBanners } from './banners';
import { renderNotice, showErrors } from './errors';
import type { OnFix } from './errors';
import { forecastNote, renderFooter } from './footer';
import { getLayoutSlots } from './layout';
import { createMultiScenario, multiMessages, rowPatch } from './multi';
import type { InputMode } from './multi';
import { createScenarioSwitch, modeOf } from './scenario-switch';
import { createSharing } from './share';
import { createSingleScenario, pinTarget, SINGLE_FIELDS } from './single';
import type { Change, ParamPatch, ViewModel } from './store';

const REPO_URL = 'https://github.com/martin-majlis/inflacni-kalkulacka.cz';

/** Replaces the notices only when they differ, so that screen readers do not hear them again. */
function showAlerts(root: HTMLElement, nodes: readonly HTMLElement[], errors: HTMLElement): void {
  const signature = [...nodes, errors]
    .map((node) => node.dataset.key ?? node.textContent)
    .join('\n');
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

/**
 * A1: the button disappears with its banner. The focus goes to the card with the new number, not
 * to a control: a text field would open the keyboard and a radio would switch with an arrow key.
 */
function createRecompute(
  apply: Parameters<typeof createSingleScenario>[0],
): (versionId: string) => void {
  return (versionId) => {
    const cards = getLayoutSlots().calculator.querySelectorAll<HTMLElement>('.result');
    const card = [...cards].find((node) => node.closest('[hidden]') === null);
    if (card !== undefined) {
      card.tabIndex = -1;
      card.focus();
    }
    apply({ data: versionId }, 'commit');
  };
}

/** Splits the messages into those of the controls of the single form and page notices. */
function singleMessages(messages: readonly ErrorMessage[]) {
  return {
    form: messages.filter((message) => SINGLE_FIELDS.has(message.field)),
    page: messages.filter((message) => !SINGLE_FIELDS.has(message.field)),
  };
}

/** Errors of the shown scenario; `mode` is set for the multi one. */
function messagesFor(model: ViewModel, mode: InputMode | undefined) {
  const seriesName = (id: string): string =>
    model.series.find((file) => file.id === id)?.name ?? id;
  return mode === undefined
    ? singleMessages(model.parsed.errors.map((error) => describeError(error, seriesName)))
    : multiMessages(model, seriesName, mode);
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

/** Puts the switch and both scenarios into the page, once. */
function mount(scenarioSwitch: Element, ...scenarios: readonly HTMLElement[]): void {
  const { switcher, calculator } = getLayoutSlots();
  if (!switcher.contains(scenarioSwitch)) {
    switcher.replaceChildren(scenarioSwitch);
    calculator.replaceChildren(...scenarios);
  }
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
  const share = createSharing();
  const onFix: OnFix = ({ param, value }) => {
    focusControl(param);
    apply({ [param]: value }, 'commit');
  };
  const banners = createVersionBanners(createRecompute(apply));

  return (model, change) => {
    latest = model;
    mount(scenario.element, single.element, multi.element);
    const isSingle = modeOf(model) === 'single';
    single.element.hidden = !isSingle;
    multi.element.hidden = isSingle;

    const mode = isSingle ? undefined : multi.mode(model, change);
    const { form: messages, page } = messagesFor(model, mode);
    const others = document.createElement('div');
    showErrors(others, page, onFix);
    showAlerts(getLayoutSlots().alerts, banners(model, change, mode === 'table'), others);

    scenario.update(model);
    single.update(model, change, { messages: isSingle ? messages : [], onFix });
    if (isSingle) {
      multi.leave();
    } else {
      multi.update(model, change, { messages, onFix });
    }
    share(model, (isSingle ? single : multi).element);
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
