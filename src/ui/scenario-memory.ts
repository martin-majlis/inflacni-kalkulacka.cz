/**
 * What goes to the URL when the scenario is switched, and what is remembered so that nothing the
 * user entered is lost on the way back. Pure: no DOM here.
 */
import { parseAmount } from '../format/parse';
import { DEFAULT_VALUE, DEFAULT_YEAR } from '../url/types';
import { amountCell, canonicalValues, formatAmount } from '../url/values';
import { growthInputs, growthValues } from './growth-model';
import { formInputs, seriesFile, yearOptions } from './single-model';
import { fromRentPatch, rentPairOf, toRentPatch } from './scenario-rent';
import type { Amount, Kept, Memory, Mode, Pair, Switched } from './scenario-types';
import type { ParamPatch, ViewModel } from './store';

/** Scenario of the model, also when its query has errors. */
function modeOf({ parsed, query }: ViewModel): Mode {
  if (parsed.state !== undefined) {
    return parsed.state.mode;
  }
  const params = new URLSearchParams(query);
  const legacyValues = !parsed.hasMode && (params.get('values') ?? '') !== '';
  const mode = params.get('mode');
  if (mode === 'growth' || mode === 'rent') {
    return mode;
  }
  return mode === 'multi' || legacyValues ? 'multi' : 'single';
}

function amountOf(model: ViewModel): Amount {
  const { amount, year, target } = formInputs(model);
  const value = typeof amount === 'number' ? formatAmount(amount) : amount;
  return { value, year, target };
}

/** Whether `year` is one of the series of the model. */
function isOffered(model: ViewModel, year: string): boolean {
  const file = seriesFile(model);
  return file !== undefined && yearOptions(file).some((item) => String(item.year) === year);
}

/**
 * The same amount from the year of the form to the last final one (UC-02 mode a); the default
 * stands in for what is no valid part of a list.
 */
function listEntry(model: ViewModel, value: string, year: string): string {
  const amount = parseAmount(value);
  const file = seriesFile(model);
  const from = isOffered(model, year) ? Number(year) : DEFAULT_YEAR;
  const to = Math.max(from, file?.last_final_year ?? from);
  const each = amount.ok ? amount.value : DEFAULT_VALUE;
  return canonicalValues(
    Array.from({ length: to - from + 1 }, (_, index) => ({ year: from + index, amount: each })),
  );
}

function multiFrom(model: ViewModel, memory: Memory, { value, year, target }: Amount): Switched {
  const values = memory.values ?? listEntry(model, value, year);
  const mode = memory.legacy === true ? undefined : 'multi';
  return {
    patch: { mode, values, value: undefined, year: undefined, target },
    memory: { ...memory, single: { value, year }, sent: values },
  };
}

const toMulti = (model: ViewModel, memory: Memory): Switched =>
  multiFrom(model, memory, amountOf(model));

/**
 * A list with errors, ignored items or duplicate years is kept as written. Otherwise only a list of more years:
 * one amount always follows the single scenario.
 */
function keptList({ parsed, query, canonical }: ViewModel): Kept {
  const { state, hasMode } = parsed;
  if (state === undefined || canonical === undefined) {
    const values = new URLSearchParams(query).get('values') ?? '';
    return values === '' ? {} : { values, legacy: !hasMode };
  }
  return state.mode === 'multi' && state.values.length > 1
    ? { values: canonicalValues(state.values) }
    : {};
}

/** The target of the list that is left. */
const formTarget = (model: ViewModel): string =>
  model.parsed.state === undefined ? formInputs(model).target : String(model.parsed.state.target);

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
  let kept = keptList(model);
  if (untouched) {
    inputs = memory.single;
    const { values, legacy } = memory;
    kept = values === undefined ? {} : { values, ...(legacy === true ? { legacy } : {}) };
  }
  return {
    patch: {
      mode: 'single',
      values: undefined,
      value: inputs?.value,
      year: inputs?.year,
      // An old link without a target keeps the one it was computed with.
      target: formTarget(model),
    },
    memory: { ...kept, ...(memory.single === undefined ? {} : { single: memory.single }) },
  };
}

/** The "real change" parameters of a model of that scenario. */
function pairOf(model: ViewModel): Pair {
  const params = new URLSearchParams(model.canonical ?? model.query);
  return { values: params.get('values') ?? '', target: params.get('target') ?? undefined };
}

const signature = ({ values, target }: Pair): string => `${values}|${target ?? ''}`;

/**
 * Two values for a user who has none yet: the ends of a list, otherwise the one amount in its year
 * and in the target year.
 */
