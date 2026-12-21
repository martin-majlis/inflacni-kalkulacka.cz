/** Shared parts of the tests of the pages of inflation (IKA-99): the data of the build and its pages. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HtmlValidate } from 'html-validate/node';
import { loadMethodologyData } from '../../scripts/methodology/load';
import { convertSingle } from '../../src/calc/convert';
import { buildSeries } from '../../src/calc/series';
import { renderInflationPages } from '../../src/inflation';
import { inflationModel } from '../../src/inflation/model';
import { DATA } from './examples-helpers';

const ORIGIN = 'https://inflacni-kalkulacka.cz';
const root = join(import.meta.dirname, '..', '..');
const data = loadMethodologyData(DATA);
const model = inflationModel(data);
const { file } = model;
const series = buildSeries(file);
const OPTIONS = { origin: ORIGIN, isBeta: false, stylesheets: ['assets/x.css'] };
const pages = renderInflationPages(data, OPTIONS);
const betaPages = renderInflationPages(data, { ...OPTIONS, isBeta: true });
const ALL_YEARS = model.years.map((info) => info.year);
/** First, an early open-data one, a middle one, the last final one, the first forecast, the last year. */
const SAMPLE = [
  file.first_year,
  1997,
  2023,
  file.last_final_year,
  file.last_final_year + 1,
  file.max_year,
];

/** Parsed JSON of a configuration file or of our own generated page. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- test helper
const parseJson = (text: string): object => JSON.parse(text) as object;
const parse = (source: string | undefined): Document =>
  new DOMParser().parseFromString(source ?? '', 'text/html');
const pageDoc = (year: number): Document => parse(pages[`inflace/${year}/index.html`]);
const overviewDoc = (): Document => parse(pages['inflace/index.html']);
const flat = (text: string | null | undefined): string => (text ?? '').replaceAll(/\s+/gu, ' ');
const textOf = (doc: Document, selector: string): string =>
  flat(doc.querySelector(selector)?.textContent);
const attrOf = (doc: Document, selector: string, name: string): string =>
  doc.querySelector(selector)?.getAttribute(name) ?? '';

/** What the calculator gives for 1 000 Kč of the year in prices of the last final year. */
const calculatorResult = (year: number): number =>
  convertSingle(series, { amount: 1000, from: year, to: file.last_final_year }).result;

/** The rate of the year as the calculator knows it (the first year carries the rate of the data). */
const calculatorRate = (year: number): number =>
  series.changePct(year) ?? file.values[String(year)]?.v ?? Number.NaN;

/** The texts of the cells of the row of a year in the overview. */
const rowCells = (doc: Document, year: number): (string | null)[] =>
  [...doc.querySelectorAll('tbody tr')[year - file.first_year]!.querySelectorAll('th, td')].map(
    (cell) => cell.textContent,
  );

/** The nodes of the JSON-LD of a page. */
function graphOf(doc: Document): readonly Record<string, unknown>[] {
  const parsed = parseJson(textOf(doc, 'script[type="application/ld+json"]'));
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the shape of our own JSON-LD
  return (parsed as { '@graph': Record<string, unknown>[] })['@graph'];
}

/** Messages of html-validate for a generated page. */
async function validationMessages(name: string): Promise<string[]> {
  const config = parseJson(await readFile(join(root, '.htmlvalidate.json'), 'utf8'));
  const report = await new HtmlValidate(config).validateString(pages[name] ?? '');
  return report.results.flatMap((result) => result.messages.map((message) => message.message));
}

export {
  ALL_YEARS,
  attrOf,
  betaPages,
  calculatorRate,
  calculatorResult,
  file,
  flat,
  graphOf,
  model,
  ORIGIN,
  overviewDoc,
  pageDoc,
  pages,
  parse,
  rowCells,
  SAMPLE,
  textOf,
  validationMessages,
};
