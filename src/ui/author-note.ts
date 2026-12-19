/**
 * The title and description of the link (UC-13) above the result. They were written by whoever made
 * the link, so they are shown as plain text (never as markup), clearly labelled as the author's and
 * visually apart from the texts of the site: nobody can pass them off as ours.
 */
import { AUTHOR_LABEL } from '../texts/author';
import { element } from './dom';
import type { ViewModel } from './store';

interface AuthorNote {
  readonly element: HTMLDivElement;
  readonly update: (model: ViewModel) => void;
}

/** The text of the link for the result on screen; undefined without a result or without text. */
function authorTextOf({
  parsed,
  result,
}: ViewModel):
  { readonly title?: string | undefined; readonly desc?: string | undefined } | undefined {
  const { state } = parsed;
  if (state === undefined || result === undefined) {
    return undefined;
  }
  return state.title === undefined && state.desc === undefined
    ? undefined
    : { title: state.title, desc: state.desc };
}

function createAuthorNote(): AuthorNote {
  const root = element('div', 'author-note');
  root.hidden = true;
  root.setAttribute('role', 'group');
  const label = element('p', 'author-note__label', AUTHOR_LABEL);
  label.id = 'author-note-label';
  root.setAttribute('aria-labelledby', label.id);
  const title = element('p', 'author-note__title');
  const desc = element('p', 'author-note__desc');
  root.append(label, title, desc);
  return {
    element: root,
    update: (model) => {
      const texts = authorTextOf(model);
      root.hidden = texts === undefined;
      // `textContent`: whatever the text holds is text, never markup.
      title.textContent = texts?.title ?? '';
      title.hidden = texts?.title === undefined;
      desc.textContent = texts?.desc ?? '';
      desc.hidden = texts?.desc === undefined;
    },
  };
}

/** Moves the note into the card of the scenario shown, as the share bar does. */
function createAuthorNotes(): (model: ViewModel, scenario: HTMLElement) => void {
  const note = createAuthorNote();
  return (model, scenario) => {
    const card = scenario.querySelector('.result');
    if (card !== null && note.element.parentElement !== card) {
      card.prepend(note.element);
    }
    note.update(model);
  };
}

export { createAuthorNote, createAuthorNotes, authorTextOf };
