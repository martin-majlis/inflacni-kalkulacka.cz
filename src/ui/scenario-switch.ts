/**
 * Switch between the scenarios (the `mode` of the URL), built on native radios, and the series
 * selection (UC-07). What a switch writes is in `scenario-memory`.
 */
import { createAuthorFields } from './author-fields';
import { element } from './dom';
import type { OnChange } from './form-controls';
import { modeOf, observe, remembered, switchScenario } from './scenario-memory';
import type { Memory, Mode } from './scenario-types';
import { createSeriesPicker } from './series-picker';
import type { Change, ParamPatch, ViewModel } from './store';

const SCENARIOS: readonly Mode[] = ['single', 'multi', 'growth', 'rent'];

const LABELS: Readonly<Record<Mode, string>> = {
  single: 'Jedna částka',
  multi: 'Částky po letech',
  growth: 'Reálná změna',
  rent: 'Nájem',
};

interface ScenarioSwitch {
  readonly element: HTMLDivElement;
  readonly update: (model: ViewModel, change: Change) => void;
  /** Keeps the list of the multi scenario when it is left other than by the switch (a row). */
  readonly remember: (model: ViewModel) => void;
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

function createScenarioSwitch(
  onSwitch: (patch: ParamPatch) => void,
  onChange: OnChange,
): ScenarioSwitch {
  let memory: Memory = {};
  let current: ViewModel | undefined;
  const fieldset = element('fieldset', 'segmented');
  fieldset.append(element('legend', 'visually-hidden', 'Scénář'));
  const inputs = SCENARIOS.map((mode) => {
    const [label, input] = radio(mode, () => {
      if (current !== undefined) {
        const switched = switchScenario(current, memory, mode);
        ({ memory } = switched);
        onSwitch(switched.patch);
      }
    });
    fieldset.append(label);
    return input;
  });
  const series = createSeriesPicker((id) => {
    onSwitch({ series: id });
  });
  const root = element('div', 'scenario');
  const author = createAuthorFields(onChange);
  root.append(fieldset, series.element, author.element);
  return {
    element: root,
    remember: (model) => {
      memory = remembered(model, memory);
    },
    update: (model, change) => {
      current = model;
      author.update(model, change);
      series.update(model);
      memory = observe(model, memory);
      const mode = modeOf(model);
      for (const input of inputs) {
        input.checked = input.value === mode;
      }
    },
  };
}

export { createScenarioSwitch };
