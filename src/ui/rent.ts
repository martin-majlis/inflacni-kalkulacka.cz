/** The rent scenario (IKA-98): the form beside (or above) its result. */
import { element } from './dom';
import type { OnFix } from './errors';
import type { OnChange } from './form-controls';
import { createRentForm } from './rent-form';
import { rentInputs, rentView } from './rent-model';
import type { RentMessages } from './rent-model';
import { createRentResult } from './rent-result';
import { seriesFile } from './single-model';
import type { Change, ViewModel } from './store';

interface RentScenario {
  readonly element: HTMLDivElement;
  readonly update: (
    model: ViewModel,
    change: Change,
    errors: { readonly messages: RentMessages['form']; readonly onFix: OnFix },
  ) => void;
}

function createRentScenario(onChange: OnChange): RentScenario {
  const form = createRentForm(onChange);
  const result = createRentResult();
  const root = element('div', 'calc__grid');
  root.append(form.element, result.element);
  return {
    element: root,
    update: (model, change, { messages, onFix }) => {
      const file = seriesFile(model);
      if (file !== undefined) {
        form.sync(rentInputs(model), file, change);
      }
      form.showErrors(messages, onFix);
      result.show(rentView(model));
    },
  };
}

export { createRentScenario };
export { rentMessages } from './rent-model';
