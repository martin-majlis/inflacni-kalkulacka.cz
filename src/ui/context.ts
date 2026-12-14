/** Loads what reading a URL needs: the data version of its `data` parameter and its series. */
import type { SeriesMeta } from '../calc/validate';
import type { createDataLoader } from '../data/loader';
import type { ManifestVersion, SeriesFile } from '../data/types';
import type { UrlContext } from '../url/context';
import { resolveDataParam } from '../url/state';

type DataLoader = Readonly<ReturnType<typeof createDataLoader>>;

interface LoadedContext {
  readonly context: UrlContext;
  readonly version: ManifestVersion;
  readonly series: readonly SeriesFile[];
}

function seriesMeta(file: SeriesFile): SeriesMeta {
  return {
    id: file.id,
    firstYear: file.first_year,
    lastFinalYear: file.last_final_year,
    maxYear: file.max_year,
    convertible: file.uses?.includes('convert') ?? true,
  };
}

async function loadContext(loader: DataLoader, search: string): Promise<LoadedContext> {
  const manifest = await loader.manifest();
  const resolved = resolveDataParam(search, manifest);
  const version = manifest.versions.find((item) => item.id === resolved.versionId);
  if (version === undefined) {
    throw new Error(`Data version ${resolved.versionId} is not in the manifest.`);
  }
  const results = await Promise.all(version.series.map((id) => loader.series(version.id, id)));
  const series = results.flatMap((result) => (result.found ? [result.series] : []));
  const context: UrlContext = {
    manifest,
    version: resolved,
    series: Object.fromEntries(series.map((file) => [file.id, seriesMeta(file)])),
  };
  return { context, version, series };
}

export { loadContext };
export type { DataLoader };
