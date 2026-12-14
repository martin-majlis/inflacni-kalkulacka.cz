import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createVersion } from '../../scripts/data/new-version.ts';
import { validateDataRoot } from '../../scripts/data/validate.ts';
import {
  DATE,
  TODAY,
  V0,
  dataRoot,
  input,
  inputs,
  isManifest,
  isVersion,
  readAs,
  series,
  snapshot,
} from './data-new-version-helpers.ts';

describe('createVersion', () => {
  it('creates a valid version and leaves the old one untouched', async () => {
    const root = await dataRoot();
    const old = await snapshot(join(root, V0));

    await createVersion({ root, today: TODAY, date: DATE, ...inputs });

    expect(validateDataRoot(root)).toStrictEqual([]);
    await expect(snapshot(join(root, V0))).resolves.toStrictEqual(old);
  });

  it('records the version in the manifest and writes the changelog', async () => {
    const root = await dataRoot();

    await createVersion({ root, today: TODAY, date: DATE, note: 'Aktualizace.', ...inputs });

    const { versions } = await readAs(isManifest, root, 'manifest.json');
    const { changelog } = await readAs(isVersion, root, DATE, 'version.json');

    expect(versions.at(-1)).toStrictEqual({
      id: DATE,
      published: DATE,
      series: ['cpi', 'wage'],
      note: 'Aktualizace.',
    });

    expect(changelog[0]).toBe('Aktualizace.');
    expect(changelog[1]).toContain(
      '2024: 2,5 → 2,4; 2025: 2,6 → 2,5; 2026: 2,2 prognóza (ČNB 2024-11)',
    );
    expect(changelog[2]).toBe('Nová řada „Průměrná hrubá měsíční mzda“, roky 2000–2025.');
  });

  it('merges CPI from ČSÚ, the forecast and the years the CSV does not have', async () => {
    const root = await dataRoot();

    await createVersion({ root, today: TODAY, date: DATE, ...inputs });

    const cpi = await series(root, DATE, 'cpi');

    expect([cpi.first_year, cpi.last_final_year, cpi.max_year]).toStrictEqual([1993, 2025, 2033]);
    expect([cpi.values['1993'], cpi.values['2024']]).toStrictEqual([{ v: 20.8 }, { v: 2.4 }]);
    expect([cpi.values['2027'], cpi.values['2034']]).toStrictEqual([
      { v: 3.2, status: 'forecast', source: 'ČNB', issued: '2026-11' },
      { v: 2, status: 'assumption', source: 'cíl ČNB' },
    ]);

    expect(cpi.source.retrieved).toBe(DATE);
    expect(cpi.notes.join(' ')).toContain('1993–1996');
  });

  it('takes the national annual wage in whole crowns', async () => {
    const root = await dataRoot();

    await createVersion({ root, today: TODAY, date: DATE, wage: inputs.wage });

    const wage = await series(root, DATE, 'wage');

    expect([wage.first_year, wage.last_final_year, wage.max_year]).toStrictEqual([
      2000, 2025, 2025,
    ]);

    expect([wage.values['2000'], wage.values['2025']]).toStrictEqual([
      { v: 13_219 },
      { v: 48_670 },
    ]);
  });

  it('copies a series without new input byte for byte', async () => {
    const root = await dataRoot();

    await createVersion({ root, today: TODAY, date: DATE, wage: inputs.wage });

    const old = await readFile(join(root, V0, 'cpi.json'), 'utf8');

    await expect(readFile(join(root, DATE, 'cpi.json'), 'utf8')).resolves.toBe(old);
  });

  it('extends max_year when the assumption says so', async () => {
    const root = await dataRoot();
    const forecast = await input(
      JSON.stringify({
        source: 'ČNB',
        issued: '2026-11',
        values: { 2026: 2.1 },
        assumption: { v: 2, source: 'cíl ČNB', max_year: 2036 },
      }),
    );

    await createVersion({ root, today: TODAY, date: DATE, forecast });

    const cpi = await series(root, DATE, 'cpi');

    expect(cpi.max_year).toBe(2036);
    expect(cpi.values['2036']?.status).toBe('assumption');
    expect(cpi.notes[0]).toContain(V0);
  });

  it('accepts CSV with a byte order mark and CRLF, as ČSÚ serves it', async () => {
    const root = await dataRoot();
    const csv = await readFile(inputs.wage, 'utf8');
    const wage = await input(`\u{FEFF}${csv.replaceAll('\n', '\r\n')}`);

    await createVersion({ root, today: TODAY, date: DATE, wage });

    const { values } = await series(root, DATE, 'wage');

    expect(values['2025']).toStrictEqual({ v: 48_670 });
  });
});