function derivedPair(model: ViewModel, memory: Memory): Pair {
  const { state } = model.parsed;
  const list = state?.mode === 'multi' ? state.values : [];
  const [first] = list;
  const last = list.at(-1);
  if (first !== undefined && last !== undefined && list.length > 1) {
    const item = ({ year, amount }: typeof first) => ({
      year: String(year),
      amount: formatAmount(amount),
    });
    return { values: growthValues(item(first), item(last)), target: String(last.year) };
  }
  let inputs = amountOf(model);
  if (state?.mode === 'multi' || modeOf(model) === 'multi') {
    const { patch } = toSingle(model, memory);
    inputs = {
      value: patch.value ?? String(DEFAULT_VALUE),
      year: patch.year ?? String(DEFAULT_YEAR),
      target: patch.target ?? inputs.target,
    };
  }
  const lastFinal = String(seriesFile(model)?.last_final_year ?? DEFAULT_YEAR);
  const year = isOffered(model, inputs.year) ? inputs.year : String(DEFAULT_YEAR);
  const target = isOffered(model, inputs.target) ? inputs.target : lastFinal;
  const values = `${year}:${amountCell(inputs.value)},${target}:${amountCell(inputs.value)}`;
  return { values, target };
}

function toGrowth(model: ViewModel, memory: Memory): Switched {
  const pair = memory.growth ?? derivedPair(model, memory);
  return {
    patch: {
      mode: 'growth',
      values: pair.values,
      target: pair.target,
      value: undefined,
      year: undefined,
    },
    memory: {
      ...memory,
      origin: model,
      growthSent: memory.growth === undefined ? signature(pair) : undefined,
    },
  };
}

/** Exactly the parameters of the scenario the "real change" one was entered from. */
function restored(origin: ViewModel): ParamPatch {
  const params = new URLSearchParams(origin.canonical ?? origin.query);
  return {
    mode: params.get('mode') ?? undefined,
    value: params.get('value') ?? undefined,
    year: params.get('year') ?? undefined,
    values: params.get('values') ?? undefined,
    target: params.get('target') ?? formTarget(origin),
  };
}

/** The link was of the "real change" scenario: the first value stands for one amount. */
function fromPair(model: ViewModel, memory: Memory, mode: Mode): Switched {
  const { a, target } = growthInputs(model);
  const value = typeof a.amount === 'number' ? formatAmount(a.amount) : a.amount;
  if (mode === 'multi') {
    return multiFrom(model, memory, { value, year: a.year, target });
  }
  return {
    patch: {
      mode: 'single',
      values: undefined,
      value: value === '' ? undefined : value,
      year: a.year === '' ? undefined : a.year,
      target: target === '' ? undefined : target,
    },
    memory,
  };
}

function leaveGrowth(model: ViewModel, memory: Memory, mode: Mode): Switched {
  const { origin } = memory;
  if (origin === undefined) {
    return fromPair(model, memory, mode);
  }
  if (modeOf(origin) === mode) {
    return { patch: restored(origin), memory };
  }
  return leaveTo(origin, memory, mode);
}

/** Opens the rent scenario with what it was last filled with. */
function toRent(model: ViewModel, memory: Memory): Switched {
  const single = model.parsed.state?.mode === 'single' ? model.parsed.state.value : undefined;
  const lastFinal = seriesFile(model)?.last_final_year ?? DEFAULT_YEAR;
  return {
    patch: toRentPatch({ amount: single, lastFinal }, memory.rent),
    memory,
  };
}

/** A scenario other than the rent one, opened from a model that is not the one of a list. */
function leaveTo(model: ViewModel, memory: Memory, mode: Mode): Switched {
  if (modeOf(model) === 'rent') {
    // The one amount of the rent: the list and the single scenario take it as it is.
    return mode === 'multi'
      ? toMulti(model, memory)
      : { patch: fromRentPatch(rentPairOf(model)), memory };
  }
  return mode === 'multi' ? toMulti(model, memory) : toSingle(model, memory);
}

/** The patch and the memory after the user chose `mode`. */
function switchScenario(model: ViewModel, memory: Memory, mode: Mode): Switched {
  if (mode === 'growth') {
    return toGrowth(model, memory);
  }
  const { growth, growthSent, origin, rent } = memory;
  let switched: Switched;
  if (mode === 'rent') {
    switched = toRent(model, memory);
  } else if (modeOf(model) === 'growth') {
    switched = leaveGrowth(model, memory, mode);
  } else {
    switched = leaveTo(model, memory, mode);
  }
  return {
    patch: switched.patch,
    memory: { ...switched.memory, growth, growthSent, origin, rent },
  };
}

/** Follows what is on screen, also after "Back": what the user did to the two values is kept. */
function observe(model: ViewModel, memory: Memory): Memory {
  if (modeOf(model) === 'rent') {
    return { ...memory, rent: rentPairOf(model) };
  }
  if (modeOf(model) !== 'growth') {
    return memory;
  }
  const pair = pairOf(model);
  return { ...memory, growth: signature(pair) === memory.growthSent ? undefined : pair };
}

/** Keeps the list of the multi scenario when it is left other than by the switch (a row). */
function remembered(model: ViewModel, { growth, growthSent, origin, rent }: Memory): Memory {
  return { ...keptList(model), growth, growthSent, origin, rent };
}

export { modeOf, observe, remembered, switchScenario };
