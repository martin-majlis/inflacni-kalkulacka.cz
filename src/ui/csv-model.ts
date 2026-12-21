/**
 * The data of the result on screen as a CSV file (UC-09): the rows of the table of the page (one
 * row per year, the same rounded numbers, without units, which are in the headings), then, after a
 * blank row, the title, the sources and the address. The metadata is at the end, so that Excel
 * finds the header of the table in the first row. No DOM here.
 */
import { csvFile } from './csv';
import { TABLES } from './csv-tables';
import type { Table } from './csv-tables';
import { exportFilename } from './export-filename';
import { exportInfoOf } from './export-model';
import type { ExportInfo } from './export-model';
import type { ViewModel } from './store';

/** What goes under the table: the title, the sources with the version of the data, the address. */
function metadata({ headline, source, url }: ExportInfo['content']): Table {
  return [['Název', headline], ...source.map((line) => ['Zdroj', line]), ['Adresa', url]];
}

interface CsvFile {
  readonly text: string;
  readonly filename: string;
}

/** Undefined without a result on screen. */
function csvOf(model: ViewModel, href: string): CsvFile | undefined {
  const { state } = model.parsed;
  const info = exportInfoOf(model, href);
  if (state === undefined || info === undefined || state.mode === 'rent') {
    return undefined;
  }
  const table = TABLES[state.mode](model);
  if (table === undefined) {
    return undefined;
  }
  return {
    text: csvFile([...table, [], ...metadata(info.content)]),
    filename: exportFilename(info.content.headline, state.target, 'csv'),
  };
}

export { csvOf };
