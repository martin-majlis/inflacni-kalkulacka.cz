/**
 * Form of the "amounts by year" scenario, mode a) "the same amount every year". Built once like the
 * form of the single scenario; a list of different amounts hides the fields of mode a).
 */
import type { SeriesFile } from '../data/types';
import type { ErrorMessage } from '../texts/errors';
import { element } from './dom';
import type { OnFix } from './errors';
import {
  amountInput,
  errorPresenter,
  field,
  reformat,
  selectYear,
  syncAmount,
  yearFiller,
  yearSelect,
} from './form-controls';
import type { OnChange } from './form-controls';
import { rangeValues } from './multi-model';
import type { MultiInputs } from './multi-model';
import { yearOptions } from './single-model';
import type { Change } from './store';

const LIST_NOTE =
  'Částky se v jednotlivých letech liší. Úpravu po řádcích připravujeme; jednotlivé roky ukazuje tabulka.';
const BROKEN_NOTE =
  'Zadané částky po letech zůstávají beze změny. Výsledek se ukáže, až bude zadání bez chyb.';
const REPLACE_LABEL = 'Nahradit stejnou částkou každý rok';

interface MultiForm {
  readonly element: HTMLFormElement;
  readonly sync: (inputs: MultiInputs, file: SeriesFile, change: Change) => void;
  readonly showErrors: (messages: readonly ErrorMessage[], onFix: OnFix) => void;
}

interface Controls {
  readonly amount: HTMLInputElement;
  readonly from: HTMLSelectElement;
  readonly to: HTMLSelectElement;
  readonly target: HTMLSelectElement;
}

/**
 * A target that is the default of UC-02 (last final year, or the last year of the range if later)
 * follows the last year. `data-last-final` and `data-to` of `to` keep what was last shown.
 */
function followedTarget({ to, target }: Controls): string {
  const lastFinal = Number(to.dataset.lastFinal);
  const wasDefault = Number(target.value) === Math.max(lastFinal, Number(to.dataset.to));
  return wasDefault ? String(Math.max(lastFinal, Number(to.value))) : target.value;
}

function listen(form: HTMLFormElement, controls: Controls, onChange: OnChange): void {
  const { amount, from, to, target } = controls;
  const patch = (nextTarget: string): Record<string, string> => ({
    mode: 'multi',
    values: rangeValues(from.value, to.value, amount.value),
    target: nextTarget,
  });
  const commit = (): void => {
    onChange(patch(target.value), 'commit');
  };
  amount.addEventListener('input', () => {
    onChange(patch(target.value), 'input');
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
  for (const [changed, other] of [
    [from, to],
    [to, from],
  ] as const) {
    changed.addEventListener('change', () => {
      // The other end moves along, so that the range is never reversed.
      if (Number(from.value) > Number(to.value)) {
        other.value = changed.value;
      }
      const next = followedTarget(controls);
      to.dataset.to = to.value;
      onChange(patch(next), 'commit');
    });
  }
  target.addEventListener('change', () => {
    // Only the target changes: a list, or a link with ignored items, keeps its `values`.
    onChange({ target: target.value }, 'commit');
  });
}

function createControls(): Controls {
  return {
    amount: amountInput('multi-values', 'values'),
    from: yearSelect('multi', 'from'),
    to: yearSelect('multi', 'to'),
    target: yearSelect('multi', 'target'),
  };
}

function layout({ amount, from, to, target }: Controls, list: HTMLElement) {
  const group = element('div', 'input-group');
  group.append(amount, element('span', 'input-group__unit', 'Kč'));
  const years = element('div', 'single-form__years');
  years.append(field('Od roku', from), field('Do roku', to));
  const range = element('div', 'stack');
  range.append(field('Částka každý rok', amount, group), years);
  // The classes of the single form: both scenarios look and report errors alike.
  const form = element('form', 'panel single-form');
  form.noValidate = true;
  form.setAttribute('aria-label', 'Zadání částek po letech');
  form.append(range, list, field('V cenách roku', target));
  return { form, range };
}

/** The note of a list of different amounts; the focus follows its button to the amount. */
function createList(amount: HTMLInputElement, onReplace: () => void) {
  const note = element('p', 'muted');
  const replace = element('button', 'btn btn--secondary', REPLACE_LABEL);
  replace.type = 'button';
  let replaced = false;
  replace.addEventListener('click', () => {
    replaced = true;
    onReplace();
  });
  const root = element('div', 'multi-list stack');
  root.append(note, replace);
  return {
    element: root,
    sync: ({ range, replaceable }: MultiInputs): void => {
      root.hidden = range !== undefined;
      note.textContent = replaceable ? LIST_NOTE : BROKEN_NOTE;
      replace.hidden = !replaceable;
      if (replaced && range !== undefined) {
        replaced = false;
        amount.focus();
      }
    },
  };
}

function createMultiForm(onChange: OnChange, onReplace: () => void): MultiForm {
  const controls = createControls();
  const { amount, from, to, target } = controls;
  const list = createList(amount, onReplace);
  const { form, range } = layout(controls, list.element);
  listen(form, controls, onChange);

  const fill = yearFiller([from, to, target]);
  return {
    element: form,
    sync: (inputs, file, change) => {
      fill(yearOptions(file));
      range.hidden = inputs.range === undefined;
      to.dataset.lastFinal = String(file.last_final_year);
      to.dataset.to = inputs.range?.to ?? '';
      if (inputs.range !== undefined) {
        selectYear(from, inputs.range.from);
        selectYear(to, inputs.range.to);
        syncAmount(amount, inputs.range.amount, change);
      }
      // After the fields are shown, so that the amount can take the focus.
      list.sync(inputs);
      selectYear(target, inputs.target);
    },
    showErrors: errorPresenter(form, [amount, from, to, target]),
  };
}

export { createMultiForm };
