/**
 * Result of the rent scenario (IKA-98): the new rent, the table of the raises by year and the note
 * that this is a calculation aid and the contract decides.
 */
import { CHECK_CONTRACT, METHODOLOGY_LABEL, METHODOLOGY_URL, NOT_ADVICE } from '../texts/rent';
import { element } from './dom';
import type { RentView } from './rent-model';
import { rentSteps } from './rent-steps';
import { createCard, fillCard, resultPanel } from './single-result';
import { tableOf } from './steps';

/** The warning: always on screen with a result, in the words of the owner's decision. */
function createNote(): HTMLElement {
  const root = element('section', 'rent-note stack');
  root.setAttribute('aria-labelledby', 'rent-note-label');
  const heading = element('h2', 'rent-note__title', CHECK_CONTRACT);
  heading.id = 'rent-note-label';
  const link = element('a', '', METHODOLOGY_LABEL);
  link.href = METHODOLOGY_URL;
  const more = element('p', 'rent-note__caveat muted');
  more.append(link);
  root.append(heading, element('p', 'rent-note__caveat muted', NOT_ADVICE), more);
  return root;
}

interface RentResultPanel {
  readonly element: HTMLDivElement;
  readonly show: (view: RentView | undefined) => void;
}

function createRentResult(): RentResultPanel {
  const parts = createCard('rent-result-label');
  const table = element('div', 'rent-table');
  const note = createNote();
  const panel = resultPanel<RentView>(
    parts,
    ({ texts, table: rows }) => {
      fillCard(parts, {
        label: texts.label,
        headline: texts.headline,
        sentence: texts.sentence,
        secondary: null,
        forecastNote: null,
        comparison: null,
      });
      table.replaceChildren(tableOf(rows));
    },
    { between: [table, note], stepsOf: ({ result }) => rentSteps(result) },
  );
  return {
    element: panel.element,
    show: (view) => {
      table.hidden = view === undefined;
      note.hidden = view === undefined;
      panel.show(view);
    },
  };
}

export { createRentResult };
