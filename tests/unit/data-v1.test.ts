// @vitest-environment jsdom
/** Data version V1 (IKA-32): published values, metadata and the app on both published versions. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createDataLoader } from '../../src/data/loader';
import type { Manifest, SeriesFile, VersionMeta } from '../../src/data/types';
import { find, openPage } from '../fixtures/page';
import { V0_ID } from '../fixtures/v0';

const V1_ID = '2026-12-15';
const publicData = join(import.meta.dirname, '..', '..', 'public', 'data');

/** The files are validated by `npm run data:validate`, so the typed cast is safe. */
async function read<T>(path: string): Promise<T> {
  const parsed: unknown = JSON.parse(await readFile(join(publicData, path), 'utf8'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return parsed as T;
}

const published = await read<Manifest>('manifest.json');

/** The published data up to V1, so that V1 stays the current version here. */
const loader = createDataLoader(async (url) => {
  const path = new URL(url).pathname.split('/data/')[1] ?? '';
  const body =
    path === 'manifest.json'
      ? JSON.stringify({ ...published, versions: published.versions.slice(0, 2) })
      : await readFile(join(publicData, path), 'utf8');
  return new Response(body);
});

const cpi = await read<SeriesFile>(`${V1_ID}/cpi.json`);
const wage = await read<SeriesFile>(`${V1_ID}/wage.json`);
const oldCpi = await read<SeriesFile>(`${V0_ID}/cpi.json`);

const forecast = (v: number) => ({ v, status: 'forecast', source: 'ČNB', issued: '2026-11' });

/** Text with the non-breaking spaces of the page as ordinary ones. */
const plain = (selector: string): string => find(selector).textContent.replaceAll(/\s/gu, ' ');

describe('data version V1', () => {
  it('follows V0 in the manifest and has both series', () => {
    expect(published.versions.slice(0, 2).map(({ id }) => id)).toStrictEqual([V0_ID, V1_ID]);
    expect(published.versions[1]?.series).toStrictEqual(['cpi', 'wage']);
  });

  it('differs from V0 in the CPI of 2024–2028 only', () => {
    const changed = Object.entries(cpi.values)
      .filter(([year, value]) => JSON.stringify(value) !== JSON.stringify(oldCpi.values[year]))
      .map(([year]) => year);

    expect(changed).toStrictEqual(['2024', '2025', '2026', '2027', '2028']);
    expect(cpi.values).toMatchObject({
      '2024': { v: 2.4 },
      '2025': { v: 2.5 },
      '2026': forecast(2.1),
      '2027': forecast(3.2),
      '2028': forecast(2.3),
    });
    expect([cpi.last_final_year, cpi.max_year]).toStrictEqual([2025, 2033]);
  });

  it('has wages of 2000–2025 without any forecast', () => {
    expect([wage.first_year, wage.last_final_year, wage.max_year]).toStrictEqual([
      2000, 2025, 2025,
    ]);
    expect(Object.keys(wage.values)).toHaveLength(26);
    expect(Object.values(wage.values).filter((value) => 'status' in value)).toStrictEqual([]);
    expect(wage.values).toMatchObject({ '2000': { v: 13_219 }, '2025': { v: 48_670 } });
  });

  it('names source, retrieval date and licence of both series (AC-07.9)', () => {
    for (const [file, dataset] of [
      [cpi, 'CEN0101H'],
      [wage, 'MZDR'],
    ] as const) {
      expect(file.source).toMatchObject({ institution: 'ČSÚ', dataset, retrieved: V1_ID });
      expect(file.source.license).toContain('CC BY 4.0');
    }
  });

  it('describes the differences from V0 in the changelog', async () => {
    const { changelog } = await read<VersionMeta>(`${V1_ID}/version.json`);
    const text = changelog.join('\n');

    expect(text).toContain('2024: 2,5 → 2,4; 2025: 2,6 → 2,5');
    expect(text).toContain('Zdroj: ČNB');
  });
});

describe('the app on V0 and V1', () => {
  it.each([
    [`?mode=single&value=1000&year=2000&target=2025&data=${V0_ID}`, '2 145 Kč'],
    ['?mode=single&value=1000&year=2000&target=2025', '2 141 Kč'],
    ['?mode=single&series=wage&value=1000&year=2000&target=2025', '3 682 Kč'],
  ])('computes %s', async (search, expected) => {
    await openPage(search, loader);

    expect(plain('.result__value')).toBe(expected);
  });

  it('dates the wage data in the footer (AC-07.9)', async () => {
    await openPage('?mode=single&series=wage&value=1000&year=2000&target=2025', loader);

    const footer = plain('#site-footer');

    expect(footer).toContain('MZDR');
    expect(footer).toContain('15. 12. 2026');
  });
});
