/**
 * Result of the "amounts by year" scenario: the two sums, sentences, forecast label, the table by
 * year and the explanation, plus the polite announcement for screen readers (NF-07).
 */
import { weakestStatus } from '../calc/convert';
import type { ValueStatus } from '../data/types';
import { fmtCoef, fmtKc } from '../format/number';
import { inYearHeading } from '../texts/series';
import { element } from './dom';
import { createMultiChartPanel } from './multi-chart';
import { multiChartView } from './multi-chart-data';
import type { ChartSeries } from './multi-chart-data';
import type { MultiRowView, MultiView } from './multi-model';
import { announcer } from './single-result';
import { createSteps, multiSteps } from './steps';

const INVALID = 'Po opravě zadání se tady ukáže výsledek.';
const TAGS: Readonly<Record<ValueStatus, string>> = {
  final: '',
  forecast: 'prognóza',
  assumption: 'odhad',
};

type OnRow = (row: MultiRowView, target: number) => void;

interface MultiResultPanel {
  readonly element: HTMLDivElement;
  readonly show: (view: MultiView | undefined, series?: ShownSeries) => void;
}

/** The chosen series and the comparison of its result with consumer prices (UC-07). */
interface ShownSeries extends ChartSeries {
  readonly comparison: string | null;
}

const NO_SERIES: ShownSeries = { name: '', comparison: null };

interface Sum {
  readonly box: HTMLElement;
  readonly label: HTMLElement;
  readonly value: HTMLElement;
}

/** `43 628`: the unit of the table is in its header. */
const plain = (amount: number): string => fmtKc(amount).replace(/\s*Kč$/u, '');

function createSum(kind: 'nominal' | 'real'): Sum {
  const box = element('div', `multi-sum multi-sum--${kind}`);
  const label = element('p', 'result__label');
  const value = element('p', 'result__value num');
  box.append(label, value);
  return { box, label, value };
}

function fillSum({ label, value }: Sum, title: string, amount: number): void {
  const text = fmtKc(amount);
  label.textContent = title;
  value.textContent = text;
  value.style.setProperty('--chars', String(text.length));
}

function createCard() {
  const card = element('section', 'result');
  const heading = element('h2', 'result__label');
  heading.id = 'multi-result-label';
  card.setAttribute('aria-labelledby', heading.id);
  const tag = element('span', 'tag');
  heading.append('Součet částek ', tag);
  const nominal = createSum('nominal');
  const real = createSum('real');
  const sums = element('div', 'multi-sums');
  sums.append(nominal.box, real.box);
  const sentence = element('p', 'result__sentence');
  const secondary = element('p', 'result__secondary');
  const comparison = element('p', 'result__comparison num');
  card.append(heading, sums, sentence, secondary, comparison);

  return {
    element: card,
    fill: (view: MultiView, series: ShownSeries): void => {
      const { target, texts, nominalSum, realSum } = view;
      comparison.textContent = series.comparison;
      comparison.hidden = series.comparison === null;
      card.classList.toggle('result--forecast', texts.forecastNote !== null);
      tag.textContent = texts.forecastNote?.label ?? '';
      tag.hidden = texts.forecastNote === null;
      fillSum(nominal, 'Nominální součet', nominalSum);
      fillSum(real, inYearHeading(series.terms, target), realSum);
      sentence.textContent = texts.sentence;
      secondary.textContent = texts.secondary;
    },
  };
}

function cell(tag: 'td' | 'th', text: string, className = ''): HTMLTableCellElement {
  return element(tag, className, text);
}

/** Italics and a tag for a row with a value that is not official (use-cases 4.4). */
function markEstimate(row: HTMLElement, header: HTMLElement, status: ValueStatus): void {
  if (status !== 'final') {
    row.className = 'is-forecast';
    header.append(element('span', 'tag', TAGS[status]));
  }
}

