/**
 * Expectations of `scripts/check-legacy-prod.mjs`, which runs against a deployed site: they must
 * agree with the golden record of the old PHP and with the application on the named data version.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildSeries } from '../../src/calc/series';
import type { SeriesFile } from '../../src/data/types';
import { parseLegacy } from '../../src/url/legacy';
import { LEGACY_URLS } from '../fixtures/legacy-urls';
import { V0_ID } from '../fixtures/v0';
import { mainResult } from './legacy-helpers';
import { V0_MANIFEST, contextFor } from './url-helpers';

interface Expectations {
  readonly pinned: string;
  readonly current: string;
  readonly cases: readonly {
    readonly query: string;
    readonly v0: number | null;
    readonly current: number | null;
  }[];
}

const root = join(import.meta.dirname, '..', '..');

async function readJson<T>(...path: readonly string[]): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(join(root, ...path), 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const expectations = await readJson<Expectations>('scripts', 'legacy-prod-urls.json');
const cpi = buildSeries(
  await readJson<SeriesFile>('public', 'data', expectations.current, 'cpi.json'),
);

function currentResult(query: string): number | null {
  const { state } = parseLegacy(query, contextFor(query, V0_MANIFEST));
  return state === undefined ? null : mainResult(state, cpi);
}

describe('legacy URL check of production', () => {
  it('checks at least 15 URLs against the data of the old site', () => {
    expect(expectations.cases.length).toBeGreaterThanOrEqual(15);
    expect(expectations.pinned).toBe(V0_ID);
  });

  it.each(expectations.cases)('?$query', ({ query, v0, current }) => {
    const golden = LEGACY_URLS.find((entry) => entry.query === query);

    expect(golden?.expectedMain).toBe(v0);
    expect(currentResult(query)).toBe(current);
  });
});
