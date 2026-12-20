/** The result of a state: the calculation of its scenario from the series. No DOM here. */
import { convertSingle } from '../calc/convert';
import type { SingleResult } from '../calc/convert';
import { growth } from '../calc/growth';
import type { GrowthResult } from '../calc/growth';
import { convertMulti } from '../calc/multi';
import type { MultiResult } from '../calc/multi';
import { rent } from '../calc/rent';
import type { RentResult } from '../calc/rent';
import { buildSeries } from '../calc/series';
import type { SeriesFile } from '../data/types';
import type { AppState } from '../url/types';

type Result = SingleResult | MultiResult | GrowthResult | RentResult;

function compute(state: AppState, files: readonly SeriesFile[]): Result | undefined {
  const file = files.find((item) => item.id === state.series);
  if (file === undefined) {
    return undefined;
  }
  const series = buildSeries(file);
  if (state.mode === 'single') {
    return convertSingle(series, { amount: state.value, from: state.year, to: state.target });
  }
  if (state.mode === 'multi') {
    return convertMulti(state.values, state.target, series);
  }
  if (state.mode === 'rent') {
    return rent({ amount: state.value, from: state.year, to: state.target }, series);
  }
  const [a, b] = state.values;
  return growth({ a, b, target: state.target }, series);
}

export { compute };
export type { Result };
