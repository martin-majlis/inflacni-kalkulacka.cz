/** Shared set-up of the "amounts by year" tests: the app on the V0 data, without a browser. */
import { readFile } from 'node:fs/promises';
import { onTestFinished, vi } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { syncHistory } from '../../src/ui/history';
import { createRenderer } from '../../src/ui/render';
import { createStore } from '../../src/ui/store';
import { defined } from './url-helpers';

const V0 = '2026-12-14';
const PAGE = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;

/** The files are validated by `npm run data:validate`, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`public/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

// Only V0, so that it is the current version, whatever public/data holds later.
const published = await read<Manifest>('manifest.json');
const manifest: Manifest = {
  ...published,
  versions: published.versions.filter(({ id }) => id === V0),
};
const cpi = await read<SeriesFile>(`${V0}/cpi.json`);
const loader: ReturnType<typeof createDataLoader> = {
  manifest: () => Promise.resolve(manifest),
  series: (versionId) =>
    Promise.resolve({ found: true, series: cpi, earliestVersionId: versionId }),
};

async function setup(search: string) {
  window.history.replaceState(null, '', `/${search}`);
  document.body.innerHTML = PAGE;
  const store = createStore({ loader });
  let done = Promise.resolve();
  store.subscribe(
    createRenderer((patch, change) => {
      done = store.update(patch, change);
    }),
  );
  const dispose = syncHistory(store, window, vi.fn<(error: unknown) => void>());
  onTestFinished(dispose);
  await store.load(window.location.search);
  return { store, settled: () => done };
}

const find = (selector: string): HTMLElement =>
  defined(document.querySelector<HTMLElement>(selector) ?? undefined);
const input = (): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>('#multi-values') ?? undefined);
const singleAmount = (): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>('#single-value') ?? undefined);
const select = (name: string): HTMLSelectElement =>
  defined(document.querySelector<HTMLSelectElement>(`#multi-${name}`) ?? undefined);
const plain = (value: string): string => value.replaceAll(' ', ' ');
const text = (selector: string): string =>
  plain(document.querySelector(selector)?.textContent ?? '');
const sums = (): string[] =>
  ['nominal', 'real'].map((kind) => text(`.multi-sum--${kind} .result__value`));
const url = (): URLSearchParams => new URLSearchParams(window.location.search);
const formValues = (): string[] => [
  plain(input().value),
  select('from').value,
  select('to').value,
  select('target').value,
];

function type(typed: string): void {
  input().value = typed;
  input().dispatchEvent(new Event('input'));
}

function choose(name: string, option: string): void {
  select(name).value = option;
  select(name).dispatchEvent(new Event('change'));
}

const AC_021 = `?mode=multi&values=2000-2026:1000&target=2026&data=${V0}`;

export {
  V0,
  cpi,
  loader,
  setup,
  find,
  input,
  singleAmount,
  select,
  plain,
  text,
  sums,
  url,
  formValues,
  type,
  choose,
  AC_021,
};
