import { convertSingle } from '../../src/calc/convert';
import { convertMulti } from '../../src/calc/multi';
import { toCanonicalQuery } from '../../src/url/serialise';
import type { AppState, ParsedQuery } from '../../src/url/types';
import { cpi, phpRound } from '../fixtures/calc';

const canonical = (parsed: ParsedQuery): string | null =>
  parsed.state === undefined ? null : toCanonicalQuery(parsed.state);

/** The main result in whole CZK, as the old "Nakup" sentence. */
function mainResult(state: AppState, series: typeof cpi = cpi): number {
  if (state.mode === 'single') {
    const { value, year, target } = state;
    return phpRound(convertSingle(series, { amount: value, from: year, to: target }).result);
  }
  return phpRound(convertMulti(state.values, state.target, series).realSum);
}

/** What the golden set records; `errorMode` stands in for the mode of a URL without a state. */
function outcome(parsed: ParsedQuery, errorMode: AppState['mode']) {
  const { state } = parsed;
  return {
    mode: state?.mode ?? errorMode,
    canonical: canonical(parsed),
    main: state === undefined ? null : mainResult(state),
  };
}

export { canonical, mainResult, outcome };