/** The year is a button, so that the row can be opened by keyboard as well. */
function bodyRow(row: MultiRowView): HTMLTableRowElement {
  const open = element('button', 'btn btn--text num', String(row.year));
  open.type = 'button';
  open.setAttribute('aria-label', `${String(row.year)}: přepočítat tuto částku zvlášť`);
  const header = cell('th', '');
  header.scope = 'row';
  header.append(open);
  const node = element('tr');
  node.dataset.year = String(row.year);
  markEstimate(node, header, weakestStatus([row.status, ...row.estimates]));
  node.append(
    header,
    cell('td', plain(row.nominal), 'table__nominal'),
    cell('td', fmtCoef(row.k)),
    cell('td', plain(row.real), 'table__real'),
  );
  return node;
}

function totalRow({ nominalSum, realSum, rows }: MultiView): HTMLTableRowElement {
  const total = element('tr');
  const label = cell('th', 'Celkem');
  label.scope = 'row';
  markEstimate(total, label, weakestStatus(rows.flatMap((row) => row.estimates)));
  total.append(
    label,
    cell('td', plain(nominalSum), 'table__nominal'),
    cell('td', ''),
    cell('td', plain(realSum), 'table__real'),
  );
  return total;
}

function createTable(onRow: OnRow) {
  // Scrolls on its own when the columns do not fit, so the keyboard has to reach it.
  const wrap = element('div', 'table-wrap');
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Částky po letech');
  const table = element('table', 'table table--dense multi-table');
  const caption = element('caption', '', 'Částky po letech');
  const head = element('thead');
  const headings = element('tr');
  const real = cell('th', '');
  headings.append(
    cell('th', 'Rok'),
    cell('th', 'Nominálně (Kč)'),
    cell('th', 'Koefi\u00ADcient'),
    real,
  );
  for (const heading of headings.querySelectorAll('th')) {
    heading.scope = 'col';
  }
  head.append(headings);
  const body = element('tbody');
  const foot = element('tfoot');
  table.append(caption, head, body, foot);
  wrap.append(table);
  let shown: MultiView | undefined;
  // One listener: a click anywhere in the row, or Enter on the button of the year.
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM events are mutable
  body.addEventListener('click', ({ target }) => {
    const year = target instanceof Element ? target.closest('tr')?.dataset.year : undefined;
    const row = shown?.rows.find((item) => String(item.year) === year);
    if (shown !== undefined && row !== undefined) {
      onRow(row, shown.target);
    }
  });

  return {
    element: wrap,
    fill: (view: MultiView, terms: ShownSeries['terms']): void => {
      shown = view;
      real.textContent = `${inYearHeading(terms, view.target)} (Kč)`;
      body.replaceChildren(...view.rows.map((row) => bodyRow(row)));
      foot.replaceChildren(totalRow(view));
    },
  };
}

function createMultiResult(onRow: OnRow): MultiResultPanel {
  const card = createCard();
  const invalid = element('p', 'panel muted', INVALID);
  const table = createTable(onRow);
  const chart = createMultiChartPanel();
  const explanation = element('section', 'explain');
  const explanationText = element('p');
  explanation.append(element('h2', 'explain__title', 'Co to znamená'), explanationText);
  const steps = createSteps();
  const live = element('p', 'visually-hidden');
  live.setAttribute('role', 'status');
  const announce = announcer(live);
  const root = element('div', 'multi-result stack');
  // The share buttons go between the chart and the table.
  root.append(
    card.element,
    invalid,
    chart.element,
    table.element,
    explanation,
    steps.element,
    live,
  );

  return {
    element: root,
    show: (view, series = NO_SERIES) => {
      card.element.hidden = view === undefined;
      table.element.hidden = view === undefined;
      explanation.hidden = view === undefined;
      invalid.hidden = view !== undefined;
      chart.show(view && multiChartView(view, series));
      if (view !== undefined) {
        card.fill(view, series);
        table.fill(view, series.terms);
        explanationText.textContent = view.texts.explanation;
      }
      steps.show(view === undefined ? undefined : multiSteps(view.file, view.result, view.target));
      announce(view === undefined ? '' : `${view.texts.headline}. ${view.texts.sentence}`);
    },
  };
}

export { createMultiResult };
export type { OnRow, ShownSeries };
