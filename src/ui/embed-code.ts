/**
 * "Embed on a website" (UC-10) under a chart: collapsed, the code to copy in a read-only field.
 * The code is made when the section is opened, from the result on screen at that time.
 */
import {
  EMBED_COPIED,
  EMBED_COPY,
  EMBED_COPY_FAILED,
  EMBED_HINT,
  EMBED_LABEL,
  EMBED_NOTE,
  EMBED_SUMMARY,
} from '../texts/embed';
import { writtenText } from './clipboard';
import { element } from './dom';

/** The code of the result on screen; undefined when there is none. */
type CodeSource = () => string | undefined;

interface EmbedControl {
  readonly element: HTMLDetailsElement;
  /** The page tells where the code of its result comes from; the field follows if it is open. */
  readonly show: (source?: CodeSource) => void;
}

interface Parts {
  readonly root: HTMLDetailsElement;
  readonly field: HTMLTextAreaElement;
  readonly button: HTMLButtonElement;
  readonly status: HTMLElement;
}

function createParts(): Parts {
  const root = element('details', 'embed-code');
  const field = element('textarea', 'embed-code__field');
  field.readOnly = true;
  field.rows = 7;
  field.spellcheck = false;
  const label = element('label', 'embed-code__label', `${EMBED_LABEL} `);
  label.append(field);
  const button = element('button', 'btn btn--secondary', EMBED_COPY);
  button.type = 'button';
  const status = element('p', 'chart__status');
  status.setAttribute('role', 'status');
  const row = element('div', 'chart__actions');
  row.append(button, status);
  root.append(
    element('summary', '', EMBED_SUMMARY),
    element('p', 'embed-code__hint', EMBED_HINT),
    label,
    row,
    element('p', 'embed-code__note muted', EMBED_NOTE),
  );
  return { root, field, button, status };
}

function createEmbedControl(): EmbedControl {
  const { root, field, button, status } = createParts();
  let source: CodeSource | undefined;
  const refresh = (): void => {
    status.textContent = '';
    if (root.open) {
      field.value = source?.() ?? '';
    }
  };
  root.addEventListener('toggle', refresh);
  field.addEventListener('focus', () => {
    field.select();
  });
  button.addEventListener('click', () => {
    refresh();
    void (async () => {
      const copied = await writtenText(navigator.clipboard, field.value);
      field.select();
      status.textContent = copied ? EMBED_COPIED : EMBED_COPY_FAILED;
    })();
  });
  return {
    element: root,
    show: (next) => {
      source = next;
      root.hidden = next === undefined;
      refresh();
    },
  };
}

export { createEmbedControl };
export type { EmbedControl };
