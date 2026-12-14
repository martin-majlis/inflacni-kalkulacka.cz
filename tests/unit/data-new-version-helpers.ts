// Shared by the new-version tests: a throwaway data root holding V0 and sample inputs.
import { cp, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Manifest, SeriesFile, VersionMeta } from '../../src/data/types';

const fixtures = join(import.meta.dirname, '..', 'fixtures', 'import');
const publicData = join(import.meta.dirname, '..', '..', 'public', 'data');
const V0 = '2026-12-14';
const DATE = '2026-12-20';
const TODAY = '2026-12-14';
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

export {
  DATE,
  TODAY,
  V0,
  dataRoot,
  input,
  inputs,
  isManifest,
  isVersion,
  readAs,
  series,
  snapshot,
};
