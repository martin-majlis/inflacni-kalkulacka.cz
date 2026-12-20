/** Set-up of the embed tests: view models of the V0 fixture data, without a browser. */
import { readFile } from 'node:fs/promises';
import type { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { defined } from './url-helpers';

const OLD = '2026-12-14';

/** The files are validated in data-v0.test.ts, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(`tests/fixtures/data/${path}`, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const loader: ReturnType<typeof createDataLoader> = {
  manifest: () => read<Manifest>('manifest.json'),
  series: async (versionId) => ({
    found: true,
    series: await read<SeriesFile>(`${versionId}/cpi.json`),
    earliestVersionId: OLD,
  }),
};

async function modelOf(search: string): Promise<ViewModel> {
  const store = createStore({ loader });
  const seen: ViewModel[] = [];
  store.subscribe((model) => {
    seen.push(model);
  });
  await store.load(search);
  return defined(seen.at(-1));
}

/** Text with plain spaces. */
const plain = (text: string): string => text.replaceAll(' ', ' ');

const QUERIES = {
  single: `?mode=single&value=1000&year=2000&target=2025&data=${OLD}`,
  multi: `?mode=multi&values=2000-2002:1000&target=2025&data=${OLD}`,
  growth: `?mode=growth&values=2015:30000,2025:46000&target=2025&data=${OLD}`,
} as const;

export { modelOf, OLD, plain, QUERIES };
