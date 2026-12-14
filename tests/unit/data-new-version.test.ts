import { cp, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createVersion } from '../../scripts/data/new-version.ts';
import { validateDataRoot } from '../../scripts/data/validate.ts';
import type { Manifest, SeriesFile, VersionMeta } from '../../src/data/types';

const fixtures = join(import.meta.dirname, '..', 'fixtures', 'import');
const publicData = join(import.meta.dirname, '..', '..', 'public', 'data');
const V0 = '2026-12-14';
const DATE = '2026-12-20';
const inputs = {
  cpi: join(fixtures, 'cen0101h.csv'),
  wage: join(fixtures, 'mzdr.csv'),
  forecast: join(fixtures, 'cnb.json'),
};

const temporary = (prefix: string): Promise<string> => mkdtemp(join(tmpdir(), prefix));

const read = async (...path: readonly string[]): Promise<unknown> =>
  JSON.parse(await readFile(join(...path), 'utf8')) as unknown;

const isObject = (value: unknown): boolean => typeof value === 'object' && value !== null;
const isSeries = (value: unknown): value is SeriesFile => isObject(value);
const isManifest = (value: unknown): value is Manifest => isObject(value);
const isVersion = (value: unknown): value is VersionMeta => isObject(value);

/** Reads a JSON file that must be of the guarded type. */
async function readAs<T>(
  guard: (value: unknown) => value is T,
  ...path: readonly string[]
): Promise<T> {
  const value = await read(...path);
  if (!guard(value)) {
    throw new TypeError(`${path.join('/')} is not an object`);
  }
  return value;
}

const series = (root: string, version: string, id: string): Promise<SeriesFile> =>
  readAs(isSeries, root, version, `${id}.json`);

/** A data root holding only V0, whatever public/data holds later. */
async function dataRoot(): Promise<string> {
  const root = await temporary('ika-new-');
  await cp(join(publicData, V0), join(root, V0), { recursive: true });
  const manifest = await readAs(isManifest, publicData, 'manifest.json');
  const versions = manifest.versions.filter(({ id }) => id === V0);
  await writeFile(join(root, 'manifest.json'), JSON.stringify({ schema: 1, versions }));
  return root;
}

/** Writes `content` to a file in a new temporary directory and returns its path. */
async function input(content: string): Promise<string> {
  const path = join(await temporary('ika-input-'), 'input');
  await writeFile(path, content);
  return path;
}

/** Content of every file of a data root, to show that nothing changed. */
async function snapshot(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const paths = entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .toSorted();
  return Promise.all(paths.map(async (path) => `${path}\n${await readFile(path, 'utf8')}`));
}

describe('createVersion', () => {
  it('creates a valid version and leaves the old one untouched', async () => {
    const root = await dataRoot();
    const old = await snapshot(join(root, V0));

    await createVersion({ root, date: DATE, ...inputs });

    expect(validateDataRoot(root)).toStrictEqual([]);
    await expect(snapshot(join(root, V0))).resolves.toStrictEqual(old);
  });

  it('records the version in the manifest and writes the changelog', async () => {
    const root = await dataRoot();

    await createVersion({ root, date: DATE, note: 'Aktualizace.', ...inputs });

    const { versions } = await readAs(isManifest, root, 'manifest.json');
    const { changelog } = await readAs(isVersion, root, DATE, 'version.json');

    expect(versions.at(-1)).toStrictEqual({
      id: DATE,
      published: DATE,
      series: ['cpi', 'wage'],
      note: 'Aktualizace.',
    });

    expect(changelog[0]).toBe('Aktualizace.');
    expect(changelog[1]).toContain('2024: 2,5 → 2,4; 2025: 2,6 → 2,5; 2026: 2,2 prognóza');
    expect(changelog[2]).toBe('Nová řada „Průměrná hrubá měsíční mzda“, roky 2000–2025.');
  });

  it('merges CPI from ČSÚ, the forecast and the years the CSV does not have', async () => {
    const root = await dataRoot();

    await createVersion({ root, date: DATE, ...inputs });

    const cpi = await series(root, DATE, 'cpi');

    expect([cpi.first_year, cpi.last_final_year, cpi.max_year]).toStrictEqual([1993, 2025, 2033]);
    expect([cpi.values['1993'], cpi.values['2024']]).toStrictEqual([{ v: 20.8 }, { v: 2.4 }]);
    expect([cpi.values['2027'], cpi.values['2034']]).toStrictEqual([
      { v: 3.2, status: 'forecast', source: 'ČNB', issued: '2026-11' },
      { v: 2, status: 'assumption', source: 'cíl ČNB' },
    ]);

    expect(cpi.source.retrieved).toBe(DATE);
    expect(cpi.notes.join(' ')).toContain('1993–1996');
  });

  it('takes the national annual wage in whole crowns', async () => {
    const root = await dataRoot();

    await createVersion({ root, date: DATE, wage: inputs.wage });

    const wage = await series(root, DATE, 'wage');

    expect([wage.first_year, wage.last_final_year, wage.max_year]).toStrictEqual([
      2000, 2025, 2025,
    ]);

    expect([wage.values['2000'], wage.values['2025']]).toStrictEqual([
      { v: 13_219 },
      { v: 48_670 },
    ]);
  });

  it('copies a series without new input byte for byte', async () => {
    const root = await dataRoot();

    await createVersion({ root, date: DATE, wage: inputs.wage });

    const old = await readFile(join(root, V0, 'cpi.json'), 'utf8');

    await expect(readFile(join(root, DATE, 'cpi.json'), 'utf8')).resolves.toBe(old);
  });

  it('extends max_year when the assumption says so', async () => {
    const root = await dataRoot();
    const forecast = await input(
      JSON.stringify({
        source: 'ČNB',
        issued: '2026-11',
        values: { 2026: 2.1 },
        assumption: { v: 2, source: 'cíl ČNB', max_year: 2036 },
      }),
    );

    await createVersion({ root, date: DATE, forecast });

    const cpi = await series(root, DATE, 'cpi');

    expect(cpi.max_year).toBe(2036);
    expect(cpi.values['2036']?.status).toBe('assumption');
    expect(cpi.notes[0]).toContain(V0);
  });

  it('accepts CSV with a byte order mark and CRLF, as ČSÚ serves it', async () => {
    const root = await dataRoot();
    const csv = await readFile(inputs.wage, 'utf8');
    const wage = await input(`\u{FEFF}${csv.replaceAll('\n', '\r\n')}`);

    await createVersion({ root, date: DATE, wage });

    const { values } = await series(root, DATE, 'wage');

    expect(values['2025']).toStrictEqual({ v: 48_670 });
  });
});

