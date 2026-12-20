/** The scenarios of the calculator: which one is shown and what each is filled with. */
import { describeError } from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import { knownSeriesName } from '../texts/series';
import type { OnFix } from './errors';
import type { OnChange } from './form-controls';
import { createGrowthScenario, growthMessages } from './growth';
import { createMultiScenario, multiMessages, rowPatch } from './multi';
import { createRentScenario, rentMessages } from './rent';
import { modeOf } from './scenario-memory';
import { createSingleScenario, SINGLE_FIELDS } from './single';
import type { Change, ParamPatch, ViewModel } from './store';

/** Splits the messages into those of the controls of the single form and page notices. */
function singleMessages(messages: readonly ErrorMessage[]) {
  return {
    form: messages.filter((message) => SINGLE_FIELDS.has(message.field)),
    page: messages.filter((message) => !SINGLE_FIELDS.has(message.field)),
  };
}

const seriesNames =
  ({ series }: ViewModel) =>
  (id: string): string =>
    series.find((file) => file.id === id)?.name ?? knownSeriesName(id) ?? id;

/** Messages of the scenarios other than the list: the controls of its form and the page. */
function otherMessages(model: ViewModel, shown: 'single' | 'growth' | 'rent') {
  if (shown === 'growth') {
    return growthMessages(model, seriesNames(model));
  }
  if (shown === 'rent') {
    return rentMessages(model, seriesNames(model));
  }
  return singleMessages(
    model.parsed.errors.map((error) => describeError(error, seriesNames(model))),
  );
}

/** Creates the scenarios; `update` shows the one of the model and fills it. */
function createScenarios(apply: OnChange, openRow: (patch: ParamPatch) => void) {
  const single = createSingleScenario(apply);
  const multi = createMultiScenario(apply, (row, target) => {
    openRow(rowPatch(row, target));
  });
  const growth = createGrowthScenario(apply);
  const rent = createRentScenario(apply);
  const elements = {
    single: single.element,
    multi: multi.element,
    growth: growth.element,
    rent: rent.element,
  };

  /** Returns what is shown, the page notices of its errors and whether the table is. */
  const update = (model: ViewModel, change: Change, onFix: OnFix) => {
    const shown = modeOf(model);
    for (const [name, node] of Object.entries(elements)) {
      node.hidden = name !== shown;
    }
    let errors: { form: readonly ErrorMessage[]; page: readonly ErrorMessage[] };
    let inTable = false;
    if (shown === 'multi') {
      const mode = multi.mode(model, change);
      errors = multiMessages(model, seriesNames(model), mode);
      multi.update(model, change, { messages: errors.form, onFix });
      inTable = mode === 'table';
    } else {
      multi.leave();
      errors = otherMessages(model, shown);
    }
    // The hidden single form is filled too, so that its selects have years.
    single.update(model, change, { messages: shown === 'single' ? errors.form : [], onFix });
    if (shown === 'growth') {
      growth.update(model, change, { messages: errors.form, onFix });
    }
    if (shown === 'rent') {
      rent.update(model, change, { messages: errors.form, onFix });
    }
    return { element: elements[shown], page: errors.page, inTable };
  };
  return { elements: Object.values(elements), update };
}

export { createScenarios };
