import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { PUSH_INTERVAL_MS, REPLACE_DELAY_MS, syncHistory } from '../../src/ui/history';
import { createStore } from '../../src/ui/store';
import type { Store } from '../../src/ui/store';
import { NEW_ID, fakeLoader } from '../fixtures/app';

const canonical = (value: number): string =>
  `?mode=single&value=${String(value)}&year=2000&target=2002&data=${NEW_ID}`;

/** A store synchronised with the address bar, with fake timers until the end of the test. */
async function start(url: string): Promise<Store> {
  vi.useFakeTimers();
  window.history.replaceState(null, '', url);
  const store = createStore({ loader: fakeLoader });
  const dispose = syncHistory(store, window, vi.fn<(error: unknown) => void>());
  onTestFinished(() => {
    dispose();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  await store.load(window.location.search);
  return store;
}

describe('history', () => {
  it('rewrites the URL on load, keeping the path and adding no entry', async () => {
    await start('/beta/?utm_source=x#main');
    const push = vi.spyOn(window.history, 'pushState');

    expect(window.location.pathname).toBe('/beta/');
    expect(window.location.search).toBe(canonical(1000));
    expect(window.location.hash).toBe('#main');
    expect(push).not.toHaveBeenCalled();
  });

  it('rewrites a legacy link without a new entry', async () => {
    const push = vi.spyOn(window.history, 'pushState');

    await start('/?year=2000&value=5&target=2002');

    expect(window.location.search).toBe(canonical(5));
    expect(push).not.toHaveBeenCalled();
  });

  it('leaves an invalid URL untouched', async () => {
    await start('/?year=abc&value=xyz');

    expect(window.location.search).toBe('?year=abc&value=xyz');
  });

  it('replaces the entry with a delay while editing', async () => {
    const store = await start('/');
    const push = vi.spyOn(window.history, 'pushState');
    await store.update({ value: '5' }, 'input');

    expect(window.location.search).toBe(canonical(1000));

    await vi.advanceTimersByTimeAsync(REPLACE_DELAY_MS);

    expect(window.location.search).toBe(canonical(5));
    expect(push).not.toHaveBeenCalled();
  });

  it('returns to the previously confirmed state on back', async () => {
    const store = await start('/');
    await store.update({ value: '5' }, 'input');
    await vi.advanceTimersByTimeAsync(REPLACE_DELAY_MS);
    await store.update({ value: '50' }, 'commit');

    expect(window.location.search).toBe(canonical(50));

    const seen: (string | undefined)[] = [];
    store.subscribe((model) => {
      seen.push(model.canonical);
    });
    window.history.back();
    await vi.waitFor(() => {
      expect(seen).toHaveLength(1);
    });

    expect(window.location.search).toBe(canonical(1000));
    expect(seen).toStrictEqual([canonical(1000).slice(1)]);
  });

  it('adds at most one entry per interval', async () => {
    const store = await start('/');
    const push = vi.spyOn(window.history, 'pushState');
    await store.update({ value: '5' }, 'commit');
    await store.update({ value: '6' }, 'commit');
    await store.update({ value: '6' }, 'commit');

    expect(push).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe(canonical(6));

    await vi.advanceTimersByTimeAsync(PUSH_INTERVAL_MS);
    await store.update({ value: '7' }, 'commit');

    expect(push).toHaveBeenCalledTimes(2);
  });

  it('adds no entry for an unchanged or invalid state', async () => {
    const store = await start('/');
    const push = vi.spyOn(window.history, 'pushState');
    await store.update({}, 'commit');
    await store.update({ value: '5' }, 'input');
    await store.update({ value: 'abc' }, 'commit');
    await vi.advanceTimersByTimeAsync(REPLACE_DELAY_MS);

    expect(push).not.toHaveBeenCalled();
    expect(window.location.search).toBe(canonical(1000));
  });

  it('ignores a change of the fragment only', async () => {
    const store = await start('/');
    const load = vi.spyOn(store, 'load');
    window.dispatchEvent(new PopStateEvent('popstate'));

    expect(load).not.toHaveBeenCalled();
  });
});
