// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { run } from '../../scripts/data/check-upstream.ts';
import { createVersion } from '../../scripts/data/new-version.ts';
import { DATE, TODAY, dataRoot, inputs } from './data-new-version-helpers';

const fixtures = join(import.meta.dirname, '..', 'fixtures', 'import');
const env = { GH_TOKEN: 'token', GITHUB_REPOSITORY: 'owner/repo' };

interface Fake {
  /** Last-Modified of the ČSÚ files. */
  readonly released?: string;
  /** Issues the repository already has. */
  readonly issues?: readonly object[];
  readonly status?: number;
}

/** Serves the sample CSV files and a GitHub issue list, and records what is posted. */
async function fakeHttp({ released = '2026-12-10', issues = [], status = 200 }: Fake = {}) {
  const [cpi, wage] = await Promise.all(
    ['cen0101h.csv', 'mzdr.csv'].map((file) => readFile(join(fixtures, file), 'utf8')),
  );
  const posted: unknown[] = [];
  const http = vi.fn<typeof fetch>((url, init) => {
    const address = url instanceof Request ? url.url : url.toString();
    if (address.startsWith('https://data.csu.gov.cz/')) {
      const headers = { 'last-modified': new Date(`${released}T05:00:00Z`).toUTCString() };
      const csv = address.includes('CEN0101H') ? cpi : wage;
      return Promise.resolve(new Response(csv, { status, headers }));
    }
    if (init?.method === 'POST') {
      const sent: unknown = JSON.parse(typeof init.body === 'string' ? init.body : '');
      posted.push(sent);
      return Promise.resolve(Response.json({ number: 12 }));
    }
    return Promise.resolve(Response.json(issues));
  });
  return { http, posted };
}

/** A version made from the same sample files, so that there is nothing new. */
async function currentRoot(): Promise<string> {
  const root = await dataRoot();
  const { cpi, wage } = inputs;
  await createVersion({ root, date: DATE, today: TODAY, cpi, wage });
  return root;
}

const check = async (root: string, fake: Fake = {}, createIssue = true) => {
  const { http, posted } = await fakeHttp(fake);
  const output = await run({ createIssue, env, http, root });
  return { output: output.join('\n'), posted, http };
};

// V0 has CPI only, with 2024 and 2025 differing from ČSÚ.
describe('check for new ČSÚ data', () => {
  it('reports nothing when the data match, even after a later release', async () => {
    const { output, posted, http } = await check(await currentRoot(), { released: '2027-01-10' });

    expect(output).toContain('decision: nothing new, no issue');
    expect([posted, http.mock.calls.length]).toStrictEqual([[], 2]);
  });

  it('ignores old differences until ČSÚ releases again, and skips a missing series', async () => {
    const { output, posted } = await check(await dataRoot());

    expect(output).toContain('MZDR: skipped');
    expect(output).toContain('decision: nothing new');
    expect(posted).toStrictEqual([]);
  });

  it('opens one issue listing the revised values', async () => {
    const { output, posted } = await check(await dataRoot(), { released: '2027-01-10' });

    expect(output).toContain('decision: opened issue #12');
    expect(posted).toHaveLength(1);
    expect(posted[0]).toHaveProperty('title', 'Zkontrolovat nová data ČSÚ');
    expect(posted[0]).toHaveProperty(
      'body',
      expect.stringContaining('- CEN0101H 2025: 2.5 (v datech 2.6)'),
    );
    expect(posted[0]).toHaveProperty(
      'body',
      expect.stringContaining('<!-- data-watch cpi:2024=2.4 cpi:2025=2.5 -->'),
    );
  });

  it.each([
    { number: 3, state: 'open', title: 'Zkontrolovat nová data ČSÚ', body: null },
    {
      number: 3,
      state: 'closed',
      title: 'x',
      body: 'a <!-- data-watch cpi:2024=2.4 cpi:2025=2.5 --> b',
    },
  ])('does not duplicate the $state issue', async (issue) => {
    const { output, posted } = await check(await dataRoot(), {
      released: '2027-01-10',
      issues: [issue],
    });

    expect(output).toContain(`no new issue: #3 (${issue.state})`);
    expect(posted).toStrictEqual([]);
  });

  it('only prints the decision in a dry run', async () => {
    const { output, posted, http } = await check(
      await dataRoot(),
      { released: '2027-01-10' },
      false,
    );

    expect(output).toContain('would open this issue (dry run)');
    expect([posted, http.mock.calls.length]).toStrictEqual([[], 1]);
  });

  it('fails when ČSÚ does not answer', async () => {
    const root = await dataRoot();

    await expect(check(root, { status: 503 })).rejects.toThrow('CEN0101H: HTTP 503');
  });
});
