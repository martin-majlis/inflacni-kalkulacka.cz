/** The real Vite build of the site, inspected once for the pages of inflation (IKA-99). */
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { ALL_YEARS } from './inflation-helpers';

interface BuildReport {
  /** Years without `inflace/RRRR/index.html`. */
  readonly missingYears: readonly number[];
  /** The overview page, empty when it is missing. */
  readonly overviewHtml: string;
  readonly sitemap: string;
  /** The page of one year and whether the stylesheet it links exists. */
  readonly sampleHtml: string;
  /** Size of the stylesheet the page links; 0 when it is missing. */
  readonly stylesheetBytes: number;
}

const exists = async (path: string): Promise<boolean> => {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
};

/** Content of a file, or an empty text when it does not exist. */
async function readOr(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return '';
  }
}

async function inspect(out: string): Promise<BuildReport> {
  const found = await Promise.all(
    ALL_YEARS.map((year) => exists(join(out, 'inflace', String(year), 'index.html'))),
  );
  const sampleHtml = await readFile(join(out, 'inflace', '2023', 'index.html'), 'utf8');
  const [, css = ''] = /href="\.\.\/\.\.\/(?<css>assets\/[^"]+\.css)"/u.exec(sampleHtml) ?? [];
  const stylesheet = await readOr(join(out, css));
  return {
    missingYears: ALL_YEARS.filter((_year, index) => found[index] !== true),
    overviewHtml: await readOr(join(out, 'inflace', 'index.html')),
    sitemap: await readFile(join(out, 'sitemap.xml'), 'utf8'),
    sampleHtml,
    stylesheetBytes: stylesheet.length,
  };
}

/** Builds the site into a temporary directory, reads what the tests need and removes it. */
async function buildReport(): Promise<BuildReport> {
  const out = await mkdtemp(join(tmpdir(), 'ika99-'));
  try {
    await build({ logLevel: 'silent', build: { outDir: out } });
    return await inspect(out);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
}

export { buildReport };
