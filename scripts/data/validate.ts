// Validates public/data: JSON Schema (ajv) + cross-file rules from docs/architecture.md 6.
// Run: npm run data:validate [-- <data root>]. Node runs the TypeScript directly (type stripping).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Ajv } from 'ajv';
import type { ValidateFunction } from 'ajv/dist/types/index.js';
import type { Manifest, ManifestVersion, SeriesFile, VersionMeta } from '../../src/data/types.ts';

const here = import.meta.dirname;
const defaultRoot = resolve(here, '..', '..', 'public', 'data');
const ID_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;

interface Validators {
  readonly manifest: ValidateFunction<Manifest>;
  readonly version: ValidateFunction<VersionMeta>;
  readonly series: ValidateFunction<SeriesFile>;
}

type Parsed<T> =
  { readonly data: T; readonly errors: readonly [] } | { readonly errors: readonly string[] };

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8')) as unknown;
}

/** True for an existing calendar date written exactly as YYYY-MM-DD. */
function isRealDate(id: string): boolean {
  if (!ID_PATTERN.test(id)) {
    return false;
  }
  const date = new Date(`${id}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(id);
}

/** Reads a JSON file and checks it against a schema; syntax and schema problems become messages. */
function parseFile<T>(path: string, label: string, validate: ValidateFunction<T>): Parsed<T> {
  let json: unknown = null;
  try {
    json = readJson(path);
  } catch (error) {
    return {
      errors: [
        `${label}: not valid JSON (${error instanceof Error ? error.message : String(error)})`,
      ],
    };
  }
  if (validate(json)) {
    return { data: json, errors: [] };
  }
  return {
    errors: (validate.errors ?? [])
      .filter((error) => error.keyword !== 'if')
      .map((error) => {
        const { allowedValues } = error.params as { allowedValues?: readonly unknown[] };
        const extra = allowedValues ? ` (allowed values: ${allowedValues.join(', ')})` : '';
        return `${label}: ${error.instancePath || '/'} ${error.message ?? 'invalid'}${extra}`;
      }),
  };
}

/** Cross-checks of one series file that already passed the JSON Schema. */
function seriesRules(series: Readonly<SeriesFile>, label: string): string[] {
  const errors: string[] = [];
  const { first_year: first, last_final_year: lastFinal, max_year: max } = series;
  if (!(first <= lastFinal && lastFinal <= max)) {
    errors.push(
      `${label}: first_year <= last_final_year <= max_year violated (${first}, ${lastFinal}, ${max})`,
    );
    return errors;
  }
  if (series.kind === 'level' && max !== lastFinal) {
    errors.push(
      `${label}: kind level must have max_year = last_final_year (${max} != ${lastFinal})`,
    );
  }
  for (let year = first; year <= max; year += 1) {
    const value = series.values[String(year)];
    const status = value?.status ?? 'final';
    if (value === undefined) {
      errors.push(`${label}: values is missing year ${year} (expected ${first}..${max})`);
    } else if (year <= lastFinal && status !== 'final') {
      errors.push(
        `${label}: year ${year} is <= last_final_year and must have status final, got ${status}`,
      );
    } else if (year > lastFinal && status === 'final') {
      errors.push(`${label}: year ${year} is > last_final_year and must be forecast or assumption`);
    }
  }
  for (const key of Object.keys(series.values)) {
    if (Number(key) < first) {
      errors.push(`${label}: year ${key} is before first_year ${first}`);
    }
  }
  return errors;
}

function validateSeriesFile(
  where: { readonly dir: string; readonly entryId: string; readonly file: string },
  seriesId: string,
  validators: Readonly<Validators>,
): string[] {
  const label = `${where.entryId}/${where.file}`;
  const path = join(where.dir, where.file);
  if (!existsSync(path)) {
    return [`${label}: file is missing`];
  }
  const parsed = parseFile(path, label, validators.series);
  if (!('data' in parsed)) {
    return [...parsed.errors];
  }
  const errors = seriesRules(parsed.data, label);
  if (parsed.data.id !== seriesId) {
    errors.unshift(`${label}: id ${parsed.data.id} does not match key ${seriesId} in version.json`);
  }
  return errors;
}

function validateVersion(
  root: string,
  entry: Readonly<ManifestVersion>,
  validators: Readonly<Validators>,
): string[] {
  const dir = join(root, entry.id);
  const label = `${entry.id}/version.json`;
  const versionPath = join(dir, 'version.json');
  if (!existsSync(versionPath)) {
    return [`${label}: file is missing`];
  }
  const parsed = parseFile(versionPath, label, validators.version);
  if (!('data' in parsed)) {
    return [...parsed.errors];
  }
  const version = parsed.data;
  const errors: string[] = [];
  if (version.id !== entry.id) {
    errors.push(`${label}: id ${version.id} does not match directory/manifest id ${entry.id}`);
  }
  const versionSeries = Object.keys(version.series);
  if (versionSeries.toSorted().join(',') !== entry.series.toSorted().join(',')) {
    errors.push(
      `${entry.id}: manifest lists series [${entry.series.join(', ')}] but version.json has [${versionSeries.join(', ')}]`,
    );
  }
  for (const [seriesId, { file }] of Object.entries(version.series)) {
    errors.push(...validateSeriesFile({ dir, entryId: entry.id, file }, seriesId, validators));
  }
  return errors;
}

/** Id checks of the manifest: real dates, unique, ascending. */
function manifestRules(versions: readonly Readonly<ManifestVersion>[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  let previous = '';
  for (const { id } of versions) {
    if (!isRealDate(id)) {
      errors.push(`manifest.json: version id ${id} is not a real date`);
    }
    if (seen.has(id)) {
      errors.push(`manifest.json: duplicate version id ${id}`);
    } else if (id < previous) {
      errors.push(
        `manifest.json: versions must be sorted ascending by id (${id} after ${previous})`,
      );
    }
    seen.add(id);
    previous = id > previous ? id : previous;
  }
  return errors;
}

function compileValidators(schemaDir: string): Validators {
  const ajv = new Ajv({ allErrors: true, strict: true });
  const load = (name: string): object => readJson(join(schemaDir, name)) as object;
  return {
    manifest: ajv.compile<Manifest>(load('manifest.schema.json')),
    version: ajv.compile<VersionMeta>(load('version.schema.json')),
    series: ajv.compile<SeriesFile>(load('series.schema.json')),
  };
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  const root = process.argv[2] === undefined ? defaultRoot : resolve(process.argv[2]);
  const errors = validateDataRoot(root);
  if (errors.length > 0) {
    console.error(`Data validation failed (${errors.length} error(s)):`);
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }
  console.log(`Data validation OK (${root})`);
}

/**
 * Validates a data root (manifest.json + one directory per version).
 * Takes the data root directory and the directory with the *.schema.json files.
 * Returns error messages; empty when the data is valid.
 */
function validateDataRoot(root: string, schemaDir = join(defaultRoot, 'schema')): string[] {
  const validators = compileValidators(schemaDir);
  const manifestPath = join(root, 'manifest.json');
  if (!existsSync(manifestPath)) {
    return ['manifest.json: file is missing'];
  }
  const parsed = parseFile(manifestPath, 'manifest.json', validators.manifest);
  if (!('data' in parsed)) {
    return [...parsed.errors];
  }
  const { versions } = parsed.data;
  const errors = manifestRules(versions);
  const listed = new Set(versions.map((entry) => entry.id));
  for (const entry of versions.filter(
    (item, index) => versions.findIndex((other) => other.id === item.id) === index,
  )) {
    errors.push(...validateVersion(root, entry, validators));
  }
  for (const dirent of readdirSync(root, { withFileTypes: true })) {
    if (dirent.isDirectory() && dirent.name !== 'schema' && !listed.has(dirent.name)) {
      errors.push(`${dirent.name}: directory is not listed in manifest.json`);
    }
  }
  return errors;
}

export { isRealDate, validateDataRoot };
