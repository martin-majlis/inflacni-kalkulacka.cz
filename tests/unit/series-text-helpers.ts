/** Numbers and texts of a valid link of each scenario, computed as the application would. */
import { expect } from 'vitest';
import { convertSingle } from '../../src/calc/convert';
import { growth } from '../../src/calc/growth';
import { convertMulti } from '../../src/calc/multi';
import { buildSeries } from '../../src/calc/series';
import { growthComparison, multiComparison, singleComparison } from '../../src/texts/comparison';
import { growthTexts } from '../../src/texts/growth';
import { multiTexts, singleTexts } from '../../src/texts/sentences';
import { open, spaced } from './series-load-helpers';
import { defined } from './url-helpers';

async function shown(query: string, loader?: Parameters<typeof open>[1]) {
  const { parsed, series } = await open(query, loader);

  expect(parsed.errors).toStrictEqual([]);

  const state = defined(parsed.state);
  const file = defined(series.find((item) => item.id === state.series));
  const cpi = series.find((item) => item.id === 'cpi');
  return { state, file, compared: { series: file, cpi } };
}

async function single(query: string, loader?: Parameters<typeof open>[1]) {
  const { state, file, compared } = await shown(`mode=single&${query}`, loader);
  if (state.mode !== 'single') {
    throw new Error(`Unexpected mode ${state.mode}`);
  }
  const request = { amount: state.value, from: state.year, to: state.target };
  const texts = singleTexts(convertSingle(buildSeries(file), request), request, file);
  return {
    headline: spaced(texts.headline),
    sentence: spaced(texts.sentence),
    comparison: spaced(singleComparison(compared, request)),
    target: state.target,
  };
}

async function multi(query: string) {
  const { state, file, compared } = await shown(`mode=multi&${query}`);
  if (state.mode !== 'multi') {
    throw new Error(`Unexpected mode ${state.mode}`);
  }
  const sums = convertMulti(state.values, state.target, buildSeries(file));
  const texts = defined(multiTexts(sums, state.target, file) ?? undefined);
  return {
    nominal: sums.nominalSum,
    headline: spaced(texts.headline),
    sentence: spaced(texts.sentence),
    comparison: spaced(multiComparison(compared, state.values, state.target)),
  };
}

async function change(query: string) {
  const { state, file, compared } = await shown(`mode=growth&${query}`);
  if (state.mode !== 'growth') {
    throw new Error(`Unexpected mode ${state.mode}`);
  }
  const [a, b] = state.values;
  const request = { a, b, target: state.target };
  const texts = growthTexts(growth(request, buildSeries(file)), state.target, file);
  return { texts, comparison: spaced(growthComparison(compared, request)) };
}

export { change, multi, single };
