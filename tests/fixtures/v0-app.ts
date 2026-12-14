/** The V0 data of `public/data` behind a loader, for acceptance tests without a browser. */
import { readFile } from 'node:fs/promises';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { defined } from '../unit/url-helpers';

const V0 = '2026-12-14';

/** The files are validated by `npm run data:validate`, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`public/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const loader: ReturnType<typeof createDataLoader> = {
  manifest: () => read<Manifest>('manifest.json'),
  series: async () => ({
    found: true,
    series: await read<SeriesFile>(`${V0}/cpi.json`),
    earliestVersionId: V0,
  }),
};

async function modelOf(search: string): Promise<ViewModel> {
  const seen: ViewModel[] = [];
  const store = createStore({ loader });
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

export { V0, loader, modelOf };
