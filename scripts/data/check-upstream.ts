// Looks whether ČSÚ has data newer than the newest data version and, on request, opens a GitHub
// issue about it (docs/data-update.md). It never changes data.
// Run: npm run data:check-upstream [-- --create-issue]; the issue needs GH_TOKEN and
// GITHUB_REPOSITORY.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Manifest, SeriesFile, VersionMeta } from '../../src/data/types.ts';
import { importCpi } from './importers/cnb-cpi.ts';
import { importWage } from './importers/csu-wage.ts';

const defaultRoot = resolve(import.meta.dirname, '..', '..', 'public', 'data');
const TITLE = 'Zkontrolovat nová data ČSÚ';
const TIMEOUT_MS = 120_000;

const SOURCES = [
  {
    id: 'cpi',
    dataset: 'CEN0101H',
    url: 'https://data.csu.gov.cz/opendata/sady/CEN0101H/distribuce/csv',
    read: importCpi,
  },
  {
    id: 'wage',
    dataset: 'MZDR',
    url: 'https://data.csu.gov.cz/opendata/sady/MZDR/distribuce/csv',
    read: importWage,
  },
] as const;

type Source = (typeof SOURCES)[number];
type Http = typeof fetch;

/** An annual value of ČSÚ that the newest data version lacks or has differently. */
interface Finding {
  readonly series: Source['id'];
  readonly year: number;
  readonly upstream: number;
  /** Absent when the year is new. */
  readonly published: number | undefined;
}

interface Upstream {
  /** Day the distribution was last published, YYYY-MM-DD. */
  readonly released: string;
  readonly values: ReadonlyMap<number, number>;
}

interface Result {
  readonly findings: readonly Finding[];
  readonly log: readonly string[];
}

const readJson = (...path: readonly string[]): unknown =>
  JSON.parse(readFileSync(join(...path), 'utf8')) as unknown;

/** The series of the newest version, by id. */
function readPublished(root: string): Map<string, SeriesFile> {
  const newest = (readJson(root, 'manifest.json') as Manifest).versions.at(-1);
  if (newest === undefined) {
    throw new Error('the manifest has no version');
  }
  const { series } = readJson(root, newest.id, 'version.json') as VersionMeta;
  return new Map(
    Object.entries(series).map(([id, { file }]) => [
      id,
      readJson(root, newest.id, file) as SeriesFile,
    ]),
  );
}

