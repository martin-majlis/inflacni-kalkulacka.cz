/** DOM helpers of the tests of the table of "amounts by year". */
import { V0, text } from './multi-helpers';

const link = (values: string, rest = '') => `?mode=multi&values=${values}${rest}&data=${V0}`;

const cells = (cell: 'year' | 'amount'): HTMLInputElement[] => [
  ...document.querySelectorAll<HTMLInputElement>(`[name="row-${cell}"]`),
];

const rowText = (row: Element): string =>
  [...row.querySelectorAll('input')].map((cell) => cell.value.replaceAll('\u00A0', ' ')).join(':');

const table = (): string[] =>
  [...document.querySelectorAll('.multi-row')].map((row) => rowText(row));

function cellAt(cell: 'year' | 'amount', row: number): HTMLInputElement {
  const node = cells(cell)[row];
  if (node === undefined) {
    throw new Error(`No ${cell} in row ${String(row)}`);
  }
  return node;
}

function enter(cell: 'year' | 'amount', row: number, typed: string): HTMLInputElement {
  const node = cellAt(cell, row);
  node.focus();
  node.value = typed;
  node.dispatchEvent(new Event('input', { bubbles: true }));
  return node;
}

function commit(node: Element): void {
  node.dispatchEvent(new Event('change', { bubbles: true }));
}

function textarea(): HTMLTextAreaElement {
  const node = document.querySelector<HTMLTextAreaElement>('#multi-paste');
  if (node === null) {
    throw new Error('No paste box');
  }
  return node;
}

function paste(node: Element, pasted: string): boolean {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => pasted } });
  return !node.dispatchEvent(event);
}

const rowError = (row: number): string => text(`#multi-row-${String(row)}-error`);
const checked = (): string =>
  document.querySelector<HTMLInputElement>('[name="multi-input"]:checked')?.value ?? '';

export { cellAt, cells, checked, commit, enter, link, paste, rowError, table, textarea };
