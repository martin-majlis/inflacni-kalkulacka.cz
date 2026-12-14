/**
 * The application's reading of a link on the fixture data, with the synthetic data set TEST-W
 * (version 2026-12-20: CPI as in V0, wage W(2000) = 10 000 and W(2025) = 40 000).
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createDataLoader } from '../../src/data/loader';
import { loadContext } from '../../src/ui/context';
import { parseUrl } from '../../src/url/legacy';

const TEST_W = '2026-12-20';
const ROOT = join(import.meta.dirname, '..', 'fixtures', 'data');
const WAGE_FILE = `${TEST_W}/wage.json`;
const FLATS_FILE = `${TEST_W}/flats.json`;

type Edit = (path: string, body: string) => string;

const unchanged: Edit = (_path, body) => body;

/**
 * The loader of the application reading the fixture files; `edit` changes files on the way and
 * `copies` names files that are made of others.
 */
const loaderWith = (edit: Edit = unchanged, copies: Readonly<Record<string, string>> = {}) =>
  createDataLoader(async (url) => {
    const path = new URL(url).pathname.split('/data/')[1] ?? '';
    const body = await readFile(join(ROOT, copies[path] ?? path), 'utf8');
    return new Response(edit(path, body));
  });

const editWage = (from: string, to: string) =>
  loaderWith((path, body) => (path === WAGE_FILE ? body.replace(from, to) : body));

/** Wages end a year before CPI does. */
const shortWageLoader = () => editWage('"last_final_year": 2025', '"last_final_year": 2024');

/** Wages are usable only for multiples. */
const expressWageLoader = () => editWage('"unit"', '"uses": ["express"], "unit"');

const editFlats: Edit = (path, body) => {
  if (path === 'manifest.json') {
    return body.replace('"wage"]', '"wage", "flats"]');
  }
  if (path === `${TEST_W}/version.json`) {
    return body.replace('"cpi": {', '"flats": { "file": "flats.json" }, "cpi": {');
  }
  if (path !== FLATS_FILE) {
    return body;
  }
  return body
    .replace('"id": "wage"', '"id": "flats"')
    .replace('"průměrné mzdy"', '"cen bytů"')
    .replaceAll(/"v": (?<level>\d+)/gu, (_match, level: string) =>
      level === '10000' ? '"v": 200' : '"v": 100',
    );
};

/** TEST-W with a third series, `flats`, made of the wage file: it halves from 2000 to 2025. */
const flatsLoader = () => loaderWith(editFlats, { [FLATS_FILE]: WAGE_FILE });

async function open(query: string, loader = loaderWith()) {
  const { context, series } = await loadContext(loader, query);
  return { parsed: parseUrl(query, context), series };
}

const spaced = (text: string | null | undefined): string | null =>
  text?.replaceAll(' ', ' ') ?? null;

export { TEST_W, expressWageLoader, flatsLoader, loaderWith, open, shortWageLoader, spaced };
