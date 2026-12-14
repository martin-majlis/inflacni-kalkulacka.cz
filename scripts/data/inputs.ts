// Reads and checks what new-version.ts is given: the date and the input files.
import { readFileSync } from 'node:fs';
import type { Forecast } from './importers/cnb-cpi.ts';
import { importCpi, importForecast } from './importers/cnb-cpi.ts';
import { importWage } from './importers/csu-wage.ts';
import { checkCpiCoverage, checkRates, checkWageCoverage, checkWages } from './plausibility.ts';
import { isRealDate } from './validate.ts';

/** How far ahead of today the publication date may be. */
const DAYS_AHEAD = 7;

interface InputOptions {
  readonly date: string;
  readonly allowUnusual?: boolean | undefined;
}

const readText = (path: string): string => readFileSync(path, 'utf8');

/** A year that has not ended yet cannot have a final value. */
function rejectUnfinished(values: ReadonlyMap<number, number>, date: string, what: string): void {
  const last = Math.max(...values.keys());
  if (last >= Number(date.slice(0, 4))) {
    throw new Error(`${what}: the CSV has a value for ${last}, which has not ended by ${date}`);
  }
}

/** The date names a directory, so it is checked before any path is built from it. */
function checkDate(date: string, today = new Date().toISOString().slice(0, 10)): void {
  if (!isRealDate(date)) {
    throw new Error(`--date must be a real date YYYY-MM-DD, got ${JSON.stringify(date)}`);
  }
  const limit = new Date(`${today}T00:00:00Z`);
  limit.setUTCDate(limit.getUTCDate() + DAYS_AHEAD);
  if (date > limit.toISOString().slice(0, 10)) {
    throw new Error(`--date ${date} is more than ${DAYS_AHEAD} days after today (${today})`);
  }
}

function readRates(path: string, options: InputOptions): Map<number, number> {
  const rates = importCpi(readText(path));
  rejectUnfinished(rates, options.date, 'CPI');
  checkCpiCoverage(rates);
  if (options.allowUnusual !== true) {
    checkRates(rates, 'CPI');
  }
  return rates;
}

function readForecast(path: string, options: InputOptions): Forecast {
  const forecast = importForecast(readText(path));
  if (options.allowUnusual !== true) {
    checkRates(forecast.values, 'forecast');
    const { assumption } = forecast;
    if (assumption !== undefined) {
      checkRates([[Math.max(...forecast.values.keys()) + 1, assumption.v]], 'forecast');
    }
  }
  return forecast;
}

function readWages(path: string, options: InputOptions): Map<number, number> {
  const wages = importWage(readText(path));
  rejectUnfinished(wages, options.date, 'wage');
  checkWageCoverage(wages, options.date);
  if (options.allowUnusual !== true) {
    checkWages(wages);
  }
  return wages;
}

export { checkDate, readForecast, readRates, readWages };
