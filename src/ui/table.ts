/**
 * Table of all years (UC-01). A click on a year makes it the target year (A6). On a phone only the
 * years around the source and target year are shown until "show all" (hidden by CSS). Rows are
 * updated in place, so that the clicked year keeps the focus.
 */
import { AMOUNT_HEADING, SHOW_ALL, SHOW_LESS, TABLE_HINT, YEAR_HEADING } from '../texts/table';
import { element } from './dom';
import type { SingleTableView, TableRow } from './single-table-data';

type OnSelectYear = (year: number) => void;

interface YearTable {
  readonly element: HTMLElement;
  readonly show: (view: SingleTableView | undefined) => void;
}

interface RowParts {
  readonly row: HTMLTableRowElement;
  readonly button: HTMLButtonElement;
  readonly role: HTMLElement;
  readonly tag: HTMLElement;
  readonly cells: readonly [HTMLElement, HTMLElement, HTMLElement];
}

function heading(text = ''): HTMLTableCellElement {
  const cell = element('th', '', text);
  cell.scope = 'col';
  return cell;
}

/**
 * Keeps the clicked year where it was on the screen: the new result changes the height of the page
 * above it, and on a phone the rows around it. Returns what to call on a click and after an update.
 */
function createAnchor() {
  let anchor: { readonly node: HTMLElement; readonly top: number } | undefined;
  return {
    hold: (node: HTMLElement): void => {
      anchor = { node, top: node.getBoundingClientRect().top };
    },
    restore: (): void => {
      const shift = anchor === undefined ? 0 : anchor.node.getBoundingClientRect().top - anchor.top;
      anchor = undefined;
      if (shift !== 0) {
        window.scrollBy({ top: shift, behavior: 'instant' });
      }
    },
  };
}

function createRow(year: number, onSelect: (year: number, button: HTMLElement) => void): RowParts {
  const row = element('tr');
  const header = element('th');
  header.scope = 'row';
  const button = element('button', 'table__year', String(year));
  button.type = 'button';
  button.addEventListener('click', () => {
    onSelect(year, button);
  });
  const role = element('span', 'visually-hidden');
  const tag = element('span', 'tag');
  header.append(button, role, ' ', tag);
  const cells = [element('td', 'table__real'), element('td'), element('td')] as const;
  row.append(header, ...cells);
  return { row, button, role, tag, cells };
}

// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM nodes are mutable
function fillRow({ row, button, role, tag, cells }: RowParts, data: TableRow): void {
  row.classList.toggle('is-highlight', data.role !== '');
  row.classList.toggle('is-forecast', data.tag !== '');
  row.classList.toggle('is-far', !data.near);
  if (data.isTarget) {
    button.setAttribute('aria-current', 'true');
  } else {
    button.removeAttribute('aria-current');
  }
  role.textContent = data.role === '' ? '' : ` (${data.role})`;
  tag.textContent = data.tag;
  tag.hidden = data.tag === '';
  const [amount, change, cumulative] = cells;
  amount.textContent = data.amount;
  change.textContent = data.change;
  cumulative.textContent = data.cumulative;
}

/**
 * Shows or hides the far rows; only phones have the button and the hidden rows. Collapsing keeps the
 * button where it was, otherwise the page would be left below the table.
 */
function createToggle(root: HTMLElement): HTMLButtonElement {
  const toggle = element('button', 'btn btn--secondary year-table__toggle', SHOW_ALL);
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  const anchor = createAnchor();
  toggle.addEventListener('click', () => {
    if (root.classList.contains('year-table--expanded')) {
      anchor.hold(toggle);
    }
    const expanded = root.classList.toggle('year-table--expanded');
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.textContent = expanded ? SHOW_LESS : SHOW_ALL;
    anchor.restore();
  });
  return toggle;
}

interface Parts {
  readonly root: HTMLElement;
  readonly title: HTMLElement;
  readonly change: HTMLElement;
  readonly cumulative: HTMLElement;
  readonly body: HTMLTableSectionElement;
}

function createParts(): Parts {
  const root = element('div', 'year-table');
  const table = element('table', 'table table--dense table--years');
  const caption = element('caption');
  const title = element('span');
  caption.append(title, element('span', 'table__hint', TABLE_HINT));
  const change = heading();
  const cumulative = heading();
  const header = element('tr');
  header.append(heading(YEAR_HEADING), heading(AMOUNT_HEADING), change, cumulative);
  const head = element('thead');
  head.append(header);
  const body = element('tbody');
  table.append(caption, head, body);
  // Scrolls on its own when the columns do not fit, so the keyboard has to reach it.
  const wrap = element('div', 'table-wrap');
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Tabulka po letech');
  wrap.append(table);
  root.append(wrap, createToggle(root));
  return { root, title, change, cumulative, body };
}

function createYearTable(onSelect: OnSelectYear): YearTable {
  const { root, title, change, cumulative, body } = createParts();
  root.hidden = true;
  const rows = new Map<number, RowParts>();
  const anchor = createAnchor();
  const select = (year: number, button: HTMLElement): void => {
    anchor.hold(button);
    onSelect(year);
  };

  /** The years change only with the series or the data version. */
  function rebuild(years: readonly number[]): void {
    if (years.join(' ') !== [...rows.keys()].join(' ')) {
      rows.clear();
      for (const year of years) {
        rows.set(year, createRow(year, select));
      }
      body.replaceChildren(...[...rows.keys()].flatMap((year) => rows.get(year)?.row ?? []));
    }
  }

  return {
    element: root,
    show: (view) => {
      root.hidden = view === undefined;
      if (view === undefined) {
        return;
      }
      title.textContent = view.caption;
      change.textContent = view.changeHeading;
      cumulative.textContent = view.cumulativeHeading;
      rebuild(view.rows.map(({ year }) => year));
      for (const data of view.rows) {
        const parts = rows.get(data.year);
        if (parts !== undefined) {
          fillRow(parts, data);
        }
      }
      anchor.restore();
    },
  };
}

export { createYearTable };
export type { OnSelectYear };
