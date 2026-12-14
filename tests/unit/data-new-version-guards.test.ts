import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createVersion } from '../../scripts/data/new-version.ts';
import { checkWageCoverage } from '../../scripts/data/plausibility.ts';
import {
  DATE,
  TODAY,
  V0,
  dataRoot,
  input,
  inputs,
  isVersion,
  readAs,
  series,
  snapshot,
} from './data-new-version-helpers.ts';

const cpiCsv = await readFile(inputs.cpi, 'utf8');
const wageCsv = await readFile(inputs.wage, 'utf8');
const lastAnnual = /^.*"6134J06".*"2025".*\n/mu.exec(cpiCsv)?.[0] ?? '';

/** The CSV without the lines of the years matching the pattern. */
const without = (csv: string, year: string): string =>
  csv.replaceAll(new RegExp(`^.*"(?:${year})".*\n`, 'gmu'), '');
/** The sample wage CSV with another value of the 2025 aggregate. */
const wage2025 = (value: string): string => wageCsv.replaceAll('"48670.0759824248"', `"${value}"`);
/** The sample CPI CSV with another annual rate of 2025. */
const cpi2025 = (value: string): string =>
  cpiCsv.replaceAll(/(?<row>"6134J06".*"2025",)"2\.5"/gu, `$<row>"${value}"`);
const forecastJson = (values: Readonly<Record<string, unknown>>, issued = '2026-11'): string =>
  JSON.stringify({ source: 'ČNB', issued, values });

describe('createVersion refuses the request', () => {
  it.each([
    ['an existing id', { date: V0, ...inputs }, /already exists/u],
    ['an older date', { date: '2026-01-01', ...inputs }, /must be later/u],
    ['an impossible date', { date: '2026-11-31', ...inputs }, /real date YYYY-MM-DD/u],
    ['a path in the date', { date: '3/../../escaped', ...inputs }, /real date YYYY-MM-DD/u],
    ['a date far ahead', { date: '2099-01-01', ...inputs }, /days after today/u],
    ['no input', { date: DATE }, /at least one/u],
  ])('%s', async (_name, options, message) => {
    const root = await dataRoot();
    const before = await snapshot(root);

    await expect(createVersion({ root, today: TODAY, ...options })).rejects.toThrow(message);
    await expect(snapshot(root)).resolves.toStrictEqual(before);
  });

  it('writes nothing outside the data root for a path in the date', async () => {
    const root = await dataRoot();
    const date = '3/../../ika-escaped';

    await expect(createVersion({ root, today: TODAY, date, ...inputs })).rejects.toThrow(/date/u);
    await expect(access(join(root, date))).rejects.toThrow(/ENOENT/u);
  });
});

describe('createVersion refuses the input', () => {
  it.each(
    Object.entries({
      'a year that has not ended': [
        'cpi',
        `${cpiCsv}${lastAnnual.replaceAll('2025', '2026')}`,
        /2026, which has not ended/u,
      ],
      'a CSV without the columns': ['cpi', 'a,b\n1,2\n', /missing column/u],
      'a broken CSV': ['cpi', 'a,"b\n', /malformed/u],
      'a short record': ['cpi', `${cpiCsv}x\n`, /fields, expected/u],
      'the CPI file as wages': ['wage', cpiCsv, /missing column/u],
      'an empty value': ['cpi', cpiCsv.replaceAll('"2.4"', '""'), /no decimal value/u],
      'a hexadecimal value': ['wage', wage2025('0x10'), /no decimal value/u],
      'a missing year': ['cpi', without(cpiCsv, '2010'), /2010 is missing/u],
      'a stale CSV': ['cpi', without(cpiCsv, '2025'), /ends in 2024/u],
      'a CPI CSV without the early years': [
        'cpi',
        without(cpiCsv, String.raw`199\d|200\d`),
        /starts in 2010, not 1997/u,
      ],
      'a wage CSV cut after 2015': [
        'wage',
        without(wageCsv, String.raw`201[6-9]|202\d`),
        /covers 2000–2015/u,
      ],
      'a wage CSV cut after 2024': ['wage', without(wageCsv, '2025'), /at least 2025/u],
      'a wage CSV without 2000': ['wage', without(wageCsv, '2000'), /covers 2001–2025/u],
      'a wage with a lost digit group': ['wage', wage2025('48.67'), /value of 2025 is 49/u],
      'a zero wage': ['wage', wage2025('0'), /value of 2025 is 0/u],
      'a negative wage': ['wage', wage2025('-48670'), /value of 2025 is -48670/u],
      'a jump in wages': ['wage', wage2025('70000'), /change in 2025/u],
      'an implausible rate': ['cpi', cpi2025('102.5'), /rate of 2025 is 102.5/u],
      'an implausible forecast': ['forecast', forecastJson({ 2026: 210 }), /rate of 2026 is 210/u],
      'a forecast for a final year': ['forecast', forecastJson({ 2025: 2 }), /must start with/u],
      'a forecast that is not a number': ['forecast', forecastJson({ 2026: '2' }), /a number/u],
      'an absurd max_year': [
        'forecast',
        JSON.stringify({
          source: 'ČNB',
          issued: '2026-11',
          values: { 2026: 2 },
          assumption: { v: 2, source: 'cíl ČNB', max_year: 1e9 },
        }),
        /up to 2100/u,
      ],
      'inputs that change nothing': [
        'forecast',
        forecastJson({ 2026: 2.2 }, '2024-11'),
        /nothing/u,
      ],
    } as const),
  )('%s', async (_name, [option, content, message]) => {
    const root = await dataRoot();
    const before = await snapshot(root);
    const file = await input(content);
    const run = createVersion({ root, today: TODAY, date: DATE, [option]: file });

    await expect(run).rejects.toThrow(message);
    await expect(snapshot(root)).resolves.toStrictEqual(before);
  });
});

describe('createVersion guards', () => {
  it('accepts an unusual value only when asked to', async () => {
    const root = await dataRoot();
    const cpi = await input(cpi2025('102.5'));

    await createVersion({ root, today: TODAY, date: DATE, cpi, allowUnusual: true });

    const { values } = await series(root, DATE, 'cpi');

    expect(values['2025']).toStrictEqual({ v: 102.5 });
  });

  it('expects the wage of a year from April of the next one', () => {
    const wages = new Map(Array.from({ length: 26 }, (_, index) => [2000 + index, 20_000]));

    expect(() => {
      checkWageCoverage(wages, '2027-03-31');
    }).not.toThrow();
    expect(() => {
      checkWageCoverage(wages, '2027-04-01');
    }).toThrow(/at least 2026/u);
  });

  it('publishes a newer forecast with unchanged values', async () => {
    const root = await dataRoot();
    const forecast = await input(forecastJson({ 2026: 2.2 }));

    await createVersion({ root, today: TODAY, date: DATE, forecast });

    const { values } = await series(root, DATE, 'cpi');
    const { changelog } = await readAs(isVersion, root, DATE, 'version.json');

    expect(values['2026']?.issued).toBe('2026-11');
    expect(changelog[0]).toContain('(ČNB 2024-11) → 2,2 prognóza (ČNB 2026-11)');
  });
});
