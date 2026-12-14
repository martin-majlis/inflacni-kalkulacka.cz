/** The "one amount" scenario (UC-01): the form beside (or above) its result. */
import type { ErrorMessage } from '../texts/errors';
import { element } from './dom';
import type { OnFix } from './errors';
import { createSingleChartPanel } from './single-chart';
import { createSingleForm } from './single-form';
import type { OnChange } from './form-controls';
import { formInputs, seriesFile, singleView } from './single-model';
import { createResultPanel } from './single-result';
import { createYearTable } from './table';
import type { Change, ViewModel } from './store';

/** URL parameters with a control in this form; errors of the others are page notices. */
const SINGLE_FIELDS: ReadonlySet<string> = new Set(['value', 'year', 'target']);

/** Messages for the controls of the form and what their fix buttons do. */
interface FieldErrors {
  readonly messages: readonly ErrorMessage[];
  readonly onFix: OnFix;
}

interface SingleScenario {
  readonly element: HTMLDivElement;
  readonly update: (model: ViewModel, change: Change, errors: FieldErrors) => void;
}

function createSingleScenario(onChange: OnChange): SingleScenario {
  const form = createSingleForm(onChange);
  const selectTarget = (year: number): void => {
    onChange({ target: String(year) }, 'commit');
  };
  const chart = createSingleChartPanel(selectTarget);
  const table = createYearTable(selectTarget);
  const result = createResultPanel(chart.element, table.element);
  const root = element('div', 'calc__grid');
  root.append(form.element, result.element);
  return {
    element: root,
    update: (model, change, { messages, onFix }) => {
      const file = seriesFile(model);
      if (file !== undefined) {
        form.sync(formInputs(model), file, change);
      }
      form.showErrors(messages, onFix);
      const view = singleView(model);
      result.show(view);
      chart.show(view?.chart);
      table.show(view?.table);
    },
  };
}

export { SINGLE_FIELDS, createSingleScenario };
export { pinTarget } from './single-model';