const cpiCsv = await readFile(inputs.cpi, 'utf8');
const without = (year: string): string =>
  cpiCsv.replaceAll(new RegExp(`^.*"${year}".*\n`, 'gmu'), '');
const lastAnnual = /^.*"6134J06".*"2025".*\n/mu.exec(cpiCsv)?.[0] ?? '';
const forecastJson = (values: Readonly<Record<string, unknown>>): string =>
  JSON.stringify({ source: 'ČNB', issued: '2026-11', values });

describe('createVersion refuses', () => {
  it.each([
    ['an existing id', { date: V0, ...inputs }, /already exists/u],
    ['an older date', { date: '2026-01-01', ...inputs }, /must be later/u],
    ['an impossible date', { date: '2027-02-30', ...inputs }, /not a real date/u],
    ['no input', { date: DATE }, /at least one/u],
  ])('%s', async (_name, options, message) => {
    const root = await dataRoot();
    const before = await snapshot(root);

    await expect(createVersion({ root, ...options })).rejects.toThrow(message);
    await expect(snapshot(root)).resolves.toStrictEqual(before);
  });

  it.each([
    {
      name: 'a year that has not ended',
      option: 'cpi',
      content: `${cpiCsv}${lastAnnual.replaceAll('2025', '2026')}`,
      message: /2026, which has not ended/u,
    },
    {
      name: 'a CSV without the columns',
      option: 'cpi',
      content: 'a,b\n1,2\n',
      message: /missing column/u,
    },
    { name: 'a broken CSV', option: 'cpi', content: 'a,"b\n', message: /malformed/u },
    {
      name: 'a short record',
      option: 'cpi',
      content: `${cpiCsv}x\n`,
      message: /fields, expected/u,
    },
    { name: 'the CPI file as wages', option: 'wage', content: cpiCsv, message: /missing column/u },
    {
      name: 'an empty value',
      option: 'cpi',
      content: cpiCsv.replaceAll('"2.4"', '""'),
      message: /no numeric value/u,
    },
    {
      name: 'a missing year',
      option: 'cpi',
      content: without('2010'),
      message: /2010 is missing/u,
    },
    { name: 'a stale CSV', option: 'cpi', content: without('2025'), message: /ends in 2024/u },
    {
      name: 'a forecast for a final year',
      option: 'forecast',
      content: forecastJson({ 2025: 2 }),
      message: /must start with/u,
    },
    {
      name: 'a forecast that is not a number',
      option: 'forecast',
      content: forecastJson({ 2026: '2' }),
      message: /a number/u,
    },
    {
      name: 'inputs that change nothing',
      option: 'forecast',
      content: forecastJson({ 2026: 2.2 }),
      message: /nothing/u,
    },
  ])('$name', async ({ option, content, message }) => {
    const root = await dataRoot();
    const before = await snapshot(root);
    const run = createVersion({ root, date: DATE, [option]: await input(content) });

    await expect(run).rejects.toThrow(message);
    await expect(snapshot(root)).resolves.toStrictEqual(before);
  });
});
