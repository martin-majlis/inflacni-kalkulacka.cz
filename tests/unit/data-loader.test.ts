import { describe, expect, it, vi } from 'vitest';
import {
  DataLoadError,
  createDataLoader,
  currentVersion,
  loadManifest,
  resolveVersion,
} from '../../src/data/loader';
import type { Manifest, SeriesFile } from '../../src/data/types';

// vitest/prefer-called-once is off in .oxlintrc.json: it contradicts prefer-called-times.
type FetchFn = NonNullable<Parameters<typeof createDataLoader>[0]>;
type FetchMock = ReturnType<typeof vi.fn<FetchFn>>;

const manifest: Manifest = {
  schema: 1,
  versions: [
    { id: '2026-01-10', published: '2026-01-10', series: ['cpi'], note: '' },
    { id: '2026-03-05', published: '2026-03-05', series: ['cpi', 'wage'], note: '' },
    { id: '2026-06-20', published: '2026-06-20', series: ['cpi', 'wage'], note: '' },
  ],
};

const cpi: SeriesFile = {
  schema: 1,
  id: 'cpi',
  name: 'Inflace',
  short_name: 'inflace',
  kind: 'rate',
  unit: '%',
  period: 'year',
  source: { institution: 'ČSÚ', title: 'CPI', retrieved: '2026-01-10' },
  first_year: 2000,
  last_final_year: 2000,
  max_year: 2000,
  notes: [],
  values: { '2000': { v: 1 } },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
}

/** Fake server keyed by URL suffix; unknown paths return 404. */
function server(files: Readonly<Record<string, unknown>>): FetchMock {
  return vi.fn<FetchFn>((url) => {
    const key = Object.keys(files).find((k) => url.endsWith(k));
    return Promise.resolve(key === undefined ? jsonResponse('', 404) : jsonResponse(files[key]));
  });
}

const versionMeta = (id: string): unknown => ({
  schema: 1,
  id,
  published: id,
  updated: id,
  changelog: [],
  series: { cpi: { file: 'cpi.json' } },
});

describe('currentVersion', () => {
  it('is the highest id', () => {
    expect(currentVersion(manifest)).toBe('2026-06-20');
  });

  it('is undefined for an empty manifest', () => {
    expect(currentVersion({ schema: 1, versions: [] })).toBeUndefined();
  });
});

describe('resolveVersion', () => {
  it('uses the current version when nothing is requested (A3)', () => {
    expect(resolveVersion(undefined, manifest)).toStrictEqual({
      versionId: '2026-06-20',
      status: 'absent-default',
      requested: undefined,
    });
    expect(resolveVersion('', manifest).status).toBe('absent-default');
  });

  it('uses an explicit existing version', () => {
    expect(resolveVersion('2026-03-05', manifest)).toStrictEqual({
      versionId: '2026-03-05',
      status: 'exact',
      requested: '2026-03-05',
    });
  });

  it('falls back to the nearest newer version for an unknown id (A2)', () => {
    expect(resolveVersion('2026-02-01', manifest)).toStrictEqual({
      versionId: '2026-03-05',
      status: 'missing-used-newer',
      requested: '2026-02-01',
    });
    expect(resolveVersion('2000-01-01', manifest).versionId).toBe('2026-01-10');
  });

  it('falls back to the current version for an id newer than all', () => {
    expect(resolveVersion('2030-01-01', manifest)).toStrictEqual({
      versionId: '2026-06-20',
      status: 'missing-used-newer',
      requested: '2030-01-01',
    });
  });

  it.each(['../x', '0', 'abc', '-1', ' '])(
    'resolves malformed id %j to the current version',
    (id) => {
      expect(resolveVersion(id, manifest)).toStrictEqual({
        versionId: '2026-06-20',
        status: 'missing-used-newer',
        requested: id,
      });
    },
  );

  it('throws on an empty manifest', () => {
    expect(() => resolveVersion(undefined, { schema: 1, versions: [] })).toThrow(DataLoadError);
  });
});

