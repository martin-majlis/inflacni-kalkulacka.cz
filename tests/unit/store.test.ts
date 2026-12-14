import { describe, expect, it } from 'vitest';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { NEW_ID, OLD_ID, fakeLoader } from '../fixtures/app';
import { defined } from './url-helpers';

function setup() {
  const store = createStore({ loader: fakeLoader });
  const seen: [ViewModel, string][] = [];
  store.subscribe((model, change) => {
    seen.push([model, change]);
  });
  const last = (): ViewModel => defined(seen.at(-1))[0];
  return { store, seen, last };
}

describe('store', () => {
  it('computes defaults with the current data version', async () => {
    const { store, seen, last } = setup();
    await store.load('');

    expect(last().canonical).toBe(`mode=single&value=1000&year=2000&target=2002&data=${NEW_ID}`);
    expect(last().result).toHaveProperty('k', expect.closeTo(1.21));
    expect(seen.map(([, change]) => change)).toStrictEqual(['load']);
  });

  it('computes the multi mode', async () => {
    const { store, last } = setup();
    await store.load(`?mode=multi&values=2000:100,2001:100&data=${OLD_ID}`);

    expect(last().result).toHaveProperty('nominalSum', 200);
  });

  it('has no canonical URL and no result when there are errors', async () => {
    const { store, last } = setup();
    await store.load('?year=abc&value=xyz');

    expect(last().canonical).toBeUndefined();
    expect(last().result).toBeUndefined();
    expect(last().parsed.errors).toHaveLength(2);
  });

  it('does not rewrite the URL while items of values are ignored', async () => {
    const { store, last } = setup();
    await store.load('?mode=multi&values=2000:100,nonsense');

    expect(last().result).toBeDefined();
    expect(last().canonical).toBeUndefined();

    await store.update({ target: '2001' }, 'commit');

    expect(last().canonical).toBeUndefined();
    expect(last().parsed.warnings).toHaveLength(1);

    await store.update({ values: '2000:100' }, 'commit');

    expect(last().canonical).toBe(`mode=multi&values=2000:100&target=2001&data=${NEW_ID}`);
  });

  it('applies updates in order on top of the previous state', async () => {
    const { store, seen, last } = setup();
    await Promise.all([
      store.load(`?data=${OLD_ID}`),
      store.update({ value: 'abc' }, 'input'),
      store.update({ year: '2001' }, 'commit'),
    ]);

    expect(seen.map(([, change]) => change)).toStrictEqual(['load', 'input', 'commit']);
    expect(last().canonical).toBeUndefined();

    await store.update({ value: undefined }, 'commit');

    expect(last().canonical).toBe(`mode=single&value=1000&year=2001&target=2002&data=${OLD_ID}`);
  });

  it('reads a legacy link of a single amount', async () => {
    const { store, last } = setup();

    await store.load('?year=2000&value=10+000&target=2002&format=json');

    expect(last().canonical).toBe(`mode=single&value=10000&year=2000&target=2002&data=${NEW_ID}`);
    expect(last().result).toHaveProperty('result', expect.closeTo(12_100));
  });

  it('reads a legacy link with values', async () => {
    const { store, last } = setup();

    await store.load('?target=2002&values=2000%3B100%0D%0A2001%3B100');

    expect(last().canonical).toBe(`mode=multi&values=2000-2001:100&target=2002&data=${NEW_ID}`);
    expect(last().result).toHaveProperty('nominalSum', 200);
  });

  it('does not rewrite a legacy link with an ignored line', async () => {
    const { store, last } = setup();

    await store.load('?target=2002&values=2000%3B100%0D%0Anonsense');

    expect(last().parsed.warnings).toHaveLength(1);
    expect(last().canonical).toBeUndefined();
  });
});

describe('mode=growth (UC-04)', () => {
  it('computes from the earlier year and writes the values in the order given', async () => {
    const { store, last } = setup();

    await store.load('mode=growth&values=2002:300,2000:200');

    expect(last().result).toMatchObject({ a: { year: 2000 }, b: { year: 2002 } });
    expect(last().canonical).toBe(
      `mode=growth&values=2002:300,2000:200&target=2000&data=${NEW_ID}`,
    );
  });

  it('has no result for one value', async () => {
    const { store, last } = setup();

    await store.load('mode=growth&values=2001:1');

    expect(last().result).toBeUndefined();
    expect(last().canonical).toBeUndefined();
  });
});
