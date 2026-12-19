/**
 * "Copy link" and "Share" (UC-03) and "copy the sentence with its citation" (UC-05). The link is the query of the result on screen, which is also
 * what `ui/history` writes to the address bar (AC-03.2).
 */
import type { Citation } from '../texts/citation';
import { PARAMS } from '../url/types';
import { citationOf } from './citation-model';
import { writtenRich, writtenText } from './clipboard';
import type { ClipboardTarget } from './clipboard';
import { element } from './dom';
import type { ViewModel } from './store';

/** OQ-05: a longer link is warned about; over the hard limit it is neither written nor copied. */
const SOFT_LIMIT = 2000;
const HARD_LIMIT = 8000;

type LinkLength = 'ok' | 'long' | 'too_long';

function linkLength(url: string): LinkLength {
  if (url.length > HARD_LIMIT) {
    return 'too_long';
  }
  return url.length > SOFT_LIMIT ? 'long' : 'ok';
}

const COPIED = 'Odkaz zkopírován';
const TOO_LONG = 'Odkaz je příliš dlouhý, nejde zkopírovat ani sdílet.';
const COPY_FAILED = 'Odkaz se nepodařilo zkopírovat. Zkopírujte ho z pole.';
const CITED = 'Věta s citací zkopírována';
/** A5. */
const CITE_FAILED = 'Kopírování není dostupné. Zkopírujte Ctrl+C označený text z pole.';

/** The parts of `navigator` used here; both are missing in some browsers and without HTTPS. */
interface ShareTarget {
  readonly clipboard?: ClipboardTarget | undefined;
  readonly share?: ((data: Readonly<{ title: string; url: string }>) => Promise<void>) | undefined;
}

interface ShareBar {
  readonly element: HTMLDivElement;
  /** `url` and `citation` of the result on screen; undefined when there is nothing to share. */
  readonly update: (url: string | undefined, citation?: Citation) => void;
}

const KNOWN: ReadonlySet<string> = new Set(PARAMS);

/** `:` and `,` stay readable, as in a canonical query (4.5); the query means the same. */
const readable = (query: string): string =>
  query.replaceAll(/%3A/giu, ':').replaceAll(/%2C/giu, ',');

/**
 * The query as it is, with the data version that was used (UC-03 A2, A3) and without foreign
 * parameters such as `utm_*` (4.5.8).
 */
function typedQuery({ query, version }: ViewModel): string {
  const params = new URLSearchParams(query);
  const foreign = [...params.keys()].filter((name) => !KNOWN.has(name));
  if (foreign.length === 0 && params.get('data') === version.id) {
    return readable(query);
  }
  for (const name of foreign) {
    params.delete(name);
  }
  params.set('data', version.id);
  return readable(params.toString());
}

/** The address `href` with `query` and without the fragment (skip link). */
function addressOf(href: string, query: string): string {
  const url = new URL(href);
  url.search = query;
  url.hash = '';
  return url.href;
}

/**
 * The query that reproduces the screen at the address `href`; undefined without a result. It is the
 * canonical one, or the typed one when a rewrite would lose ignored items (UC-02/A5) or the single
 * amounts of duplicate years. The latter are summed after all when the link would be over the hard
 * limit: a link with the sums is better than none.
 */
function shareQuery(model: ViewModel, href: string): string | undefined {
  const { parsed, canonical, summed } = model;
  if (parsed.state === undefined) {
    return undefined;
  }
  if (canonical !== undefined) {
    return canonical;
  }
  const typed = typedQuery(model);
  return summed !== undefined && linkLength(addressOf(href, typed)) === 'too_long' ? summed : typed;
}

const AUTHOR_PARAMS: ReadonlySet<string> = new Set(['title', 'desc']);

/** The address without the text of the link's author, which the tags must not carry. */
function withoutAuthor(address: string): string {
  const url = new URL(address);
  // Not `URLSearchParams`: it would write `:` and `,` of the other parameters differently.
  url.search = url.search
    .slice(1)
    .split('&')
    .filter((pair) => !AUTHOR_PARAMS.has(pair.split('=')[0] ?? ''))
    .join('&');
  return url.href;
}

/** The address `href` with the query of the result. */
function shareUrl(model: ViewModel, href: string): string | undefined {
  const query = shareQuery(model, href);
  return query === undefined ? undefined : addressOf(href, query);
}

function button(kind: 'primary' | 'secondary', label: string): HTMLButtonElement {
  const node = element('button', `btn btn--${kind}`, label);
  node.type = 'button';
  return node;
}

/** The button of UC-05, its short citation and the field used when copying fails. */
function createCitationParts() {
  const cite = button('secondary', 'Kopírovat větu s citací');
  const source = element('p', 'share__source');
  const text = element('textarea', 'input share__text');
  text.readOnly = true;
  text.hidden = true;
  text.rows = 7;
  text.setAttribute('aria-label', 'Věta s citací');
  return { cite, source, text };
}

