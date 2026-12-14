/** The "amounts by year" scenario (UC-02): the form beside (or above) its result. */
import { element } from './dom';
import type { OnFix } from './errors';
import type { OnChange } from './form-controls';
import { createMultiForm } from './multi-form';
import { multiInputs, multiView, uniformPatch } from './multi-model';
import type { InputMode, MultiMessages } from './multi-model';
import { rowsOfValues } from './multi-table-model';
import { createMultiResult } from './multi-result';
import type { OnRow } from './multi-result';
import { shownSeries, withRangeFix } from './multi-series';
import { seriesFile } from './single-model';
import type { Change, ViewModel } from './store';

interface MultiScenario {
  readonly element: HTMLDivElement;
  /**
   * The way of entering for this model: the chosen one, or the one of a newly read URL. A list too
   * long for the table counts as 'range': no row is on screen to carry its error.
   */
  readonly mode: (model: ViewModel, change: Change) => InputMode;
  readonly update: (
    model: ViewModel,
    change: Change,
    errors: { readonly messages: MultiMessages['form']; readonly onFix: OnFix },
  ) => void;
  /** The other scenario is shown: the way of entering follows from the URL again. */
  readonly leave: () => void;
}

function createMultiScenario(onChange: OnChange, onRow: OnRow): MultiScenario {
  let latest: ViewModel | undefined;
  let chosen: InputMode | undefined;
  const form = createMultiForm({
    onChange,
    onReplace: () => {
      const patch = latest && uniformPatch(latest);
      if (patch !== undefined) {
        onChange(patch, 'commit');
      }
    },
    onMode: (mode) => {
      chosen = mode;
      // Nothing changes in the URL; the page is drawn again.
      onChange({}, 'commit');
    },
  });
  const result = createMultiResult(onRow);
  const root = element('div', 'calc__grid');
  root.append(form.element, result.element);
  const modeFor = (model: ViewModel, change: Change): InputMode => {
    if (change === 'load' || chosen === undefined) {
      chosen = multiInputs(model).mode;
    }
    return chosen;
  };
  return {
    element: root,
    mode: (model, change) => {
      const mode = modeFor(model, change);
      const { values, legacy } = multiInputs(model);
      return rowsOfValues(values, legacy) === undefined ? 'range' : mode;
    },
    update: (model, change, { messages, onFix }) => {
      latest = model;
      const file = seriesFile(model);
      if (file !== undefined) {
        form.sync(multiInputs(model), file, { change, mode: modeFor(model, 'commit') });
      }
      form.showErrors(withRangeFix(model, messages), onFix);
      result.show(multiView(model), shownSeries(model));
    },
    leave: () => {
      chosen = undefined;
      form.reset();
    },
  };
}

export { createMultiScenario };
export { multiMessages, rowPatch } from './multi-model';
