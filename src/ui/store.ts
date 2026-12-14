/**
 * The only application state (architecture 3, UC-03). The query string is its source: every change
 * is a new query, parsed and computed again, and announced to the subscribers (history, rendering,
 * later `ui/meta`). No DOM here.
 */
import { convertSingle } from '../calc/convert';
import type { SingleResult } from '../calc/convert';
import { growth } from '../calc/growth';
import type { GrowthResult } from '../calc/growth';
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

type Result = SingleResult | MultiResult | GrowthResult;

/** The same inputs computed from the current data version (UC-03 A1). */
interface NewerResult {
  readonly version: ManifestVersion;
  readonly result: Result;
}

interface ViewModel {
  /** Query the model was computed from, as given (not necessarily canonical). */
  readonly query: string;
  /** Reading of a canonical or a legacy URL. */
  readonly parsed: ParsedQuery;
  /** Undefined when there is no state (errors). */
  readonly result: Result | undefined;
  /**
   * Canonical query of the state; undefined with errors, ignored items or duplicate years, which
   * it would lose.
   * What goes to the address bar is `shareQuery` of `ui/share`.
   */
  readonly canonical: string | undefined;
  /**
   * Canonical query with the amounts of duplicate years summed; set when only they keep `canonical`
   * undefined. `ui/share` uses it when the typed query is too long for a link.
   */
  readonly summed: string | undefined;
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

function compute(state: AppState, files: readonly SeriesFile[]): Result | undefined {
  const file = files.find((item) => item.id === state.series);
  if (file === undefined) {
    return undefined;
  }
  const series = buildSeries(file);
  if (state.mode === 'single') {
    return convertSingle(series, { amount: state.value, from: state.year, to: state.target });
  }
  if (state.mode === 'multi') {
    return convertMulti(state.values, state.target, series);
  }
  const [a, b] = state.values;
  return growth({ a, b, target: state.target }, series);
}

/** A failure must not hide the result of the link, so it only means "nothing to compare with". */
async function computeNewer(
  state: AppState,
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
    const parsed = parseUrl(query, context);
    const result = parsed.state === undefined ? undefined : compute(parsed.state, series);
    return result === undefined ? undefined : { version, result };
  } catch {
    return undefined;
  }
}

async function buildModel(search: string, { loader }: StoreOptions): Promise<ViewModel> {
  const { context, version, series } = await loadContext(loader, search);
  const parsed = parseUrl(search, context);
  const { state } = parsed;
  const canonical =
    state === undefined || keptAsTyped(parsed) ? undefined : toCanonicalQuery(state);
  const onlyDuplicates = canonical === undefined && parsed.warnings.length === 0;
  return {
    query: search,
    parsed,
    result: state === undefined ? undefined : compute(state, series),
    canonical,
    summed: state !== undefined && onlyDuplicates ? toCanonicalQuery(state) : undefined,
    version,
    series,
    newer: state === undefined ? undefined : await computeNewer(state, context.manifest, loader),
  };
}

/**
 * A rewrite would lose what the link holds: ignored items, or the single amounts of a year entered
 * more than once (summed, without a notice after a reload). An old link is rewritten anyway (UC-02).
 */
const keptAsTyped = ({ warnings, duplicateYears, hasMode }: ParsedQuery): boolean =>
  warnings.length > 0 || (hasMode && duplicateYears.length > 0);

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