describe('loadManifest', () => {
  it('fetches the manifest with no-cache relative to the document base', async () => {
    const fetchFn = server({ 'data/manifest.json': manifest });

    await expect(loadManifest(fetchFn)).resolves.toStrictEqual(manifest);
    expect(fetchFn).toHaveBeenCalledWith(new URL('data/manifest.json', document.baseURI).href, {
      cache: 'no-cache',
    });
  });

  it('wraps network errors', async () => {
    const fetchFn = vi.fn<FetchFn>(() => Promise.reject(new TypeError('offline')));

    await expect(loadManifest(fetchFn)).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('reports HTTP errors', async () => {
    await expect(loadManifest(server({}))).rejects.toMatchObject({ code: 'HTTP' });
  });

  it('reports malformed JSON', async () => {
    const fetchFn = server({ 'data/manifest.json': '{nope' });

    await expect(loadManifest(fetchFn)).rejects.toMatchObject({ code: 'MALFORMED' });
  });

  it.each([
    ['not an object', 'null'],
    ['wrong schema', { schema: 2, versions: [] }],
    ['versions not an array', { schema: 1, versions: {} }],
    ['entry not an object', { schema: 1, versions: [1] }],
    ['entry without id', { schema: 1, versions: [{ series: [] }] }],
    ['entry with bad series', { schema: 1, versions: [{ id: 'x', series: [1] }] }],
    ['entry with non-array series', { schema: 1, versions: [{ id: 'x', series: 'cpi' }] }],
  ])('rejects a manifest of the wrong shape: %s', async (_name, body) => {
    const fetchFn = server({ 'data/manifest.json': body });

    await expect(loadManifest(fetchFn)).rejects.toMatchObject({ code: 'MALFORMED' });
  });
});

describe('createDataLoader', () => {
  const files = {
    'data/manifest.json': manifest,
    'data/2026-06-20/version.json': versionMeta('2026-06-20'),
    'data/2026-06-20/cpi.json': cpi,
    'data/2026-03-05/version.json': versionMeta('2026-03-05'),
  };

  it('loads the manifest once and caches it', async () => {
    const fetchFn = server(files);
    const loader = createDataLoader(fetchFn);
    await loader.manifest();
    await loader.manifest();

    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('dedupes concurrent requests', async () => {
    const fetchFn = server(files);
    const loader = createDataLoader(fetchFn);
    const results = await Promise.all([
      loader.series('2026-06-20', 'cpi'),
      loader.series('2026-06-20', 'cpi'),
      loader.manifest(),
    ]);

    expect(results[0]).toStrictEqual(results[1]);
    // manifest, version.json, cpi.json
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('caches series in memory', async () => {
    const fetchFn = server(files);
    const loader = createDataLoader(fetchFn);
    await loader.series('2026-06-20', 'cpi');
    await loader.series('2026-06-20', 'cpi');

    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('returns the series and the earliest version containing it', async () => {
    const loader = createDataLoader(server(files));

    await expect(loader.series('2026-06-20', 'cpi')).resolves.toStrictEqual({
      found: true,
      series: cpi,
      earliestVersionId: '2026-01-10',
    });
  });

  it('reports a series missing from the version without fetching it', async () => {
    const fetchFn = server(files);
    const loader = createDataLoader(fetchFn);

    await expect(loader.series('2026-01-10', 'wage')).resolves.toStrictEqual({
      found: false,
      earliestVersionId: '2026-03-05',
    });
    await expect(loader.series('2026-01-10', 'nope')).resolves.toStrictEqual({
      found: false,
      earliestVersionId: undefined,
    });

    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('rejects an unknown version id', async () => {
    const loader = createDataLoader(server(files));

    await expect(loader.series('1999-01-01', 'cpi')).rejects.toMatchObject({
      code: 'UNKNOWN_VERSION',
    });
  });

  it('rejects malformed version metadata and series files', async () => {
    const badMeta = createDataLoader(
      server({ ...files, 'data/2026-06-20/version.json': { schema: 1, series: {} } }),
    );

    await expect(badMeta.series('2026-06-20', 'cpi')).rejects.toMatchObject({ code: 'MALFORMED' });

    const nullMeta = createDataLoader(server({ ...files, 'data/2026-06-20/version.json': 'null' }));

    await expect(nullMeta.series('2026-06-20', 'cpi')).rejects.toMatchObject({ code: 'MALFORMED' });

    const noFile = createDataLoader(
      server({
        ...files,
        'data/2026-06-20/version.json': { schema: 1, series: {} },
      }),
    );

    await expect(noFile.series('2026-06-20', 'cpi')).rejects.toMatchObject({ code: 'MALFORMED' });

    const badFile = createDataLoader(
      server({ ...files, 'data/2026-06-20/version.json': { series: { cpi: { file: 1 } } } }),
    );

    await expect(badFile.series('2026-06-20', 'cpi')).rejects.toMatchObject({ code: 'MALFORMED' });

    const badSeries = createDataLoader(
      server({ ...files, 'data/2026-06-20/cpi.json': { id: 'wage' } }),
    );

    await expect(badSeries.series('2026-06-20', 'cpi')).rejects.toMatchObject({
      code: 'MALFORMED',
    });
  });

  it('does not cache failures, so a retry can succeed', async () => {
    const fetchFn = server(files);
    fetchFn.mockRejectedValueOnce(new TypeError('offline'));
    const loader = createDataLoader(fetchFn);

    await expect(loader.series('2026-06-20', 'cpi')).rejects.toMatchObject({ code: 'NETWORK' });

    await expect(loader.series('2026-06-20', 'cpi')).resolves.toMatchObject({ found: true });
  });

  it('defaults to the global fetch', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(manifest));
    await createDataLoader().manifest();

    expect(spy).toHaveBeenCalledTimes(1);

    spy.mockRestore();
  });
});
