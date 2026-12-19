/**
 * Builds the site the E2E tests run against (docs/architecture.md 9): the production build with
 * the fixture data instead of `public/data`, at `dist-e2e/`, and once more with `--base /beta/`
 * at `dist-e2e/beta/`, so that one preview server covers both. `E2E_DATA_DIR` replaces the data.
 */
import { cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, loadEnv } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const publicDir = path.join(root, 'public');
const publicData = path.join(publicDir, 'data');
// The variable of the environment (or of an `.env` file, as Vite reads it).
const { E2E_DATA_DIR = 'tests/fixtures/data' } = loadEnv('production', root, 'E2E_');
const fixtureDir = path.resolve(root, E2E_DATA_DIR);
// The methodology page is generated from the same data.
process.env.METHODOLOGY_DATA_DIR = fixtureDir;

/**
 * @param {string} outDir - Directory of the build, relative to the repository.
 * @param {string} base - Public base path of the site.
 */
async function buildInto(outDir, base) {
  const target = path.join(root, outDir);
  // `public/` is copied below, without its data.
  await build({ root, base, build: { outDir: target, copyPublicDir: false } });
  await cp(publicDir, target, { recursive: true, filter: (source) => source !== publicData });
  await cp(fixtureDir, path.join(target, 'data'), { recursive: true });
}

await buildInto('dist-e2e', './');
await buildInto('dist-e2e/beta', '/beta/');
