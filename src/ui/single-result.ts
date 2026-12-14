/**
 * Result of the "one amount" scenario: big number, sentences, forecast label and the explanation,
 * plus the polite announcement for screen readers (NF-07).
 */
import { element } from './dom';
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

/** Writes a changed message into a live region after a pause; the first one is not read. */
function announcer(region: HTMLElement): (message: string) => void {
  let last: string | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  return (message) => {
    clearTimeout(pending);
    if (last === undefined) {
      last = message;
    } else if (message !== '' && message !== last) {
      pending = setTimeout(() => {
        last = message;
        region.textContent = message;
      }, ANNOUNCE_DELAY_MS);
    }
  };
}

interface Card {
  readonly card: HTMLElement;
  readonly year: HTMLElement;
  readonly tag: HTMLElement;
  readonly value: HTMLElement;
  readonly sentence: HTMLElement;
  readonly secondary: HTMLElement;
}

function createCard(): Card {
  const card = element('section', 'result');
  card.setAttribute('aria-labelledby', 'single-result-label');
  const label = element('h2', 'result__label');
  label.id = 'single-result-label';
  const year = element('span');
  const tag = element('span', 'tag');
  label.append(year, ' ', tag);
  const value = element('p', 'result__value num');
  const sentence = element('p', 'result__sentence');
  const secondary = element('p', 'result__secondary');
  card.append(label, value, sentence, secondary);
  return { card, year, tag, value, sentence, secondary };
}

function fill(parts: Card, { target, texts }: SingleView): void {
  const { headline, sentence, secondary, forecastNote } = texts;
  parts.card.classList.toggle('result--forecast', forecastNote !== null);
  parts.year.textContent = `V cenách roku ${String(target)}`;
  parts.tag.textContent = forecastNote?.label ?? '';
  parts.tag.hidden = forecastNote === null;
  parts.value.textContent = headline;
  parts.value.style.setProperty('--chars', String(headline.length));
  parts.value.classList.toggle('result__value--long', headline.length > DISPLAY_LENGTH);
  parts.sentence.textContent = sentence;
  parts.secondary.textContent = secondary;
  parts.secondary.hidden = secondary === null;
}

/** `between` goes between the card and the explanation: the chart, later the table. */
function createResultPanel(...between: readonly HTMLElement[]): ResultPanel {
  const parts = createCard();
  const invalid = element('p', 'panel muted', INVALID);
  const explanation = element('section', 'explain');
  const explanationText = element('p');
  explanation.append(element('h2', 'explain__title', 'Co to znamená'), explanationText);
  const live = element('p', 'visually-hidden');
  live.setAttribute('role', 'status');
  const announce = announcer(live);
  const root = element('div', 'single-result stack');
  root.append(parts.card, invalid, ...between, explanation, live);

  return {
    element: root,
    show: (view) => {
      parts.card.hidden = view === undefined;
      invalid.hidden = view !== undefined;
      explanation.hidden = (view?.texts.explanation ?? null) === null;
      if (view !== undefined) {
        fill(parts, view);
        explanationText.textContent = view.texts.explanation;
      }
      announce(view === undefined ? '' : `${view.texts.headline}. ${view.texts.sentence}`);
    },
  };
}

export { ANNOUNCE_DELAY_MS, announcer, createResultPanel };
