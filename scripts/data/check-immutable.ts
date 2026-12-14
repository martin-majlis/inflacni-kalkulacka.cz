// Fails when a data version already published on the base branch differs in the working tree
// (docs/architecture.md 6.1 and 6.5). Run: npm run data:immutable [-- <base ref>].
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const DATA_DIR = 'public/data';
/** Only version directories are immutable; manifest.json and schema/ may change. */
const VERSION_ID = /^\d{4}-\d{2}-\d{2}$/u;

/** Environment without GIT_* variables, which (inside hooks) would redirect git elsewhere. */
function gitEnv(): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  );
}

/** Runs git in `repo` and returns the NUL separated fields of its output. */
function git(repo: string, args: readonly string[]): string[] {
  const output = execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: gitEnv() });
  return output.split('\0').filter((field) => field !== '');
}

/** Version of a path `public/data/<id>/…`, undefined for other paths. */
function versionOf(path: string): string | undefined {
  const [id = ''] = path.slice(DATA_DIR.length + 1).split('/');
  return VERSION_ID.test(id) ? id : undefined;
}

/**
 * Changes of the working tree against `base` that touch a version existing in `base`: any
 * modified, deleted or added file. Files of new versions are allowed. Returns one message
 * per offending file; throws when git fails (for example for an unknown ref).
 */
function findImmutableViolations(repo: string, base = 'origin/main'): string[] {
  const published = new Set(
    git(repo, ['ls-tree', '-z', '--name-only', base, `${DATA_DIR}/`]).map((path) =>
      versionOf(path),
    ),
  );
  // Against the merge base, so that a branch behind `base` is not blamed for newer versions.
  const fields = git(repo, [
    'diff',
    '--merge-base',
    '--name-status',
    '--no-renames',
    '-z',
    base,
    '--',
    DATA_DIR,
  ]);
  const errors: string[] = [];
  // The output alternates status and path.
  for (let index = 0; index + 1 < fields.length; index += 2) {
    const status = fields[index] ?? '';
    const path = fields[index + 1] ?? '';
    const version = versionOf(path);
    if (version !== undefined && published.has(version)) {
      errors.push(`${path}: ${status} in published version ${version}`);
    }
  }
  return errors;
}

function main(): void {
  const base = process.argv[2] ?? 'origin/main';
  const errors = findImmutableViolations(resolve(import.meta.dirname, '..', '..'), base);
  if (errors.length > 0) {
    console.error(`Published data versions are immutable (compared with ${base}):`);
    for (const error of errors) {
      console.error(`  - ${error}`);
    }
    console.error('Publish a new version instead (docs/architecture.md 6.5).');
    process.exit(1);
  }
  console.log(`Published data versions are unchanged (compared with ${base})`);
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  main();
}

export { findImmutableViolations };
