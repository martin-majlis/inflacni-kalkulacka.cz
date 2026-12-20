/**
 * Form of the "one amount" scenario. It is built once and only its values are updated, so that
 * focus and typed text survive every change of the state.
 */
import type { SeriesFile } from '../data/types';
import type { ErrorMessage } from '../texts/errors';
import { targetFieldLabel } from '../texts/series';
import { element } from './dom';
import type { OnFix } from './errors';
import {
  amountInput,
  errorPresenter,
  field,
  relabel,
  reformat,
  selectYear,
  syncAmount,
  yearFiller,
  yearSelect,
} from './form-controls';
import type { OnChange } from './form-controls';
import { yearOptions } from './single-model';
import type { Inputs } from './single-model';
import type { Change } from './store';

interface SingleForm {
  readonly element: HTMLFormElement;
  readonly sync: (inputs: Inputs, file: SeriesFile, change: Change) => void;
  readonly showErrors: (messages: readonly ErrorMessage[], onFix: OnFix) => void;
}

function listen(form: HTMLFormElement, amount: HTMLInputElement, onChange: OnChange): void {
  const commit = (): void => {
    onChange({ value: amount.value }, 'commit');
  };
  amount.addEventListener('input', () => {
    onChange({ value: amount.value }, 'input');
  });
  amount.addEventListener('change', commit);
  amount.addEventListener('blur', () => {
    reformat(amount);
  });
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    reformat(amount);
    commit();
  });
  for (const select of form.querySelectorAll('select')) {
    select.addEventListener('change', () => {
      onChange({ [select.name]: select.value }, 'commit');
    });
  }
}

function createSingleForm(onChange: OnChange): SingleForm {
  const amount = amountInput('single-value', 'value');
  const year = yearSelect('single', 'year');
  const target = yearSelect('single', 'target');
  const group = element('div', 'input-group');
  group.append(amount, element('span', 'input-group__unit', 'Kč'));
  const years = element('div', 'single-form__years');
  const targetField = field(targetFieldLabel(), target);
  years.append(field('Z roku', year), targetField);
  const form = element('form', 'panel single-form');
  form.noValidate = true;
  form.setAttribute('aria-label', 'Zadání přepočtu');
  form.append(field('Částka', amount, group), years);
  listen(form, amount, onChange);

  const fill = yearFiller([year, target]);
  return {
    element: form,
    sync: (inputs, file, change) => {
      fill(yearOptions(file));
      relabel(targetField, targetFieldLabel(file.terms));
      selectYear(year, inputs.year);
      selectYear(target, inputs.target);
      syncAmount(amount, inputs.amount, change);
    },
    showErrors: errorPresenter(form, [amount, year, target]),
  };
}

export { createSingleForm, listen };
