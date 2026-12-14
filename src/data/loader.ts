import { dataUrl } from './base';
import type { Manifest, SeriesFile } from './types';

interface FetchInit {
  readonly cache?: RequestCache;
}

type FetchFn = (input: string, init?: FetchInit) => Promise<Response>;

type DataLoadErrorCode = 'NETWORK' | 'HTTP' | 'MALFORMED' | 'UNKNOWN_VERSION' | 'EMPTY_MANIFEST';

class DataLoadError extends Error {
  readonly code: DataLoadErrorCode;

  constructor(code: DataLoadErrorCode, message: string) {
    super(message);
    this.name = 'DataLoadError';
    this.code = code;
  }
}

/**
 * - `exact`: the requested version exists.
 * - `absent-default`: no version requested; the current one is used (use-cases UC-03 A3).
 * - `missing-used-newer`: the requested version does not exist; the nearest newer one,
 *   or the current one when the request is newer than all, is used (UC-03 A2: show a notice).
 */
type VersionStatus = 'exact' | 'absent-default' | 'missing-used-newer';

interface ResolvedVersion {
  readonly versionId: string;
  readonly status: VersionStatus;
  readonly requested: string | undefined;
}

type SeriesResult =
  | { readonly found: true; readonly series: SeriesFile; readonly earliestVersionId: string }
  | { readonly found: false; readonly earliestVersionId: string | undefined };

interface DataLoader {
  manifest: () => Promise<Manifest>;
  series: (versionId: string, seriesId: string) => Promise<SeriesResult>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Reads a property of an unknown value; `undefined` when it is not an object. */
const prop = (value: unknown, key: string): unknown => (isRecord(value) ? value[key] : undefined);

const isStringArray = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');

const isManifest = (value: unknown): value is Manifest => {
  const versions = prop(value, 'versions');
  return (
    prop(value, 'schema') === 1 &&
    Array.isArray(versions) &&
    versions.every(
      (v: unknown) => typeof prop(v, 'id') === 'string' && isStringArray(prop(v, 'series')),
    )
  );
};

/** Light check only; full schema validation runs at build time (npm run data:validate). */
const isSeriesFile = (value: unknown, seriesId: string): value is SeriesFile =>
  prop(value, 'id') === seriesId && isRecord(prop(value, 'values'));

const VERSION_ID = /^\d{4}-\d{2}-\d{2}$/u;

/** Ids are YYYY-MM-DD, so string order equals date order (no Date needed). */
function currentVersion(manifest: Manifest): string | undefined {
  return manifest.versions
    .map((v) => v.id)
    .toSorted()
    .at(-1);
}

function resolveVersion(requested: string | undefined, manifest: Manifest): ResolvedVersion {
  const current = currentVersion(manifest);
  if (current === undefined) {
    throw new DataLoadError('EMPTY_MANIFEST', 'The manifest has no data versions.');
  }
  if (requested === undefined || requested === '') {
    return { versionId: current, status: 'absent-default', requested: undefined };
  }
  if (manifest.versions.some((v) => v.id === requested)) {
    return { versionId: requested, status: 'exact', requested };
  }
  if (!VERSION_ID.test(requested)) {
    return { versionId: current, status: 'missing-used-newer', requested };
  }
  const newer = manifest.versions
    .map((v) => v.id)
    .filter((id) => id > requested)
    .toSorted()[0];
  return { versionId: newer ?? current, status: 'missing-used-newer', requested };
}

async function fetchJson(fetchFn: FetchFn, path: string, init?: FetchInit): Promise<unknown> {
  const url = dataUrl(path).href;
  let response: Response;
  try {
    response = await (init === undefined ? fetchFn(url) : fetchFn(url, init));
  } catch (error) {
    throw new DataLoadError('NETWORK', `Network error loading ${path}: ${String(error)}`);
  }
  if (!response.ok) {
    throw new DataLoadError('HTTP', `Loading ${path} failed with HTTP ${response.status}.`);
  }
  try {
    return await response.json();
  } catch {
    throw new DataLoadError('MALFORMED', `${path} is not valid JSON.`);
  }
}

/** The manifest is revalidated on every call (architecture 6.2); versions are immutable. */
async function loadManifest(fetchFn: FetchFn): Promise<Manifest> {
  const body = await fetchJson(fetchFn, 'data/manifest.json', { cache: 'no-cache' });
  if (!isManifest(body)) {
    throw new DataLoadError('MALFORMED', 'data/manifest.json has an unexpected shape.');
  }
  return body;
}

function seriesFileName(meta: unknown, seriesId: string): string {
  const file = prop(prop(prop(meta, 'series'), seriesId), 'file');
  if (typeof file !== 'string') {
    throw new DataLoadError('MALFORMED', `version.json does not list series "${seriesId}".`);
  }
  return file;
}

/** Promise memoiser; rejected entries are evicted so that a retry refetches. */
function memoizer<T>(): (key: string, make: () => Promise<T>) => Promise<T> {
  const cache = new Map<string, Promise<T>>();
  return (key, make) => {
    const hit = cache.get(key);
    if (hit !== undefined) {
      return hit;
    }
    const promise = (async (): Promise<T> => {
      try {
        return await make();
      } catch (error) {
        cache.delete(key);
        throw error;
      }
    })();
    cache.set(key, promise);
    return promise;
  };
}

function createDataLoader(fetchFn: FetchFn = (input, init) => fetch(input, init)): DataLoader {
  const memoManifest = memoizer<Manifest>();
  const memoSeries = memoizer<SeriesFile>();

  const manifest = (): Promise<Manifest> => memoManifest('manifest', () => loadManifest(fetchFn));

  const loadSeriesFile = async (versionId: string, seriesId: string): Promise<SeriesFile> => {
    const meta = await fetchJson(fetchFn, `data/${versionId}/version.json`);
    const file = seriesFileName(meta, seriesId);
    const body = await fetchJson(fetchFn, `data/${versionId}/${file}`);
    if (!isSeriesFile(body, seriesId)) {
      throw new DataLoadError('MALFORMED', `Series file ${file} has an unexpected shape.`);
    }
    return body;
  };

  const series = async (versionId: string, seriesId: string): Promise<SeriesResult> => {
    const { versions } = await manifest();
    const entry = versions.find((v) => v.id === versionId);
    if (entry === undefined) {
      throw new DataLoadError('UNKNOWN_VERSION', `Unknown data version "${versionId}".`);
    }
    const earliest = versions.find((v) => v.series.includes(seriesId))?.id;
    if (earliest === undefined || !entry.series.includes(seriesId)) {
      return { found: false, earliestVersionId: earliest };
    }
    const file = await memoSeries(`${versionId}/${seriesId}`, () =>
      loadSeriesFile(versionId, seriesId),
    );
    return { found: true, series: file, earliestVersionId: earliest };
  };

  return { manifest, series };
}

export { DataLoadError, createDataLoader, currentVersion, loadManifest, resolveVersion };
export type { ResolvedVersion };
