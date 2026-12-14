/**
 * Form of the "one amount" scenario. It is built once and only its values are updated, so that
 * focus and typed text survive every change of the state.
 */
import type { SeriesFile, ValueStatus } from '../data/types';
import { fmtAmountInput } from '../format/number';
import { parseAmount } from '../format/parse';
import type { ErrorMessage } from '../texts/errors';
import { element } from './dom';
import { showErrors } from './errors';
import type { OnFix } from './errors';
import { yearOptions } from './single-model';
import type { Inputs, YearOption } from './single-model';
import type { Change, ParamPatch } from './store';

type OnChange = (patch: ParamPatch, change: Exclude<Change, 'load'>) => void;

interface SingleForm {
  readonly element: HTMLFormElement;
  readonly sync: (inputs: Inputs, file: SeriesFile, change: Change) => void;
  readonly showErrors: (messages: readonly ErrorMessage[], onFix: OnFix) => void;
}

type Control = HTMLInputElement | HTMLSelectElement;

/** Groups of the years that are not final, in the order they follow the final ones. */
const GROUPS: readonly (readonly [ValueStatus, string])[] = [
  ['forecast', 'Prognóza'],
  ['assumption', 'Odhad (předpoklad)'],
];

/** `.field` with a label and an error container that exists before any error does. */
function field(label: string, control: Control, content: Element = control): HTMLDivElement {
  const node = element('div', 'field');
  const caption = element('label', 'field__label', label);
  caption.htmlFor = control.id;
  const error = element('div', 'field__error');
  error.id = `${control.id}-error`;
  error.setAttribute('aria-live', 'polite');
  node.append(caption, content, error);
  return node;
}

function amountInput(): HTMLInputElement {
  const input = element('input', 'input input--num');
  input.id = 'single-value';
  input.name = 'value';
  input.type = 'text';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.enterKeyHint = 'done';
  return input;
}

function yearSelect(name: 'year' | 'target'): HTMLSelectElement {
  const select = element('select', 'select num');
  select.id = `single-${name}`;
  select.name = name;
  return select;
}

/** The number in `text` as the URL state holds it; undefined when it is no amount. */
function amountOf(text: string): number | undefined {
  const parsed = parseAmount(text);
  return parsed.ok ? Number(parsed.value.toPrecision(15)) : undefined;
}

/** `1000.5` -> `1 000,50`; invalid text stays as typed. */
function reformat(input: HTMLInputElement): void {
  const amount = amountOf(input.value);
  if (amount !== undefined) {
    const text = fmtAmountInput(amount);
    // Never change the number (amounts too small to be written out).
    if (amountOf(text) === amount) {
      input.value = text;
    }
  }
}

function syncAmount(input: HTMLInputElement, amount: number | string, change: Change): void {
  // The user is typing: the field already is ahead of the state.
  if (change === 'input') {
    return;
  }
  if (typeof amount === 'string') {
    input.value = amount;
  } else if (change === 'load' || amountOf(input.value) !== amount) {
    input.value = String(amount).replace('.', ',');
    reformat(input);
  }
}

function option({ year }: YearOption): HTMLOptionElement {
  return new Option(String(year), String(year));
}

/** Final years first, then a labelled group for each kind of estimate. */
function fillYears(select: HTMLSelectElement, years: readonly YearOption[]): void {
  const groups = GROUPS.flatMap(([status, label]) => {
    const members = years.filter((item) => item.status === status);
    if (members.length === 0) {
      return [];
    }
    const group = element('optgroup');
    group.label = label;
    group.append(...members.map((item) => option(item)));
    return [group];
  });
  select.replaceChildren(
    ...years.filter((item) => item.status === 'final').map((item) => option(item)),
    ...groups,
  );
}

/** Selects `value`; a value outside the series is offered too, so that the error has its field. */
function selectYear(select: HTMLSelectElement, value: string): void {
  select.querySelector('[data-unsupported]')?.remove();
  select.value = value;
  // The assignment selects nothing when no option has the value.
  if (select.value !== value) {
    const extra = new Option(value, value);
    extra.dataset.unsupported = '';
    select.prepend(extra);
    select.value = value;
  }
}

function clearErrors(controls: readonly Control[]): void {
  for (const control of controls) {
    control.removeAttribute('aria-invalid');
    control.removeAttribute('aria-describedby');
    control.closest('.field')?.querySelector('.field__error')?.replaceChildren();
  }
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
  const amount = amountInput();
  const year = yearSelect('year');
  const target = yearSelect('target');
  const group = element('div', 'input-group');
  group.append(amount, element('span', 'input-group__unit', 'Kč'));
  const years = element('div', 'single-form__years');
  years.append(field('Z roku', year), field('V cenách roku', target));
  const form = element('form', 'panel single-form');
  form.noValidate = true;
  form.setAttribute('aria-label', 'Zadání přepočtu');
  form.append(field('Částka', amount, group), years);
  listen(form, amount, onChange);

  let offered = '';
  let shown = '[]';
  return {
    element: form,
    sync: (inputs, file, change) => {
      const list = yearOptions(file);
      const signature = JSON.stringify(list);
      if (signature !== offered) {
        offered = signature;
        fillYears(year, list);
        fillYears(target, list);
      }
      selectYear(year, inputs.year);
      selectYear(target, inputs.target);
      syncAmount(amount, inputs.amount, change);
    },
    showErrors: (messages, onFix) => {
      // Unchanged errors stay as they are: not announced again, their fix button keeps focus.
      const signature = JSON.stringify(messages);
      if (signature !== shown) {
        shown = signature;
        clearErrors([amount, year, target]);
        showErrors(form, messages, onFix);
      }
    },
  };
}

export { createSingleForm };
export type { OnChange };
