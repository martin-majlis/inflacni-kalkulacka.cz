import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateDataRoot } from '../../scripts/data/validate.ts';
import type { Manifest, SeriesFile, VersionMeta } from '../../src/data/types';
import { V0_ID } from '../fixtures/v0';

const root = join(import.meta.dirname, '..', '..');
const publicData = join(root, 'public', 'data');
const fixtureData = join(root, 'tests', 'fixtures', 'data');
const TARGET_INFLATION_RATE = 2;

/** Reads a data file; the files are schema-validated by the test below, so the typed cast is safe. */
async function readJson<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(path, 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

/** Extracts YEAR_TABLE from the legacy PHP calculator (the single source of truth for V0). */
async function phpYearTable(): Promise<Map<number, number>> {
  const php = await readFile(join(root, 'www', 'Calculator.php'), 'utf8');
  const body = /const YEAR_TABLE = array\((?<body>[^)]*)\);/u.exec(php)?.groups?.body ?? '';
  const table = new Map<number, number>();
  for (const match of body.matchAll(
    /^\s*(?<year>\d{4}) => (?<value>[\d.]+|TARGET_INFLATION_RATE),/gmu,
  )) {
    const { year = '', value = '' } = match.groups ?? {};
    table.set(
      Number(year),
      value === 'TARGET_INFLATION_RATE' ? TARGET_INFLATION_RATE : Number(value),
    );
  }
  return table;
}

describe('data version V0', () => {
  it('parses the whole PHP table (1993-2034)', async () => {
    const table = await phpYearTable();

    expect(table.size).toBe(42);
    expect([...table.keys()][0]).toBe(1993);
    expect([...table.keys()].at(-1)).toBe(2034);
  });

  it('has cpi values exactly equal to YEAR_TABLE in www/Calculator.php', async () => {
    const table = await phpYearTable();
    const cpi = await readJson<SeriesFile>(join(publicData, V0_ID, 'cpi.json'));
    const json = new Map(Object.entries(cpi.values).map(([year, { v }]) => [Number(year), v]));

    expect(json).toStrictEqual(table);
  });

  it('matches the legacy year bounds and statuses', async () => {
    const table = await phpYearTable();
    const cpi = await readJson<SeriesFile>(join(publicData, V0_ID, 'cpi.json'));

    expect(cpi.first_year).toBe(Math.min(...table.keys()));
    expect(cpi.max_year).toBe(Math.max(...table.keys()) - 1);
    expect(cpi.last_final_year).toBe(2025);
    expect(cpi.values['2025']).toStrictEqual({ v: 2.6 });
    expect(cpi.values['2026']).toStrictEqual({
      v: 2.2,
      status: 'forecast',
      source: 'ČNB',
      issued: '2024-11',
    });

    for (let year = 2027; year <= 2034; year += 1) {
      expect(cpi.values[String(year)]).toStrictEqual({
        v: 2,
        status: 'assumption',
        source: 'cíl ČNB',
      });
    }
  });

  it('is the first version in the manifest and is consistent', async () => {
    const manifest = await readJson<Manifest>(join(publicData, 'manifest.json'));
    const version = await readJson<VersionMeta>(join(publicData, V0_ID, 'version.json'));

    expect(manifest.versions[0]).toStrictEqual({
      id: V0_ID,
      published: V0_ID,
      series: ['cpi'],
      note: 'První verze (V0): převzato z původní tabulky.',
    });
    expect(version.id).toBe(V0_ID);
    expect(Object.keys(version.series)).toStrictEqual(['cpi']);
  });

  it('validates against the schemas', () => {
    expect(validateDataRoot(publicData)).toStrictEqual([]);
    expect(validateDataRoot(fixtureData)).toStrictEqual([]);
  });

  it('has a fixture byte-identical to the published version', async () => {
    const files = [join(V0_ID, 'version.json'), join(V0_ID, 'cpi.json')];

    const pairs = await Promise.all(
      files.map(async (file) => ({
        fixture: await readFile(join(fixtureData, file)),
        published: await readFile(join(publicData, file)),
      })),
    );

    for (const { fixture, published } of pairs) {
      expect(fixture).toStrictEqual(published);
    }

    const fixtureFiles = await readdir(join(fixtureData, V0_ID));
    const publishedFiles = await readdir(join(publicData, V0_ID));

    expect(fixtureFiles.toSorted()).toStrictEqual(publishedFiles.toSorted());

    // The fixture adds a made-up later version after V0 (tests of UC-03 A1).
    const fixture = await readJson<Manifest>(join(fixtureData, 'manifest.json'));
    const published = await readJson<Manifest>(join(publicData, 'manifest.json'));

    expect(fixture.versions[0]).toStrictEqual(published.versions[0]);
  });
});
