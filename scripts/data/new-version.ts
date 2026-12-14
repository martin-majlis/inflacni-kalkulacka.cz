// Creates a new data version from the newest one (docs/data-update.md). Published versions are
// never touched. Run: npm run data:new-version -- --date YYYY-MM-DD [--cpi csv] [--wage csv]
// [--forecast json] [--note text] [--root dir]
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';
import type { Manifest, ManifestVersion, SeriesFile, VersionMeta } from '../../src/data/types.ts';
import { importCpi, importForecast } from './importers/cnb-cpi.ts';
import { importWage } from './importers/csu-wage.ts';
import { buildWage, describeChanges, updateCpi } from './series-update.ts';
import { validateDataRoot } from './validate.ts';

const repo = resolve(import.meta.dirname, '..', '..');
const defaultRoot = join(repo, 'public', 'data');

interface Options {
  readonly root?: string | undefined;
  readonly date: string;
  /** Paths of the input files. */
  readonly cpi?: string | undefined;
  readonly wage?: string | undefined;
  readonly forecast?: string | undefined;
  readonly note?: string | undefined;
}

/** The newest version: the one the new version is a copy of. */
interface Base {
  readonly root: string;
  readonly manifest: Manifest;
  readonly entry: ManifestVersion;
  readonly meta: VersionMeta;
}

/** Content of the files to write: series that change, plus the metadata of the version. */
interface Draft {
  readonly series: readonly SeriesFile[];
  readonly version: VersionMeta;
  readonly manifest: Manifest;
}

const readText = (path: string): string => readFileSync(path, 'utf8');
const readJson = (path: string): unknown => JSON.parse(readText(path)) as unknown;

function readBase(root: string, date: string): Base {
  const manifest = readJson(join(root, 'manifest.json')) as Manifest;
  const entry = manifest.versions.at(-1);
  if (entry === undefined) {
    throw new Error('the manifest has no version to start from');
  }
  if (manifest.versions.some(({ id }) => id === date) || existsSync(join(root, date))) {
    throw new Error(`version ${date} already exists; published versions are never overwritten`);
  }
  // A date that is not a real YYYY-MM-DD is rejected by the validator later.
  if (date < entry.id) {
    throw new Error(`--date ${date} must be later than the newest version ${entry.id}`);
  }
  return {
    root,
    manifest,
    entry,
    meta: readJson(join(root, entry.id, 'version.json')) as VersionMeta,
  };
}

function previousSeries(base: Base, id: string): SeriesFile | undefined {
  const file = base.meta.series[id]?.file;
  return file === undefined
    ? undefined
    : (readJson(join(base.root, base.entry.id, file)) as SeriesFile);
}

/** A year that has not ended yet cannot have a final value. */
function rejectUnfinished(values: ReadonlyMap<number, number>, date: string, what: string): void {
  const last = Math.max(...values.keys());
  if (last >= Number(date.slice(0, 4))) {
    throw new Error(`${what}: the CSV has a value for ${last}, which has not ended by ${date}`);
  }
}

function newSeries(base: Base, options: Options): SeriesFile[] {
  const { date } = options;
  const series: SeriesFile[] = [];
  if (options.cpi !== undefined || options.forecast !== undefined) {
    const previous = previousSeries(base, 'cpi');
    if (previous === undefined) {
      throw new Error(`version ${base.entry.id} has no cpi series`);
    }
    const rates = options.cpi === undefined ? undefined : importCpi(readText(options.cpi));
    if (rates !== undefined) {
      rejectUnfinished(rates, date, 'CPI');
    }
    const forecast =
      options.forecast === undefined ? undefined : importForecast(readText(options.forecast));
    series.push(updateCpi({ previous, previousId: base.entry.id, rates, forecast, date }));
  }
  if (options.wage !== undefined) {
    const wages = importWage(readText(options.wage));
    rejectUnfinished(wages, date, 'wage');
    series.push(buildWage(wages, previousSeries(base, 'wage'), date));
  }
  return series;
}

