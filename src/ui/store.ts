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
import { currentVersion } from '../data/loader';
import type { Manifest, ManifestVersion, SeriesFile } from '../data/types';
import { toCanonicalQuery } from '../url/serialise';
import { parseUrl } from '../url/legacy';
import type { AppState, ParsedQuery } from '../url/types';
import { loadContext } from './context';
import type { DataLoader } from './context';

/**
 * Why the state changed: `load` (page load or history navigation), `input` (the user is still
 * editing) or `commit` (blur, Enter, select, click).
 */
type Change = 'load' | 'input' | 'commit';

/** The states the page can show: `growth` gets its page in IKA-28. */
type ShownState = Exclude<AppState, { readonly mode: 'growth' }>;

/** The same inputs computed from the current data version (UC-03 A1). */
interface NewerResult {
  readonly version: ManifestVersion;
  readonly result: SingleResult | MultiResult;
}

interface ViewModel {
  /** Query the model was computed from, as given (not necessarily canonical). */
  readonly query: string;
  /** Reading of a canonical or a legacy URL. */
  readonly parsed: ParsedQuery<ShownState>;
  /** Undefined when there is no state (errors). */
  readonly result: SingleResult | MultiResult | undefined;
  /**
   * Canonical query of the state; undefined with errors or ignored items, which it would lose.
   * What goes to the address bar is `shareQuery` of `ui/share`.
   */
  readonly canonical: string | undefined;
  /** Data version used and the series files it contains. */
  readonly version: ManifestVersion;
  readonly series: readonly SeriesFile[];
  /** Set when `version` is not the current one and the current one can compute the state. */
  readonly newer: NewerResult | undefined;
}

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
}

/** Until IKA-28 a `growth` link is answered as before: an unknown mode, nothing computed. */
function readQuery(
  search: string,
  context: Parameters<typeof parseUrl>[1],
): ParsedQuery<ShownState> {
  const parsed = parseUrl(search, context);
  const { state } = parsed;
  if (state?.mode !== 'growth' && new URLSearchParams(search).get('mode') !== 'growth') {
    return { ...parsed, state };
  }
  return {
    ...parsed,
    state: undefined,
    errors: [{ code: 'UNKNOWN_VALUE', field: 'mode', params: { value: 'growth' } }],
    warnings: [],
    duplicateYears: [],
  };
}

function compute(
  state: ShownState,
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

/** A failure must not hide the result of the link, so it only means "nothing to compare with". */
async function computeNewer(
  state: ShownState,
  manifest: Manifest,
  loader: DataLoader,
): Promise<NewerResult | undefined> {
  const current = currentVersion(manifest);
  if (current === undefined || current === state.data) {
    return undefined;
  }
  const query = toCanonicalQuery({ ...state, data: current });
  try {
    const { context, version, series } = await loadContext(loader, query);
    const parsed = readQuery(query, context);
    const result = parsed.state === undefined ? undefined : compute(parsed.state, series);
    return result === undefined ? undefined : { version, result };
  } catch {
    return undefined;
  }
}

async function buildModel(search: string, { loader }: StoreOptions): Promise<ViewModel> {
  const { context, version, series } = await loadContext(loader, search);
  const parsed = readQuery(search, context);
  const { state } = parsed;
  return {
    query: search,
    parsed,
    result: state === undefined ? undefined : compute(state, series),
    // Ignored items of `values` would be lost by a rewrite (UC-02/A5).
    canonical:
      state === undefined || parsed.warnings.length > 0 ? undefined : toCanonicalQuery(state),
    version,
    series,
    newer: state === undefined ? undefined : await computeNewer(state, context.manifest, loader),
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
export type { Change, ParamPatch, Store, ViewModel };
