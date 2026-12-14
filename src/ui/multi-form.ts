/**
 * Form of the "amounts by year" scenario: mode a) "the same amount every year" and mode b) the
 * table (multi-table.ts). Built once like the form of the single scenario.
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
import { rangeValues } from './multi-model';
import type { InputMode, MultiInputs } from './multi-model';
import { createMultiTable } from './multi-table';
import type { Edit } from './multi-table';
import { yearOptions } from './single-model';
import type { Change } from './store';

const LIST_NOTE =
  'Částky se v jednotlivých letech liší. Upravte je v tabulce po letech, nebo je nahraďte jednou částkou.';
const BROKEN_NOTE =
  'Zadané částky po letech zůstávají beze změny. Výsledek se ukáže, až bude zadání bez chyb.';
const REPLACE_LABEL = 'Nahradit stejnou částkou každý rok';
const MODE_LABELS: readonly (readonly [InputMode, string])[] = [
  ['range', 'Stejná částka'],
  ['table', 'Tabulka po letech'],
];

/** Why the form is updated and which way of entering it shows. */
interface Shown {
  readonly change: Change;
  readonly mode: InputMode;
}

interface MultiForm {
  readonly element: HTMLFormElement;
  readonly sync: (inputs: MultiInputs, file: SeriesFile, state: Shown) => void;
  /** Forgets the rows of the table. */
  readonly reset: () => void;
  readonly showErrors: (messages: readonly ErrorMessage[], onFix: OnFix) => void;
}

interface Controls {
  readonly amount: HTMLInputElement;
  readonly from: HTMLSelectElement;
  readonly to: HTMLSelectElement;
  readonly target: HTMLSelectElement;
}

/**
 * A target that is the default of UC-02 (last final year, or the last entered year if later)
 * follows the last year. `data-last-final` of `to` keeps what was last shown.
 */
function followedTarget({ to, target }: Controls, before: number, after: number): string {
  const lastFinal = Number(to.dataset.lastFinal);
  const wasDefault = Number(target.value) === Math.max(lastFinal, before);
  return wasDefault ? String(Math.max(lastFinal, after)) : target.value;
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
      const next = followedTarget(controls, Number(to.dataset.to), Number(to.value));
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

function layout({ amount, from, to, target }: Controls, ...middle: readonly HTMLElement[]) {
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
  const targetField = field(targetFieldLabel(), target);
  form.append(range, ...middle, targetField);
  return { form, range, targetField };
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
    sync: ({ range, replaceable }: MultiInputs, mode: InputMode): void => {
      root.hidden = mode !== 'range' || range !== undefined;
      note.textContent = replaceable ? LIST_NOTE : BROKEN_NOTE;
      replace.hidden = !replaceable;
      if (replaced && range !== undefined) {
        replaced = false;
        amount.focus();
      }
    },
  };
}

/** Native radios: which way the amounts are entered. */
function createModes(onMode: (mode: InputMode) => void) {
  const fieldset = element('fieldset', 'segmented multi-modes');
  fieldset.append(element('legend', 'visually-hidden', 'Způsob zadání'));
  const radios = MODE_LABELS.map(([mode, label]) => {
    const input = element('input');
    input.type = 'radio';
    input.name = 'multi-input';
    input.value = mode;
    input.addEventListener('change', () => {
      onMode(mode);
    });
    const node = element('label');
    node.append(input, element('span', '', label));
    fieldset.append(node);
    return input;
  });
  return {
    element: fieldset,
    sync: (mode: InputMode): void => {
      for (const input of radios) {
        input.checked = input.value === mode;
      }
    },
  };
}

/** An edit of the table, with the target moved along when it was the default one. */
function tableEdit(controls: Controls, onChange: OnChange): (edit: Edit) => void {
  return ({ values, change, before, after }) => {
    const target = followedTarget(controls, before, after);
    // Shown at once: the next edit may come before the model does.
    selectYear(controls.target, target);
    onChange({ mode: 'multi', values, target }, change);
  };
}

interface Handlers {
  readonly onChange: OnChange;
  readonly onReplace: () => void;
  readonly onMode: (mode: InputMode) => void;
}

function createMultiForm({ onChange, onReplace, onMode }: Handlers): MultiForm {
  const controls = createControls();
  const { amount, from, to, target } = controls;
  const modes = createModes(onMode);
  const list = createList(amount, onReplace);
  const table = createMultiTable(tableEdit(controls, onChange));
  const { form, range, targetField } = layout(controls, list.element, table.element);
  form.prepend(modes.element);
  listen(form, controls, onChange);

  const fill = yearFiller([from, to, target]);
  return {
    element: form,
    reset: table.reset,
    sync: (inputs, file, { change, mode }) => {
      fill(yearOptions(file));
      relabel(targetField, targetFieldLabel(file.terms));
      modes.sync(mode);
      const same = mode === 'range' ? inputs.range : undefined;
      range.hidden = same === undefined;
      to.dataset.lastFinal = String(file.last_final_year);
      to.dataset.to = same?.to ?? '';
      if (same !== undefined) {
        selectYear(from, same.from);
        selectYear(to, same.to);
        syncAmount(amount, same.amount, change);
      }
      // After the fields are shown, so that the amount can take the focus.
      list.sync(inputs, mode);
      table.element.hidden = mode !== 'table';
      if (mode === 'table') {
        table.sync(inputs, file, change);
      } else {
        table.reset();
      }
      selectYear(target, inputs.target);
    },
    showErrors: errorPresenter(form, [amount, from, to, target]),
  };
}

export { createMultiForm };
