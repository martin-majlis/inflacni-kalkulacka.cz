/**
 * "Přidat název a popis" (UC-13): the optional `title` and `desc` of a calculation, two fields in a
 * collapsed block that is shared by all scenarios, so that nothing is lost when one is switched for
 * another. The text is cleaned by the URL parser; here it only goes to and from the URL.
 */
import { AUTHOR_FIELDS } from '../texts/author';
import { DESC_LIMIT, TITLE_LIMIT, cleanText } from '../url/text';
import { element } from './dom';
import { field } from './form-controls';
import type { OnChange } from './form-controls';
import type { Change, ViewModel } from './store';

interface AuthorFields {
  readonly element: HTMLDetailsElement;
  readonly update: (model: ViewModel, change: Change) => void;
}

type Text = HTMLInputElement | HTMLTextAreaElement;

/** What the fields show: the cleaned text of the query, also when the query has errors. */
function textsOf({ query }: ViewModel): Readonly<Record<'title' | 'desc', string>> {
  const params = new URLSearchParams(query);
  return {
    title: cleanText(params.get('title') ?? undefined, TITLE_LIMIT) ?? '',
    desc: cleanText(params.get('desc') ?? undefined, DESC_LIMIT) ?? '',
  };
}

function control(name: 'title' | 'desc'): Text {
  const node = name === 'title' ? element('input', 'input') : element('textarea', 'input');
  node.id = `author-${name}`;
  node.name = name;
  // Counts UTF-16 units, so astral characters (emoji) fill it faster than the code point limit of
  // the URL, which is the one that decides; text cut there is cut in the URL as well.
  node.maxLength = name === 'title' ? TITLE_LIMIT : DESC_LIMIT;
  node.autocomplete = 'off';
  if (node instanceof HTMLInputElement) {
    node.type = 'text';
    node.enterKeyHint = 'done';
  } else {
    node.rows = 3;
  }
  return node;
}

function createAuthorFields(onChange: OnChange): AuthorFields {
  const title = control('title');
  const desc = control('desc');
  const root = element('details', 'author-fields');
  const summary = element('summary', '', AUTHOR_FIELDS.summary);
  const hint = element('p', 'field__hint', AUTHOR_FIELDS.hint);
  const body = element('div', 'author-fields__body stack');
  body.append(hint, field(AUTHOR_FIELDS.title, title), field(AUTHOR_FIELDS.desc, desc));
  root.append(summary, body);
  const FIELDS = [
    [title, 'title'],
    [desc, 'desc'],
  ] as const;
  for (const [text] of FIELDS) {
    // An empty text removes the parameter.
    const patch = (): Record<string, string | undefined> => ({
      [text.name]: text.value.trim() === '' ? undefined : text.value,
    });
    text.addEventListener('input', () => {
      onChange(patch(), 'input');
    });
    text.addEventListener('change', () => {
      onChange(patch(), 'commit');
    });
  }
  return {
    element: root,
    update: (model, change) => {
      const texts = textsOf(model);
      if (change === 'load' && (texts.title !== '' || texts.desc !== '')) {
        root.open = true;
      }
      // The user is typing: the field already is ahead of the state.
      if (change !== 'input') {
        for (const [text, name] of FIELDS) {
          if (text.value !== texts[name]) {
            text.value = texts[name];
          }
        }
      }
    },
  };
}

export { createAuthorFields };
