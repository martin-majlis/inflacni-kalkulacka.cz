import type { SeriesMeta } from '../calc/validate';
import type { ResolvedVersion } from '../data/loader';
import type { Manifest } from '../data/types';

/**
 * Everything `parseQuery` needs besides the query itself (a plain object, built by the caller from
 * the data loader; tests use mocks). The data version is resolved first (`resolveDataParam`), then
 * the series of that version are loaded.
 */
interface UrlContext {
  readonly manifest: Manifest;
  /** Version the `data` parameter resolved to; its id becomes `AppState.data`. */
  readonly version: ResolvedVersion;
  /** Metadata of the series contained in `version`, by series id. */
  readonly series: Readonly<Record<string, SeriesMeta>>;
}

export type { UrlContext };
