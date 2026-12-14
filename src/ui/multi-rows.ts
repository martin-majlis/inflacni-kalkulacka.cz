/** The DOM of the rows of the table of "amounts by year": one `li` with two cells per row. */
import type { SeriesFile } from '../data/types';
import { element } from './dom';
import { rowProblem } from './multi-table-model';
import type { Row } from './multi-table-model';

type Cell = 'year' | 'amount';

function cellInput(cell: Cell, value: string): HTMLInputElement {
  const input = element('input', cell === 'year' ? 'input num' : 'input input--num');
  input.name = `row-${cell}`;
  input.type = 'text';
  input.inputMode = cell === 'year' ? 'numeric' : 'decimal';
  input.autocomplete = 'off';
  input.value = value;
  return input;
}

function rowNode({ year, amount }: Row): HTMLLIElement {
  const remove = element('button', 'btn btn--icon multi-row__delete', '×');
  remove.type = 'button';
  const error = element('p', 'multi-row__error');
  error.setAttribute('aria-live', 'polite');
  const node = element('li', 'multi-row');
  node.append(cellInput('year', year), cellInput('amount', amount), remove, error);
  return node;
}

const cellOf = (node: Element, cell: Cell): HTMLInputElement | null =>
  node.querySelector<HTMLInputElement>(`[name="row-${cell}"]`);

function readRows(list: Element): Row[] {
  return [...list.children].map((node) => ({
    year: cellOf(node, 'year')?.value ?? '',
    amount: cellOf(node, 'amount')?.value ?? '',
  }));
}

/** Labels carry the row number, which changes when a row before is added or deleted. */
function numberRows(list: Element): void {
  for (const [index, node] of [...list.children].entries()) {
    const row = `řádek ${String(index + 1)}`;
    cellOf(node, 'year')?.setAttribute('aria-label', `Rok, ${row}`);
    cellOf(node, 'amount')?.setAttribute('aria-label', `Částka v Kč, ${row}`);
    node.querySelector('button')?.setAttribute('aria-label', `Smazat ${row}`);
    const error = node.querySelector('.multi-row__error');
    if (error !== null) {
      error.id = `multi-row-${String(index + 1)}-error`;
    }
  }
}

/** A row of the list: its node, position and what its cells hold. */
interface Listed {
  readonly node: Element;
  readonly index: number;
  readonly row: Row;
}

function markRow({ node, index, row }: Listed, file: SeriesFile): void {
  const problem = rowProblem(row, file);
  const error = node.querySelector('.multi-row__error');
  const text = problem === undefined ? '' : `Řádek ${String(index + 1)}: ${problem.text}`;
  if (error !== null && error.textContent !== text) {
    error.textContent = text;
  }
  for (const cell of ['year', 'amount'] as const) {
    const input = cellOf(node, cell);
    if (problem?.cell === cell) {
      input?.setAttribute('aria-invalid', 'true');
      input?.setAttribute('aria-describedby', error?.id ?? '');
    } else {
      input?.removeAttribute('aria-invalid');
      input?.removeAttribute('aria-describedby');
    }
  }
}

/**
 * Shows the errors of the rows. The row being edited gets no new one (a year typed half is no
 * error yet); a corrected one disappears at once. `edited` is passed in, as `change` fires on
 * the way to the next cell, when the document has no focused element.
 */
function markRows(list: Element, file: SeriesFile, edited?: Element | null): void {
  const rows = readRows(list);
  for (const [index, node] of [...list.children].entries()) {
    const row = rows[index];
    const marked = node.querySelector('.multi-row__error')?.textContent !== '';
    if (row !== undefined && (node !== edited || marked)) {
      markRow({ node, index, row }, file);
    }
  }
}

export { cellOf, markRows, numberRows, readRows, rowNode };
