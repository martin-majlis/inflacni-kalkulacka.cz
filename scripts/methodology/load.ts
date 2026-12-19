// Reads the published data for the methodology page (UC-11): the manifest, every version and the
// series of the current one. The files are validated by `npm run data:validate`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Manifest, SeriesFile, VersionMeta } from '../../src/data/types.ts';
import type { MethodologyData } from '../../src/methodology/types.ts';

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

/** @param {string} root - A data directory such as `public/data`. */
function loadMethodologyData(root: string): MethodologyData {
  const manifest = readJson(join(root, 'manifest.json')) as Manifest;
  const versions = manifest.versions.map((entry) => ({
    manifest: entry,
    meta: readJson(join(root, entry.id, 'version.json')) as VersionMeta,
  }));
  const current = versions.at(-1);
  if (current === undefined) {
    throw new Error(`No data version in ${root}`);
  }
  const series = Object.values(current.meta.series).map(
    ({ file }) => readJson(join(root, current.meta.id, file)) as SeriesFile,
  );
  return { versions, series };
}

export { loadMethodologyData };
