/**
 * The only application state (architecture 3, UC-03). The query string is its source: every change
 * is a new query, parsed and computed again, and announced to the subscribers (history, rendering,
 * later `ui/meta`). No DOM here.
 */
import { convertSingle } from '../calc/convert';
import type { SingleResult } from '../calc/convert';
import { convertMulti } from '../calc/multi';
import type { MultiResult } from '../calc/multi';
import { buildSeries } from '../calc/series';
import type { SeriesMeta } from '../calc/validate';
import type { createDataLoader } from '../data/loader';
import type { ManifestVersion, SeriesFile } from '../data/types';
import type { UrlContext } from '../url/context';
import { toCanonicalQuery } from '../url/serialise';
import { parseQuery, resolveDataParam } from '../url/state';
import type { AppState, ParsedQuery } from '../url/types';

type DataLoader = Readonly<ReturnType<typeof createDataLoader>>;

/**
 * Why the state changed: `load` (page load or history navigation), `input` (the user is still
 * editing) or `commit` (blur, Enter, select, click).
 */
type Change = 'load' | 'input' | 'commit';

interface ViewModel {
  /** Query the model was computed from, as given (not necessarily canonical). */
  readonly query: string;
  /** Undefined for a legacy URL that cannot be read yet (IKA-12). */
  readonly parsed: ParsedQuery | undefined;
  /** Undefined when there is no state (errors). */
  readonly result: SingleResult | MultiResult | undefined;
  /** Query to write to the address bar; undefined means the URL must not be rewritten. */
  readonly canonical: string | undefined;
  /** Data version used and the series files it contains. */
  readonly version: ManifestVersion;
  readonly series: readonly SeriesFile[];
}

/**
 * Reader of URLs without `mode` (IKA-12 replaces the default). `parsed` is the reading of the query
 * as a canonical one; undefined means the URL cannot be read.
 */
type LegacyParser = (
  search: string,
  context: UrlContext,
  parsed: ParsedQuery,
) => ParsedQuery | undefined;

/** Changes of URL parameters; undefined removes the parameter. */
type ParamPatch = Readonly<Record<string, string | undefined>>;

type Listener = (model: ViewModel, change: Change) => void;

interface Store {
  /** Replaces the state by the one of a query string. */
  readonly load: (search: string) => Promise<void>;
  /** Changes some parameters of the current query. */
  readonly update: (patch: ParamPatch, change: Exclude<Change, 'load'>) => Promise<void>;
  readonly subscribe: (listener: Listener) => void;
}

interface StoreOptions {
  readonly loader: DataLoader;
  readonly legacy?: LegacyParser;
}

/**
 * Until IKA-12: a legacy link with the single-amount parameters reads the same as a canonical one,
 * but `values` would be silently dropped, so such a link is not read at all (AC-12.4).
 */
const readSimpleLegacy: LegacyParser = (search, _context, parsed) =>
  new URLSearchParams(search).has('values') ? undefined : parsed;

async function loadSeriesFiles(
  loader: DataLoader,
  version: ManifestVersion,
): Promise<SeriesFile[]> {
  const results = await Promise.all(version.series.map((id) => loader.series(version.id, id)));
  return results.flatMap((result) => (result.found ? [result.series] : []));
}

function seriesMeta(file: SeriesFile): SeriesMeta {
  return {
    id: file.id,
    firstYear: file.first_year,
    lastFinalYear: file.last_final_year,
    maxYear: file.max_year,
  };
}

function compute(
  state: AppState,
  files: readonly SeriesFile[],
): SingleResult | MultiResult | undefined {
  const file = files.find((item) => item.id === state.series);
  if (file === undefined) {
    return undefined;
  }
  const series = buildSeries(file);
  return state.mode === 'single'
    ? convertSingle(series, { amount: state.value, from: state.year, to: state.target })
    : convertMulti(state.values, state.target, series);
}

async function buildModel(
  search: string,
  { loader, legacy = readSimpleLegacy }: StoreOptions,
): Promise<ViewModel> {
  const manifest = await loader.manifest();
  const resolved = resolveDataParam(search, manifest);
  const version = manifest.versions.find((item) => item.id === resolved.versionId);
  if (version === undefined) {
    throw new Error(`Data version ${resolved.versionId} is not in the manifest.`);
  }
  const series = await loadSeriesFiles(loader, version);
  const context: UrlContext = {
    manifest,
    version: resolved,
    series: Object.fromEntries(series.map((file) => [file.id, seriesMeta(file)])),
  };
  const direct = parseQuery(search, context);
  const parsed = direct.hasMode ? direct : legacy(search, context, direct);
  const state = parsed?.state;
  return {
    query: search,
    parsed,
    result: state === undefined ? undefined : compute(state, series),
    // Ignored items of `values` would be lost by a rewrite (UC-02/A5).
    canonical:
      state === undefined || (parsed?.warnings.length ?? 0) > 0
        ? undefined
        : toCanonicalQuery(state),
    version,
    series,
  };
}

/** The query of `model` with `patch` applied; canonical when the model allows it. */
function patchQuery(model: ViewModel | undefined, patch: ParamPatch): string {
  const params = new URLSearchParams(model?.canonical ?? model?.query);
  for (const [name, value] of Object.entries(patch)) {
    if (value === undefined) {
      params.delete(name);
    } else {
      params.set(name, value);
    }
  }
  return params.toString();
}

function createStore(options: StoreOptions): Store {
  const listeners: Listener[] = [];
  let current: ViewModel | undefined;
  let queue: Promise<void> = Promise.resolve();

  // Changes are applied one at a time, in the order they were made.
  async function enqueue(query: () => string, change: Change): Promise<void> {
    const previous = queue;
    const run = (async (): Promise<void> => {
      await Promise.allSettled([previous]);
      const model = await buildModel(query(), options);
      current = model;
      for (const listener of listeners) {
        listener(model, change);
      }
    })();
    queue = run;
    await run;
  }

  return {
    load: (search) => enqueue(() => search, 'load'),
    update: (patch, change) => enqueue(() => patchQuery(current, patch), change),
    subscribe: (listener) => {
      listeners.push(listener);
    },
  };
}

export { createStore };
export type { Change, LegacyParser, Store, ViewModel };
