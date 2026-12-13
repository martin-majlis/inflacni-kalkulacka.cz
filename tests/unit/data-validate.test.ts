import { cp, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateDataRoot } from '../../scripts/data/validate.ts';
import type { Manifest, SeriesFile, VersionMeta } from '../../src/data/types';

const fixtures = join(import.meta.dirname, '..', 'fixtures');
const validRoot = join(fixtures, 'data-valid');
const invalidRoot = join(fixtures, 'data-invalid');
const publicData = join(import.meta.dirname, '..', '..', 'public', 'data');

describe('validateDataRoot', () => {
  it('accepts a valid data root', () => {
    expect(validateDataRoot(validRoot)).toStrictEqual([]);
  });

  it('accepts an empty manifest (the committed public/data)', () => {
    expect(validateDataRoot(publicData)).toStrictEqual([]);
  });

  it('accepts a manifest typed as Manifest', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ika-data-'));
    const manifest: Manifest = { schema: 1, versions: [] };
    await writeFile(join(root, 'manifest.json'), JSON.stringify(manifest));

    expect(validateDataRoot(root)).toStrictEqual([]);
  });

  it('reports a missing manifest', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ika-data-'));

    expect(validateDataRoot(root)).toStrictEqual([
      expect.stringMatching(/manifest\.json.*missing/iu),
    ]);
  });

  it('reports a directory not listed in the manifest', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ika-data-'));
    await cp(validRoot, root, { recursive: true });
    await cp(join(validRoot, '2026-01-02'), join(root, '2026-02-02'), { recursive: true });

    expect(validateDataRoot(root)).toStrictEqual([
      expect.stringMatching(/2026-02-02.*not listed in manifest/u),
    ]);
  });

  it('reports a series file that is not valid JSON', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ika-data-'));
    await cp(validRoot, root, { recursive: true });
    await writeFile(join(root, '2026-01-02', 'cpi.json'), '{ nope');

    expect(validateDataRoot(root)).toStrictEqual([
      expect.stringMatching(/cpi\.json.*not valid JSON/u),
    ]);
  });

  it('accepts typed version and series objects from the valid fixture', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ika-data-'));
    const version: VersionMeta = {
      schema: 1,
      id: '2026-01-02',
      published: '2026-01-02',
      updated: '2026-01-02',
      changelog: ['x'],
      series: { cpi: { file: 'cpi.json' } },
    };
    const series: SeriesFile = {
      schema: 1,
      id: 'cpi',
      name: 'n',
      short_name: 's',
      kind: 'rate',
      unit: '%',
      period: 'year',
      source: { institution: 'i', title: 't', retrieved: '2026-01-02' },
      first_year: 2020,
      last_final_year: 2020,
      max_year: 2020,
      notes: [],
      values: { '2020': { v: 1 } },
    };
    await cp(validRoot, root, { recursive: true });
    await writeFile(
      join(root, 'manifest.json'),
      JSON.stringify({
        schema: 1,
        versions: [{ id: '2026-01-02', published: '2026-01-02', series: ['cpi'], note: '' }],
      } satisfies Manifest),
    );
    await writeFile(join(root, '2026-01-02', 'version.json'), JSON.stringify(version));
    await writeFile(join(root, '2026-01-02', 'cpi.json'), JSON.stringify(series));

    expect(validateDataRoot(root)).toStrictEqual([]);
  });

  const invalidCases: [string, RegExp, number][] = [
    ['bad-version-id', /manifest\.json.*versions\/0\/id.*pattern/u, 2],
    ['unsorted-manifest', /versions must be sorted ascending by id/u, 1],
    ['duplicate-id', /duplicate version id 2026-01-02/u, 1],
    ['series-mismatch', /manifest lists series \[cpi\] but version\.json has \[cpi, wage\]/u, 1],
    ['year-order', /first_year <= last_final_year <= max_year/u, 1],
    ['missing-year', /values is missing year 2022/u, 1],
    ['bad-kind', /cpi\.json.*kind.*allowed values/u, 1],
    ['bad-status', /cpi\.json.*status.*allowed values/u, 1],
    ['forecast-in-final-years', /year 2021 is <= last_final_year and must have status final/u, 1],
    ['missing-source', /cpi\.json.*required property 'source'/u, 1],
  ];

  it.each(invalidCases)('rejects %s with a clear message', (name, message, count) => {
    const errors = validateDataRoot(join(invalidRoot, name));

    expect(errors).toHaveLength(count);

    expect(errors.join('\n')).toMatch(message);
  });
});
