/**
 * What the switch to and from the rent scenario (IKA-98) writes to the URL. Pure: no DOM here.
 * The rent has the parameters of one amount (`value`, `year`, `target`) but its own meaning of the
 * years, so what it was filled with is remembered and given back on the way in.
 */
import { formatAmount } from '../url/values';
import type { ParamPatch, ViewModel } from './store';

/** The three parameters of the rent scenario, as in the URL. */
interface RentPair {
  readonly value: string;
  readonly year: string;
  readonly target: string;
}

/** A rent for a user who has none yet. */
const DEFAULT_RENT = '15000';
/** The first raise of the default uses the rate this many years before the last final one. */
const DEFAULT_RAISES = 4;

/** The rent parameters of a model of that scenario, as typed when it is not valid. */
function rentPairOf(model: ViewModel): RentPair {
  const params = new URLSearchParams(model.canonical ?? model.query);
  return {
    value: params.get('value') ?? '',
    year: params.get('year') ?? '',
    target: params.get('target') ?? '',
  };
}

/**
 * The patch that opens the scenario: what it was filled with, otherwise the amount of the single
 * scenario and the last `DEFAULT_RAISES` raises by the final rates.
 */
function toRentPatch(
  { amount, lastFinal }: { readonly amount: number | undefined; readonly lastFinal: number },
  remembered: RentPair | undefined,
): ParamPatch {
  const pair = remembered ?? {
    value: amount === undefined ? DEFAULT_RENT : formatAmount(amount),
    year: String(lastFinal - DEFAULT_RAISES + 1),
    target: String(lastFinal + 1),
  };
  // The clause names consumer prices only: no other series is carried over.
  return { mode: 'rent', series: undefined, values: undefined, ...pair };
}

/** The rent as one amount in its years: what the single scenario is given on the way out. */
function fromRentPatch(pair: RentPair): ParamPatch {
  return {
    mode: 'single',
    values: undefined,
    value: pair.value === '' ? undefined : pair.value,
    year: pair.year === '' ? undefined : pair.year,
    target: pair.target === '' ? undefined : pair.target,
  };
}

export { fromRentPatch, rentPairOf, toRentPatch };
export type { RentPair };
