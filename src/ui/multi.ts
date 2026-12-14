/** The "amounts by year" scenario (UC-02): the form beside (or above) its result. */
import { element } from './dom';
import type { OnFix } from './errors';
import type { OnChange } from './form-controls';
import { createMultiForm } from './multi-form';
import { multiInputs, multiView, uniformPatch } from './multi-model';
import type { MultiMessages } from './multi-model';
import { createMultiResult } from './multi-result';
import type { OnRow } from './multi-result';
import { seriesFile } from './single-model';
import type { Change, ViewModel } from './store';

interface MultiScenario {
  readonly element: HTMLDivElement;
  readonly update: (
    model: ViewModel,
    change: Change,
    errors: { readonly messages: MultiMessages['form']; readonly onFix: OnFix },
  ) => void;
}

function createMultiScenario(onChange: OnChange, onRow: OnRow): MultiScenario {
  let latest: ViewModel | undefined;
  const form = createMultiForm(onChange, () => {
    const patch = latest && uniformPatch(latest);
    if (patch !== undefined) {
      onChange(patch, 'commit');
    }
  });
  const result = createMultiResult(onRow);
  const root = element('div', 'calc__grid');
  root.append(form.element, result.element);
  return {
    element: root,
    update: (model, change, { messages, onFix }) => {
      latest = model;
      const file = seriesFile(model);
      if (file !== undefined) {
        form.sync(multiInputs(model), file, change);
      }
      form.showErrors(messages, onFix);
      result.show(multiView(model));
    },
  };
}

export { createMultiScenario };
export { multiMessages, rowPatch } from './multi-model';
