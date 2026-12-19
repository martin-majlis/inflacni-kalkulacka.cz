/**
 * Result of the "one amount" scenario: big number, sentences, forecast label and the explanation,
 * plus the polite announcement for screen readers (NF-07).
 */
import { inYearHeading } from '../texts/series';
import { element } from './dom';
import { createSteps, singleSteps } from './steps';
import type { StepsView } from './steps';
import type { SingleView } from './single-model';

/** Silence after the last change before the result is read out. */
const ANNOUNCE_DELAY_MS = 700;
/** Longest headline set in the display size (`999 999 999 Kč`). */
const DISPLAY_LENGTH = 14;

const INVALID = 'Po opravě zadání se tady ukáže výsledek.';

interface ResultPanel {
  readonly element: HTMLDivElement;
  readonly show: (view: SingleView | undefined) => void;
}

/**
 * Writes a changed message into a live region after a pause; the first one is not read. An empty
 * message (an error state) empties the region at once, so that the old result is not left behind
 * and the same result is read again after the input is corrected.
 */
function announcer(region: HTMLElement): (message: string) => void {
  let last: string | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  return (message) => {
    clearTimeout(pending);
    if (message === '') {
      last = '';
      region.textContent = '';
    } else if (last === undefined) {
      last = message;
    } else if (message !== last) {
      pending = setTimeout(() => {
        last = message;
        region.textContent = message;
      }, ANNOUNCE_DELAY_MS);
    }
  };
}

interface Card {
  readonly card: HTMLElement;
  readonly label: HTMLElement;
  readonly tag: HTMLElement;
  readonly value: HTMLElement;
  readonly sentence: HTMLElement;
  readonly secondary: HTMLElement;
  /** By consumer prices, under a result of another series (UC-07). */
  readonly comparison: HTMLElement;
}

/** `id` names the heading of the card, so that the cards of all scenarios can be in the page. */
function createCard(id: string): Card {
  const card = element('section', 'result');
  card.setAttribute('aria-labelledby', id);
  const heading = element('h2', 'result__label');
  heading.id = id;
  const label = element('span');
  const tag = element('span', 'tag');
  heading.append(label, ' ', tag);
  const value = element('p', 'result__value num');
  const sentence = element('p', 'result__sentence');
  const secondary = element('p', 'result__secondary');
  const comparison = element('p', 'result__comparison num');
  comparison.hidden = true;
  card.append(heading, value, sentence, secondary, comparison);
  return { card, label, tag, value, sentence, secondary, comparison };
}

interface CardTexts {
  readonly label: string;
  readonly headline: string;
  readonly sentence: string;
  readonly secondary: string | null;
  readonly forecastNote: { readonly label: string } | null;
  readonly comparison: string | null;
}

function fillCard(
  parts: Card,
  { label, headline, sentence, secondary, forecastNote, comparison }: CardTexts,
): void {
  parts.card.classList.toggle('result--forecast', forecastNote !== null);
  parts.label.textContent = label;
  parts.tag.textContent = forecastNote?.label ?? '';
  parts.tag.hidden = forecastNote === null;
  parts.value.textContent = headline;
  parts.value.style.setProperty('--chars', String(headline.length));
  parts.value.classList.toggle('result__value--long', headline.length > DISPLAY_LENGTH);
  parts.sentence.textContent = sentence;
  parts.secondary.textContent = secondary;
  parts.secondary.hidden = secondary === null;
  parts.comparison.textContent = comparison;
  parts.comparison.hidden = comparison === null;
}

interface Explained {
  readonly texts: {
    readonly headline: string;
    readonly sentence: string;
    readonly explanation: string | null;
  };
}

interface Around<TView> {
  /** Goes between the card and the explanation: the chart, later the table. */
  readonly between: readonly HTMLElement[];
  readonly stepsOf: (view: TView) => StepsView;
}

/** The card (or the note on errors), what `between` holds, the explanation and the announcement. */
function resultPanel<TView extends Explained>(
  parts: Card,
  fill: (view: TView) => void,
  { between, stepsOf }: Around<TView>,
): { readonly element: HTMLDivElement; readonly show: (view: TView | undefined) => void } {
  const invalid = element('p', 'panel muted', INVALID);
  const explanation = element('section', 'explain');
  const explanationText = element('p');
  explanation.append(element('h2', 'explain__title', 'Co to znamená'), explanationText);
  const steps = createSteps();
  const live = element('p', 'visually-hidden');
  live.setAttribute('role', 'status');
  const announce = announcer(live);
  const root = element('div', 'single-result stack');
  root.append(parts.card, invalid, ...between, explanation, steps.element, live);

  return {
    element: root,
    show: (view) => {
      parts.card.hidden = view === undefined;
      invalid.hidden = view !== undefined;
      explanation.hidden = (view?.texts.explanation ?? null) === null;
      steps.show(view === undefined ? undefined : stepsOf(view));
      if (view !== undefined) {
        fill(view);
        explanationText.textContent = view.texts.explanation;
      }
      announce(view === undefined ? '' : `${view.texts.headline}. ${view.texts.sentence}`);
    },
  };
}

/** `between` goes between the card and the explanation: the chart, later the table. */
function createResultPanel(...between: readonly HTMLElement[]): ResultPanel {
  const parts = createCard('single-result-label');
  return resultPanel<SingleView>(
    parts,
    ({ target, terms, texts, comparison }) => {
      fillCard(parts, { ...texts, comparison, label: inYearHeading(terms, target) });
    },
    { between, stepsOf: ({ file, request }) => singleSteps(file, request) },
  );
}

export { ANNOUNCE_DELAY_MS, announcer, createCard, createResultPanel, fillCard, resultPanel };
