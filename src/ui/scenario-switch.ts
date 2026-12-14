/**
 * Switch between "one amount" and "amounts by year" (the `mode` of the URL), built on native radios,
 * and the empty slot of the series selection (UC-07).
 */
import { parseAmount } from '../format/parse';
import { DEFAULT_VALUE, DEFAULT_YEAR, MODES } from '../url/types';
import type { AppState } from '../url/types';
import { canonicalValues, formatAmount } from '../url/values';
import { element } from './dom';
import { formInputs, seriesFile, yearOptions } from './single-model';
import type { ParamPatch, ViewModel } from './store';

type Mode = (typeof MODES)[number];

const LABELS: Readonly<Record<Mode, string>> = {
  single: 'Jedna částka',
  multi: 'Částky po letech',
};

/** Inputs of the scenario that was left, so that switching there and back loses nothing. */
interface Memory {
  /** The texts of the form, valid or not. */
  readonly single?: { readonly value: string; readonly year: string };
  /** Only a list of more years; one amount always follows the single scenario. */
  readonly values?: string;
  /** `values` written when the single scenario was left; unchanged, `single` is still true. */
  readonly sent?: string;
}

interface Switched {
  readonly patch: ParamPatch;
  readonly memory: Memory;
}

/** Scenario of the model, also when its query has errors. */
function modeOf({ parsed, query }: ViewModel): Mode {
  if (parsed.state !== undefined) {
    return parsed.state.mode;
  }
  const params = new URLSearchParams(query);
  const legacyValues = !parsed.hasMode && (params.get('values') ?? '') !== '';
  return params.get('mode') === 'multi' || legacyValues ? 'multi' : 'single';
}

/**
 * The same amount from the year of the form to the last final one (UC-02 mode a); the default
 * stands in for what is no valid part of a list.
 */
function listEntry(model: ViewModel, value: string, year: string): string {
  const amount = parseAmount(value);
  const file = seriesFile(model);
  const offered =
    file !== undefined && yearOptions(file).some((item) => String(item.year) === year);
  const from = offered ? Number(year) : DEFAULT_YEAR;
  const to = Math.max(from, file?.last_final_year ?? from);
  const each = amount.ok ? amount.value : DEFAULT_VALUE;
  return canonicalValues(
    Array.from({ length: to - from + 1 }, (_, index) => ({ year: from + index, amount: each })),
  );
}

function toMulti(model: ViewModel, memory: Memory): Switched {
  const { amount, year, target } = formInputs(model);
  const value = typeof amount === 'number' ? formatAmount(amount) : amount;
  const values = memory.values ?? listEntry(model, value, year);
  return {
    patch: { mode: 'multi', values, value: undefined, year: undefined, target },
    memory: { ...memory, single: { value, year }, sent: values },
  };
}

function toSingle(model: ViewModel, memory: Memory): Switched {
  const state = model.parsed.state;
  const entries = state?.mode === 'multi' ? state.values : [];
  const params = new URLSearchParams(model.canonical ?? model.query);
  const untouched = params.get('values') === memory.sent;
  const [first] = entries;
  const listed =
    first === undefined
      ? undefined
      : { value: formatAmount(first.amount), year: String(first.year) };
  let inputs = entries.length === 1 ? listed : (memory.single ?? listed);
  let values = entries.length > 1 ? canonicalValues(entries) : undefined;
  if (untouched) {
    inputs = memory.single;
    ({ values } = memory);
  }
  return {
    patch: { mode: 'single', values: undefined, value: inputs?.value, year: inputs?.year },
    memory: {
      ...(memory.single === undefined ? {} : { single: memory.single }),
      ...(values === undefined ? {} : { values }),
    },
  };
}

interface ScenarioSwitch {
  readonly element: HTMLDivElement;
  readonly update: (model: ViewModel) => void;
  /** Keeps the list of the multi scenario when it is left other than by the switch (a row). */
  readonly remember: (model: ViewModel) => void;
}

function listMemory(state: AppState | undefined): Memory {
  return state?.mode === 'multi' && state.values.length > 1
    ? { values: canonicalValues(state.values) }
    : {};
}

function radio(mode: Mode, onSelect: () => void): readonly [HTMLLabelElement, HTMLInputElement] {
  const input = element('input');
  input.type = 'radio';
  input.name = 'mode';
  input.value = mode;
  input.addEventListener('change', onSelect);
  const label = element('label');
  label.append(input, element('span', '', LABELS[mode]));
  return [label, input];
}

function createScenarioSwitch(onSwitch: (patch: ParamPatch) => void): ScenarioSwitch {
  let memory: Memory = {};
  let current: ViewModel | undefined;
  const fieldset = element('fieldset', 'segmented');
  fieldset.append(element('legend', 'visually-hidden', 'Scénář'));
  const inputs = MODES.map((mode) => {
    const [label, input] = radio(mode, () => {
      if (current !== undefined) {
        const switched = mode === 'multi' ? toMulti(current, memory) : toSingle(current, memory);
        ({ memory } = switched);
        onSwitch(switched.patch);
      }
    });
    fieldset.append(label);
    return input;
  });
  const series = element('div');
  series.dataset.slot = 'series';
  series.hidden = true;
  const root = element('div', 'scenario');
  root.append(fieldset, series);
  return {
    element: root,
    remember: (model) => {
      memory = listMemory(model.parsed.state);
    },
    update: (model) => {
      current = model;
      const mode = modeOf(model);
      for (const input of inputs) {
        input.checked = input.value === mode;
      }
    },
  };
}

export { createScenarioSwitch, modeOf };
