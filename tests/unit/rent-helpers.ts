/** The data version 2026-12-15 behind a loader and the model of a link, for the tests of the rent. */
import { readFile } from 'node:fs/promises';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { defined } from './url-helpers';

const ID = '2026-12-15';

async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`public/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const loader: ReturnType<typeof createDataLoader> = {
  manifest: async () => {
    const manifest = await read<Manifest>('manifest.json');
    return { ...manifest, versions: manifest.versions.filter(({ id }) => id === ID) };
  },
  series: async () => ({
    found: true,
    series: await read<SeriesFile>(`${ID}/cpi.json`),
    earliestVersionId: ID,
  }),
};

/** The last model the store gives for a query. */
async function modelOf(search: string, data = loader): Promise<ViewModel> {
  const seen: ViewModel[] = [];
  const store = createStore({ loader: data });
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

export { ID, loader, modelOf };
