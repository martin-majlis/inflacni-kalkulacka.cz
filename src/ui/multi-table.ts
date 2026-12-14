/**
 * Table of the "amounts by year" scenario (UC-02 mode b): rows year and amount that can be added,
 * deleted and pasted from a spreadsheet. The rows are rebuilt only when the URL holds other amounts
 * than the table, never while the user is typing.
 */
import type { SeriesFile } from '../data/types';
import { MAX_ENTRIES, MAX_LENGTH } from '../url/values';
import { createParts } from './multi-editor';
import { reformat } from './form-controls';
import { cellOf, markRows, numberRows, readRows, rowNode } from './multi-rows';
import {
  EMPTY_ROW,
  highestYear,
  isBulk,
  rowsOfPaste,
  rowsOfValues,
  sameAmounts,
  valuesOfRows,
} from './multi-table-model';
import type { Row } from './multi-table-model';
import type { Change } from './store';

const UNEDITABLE =
  'Zadání je příliš dlouhé na úpravu v tabulce. V odkazu zůstává beze změny, dokud ho nesmažete.';
const TOO_MANY = `Nic se nevložilo: tabulka pojme nejvýš ${String(MAX_ENTRIES)} řádků.`;

/** `values` of the URL; `legacy` when they are the lines of an old link. */
interface Source {
  readonly values: string;
  readonly legacy: boolean;
}

/** An edit of the table: the new `values` and the highest year of the series before and after. */
interface Edit {
  readonly values: string;
  readonly change: Exclude<Change, 'load'>;
  readonly before: number;
  readonly after: number;
}

interface MultiTable {
  readonly element: HTMLDivElement;
  readonly sync: (source: Source, file: SeriesFile, change: Change) => void;
  /** Forgets the rows: the next `sync` builds them again. */
  readonly reset: () => void;
}

const isEmpty = (row: Row): boolean => valuesOfRows([row]) === '';

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM targets are mutable
const rowOf = (target: EventTarget | null): Element | null =>
  target instanceof Element ? target.closest('.multi-row') : null;

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM targets are mutable
function reformatAmount(target: EventTarget | null): void {
  if (target instanceof HTMLInputElement && target.name === 'row-amount') {
    reformat(target);
  }
}

/** The rows and what is known about them between two events. */
class TableEditor {
  readonly element: HTMLDivElement;
  private readonly parts = createParts();
  private readonly onEdit: (edit: Edit) => void;
  private file: SeriesFile | undefined;
  /** `values` the rows stand for: the one they were built from and those they have sent. */
  private sent = new Set<string>();
  private highest = 0;
  /** The row the user is in. */
  private edited: Element | null = null;
  private rebuilding = false;

  constructor(onEdit: (edit: Edit) => void) {
    this.onEdit = onEdit;
    this.element = this.parts.root;
    this.listenRows();
    this.listenPaste();
    this.listenButtons();
  }

  sync({ values, legacy }: Source, file: SeriesFile, change: Change): void {
    const { list } = this.parts;
    this.file = file;
    const stale = this.isStale(values, change);
    if (stale) {
      const rows = rowsOfValues(values, legacy);
      this.setEditable(rows !== undefined);
      this.show(rows ?? []);
      this.sent = new Set([values]);
      this.highest = highestYear(valuesOfRows(rows ?? []), file);
    }
    markRows(list, file, stale && change !== 'input' ? null : this.edited);
  }

  private setEditable(editable: boolean): void {
    for (const part of this.parts.rowsOnly) {
      part.hidden = !editable;
    }
    this.parts.status.textContent = editable ? '' : UNEDITABLE;
  }

  reset(): void {
    this.replace([]);
  }

  /**
   * Chromium fires `change` on a focused cell that is being removed. Such an event must not send
   * anything: it would overwrite the state the rows are rebuilt for (Back while typing).
   */
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM nodes are mutable
  private replace(nodes: readonly HTMLLIElement[]): void {
    this.rebuilding = true;
    this.parts.list.replaceChildren(...nodes);
    this.rebuilding = false;
    this.edited = null;
  }

  /** Whether the rows must be built again from the URL. */
  private isStale(values: string, change: Change): boolean {
    const { list } = this.parts;
    if (change === 'load' || list.children.length === 0) {
      return true;
    }
    return !this.sent.has(values) && !sameAmounts(values, valuesOfRows(readRows(list)));
  }

  private show(rows: readonly Row[]): void {
    const { list } = this.parts;
    const shown = rows.length === 0 ? [EMPTY_ROW] : rows;
    this.replace(shown.map((row) => rowNode(row)));
    numberRows(list);
  }