/** The elements of the bar; `reset`, `confirm` and `fallBack` say what happened. */
function createParts() {
  const copy = button('primary', 'Kopírovat odkaz');
  const { cite, source, text } = createCitationParts();
  const share = button('secondary', 'Sdílet');
  const status = element('p', 'share__status');
  status.setAttribute('role', 'status');
  const field = element('input', 'input share__field');
  field.readOnly = true;
  field.hidden = true;
  field.setAttribute('aria-label', 'Odkaz na výsledek');
  const root = element('div', 'result__actions share');
  root.append(copy, cite, share, status, field, text, source);

  const reset = (): void => {
    delete copy.dataset.state;
    delete cite.dataset.state;
    status.textContent = '';
    field.hidden = true;
    text.hidden = true;
  };
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
  const confirm = (done: HTMLButtonElement, message: string): void => {
    done.dataset.state = 'done';
    status.textContent = message;
  };
  /** It could not be handed over: it is shown selected, to be copied by hand. */
  const fallBack = (
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
    box: HTMLInputElement | HTMLTextAreaElement,
    value: string,
    message: string,
  ): void => {
    box.value = value;
    box.hidden = false;
    box.focus();
    box.select();
    box.scrollTop = 0;
    status.textContent = message;
  };
  return { root, copy, cite, share, status, source, field, text, reset, confirm, fallBack };
}

/** False when sharing failed; closing the share sheet is no failure. */
async function shared(target: ShareTarget, url: string): Promise<boolean> {
  try {
    // Not `document.title`: it ends with the title of the link's author.
    const title =
      document.querySelector('meta[property="og:title"]')?.getAttribute('content') ??
      document.title;
    await target.share?.({ title, url });
  } catch (error) {
    return error instanceof Error && error.name === 'AbortError';
  }
  return true;
}

type Parts = ReturnType<typeof createParts>;

/** What each button does; `current` tells whether the result is still the one of the click. */
function createActions(
  target: ShareTarget,
  // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- DOM elements are mutable
  parts: Parts,
  current: () => string | undefined,
) {
  const { copy, cite, field, text, reset, confirm, fallBack } = parts;
  return {
    copyLink: async (url: string): Promise<void> => {
      reset();
      if (!(await writtenText(target.clipboard, url))) {
        fallBack(field, url, COPY_FAILED);
      } else if (url === current()) {
        // Otherwise the state has changed meanwhile: it would be about another link.
        confirm(copy, COPIED);
      }
    },
    copyCitation: async (url: string, citation: Citation): Promise<void> => {
      reset();
      if (!(await writtenRich(target.clipboard, citation))) {
        fallBack(text, citation.text, CITE_FAILED);
      } else if (url === current()) {
        confirm(cite, CITED);
      }
    },
    shareLink: async (url: string): Promise<void> => {
      reset();
      if (!(await shared(target, url))) {
        fallBack(field, url, COPY_FAILED);
      }
    },
  };
}

function createShareBar(target: ShareTarget = navigator): ShareBar {
  const parts = createParts();
  const { root, copy, cite, share, status, source, reset } = parts;
  share.hidden = target.share === undefined;
  let current: string | undefined;
  let cited: Citation | undefined;
  const { copyLink, copyCitation, shareLink } = createActions(target, parts, () => current);

  copy.addEventListener('click', () => {
    if (current !== undefined) {
      void copyLink(current);
    }
  });
  cite.addEventListener('click', () => {
    if (current !== undefined && cited !== undefined) {
      void copyCitation(current, cited);
    }
  });
  share.addEventListener('click', () => {
    if (current !== undefined) {
      void shareLink(current);
    }
  });

  return {
    element: root,
    update: (url, citation) => {
      cited = citation;
      cite.hidden = citation === undefined;
      source.hidden = citation === undefined;
      source.textContent = citation?.short ?? '';
      if (url !== current) {
        current = url;
        reset();
        const blocked = url !== undefined && linkLength(url) === 'too_long';
        copy.disabled = blocked;
        cite.disabled = blocked;
        share.disabled = blocked;
        status.textContent = blocked ? TOO_LONG : '';
      }
    },
  };
}

/**
 * The share bar of the page: it moves into the result card of the scenario shown, which is hidden
 * when there is no result.
 */
function createSharing(): (model: ViewModel, scenario: HTMLElement) => void {
  const bar = createShareBar();
  return (model, scenario) => {
    const card = scenario.querySelector('.result');
    if (card !== null && bar.element.parentElement !== card) {
      card.append(bar.element);
    }
    const url = shareUrl(model, window.location.href);
    bar.update(url, url === undefined ? undefined : citationOf(model, url));
  };
}

export { createShareBar, createSharing, linkLength, shareQuery, shareUrl, withoutAuthor };
export type { ShareTarget };