function draftVersion(base: Base, options: Options): Draft {
  const series = newSeries(base, options);
  const changed = series.map((next) => ({
    next,
    lines: describeChanges(next, previousSeries(base, next.id)),
  }));
  const lines = changed.flatMap((item) => item.lines);
  if (lines.length === 0) {
    throw new Error(`the inputs change no value of version ${base.entry.id}; nothing to publish`);
  }
  const files = { ...base.meta.series };
  for (const { id } of series) {
    files[id] ??= { file: `${id}.json` };
  }
  const note = options.note ?? '';
  const { date } = options;
  return {
    // A series without a changed value is copied byte for byte, not rewritten.
    series: changed.filter((item) => item.lines.length > 0).map((item) => item.next),
    version: {
      schema: 1,
      id: date,
      published: date,
      updated: date,
      changelog: [...(note === '' ? [] : [note]), ...lines],
      series: files,
    },
    manifest: {
      schema: 1,
      versions: [
        ...base.manifest.versions,
        { id: date, published: date, series: Object.keys(files), note },
      ],
    },
  };
}

/** Formats like the rest of the repository, so that the Prettier check passes. */
async function writeJson(path: string, json: string): Promise<void> {
  const config = await resolveConfig(join(defaultRoot, 'manifest.json'));
  writeFileSync(path, await format(json, { ...config, parser: 'json' }));
}

/** Writes the new version and the manifest into `root`, which already holds the base version. */
async function writeDraft(root: string, base: Base, draft: Draft): Promise<void> {
  const dir = join(root, draft.version.id);
  // Fails when the directory exists.
  mkdirSync(dir);
  const files = Object.entries(draft.version.series).map(async ([id, { file }]) => {
    const next = draft.series.find((series) => series.id === id);
    if (next === undefined) {
      cpSync(join(base.root, base.entry.id, file), join(dir, file));
    } else {
      await writeJson(join(dir, file), JSON.stringify(next));
    }
  });
  await Promise.all(files);
  await writeJson(join(dir, 'version.json'), JSON.stringify(draft.version));
  // Indented input keeps every manifest entry expanded.
  await writeJson(join(root, 'manifest.json'), JSON.stringify(draft.manifest, null, 2));
}

/**
 * Creates version `options.date` in the data root. The result is assembled and validated in a
 * temporary copy first, so that a failure leaves the data root as it was.
 * Returns the changelog of the new version.
 */
async function createVersion(options: Options): Promise<readonly string[]> {
  if ([options.cpi, options.wage, options.forecast].every((input) => input === undefined)) {
    throw new Error('give at least one of --cpi, --wage, --forecast');
  }
  const root = resolve(options.root ?? defaultRoot);
  const base = readBase(root, options.date);
  const draft = draftVersion(base, options);
  const staging = mkdtempSync(join(tmpdir(), 'ika-version-'));
  try {
    cpSync(root, staging, { recursive: true });
    await writeDraft(staging, base, draft);
    const errors = validateDataRoot(staging);
    if (errors.length > 0) {
      throw new Error(`the new version is not valid:\n  - ${errors.join('\n  - ')}`);
    }
    await writeDraft(root, base, draft);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  return draft.version.changelog;
}

async function main(): Promise<void> {
  const string = { type: 'string' } as const;
  const { values } = parseArgs({
    options: {
      date: string,
      cpi: string,
      wage: string,
      forecast: string,
      note: string,
      root: string,
    },
  });
  const { date } = values;
  if (date === undefined) {
    throw new Error('--date YYYY-MM-DD is required');
  }
  const changelog = await createVersion({ ...values, date });
  console.log(`Created data version ${date}. Changelog (review it in version.json):`);
  for (const line of changelog) {
    console.log(`  - ${line}`);
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  try {
    await main();
  } catch (error) {
    console.error(`new-version: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

export { createVersion };
