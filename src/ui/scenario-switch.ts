/**
 * Switch between "one amount" and "amounts by year" (the `mode` of the URL), built on native radios,
 * and the empty slot of the series selection (UC-07).
 */
import { canonicalValues, formatAmount } from '../url/values';
import { DEFAULT_VALUE, DEFAULT_YEAR, MODES } from '../url/types';
import { element } from './dom';
import type { ParamPatch, ViewModel } from './store';

type Mode = (typeof MODES)[number];

const LABELS: Readonly<Record<Mode, string>> = {
  single: 'Jedna částka',
  multi: 'Částky po letech',
};

/** Inputs of the scenario that was left, so that switching there and back loses nothing. */
interface Memory {
  readonly single?: { readonly value: string; readonly year: string };
  /** Only a list of more years; one amount always follows the single scenario. */
  readonly values?: string;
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

function toMulti(model: ViewModel | undefined, memory: Memory): Switched {
  const state = model?.parsed.state;
  const single =
    state?.mode === 'single'
      ? { value: formatAmount(state.value), year: String(state.year) }
      : undefined;
  const entry = single ?? { value: String(DEFAULT_VALUE), year: String(DEFAULT_YEAR) };
  const values = memory.values ?? `${entry.year}:${entry.value}`;
  return {
    patch: { mode: 'multi', values, value: undefined, year: undefined },
    memory: { ...memory, ...(single === undefined ? {} : { single }) },
  };
}

function toSingle(model: ViewModel | undefined, memory: Memory): Switched {
  const state = model?.parsed.state;
  const entries = state?.mode === 'multi' ? state.values : [];
  const values = entries.length > 1 ? canonicalValues(entries) : undefined;
  const [first] = entries;
  const only = entries.length === 1 || memory.single === undefined;
  const inputs =
    only && first !== undefined
      ? { value: formatAmount(first.amount), year: String(first.year) }
      : memory.single;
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
      const switched = mode === 'multi' ? toMulti(current, memory) : toSingle(current, memory);
      ({ memory } = switched);
      onSwitch(switched.patch);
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
