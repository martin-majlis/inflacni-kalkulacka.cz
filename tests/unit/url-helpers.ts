import type { SeriesMeta } from '../../src/calc/validate';
import type { Manifest } from '../../src/data/types';
import type { UrlContext } from '../../src/url/context';
import { resolveDataParam } from '../../src/url/state';
import { V0_ID } from '../fixtures/v0';

const LATER_ID = '2027-03-10';

const CPI: SeriesMeta = { id: 'cpi', firstYear: 1993, lastFinalYear: 2025, maxYear: 2033 };
const WAGE: SeriesMeta = { id: 'wage', firstYear: 2000, lastFinalYear: 2024, maxYear: 2026 };

/** V0 has only `cpi`; the later version adds `wage` and is the current one. */
const MANIFEST: Manifest = {
  schema: 1,
  versions: [
    { id: V0_ID, published: V0_ID, series: ['cpi'], note: '' },
    { id: LATER_ID, published: LATER_ID, series: ['cpi', 'wage'], note: '' },
  ],
};

const SERIES_BY_VERSION: Record<string, Record<string, SeriesMeta>> = {
  [V0_ID]: { cpi: CPI },
  [LATER_ID]: { cpi: CPI, wage: WAGE },
};

/** Only V0, so that it is the current version (AC-06C.2), whatever public/data holds later. */
const V0_MANIFEST: Manifest = { schema: 1, versions: MANIFEST.versions.slice(0, 1) };

/** Context as the app builds it: resolve `data`, then take the series of that version. */
function contextFor(search: string, manifest: Manifest = MANIFEST): UrlContext {
  const version = resolveDataParam(search, manifest);
  return { manifest, version, series: SERIES_BY_VERSION[version.versionId] ?? {} };
}

/** Narrows `undefined` away in tests (fails loudly instead of casting). */
function defined<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('Expected a value, got undefined');
  }
  return value;
}

export { LATER_ID, V0_MANIFEST, contextFor, defined };
