/**
 * The section "Jak jsme to spočítali" (IKA-96): a native `details`, closed by default, so that the
 * keyboard and screen readers work without script. The body is built when it is opened, and a
 * printed page has it open. The state is not in the URL.
 */
import { METHODOLOGY_LABEL, METHODOLOGY_URL, PRINT_NOTE, SUMMARY } from '../texts/steps';
import { element } from './dom';
import type { StepsBlock, StepsTableView, StepsView } from './steps-model';

interface StepsPanel {
  readonly element: HTMLDetailsElement;
  readonly show: (view?: StepsView) => void;
}

/** A table of the section, also used for the result of the rent scenario (IKA-98). */
function tableOf({ caption, head, rows, foot }: StepsTableView): HTMLElement {
  const table = element('table', 'table table--dense steps__table');
  table.append(element('caption', '', caption));
  const headRow = element('tr');
  for (const text of head) {
    const cell = element('th', '', text);
    cell.scope = 'col';
    headRow.append(cell);
  }
  const thead = element('thead');
  thead.append(headRow);
  const body = element('tbody');
  for (const { cells, tag, role } of rows) {
    const [year = '', ...rest] = cells;
    const row = element('tr');
    row.classList.toggle('is-forecast', tag !== '');
    row.classList.toggle('is-highlight', role !== '');
    const header = element('th', '', year);
    header.scope = 'row';
    if (role !== '') {
      header.append(element('span', 'visually-hidden', ` (${role})`));
    }
    if (tag !== '') {
      header.append(' ', element('span', 'tag', tag));
    }
    row.append(header, ...rest.map((text) => element('td', '', text)));
    body.append(row);
  }
  table.append(thead, body);
  if (foot !== null) {
    const [label = '', ...rest] = foot;
    const footer = element('tfoot');
    const row = element('tr');
    const header = element('th', '', label);
    header.scope = 'row';
    row.append(header, ...rest.map((text) => element('td', '', text)));
    footer.append(row);
    table.append(footer);
  }
  // Scrolls on its own when the columns do not fit, so the keyboard has to reach it.
  const wrap = element('section', 'table-wrap');
  wrap.tabIndex = 0;
  wrap.setAttribute('aria-label', caption);
  wrap.append(table);
  return wrap;
}

function blockOf({ title, table, lines }: StepsBlock): HTMLElement {
  const root = element('div', 'steps__block stack');
  if (title !== null && table === null) {
    root.append(element('h4', 'steps__subtitle', title));
  }
  if (table !== null) {
    root.append(tableOf(table));
  }
  for (const line of lines) {
    root.append(element('p', 'steps__line num', line));
  }
  return root;
}

/** A row of the "amounts by year" scenario: its chain is built when it is opened. */
function itemOf({ summary, tag, block }: StepsView['items'][number]): HTMLDetailsElement {
  const item = element('details', 'steps__item');
  const head = element('summary', '', summary);
  if (tag !== '') {
    head.append(' ', element('span', 'tag', tag));
  }
  const body = element('div', 'steps__item-body');
  item.append(head, body);
  item.addEventListener('toggle', () => {
    if (item.open && body.childElementCount === 0) {
      body.append(blockOf(block()));
    }
  });
  return item;
}

/** The content of the section: the formula, the chains, the rows to open and the notes. */
function bodyOf({ intro, blocks, items, notes }: StepsView): HTMLElement[] {
  const link = element('a', '', METHODOLOGY_LABEL);
  link.href = METHODOLOGY_URL;
  const more = element('p', 'steps__more');
  more.append(link);
  const rows = element('div', 'steps__items');
  rows.append(...items.map((item) => itemOf(item)));
  return [
    ...intro.map((text) => element('p', '', text)),
    ...blocks.map((block) => blockOf(block)),
    ...(items.length > 0 ? [rows] : []),
    ...notes.map((text) => element('p', 'steps__note', text)),
    ...(items.length > 0 ? [element('p', 'steps__note steps__print-only', PRINT_NOTE)] : []),
    more,
  ];
}

/** A printed page has the section open: its closed content would not be printed. */
// oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM nodes are mutable
function openForPrint(root: HTMLDetailsElement, render: () => void): void {
  let reopen = false;
  window.addEventListener('beforeprint', () => {
    reopen = !root.open && root.hidden === false;
    if (reopen) {
      root.open = true;
      render();
    }
  });
  window.addEventListener('afterprint', () => {
    if (reopen) {
      root.open = false;
      reopen = false;
    }
  });
}

function createSteps(): StepsPanel {
  const root = element('details', 'steps');
  root.hidden = true;
  const body = element('div', 'steps__body stack');
  root.append(element('summary', '', SUMMARY), body);
  let shown: StepsView | undefined;

  function render(): void {
    if (shown !== undefined && root.open) {
      body.replaceChildren(...bodyOf(shown));
    }
  }

  root.addEventListener('toggle', render);
  openForPrint(root, render);

  return {
    element: root,
    show: (view) => {
      shown = view;
      root.hidden = view === undefined;
      render();
    },
  };
}

export { createSteps, tableOf };
export { growthSteps, multiSteps, raiseBlock, singleSteps } from './steps-model';
export type { RaiseSteps, StepsView } from './steps-model';
