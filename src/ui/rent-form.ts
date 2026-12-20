/**
 * Form of the rent scenario (IKA-98): the rent, the year of its last raise and the year to compute.
 * It is built once and only its values are updated, so that focus and typed text survive changes.
 */
import type { SeriesFile } from '../data/types';
import type { ErrorMessage } from '../texts/errors';
import { element } from './dom';
import type { OnFix } from './errors';
import {
  amountInput,
  errorPresenter,
  field,
  selectYear,
  syncAmount,
  yearFiller,
  yearSelect,
} from './form-controls';
import type { OnChange } from './form-controls';
import { rentYearOptions } from './rent-model';
import type { RentInputs } from './rent-model';
import { listen } from './single-form';
import type { Change } from './store';

interface RentForm {
  readonly element: HTMLFormElement;
  readonly sync: (inputs: RentInputs, file: SeriesFile, change: Change) => void;
  readonly showErrors: (messages: readonly ErrorMessage[], onFix: OnFix) => void;
}

function createRentForm(onChange: OnChange): RentForm {
  const amount = amountInput('rent-value', 'value');
  const year = yearSelect('rent', 'year');
  const target = yearSelect('rent', 'target');
  const group = element('div', 'input-group');
  group.append(amount, element('span', 'input-group__unit', 'Kč'));
  const years = element('div', 'single-form__years single-form__years--aligned');
  years.append(
    field('Nájemné naposledy upraveno v roce', year),
    field('Spočítat úpravu v roce', target),
  );
  const form = element('form', 'panel single-form');
  form.noValidate = true;
  form.setAttribute('aria-label', 'Zadání nájemného');
  form.append(field('Nájemné za měsíc', amount, group), years);
  listen(form, amount, onChange);

  const fillYear = yearFiller([year]);
  const fillTarget = yearFiller([target]);
  return {
    element: form,
    sync: (inputs, file, change) => {
      fillYear(rentYearOptions(file, 'year'));
      fillTarget(rentYearOptions(file, 'target'));
      selectYear(year, inputs.year);
      selectYear(target, inputs.target);
      syncAmount(amount, inputs.amount, change);
    },
    showErrors: errorPresenter(form, [amount, year, target]),
  };
}

export { createRentForm };
