/**
 * Form of the "real change" scenario (UC-04): two values with their years and, folded away, the
 * year in whose prices they are compared. Built once like the other forms.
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
import { growthValues } from './growth-model';
import type { GrowthInputs, Item } from './growth-model';
import { yearOptions } from './single-model';
import type { Change } from './store';

const NO_YEAR = 'vyberte';

/** Why the change is not counted from A to B (A4). */
const orderNote = (a: number, b: number): string =>
  `Rok A (${String(a)}) je pozdější než rok B (${String(b)}), proto se změna počítá od roku ${String(b)} k roku ${String(a)}.`;

/** The example of "Stačilo mi zvýšení platu?" (IKA-97): the question is answered by this scenario. */
const EXAMPLE = { values: '2022:40000,2025:46000', target: '2025' };

function createExample(onChange: OnChange): HTMLElement {
  const root = element('div', 'growth-form__example');
  const button = element('button', 'btn btn--secondary', 'Stačilo mi zvýšení platu?');
  button.type = 'button';
  button.addEventListener('click', () => {
    onChange(EXAMPLE, 'commit');
  });
  const hint = element(
    'span',
    'muted',
    'Vyplní příklad: z 40\u00A0000\u00A0Kč na 46\u00A0000\u00A0Kč.',
  );
  root.append(button, hint);
  return root;
}

interface GrowthForm {
  readonly element: HTMLFormElement;
  readonly sync: (inputs: GrowthInputs, file: SeriesFile, change: Change) => void;
  readonly showErrors: (messages: readonly ErrorMessage[], onFix: OnFix) => void;
}

interface Side {
  readonly amount: HTMLInputElement;
  readonly year: HTMLSelectElement;
}

interface Controls {
  readonly a: Side;
  readonly b: Side;
  readonly target: HTMLSelectElement;
}

function createSide(side: 'a' | 'b'): Side {
  return {
    amount: amountInput(`growth-amount-${side}`, `amount-${side}`),
    year: yearSelect('growth', `year-${side}`),
  };
}

function sideRow(name: string, { amount, year }: Side): HTMLDivElement {
  const group = element('div', 'input-group');
  group.append(amount, element('span', 'input-group__unit', 'Kč'));
  const row = element('div', 'growth-form__value');
  row.append(field(`Hodnota ${name}`, amount, group), field(`Rok ${name}`, year));
  return row;
}

const itemOf = ({ year, amount }: Side): Item => ({ year: year.value, amount: amount.value });

/** What the controls hold, as the `values` of the URL. */
function valuesOf({ a, b }: Controls, rest: readonly string[]): string {
  return growthValues(itemOf(a), itemOf(b), rest);
}

/** The chosen year of the series; NaN when there is none or it is not supported. */
const supported = (select: HTMLSelectElement): number =>
  select.selectedOptions[0]?.dataset.unsupported === undefined ? Number(select.value) : Number.NaN;

/** A select of a year that is not given yet shows that it has to be chosen. */
function showYear(select: HTMLSelectElement, year: string): void {
  selectYear(select, year);
  if (year === '') {
    const none = new Option(NO_YEAR, '');
    none.dataset.unsupported = '';
    select.prepend(none);
    select.value = '';
  }
}

interface Listeners {
  readonly onChange: OnChange;
  /** Items of `values` that the form does not show. */
  readonly rest: () => readonly string[];
  readonly yearsChanged: () => void;
}

function listen(form: HTMLFormElement, controls: Controls, listeners: Listeners): void {
  const { a, b, target } = controls;
  const { onChange, rest, yearsChanged } = listeners;
  const commit = (): void => {
    onChange({ values: valuesOf(controls, rest()) }, 'commit');
  };
  for (const { amount } of [a, b]) {
    amount.addEventListener('input', () => {
      onChange({ values: valuesOf(controls, rest()) }, 'input');
    });
    amount.addEventListener('change', commit);
    amount.addEventListener('blur', () => {
      reformat(amount);
    });
  }
  a.year.addEventListener('change', () => {
    yearsChanged();
    commit();
  });
  b.year.addEventListener('change', () => {
    // A target that is the default (the year of B) follows it.
    const followed = target.value === b.year.dataset.previous;
    b.year.dataset.previous = b.year.value;
    if (followed) {
      selectYear(target, b.year.value);
    }
    yearsChanged();
    onChange({ values: valuesOf(controls, rest()), target: target.value }, 'commit');
  });
  target.addEventListener('change', () => {
    yearsChanged();
    onChange({ target: target.value }, 'commit');
  });
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    reformat(a.amount);
    reformat(b.amount);
    commit();
  });
}

/** The comparison year, folded while it is the default one; its value is in the summary. */
function createTarget(target: HTMLSelectElement) {
  const details = element('details', 'growth-form__target');
  const summary = element('summary', 'growth-form__summary');
  const targetField = field(targetFieldLabel(), target);
  details.append(summary, targetField);
  return {
    element: details,
    relabel: (label: string): void => {
      relabel(targetField, label);
    },
    summarise: (): void => {
      summary.textContent = `Rok porovnání: ${target.value === '' ? NO_YEAR : target.value}`;
    },
  };
}

/** The classes of the single form: all scenarios look and report errors alike. */
function formElement(): HTMLFormElement {
  const form = element('form', 'panel single-form growth-form');
  form.noValidate = true;
  form.setAttribute('aria-label', 'Zadání dvou hodnot');
  return form;
}

function createGrowthForm(onChange: OnChange): GrowthForm {
  const controls: Controls = {
    a: createSide('a'),
    b: createSide('b'),
    target: yearSelect('growth', 'target'),
  };
  const { a, b, target } = controls;
  const comparison = createTarget(target);
  const note = element('p', 'muted growth-form__note');
  note.setAttribute('role', 'status');
  const noteOrder = (): void => {
    const [first, second] = [supported(a.year), supported(b.year)];
    note.textContent = first > second ? orderNote(first, second) : '';
    comparison.summarise();
  };
  const form = formElement();
  form.append(createExample(onChange), sideRow('A', a), sideRow('B', b), note, comparison.element);
  let rest: readonly string[] = [];
  listen(form, controls, { onChange, rest: () => rest, yearsChanged: noteOrder });

  const fill = yearFiller([a.year, b.year, target]);
  const present = errorPresenter(form, [a.amount, a.year, b.amount, b.year, target]);
  return {
    element: form,
    sync: (inputs, file, change) => {
      rest = inputs.rest;
      fill(yearOptions(file));
      comparison.relabel(targetFieldLabel(file.terms));
      showYear(a.year, inputs.a.year);
      showYear(b.year, inputs.b.year);
      showYear(target, inputs.target);
      syncAmount(a.amount, inputs.a.amount, change);
      syncAmount(b.amount, inputs.b.amount, change);
      b.year.dataset.previous = inputs.b.year;
      noteOrder();
      // A year the user chose must be in sight after a load.
      if (change === 'load') {
        comparison.element.open = inputs.target !== inputs.b.year;
      }
    },
    showErrors: (messages, onFix) => {
      if (messages.some((message) => message.field === 'target')) {
        comparison.element.open = true;
      }
      present(messages, onFix);
    },
  };
}

export { createGrowthForm };
