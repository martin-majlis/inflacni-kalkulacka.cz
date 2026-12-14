import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findImmutableViolations } from '../../scripts/data/check-immutable.ts';

/** Without GIT_* variables: inside a git hook they would point at the real repository. */
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
);
const settings = [
  'user.name=test',
  'user.email=test@example.invalid',
  'commit.gpgsign=false',
  'core.hooksPath=/dev/null',
].flatMap((setting) => ['-c', setting]);

async function git(repo: string, ...args: readonly string[]): Promise<void> {
  const child = spawn('git', ['-C', repo, ...settings, ...args], { env, stdio: 'ignore' });
  await once(child, 'close');
  if (child.exitCode !== 0) {
    throw new Error(`git ${args.join(' ')} failed with ${String(child.exitCode)}`);
  }
}

async function write(repo: string, path: string, content: string): Promise<void> {
  const file = join(repo, 'public', 'data', path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, content);
}

async function commit(repo: string): Promise<void> {
  await git(repo, 'add', '-A');
  await git(repo, 'commit', '-m', 'change');
}

/** Runs `test` in a temporary repository: `main` with one version, checked out as `feature`. */
async function inRepo(body: (repo: string) => Promise<void>): Promise<void> {
  const repo = await mkdtemp(join(tmpdir(), 'immutable-'));
  try {
    await git(repo, 'init', '--initial-branch=main');
    await write(repo, 'manifest.json', '{"versions":["2026-01-01"]}');
    await write(repo, 'schema/series.schema.json', '{}');
    await write(repo, '2026-01-01/cpi.json', '{"v":1}');
    await commit(repo);
    await git(repo, 'switch', '--create', 'feature');
    await body(repo);
  } finally {
    await rm(repo, { recursive: true, force: true });
  }
}

describe('findImmutableViolations', () => {
  it('allows a new version and changes of the manifest and schemas', async () => {
    await inRepo(async (repo) => {
      await write(repo, '2026-02-01/cpi.json', '{"v":2}');
      await write(repo, 'manifest.json', '{"versions":["2026-01-01","2026-02-01"]}');
      await write(repo, 'schema/series.schema.json', '{"type":"object"}');
      await commit(repo);

      expect(findImmutableViolations(repo, 'main')).toStrictEqual([]);
    });
  });

  it('rejects a changed byte, also when not committed', async () => {
    await inRepo(async (repo) => {
      await write(repo, '2026-01-01/cpi.json', '{"v":1}\n');

      expect(findImmutableViolations(repo, 'main')).toStrictEqual([
        'public/data/2026-01-01/cpi.json: M in published version 2026-01-01',
      ]);
    });
  });

  it('rejects a file added to a published version', async () => {
    await inRepo(async (repo) => {
      await write(repo, '2026-01-01/wage.json', '{}');
      await commit(repo);

      expect(findImmutableViolations(repo, 'main')).toStrictEqual([
        'public/data/2026-01-01/wage.json: A in published version 2026-01-01',
      ]);
    });
  });

  it('rejects a removed and a renamed file', async () => {
    await inRepo(async (repo) => {
      const dir = 'public/data/2026-01-01';
      await git(repo, 'mv', `${dir}/cpi.json`, `${dir}/inflation.json`);
      await commit(repo);

      expect(findImmutableViolations(repo, 'main')).toStrictEqual([
        `${dir}/cpi.json: D in published version 2026-01-01`,
        `${dir}/inflation.json: A in published version 2026-01-01`,
      ]);
    });
  });

  it('ignores versions published on the base after the branch started', async () => {
    await inRepo(async (repo) => {
      await git(repo, 'switch', 'main');
      await write(repo, '2026-03-01/cpi.json', '{"v":3}');
      await commit(repo);
      await git(repo, 'switch', 'feature');

      expect(findImmutableViolations(repo, 'main')).toStrictEqual([]);
    });
  });

  it('throws for an unknown base ref', async () => {
    await inRepo(async (repo) => {
      await Promise.resolve();

      expect(() => findImmutableViolations(repo, 'origin/nowhere')).toThrow('Command failed');
    });
  });
});
