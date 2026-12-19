/** The "real change" scenario (UC-04): the form beside (or above) its result. */
import { element } from './dom';
import type { OnFix } from './errors';
import type { OnChange } from './form-controls';
import { createGrowthForm } from './growth-form';
import { growthInputs, growthView } from './growth-model';
import type { GrowthMessages } from './growth-model';
import { createGrowthResult } from './growth-result';
import { raiseView } from './raise-model';
import { seriesFile } from './single-model';
import type { Change, ViewModel } from './store';

interface GrowthScenario {
  readonly element: HTMLDivElement;
  readonly update: (
    model: ViewModel,
    change: Change,
    errors: { readonly messages: GrowthMessages['form']; readonly onFix: OnFix },
  ) => void;
}

function createGrowthScenario(onChange: OnChange): GrowthScenario {
  const form = createGrowthForm(onChange);
  const result = createGrowthResult();
  const root = element('div', 'calc__grid');
  root.append(form.element, result.element);
  return {
    element: root,
    update: (model, change, { messages, onFix }) => {
      const file = seriesFile(model);
      if (file !== undefined) {
        form.sync(growthInputs(model), file, change);
      }
      form.showErrors(messages, onFix);
      result.show(growthView(model), raiseView(model));
    },
  };
}

export { createGrowthScenario };
export { growthMessages } from './growth-model';