  /** Sends what the table holds now and shows the errors of its rows. */
  private emit(change: Exclude<Change, 'load'>, all = false): void {
    const { list } = this.parts;
    const { file } = this;
    if (file === undefined || this.rebuilding) {
      return;
    }
    const values = valuesOfRows(readRows(list));
    const before = this.highest;
    this.highest = highestYear(values, file);
    this.sent.add(values);
    markRows(list, file, all ? null : this.edited);
    this.onEdit({ values, change, before, after: this.highest });
  }

  /**
   * Puts pasted rows in place of an empty `at`, after a filled one, or (without `at`) at the end.
   * Returns the first added row; nothing is added when the table cannot hold everything.
   */
  private insert(text: string, at?: Element): Element | undefined {
    const { list, status } = this.parts;
    const current = readRows(list);
    const index = at === undefined ? current.length : [...list.children].indexOf(at);
    const head = current.slice(0, index + 1).filter((row) => !isEmpty(row));
    const tail = current.slice(index + 1).filter((row) => !isEmpty(row));
    const rows = [...head, ...rowsOfPaste(text), ...tail];
    if (rows.length > MAX_ENTRIES || valuesOfRows(rows).length > MAX_LENGTH) {
      status.textContent = TOO_MANY;
      return undefined;
    }
    status.textContent = '';
    this.show(rows);
    this.emit('commit', true);
    return list.children[head.length];
  }

  private remove(node: Element): void {
    const { list, add } = this.parts;
    const next = node.nextElementSibling ?? node.previousElementSibling;
    node.remove();
    if (list.children.length === 0) {
      list.append(rowNode(EMPTY_ROW));
    }
    numberRows(list);
    (next?.querySelector('button') ?? add).focus();
    this.emit('commit', true);
  }

  /** Typing, leaving a row, Enter and the delete button, for all rows at once. */
  private listenRows(): void {
    const { list } = this.parts;
    list.addEventListener('input', () => {
      this.emit('input');
    });
    list.addEventListener('change', () => {
      this.emit('commit');
    });
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
    list.addEventListener('focusout', ({ target, relatedTarget }) => {
      reformatAmount(target);
      this.edited = rowOf(relatedTarget);
      // After the focus has left, the row is no longer the edited one.
      if (this.file !== undefined && rowOf(target) !== this.edited) {
        markRows(list, this.file, this.edited);
      }
    });
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
    list.addEventListener('focusin', ({ target }) => {
      this.edited = rowOf(target);
    });
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
    list.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
        event.preventDefault();
        reformatAmount(event.target);
        this.emit('commit', true);
      }
    });
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
    list.addEventListener('click', ({ target }) => {
      const node = rowOf(target);
      if (target instanceof HTMLButtonElement && node !== null) {
        this.remove(node);
      }
    });
  }

  /** A paste of more than one cell, into a row or into the box, becomes rows. */
  private listenPaste(): void {
    const { list, paste } = this.parts;
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
    const handle = (event: ClipboardEvent, at?: Element): void => {
      const text = event.clipboardData?.getData('text/plain') ?? '';
      if (text.trim() !== '' && (at === undefined || isBulk(text))) {
        event.preventDefault();
        const added = this.insert(text, at);
        if (added !== undefined) {
          cellOf(added, 'year')?.focus();
        }
      }
    };
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
    list.addEventListener('paste', (event) => {
      const node = rowOf(event.target);
      if (node !== null) {
        handle(event, node);
      }
    });
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
    paste.addEventListener('paste', (event) => {
      handle(event);
    });
    // Text typed (or dropped) into the box is taken over when the box is left; the focus stays
    // where the user went, and the text stays in the box when the table cannot take it.
    paste.addEventListener('change', () => {
      if (paste.value.trim() !== '' && this.insert(paste.value) !== undefined) {
        paste.value = '';
      }
    });
  }

  private listenButtons(): void {
    const { list, add, clear, paste } = this.parts;
    add.addEventListener('click', () => {
      if (list.children.length < MAX_ENTRIES) {
        const node = rowNode(EMPTY_ROW);
        list.append(node);
        numberRows(list);
        cellOf(node, 'year')?.focus();
      }
    });
    clear.addEventListener('click', () => {
      // Also a text the table has not taken.
      paste.value = '';
      this.setEditable(true);
      this.show([]);
      this.emit('commit', true);
    });
  }
}

function createMultiTable(onEdit: (edit: Edit) => void): MultiTable {
  const editor = new TableEditor(onEdit);
  return {
    element: editor.element,
    sync: (source, file, change) => {
      editor.sync(source, file, change);
    },
    reset: () => {
      editor.reset();
    },
  };
}

export { createMultiTable };
export type { Edit };
