/** Controls shared by the forms of the scenarios: fields, year selects and amounts. */
import type { ValueStatus } from '../data/types';
import { fmtAmountInput } from '../format/number';
import { parseAmount } from '../format/parse';
import { distinctTarget } from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import { element } from './dom';
import { showErrors } from './errors';
import type { OnFix } from './errors';
import type { YearOption } from './single-model';
import type { Change, ParamPatch } from './store';

type OnChange = (patch: ParamPatch, change: Exclude<Change, 'load'>) => void;

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Groups of the years that are not final, in the order they follow the final ones. */
const GROUPS: readonly (readonly [ValueStatus, string])[] = [
  ['forecast', 'Prognóza'],
  ['assumption', 'Odhad (předpoklad)'],
];

/** `.field` with a label and an error container that exists before any error does. */
// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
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

/** Changes the label of a `field`, e.g. with the meaning of the series. */
function relabel(node: Element, label: string): void {
  const caption = node.querySelector('.field__label');
  if (caption !== null) {
    caption.textContent = label;
  }
}

/** `id` is the prefix of the scenario, so that both forms can be in the page. */
function yearSelect(id: string, name: string): HTMLSelectElement {
  const select = element('select', 'select num');
  select.id = `${id}-${name}`;
  select.name = name;
  return select;
}

/** Money field: the number is reformatted on blur. */
function amountInput(id: string, name: string): HTMLInputElement {
  const input = element('input', 'input input--num');
  input.id = id;
  input.name = name;
  input.type = 'text';
  input.inputMode = 'decimal';
  input.autocomplete = 'off';
  input.enterKeyHint = 'done';
  return input;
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
    // The URL holds the text trimmed; keep what was typed.
    if (input.value.trim() !== amount.trim()) {
      input.value = amount;
    }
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

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
function clearErrors(controls: readonly Control[]): void {
  for (const control of controls) {
    control.removeAttribute('aria-invalid');
    control.removeAttribute('aria-describedby');
    control.closest('.field')?.querySelector('.field__error')?.replaceChildren();
  }
}

/** Fills the selects only when the offered years change. */
function yearFiller(selects: readonly HTMLSelectElement[]): (years: readonly YearOption[]) => void {
  let offered = '';
  return (years) => {
    const signature = JSON.stringify(years);
    if (signature !== offered) {
      offered = signature;
      for (const select of selects) {
        fillYears(select, years);
      }
    }
  };
}

/** Shows the errors of a form; unchanged ones are not announced again and keep focus. */
function errorPresenter(
  form: Element,
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
  controls: readonly Control[],
): (messages: readonly ErrorMessage[], onFix: OnFix) => void {
  let shown = '[]';
  return (messages, onFix) => {
    const signature = JSON.stringify(messages);
    if (signature !== shown) {
      shown = signature;
      clearErrors(controls);
      showErrors(form, distinctTarget(messages), onFix);
    }
  };
}

export {
  amountInput,
  errorPresenter,
  field,
  reformat,
  relabel,
  selectYear,
  syncAmount,
  yearFiller,
  yearSelect,
};
export type { OnChange };