async function download(http: Http, source: Source): Promise<Upstream> {
  const response = await http(source.url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${source.dataset}: HTTP ${response.status}`);
  }
  const modified = Date.parse(response.headers.get('last-modified') ?? '');
  if (Number.isNaN(modified)) {
    throw new TypeError(`${source.dataset}: the response has no Last-Modified date`);
  }
  return {
    released: new Date(modified).toISOString().slice(0, 10),
    values: source.read(await response.text()),
  };
}

/**
 * New years always count. A different value of a published year counts only when ČSÚ released
 * after the data were retrieved: an older difference was already there to be seen.
 */
function compare(id: Source['id'], published: SeriesFile, upstream: Upstream): Finding[] {
  const revisable = upstream.released > published.source.retrieved;
  return [...upstream.values].flatMap(([year, value]) => {
    const old = published.values[String(year)]?.v;
    const isNew = year > published.last_final_year;
    if (!isNew && (!revisable || old === undefined || old === value)) {
      return [];
    }
    return [{ series: id, year, upstream: value, published: isNew ? undefined : old }];
  });
}

async function checkSource(
  http: Http,
  source: Source,
  published: SeriesFile | undefined,
): Promise<Result> {
  const { dataset, id } = source;
  if (published === undefined) {
    return { findings: [], log: [`${dataset}: skipped, the data have no "${id}" series yet`] };
  }
  const upstream = await download(http, source);
  const findings = compare(id, published, upstream);
  const last = Math.max(...upstream.values.keys());
  const summary =
    `${dataset}: released ${upstream.released}, last year ${last}; data retrieved ` +
    `${published.source.retrieved}, last year ${published.last_final_year}; ` +
    `${findings.length} new or revised value(s)`;
  return { findings, log: [summary] };
}

async function checkUpstream(http: Http, root = defaultRoot): Promise<Result> {
  const published = readPublished(root);
  const results = await Promise.all(
    SOURCES.map((source) => checkSource(http, source, published.get(source.id))),
  );
  return {
    findings: results.flatMap((result) => result.findings),
    log: results.flatMap((result) => result.log),
  };
}

/** Identifies what an issue reports, so that the same news is not reported twice. */
const marker = (findings: readonly Finding[]): string =>
  `<!-- data-watch ${findings.map((f) => `${f.series}:${f.year}=${f.upstream}`).join(' ')} -->`;

function issueBody(findings: readonly Finding[]): string {
  const lines = findings.map(({ series, year, upstream, published }) => {
    const dataset = SOURCES.find(({ id }) => id === series)?.dataset ?? series;
    const was = published === undefined ? 'nový rok' : `v datech ${published}`;
    return `- ${dataset} ${year}: ${upstream} (${was})`;
  });
  return [
    'ČSÚ zveřejnil data, která poslední datová verze nemá:',
    '',
    ...lines,
    '',
    'Postup vydání nové verze je v `docs/data-update.md`. Nic se nepublikovalo automaticky.',
    '',
    marker(findings),
  ].join('\n');
}

interface GitHub {
  readonly http: Http;
  readonly token: string;
  /** owner/name */
  readonly repository: string;
}

async function api(github: GitHub, path: string, body?: object): Promise<unknown> {
  const response = await github.http(`https://api.github.com/repos/${github.repository}/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${github.token}`,
    },
    body: body === undefined ? null : JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`GitHub API: HTTP ${response.status}`);
  }
  return response.json();
}

interface Issue {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly body: string | null;
}

/**
 * Opens the issue unless one is open already or an earlier one, even closed, reported the same
 * values. Only issues of the workflow count, so nobody else can silence it.
 */
async function reportIssue(github: GitHub, findings: readonly Finding[]): Promise<string> {
  const issues = (await api(
    github,
    'issues?state=all&creator=github-actions%5Bbot%5D&per_page=100',
  )) as readonly Issue[];
  const mark = marker(findings);
  const existing = issues.find(
    ({ title, state, body }) =>
      (state === 'open' && title === TITLE) || (body ?? '').includes(mark),
  );
  if (existing !== undefined) {
    return `no new issue: #${existing.number} (${existing.state}) covers it`;
  }
  const created = (await api(github, 'issues', {
    title: TITLE,
    body: issueBody(findings),
  })) as Issue;
  return `opened issue #${created.number}`;
}

interface RunOptions {
  readonly createIssue: boolean;
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly http: Http;
  readonly root?: string | undefined;
}

/** Returns the lines to print: what was compared and what was decided. */
async function run({ createIssue, env, http, root }: RunOptions): Promise<readonly string[]> {
  const { findings, log } = await checkUpstream(http, root);
  if (findings.length === 0) {
    return [...log, 'decision: nothing new, no issue'];
  }
  if (!createIssue) {
    return [...log, 'decision: newer data, would open this issue (dry run):', issueBody(findings)];
  }
  const { GH_TOKEN: token = '', GITHUB_REPOSITORY: repository = '' } = env;
  if (token === '' || repository === '') {
    throw new Error('--create-issue needs GH_TOKEN and GITHUB_REPOSITORY');
  }
  return [...log, `decision: ${await reportIssue({ http, token, repository }, findings)}`];
}

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { 'create-issue': { type: 'boolean' } } });
  const createIssue = values['create-issue'] === true;
  const lines = await run({ createIssue, env: process.env, http: fetch });
  console.log(lines.join('\n'));
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === import.meta.filename) {
  try {
    await main();
  } catch (error) {
    console.error(`check-upstream: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

export { run };
