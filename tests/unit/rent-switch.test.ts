/** The switch to and from the rent (IKA-98): what is remembered, what is given to the others. */
import { describe, expect, it } from 'vitest';
import { observe, remembered, switchScenario } from '../../src/ui/scenario-memory';
import { fromRentPatch, rentPairOf, toRentPatch } from '../../src/ui/scenario-rent';
import { ID, modelOf } from './rent-helpers';

const NOTHING = new Map<string, { value: string; year: string; target: string }>().get('rent');
const RENT = `?mode=rent&value=15000&year=2022&target=2026&data=${ID}`;

describe('patches of the rent', () => {
  it('opens with the default rent and the last raises by the final rates', () => {
    expect(toRentPatch({ amount: undefined, lastFinal: 2025 }, NOTHING)).toStrictEqual({
      mode: 'rent',
      series: undefined,
      values: undefined,
      value: '15000',
      year: '2022',
      target: '2026',
    });
  });

  it('takes the amount of one amount, formatted for the URL', () => {
    expect(toRentPatch({ amount: 12_500.5, lastFinal: 2025 }, NOTHING)).toMatchObject({
      value: '12500.5',
    });
  });

  it('gives back what it was filled with, valid or not', () => {
    const pair = { value: 'abc', year: '1900', target: '' };

    expect(toRentPatch({ amount: 1, lastFinal: 2025 }, pair)).toMatchObject(pair);
  });

  it('gives the single scenario the three values and drops the empty ones', () => {
    expect(fromRentPatch({ value: '9000', year: '2020', target: '2022' })).toStrictEqual({
      mode: 'single',
      values: undefined,
      value: '9000',
      year: '2020',
      target: '2022',
    });
    expect(fromRentPatch({ value: '', year: '', target: '' })).toStrictEqual({
      mode: 'single',
      values: undefined,
      value: undefined,
      year: undefined,
      target: undefined,
    });
  });

  it('reads the pair from the query of a model, empty where it is missing', async () => {
    expect(rentPairOf(await modelOf(RENT))).toStrictEqual({
      value: '15000',
      year: '2022',
      target: '2026',
    });
    expect(rentPairOf(await modelOf(`?mode=rent&value=7&year=x&data=${ID}`))).toStrictEqual({
      value: '7',
      year: 'x',
      target: '',
    });
  });
});

describe('switching', () => {
  it('opens the rent from one amount with its amount and remembers nothing yet', async () => {
    const model = await modelOf(`?mode=single&value=12000&year=2015&target=2020&data=${ID}`);

    const { patch, memory } = switchScenario(model, {}, 'rent');

    expect(patch).toMatchObject({ mode: 'rent', value: '12000', year: '2022', target: '2026' });
    expect(memory.rent).toBeUndefined();
  });

  it('remembers the rent when it is observed and restores it after a visit elsewhere', async () => {
    const rent = await modelOf(RENT);
    const single = await modelOf(`?mode=single&value=1&year=2000&target=2001&data=${ID}`);

    const memory = observe(rent, {});
    const away = switchScenario(rent, memory, 'single');
    const back = switchScenario(single, away.memory, 'rent');

    expect(memory.rent).toStrictEqual({ value: '15000', year: '2022', target: '2026' });
    expect(away.patch).toMatchObject({ mode: 'single', value: '15000', year: '2022' });
    expect(back.patch).toMatchObject({
      mode: 'rent',
      value: '15000',
      year: '2022',
      target: '2026',
    });
  });

  it('gives the multi scenario the rent as one row of its list', async () => {
    const { patch } = switchScenario(await modelOf(RENT), {}, 'multi');

    expect(patch).toMatchObject({ mode: 'multi' });
    expect(patch.values).toBeDefined();
  });

  it('keeps the rent when the list is changed by a row', async () => {
    const memory = remembered(await modelOf(RENT), {
      rent: { value: '1', year: '2', target: '3' },
    });

    expect(memory.rent).toStrictEqual({ value: '1', year: '2', target: '3' });
  });

  it('leaves the memory of the other scenarios alone when observing one amount', async () => {
    const single = await modelOf(`?mode=single&value=1&year=2000&target=2001&data=${ID}`);
    const memory = { rent: { value: '1', year: '2', target: '3' } };

    expect(observe(single, memory)).toBe(memory);
  });
});

describe('leaving a rent with values the other scenarios do not offer', () => {
  const WRONG = `?mode=rent&value=abc&year=1900&target=2030&data=${ID}`;

  it('starts the list from the default year and amount when the rent has neither valid', async () => {
    const { patch } = switchScenario(await modelOf(WRONG), {}, 'multi');

    expect(patch.values).toBe('2000-2025:1000');
  });

  it('gives the single scenario what was typed and lets it explain', async () => {
    const { patch } = switchScenario(await modelOf(WRONG), {}, 'single');

    expect(patch).toMatchObject({ mode: 'single', value: 'abc', year: '1900', target: '2030' });
  });

  it('opens the growth scenario from it', async () => {
    const { patch } = switchScenario(await modelOf(RENT), {}, 'growth');

    expect(patch.mode).toBe('growth');
  });

  it('opens the rent from a list with one amount per row', async () => {
    const list = await modelOf(`?mode=multi&values=2010:1000,2012:2000&target=2020&data=${ID}`);

    const { patch } = switchScenario(list, {}, 'rent');

    expect(patch).toMatchObject({ mode: 'rent', year: '2022', target: '2026' });
    expect(patch.value).toBeDefined();
  });
});
