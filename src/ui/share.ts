/**
 * "Copy link" and "Share" (UC-03). The link is the query of the result on screen, which is also
 * what `ui/history` writes to the address bar (AC-03.2).
 */
import { PARAMS } from '../url/types';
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

/** The parts of `navigator` used here; both are missing in some browsers and without HTTPS. */
interface ShareTarget {
  readonly clipboard?: { readonly writeText: (text: string) => Promise<void> } | undefined;
  readonly share?: ((data: Readonly<{ title: string; url: string }>) => Promise<void>) | undefined;
}

interface ShareBar {
  readonly element: HTMLDivElement;
  /** `url` of the result on screen; undefined when there is nothing to share. */
  readonly update: (url: string | undefined) => void;
}

const KNOWN: ReadonlySet<string> = new Set(PARAMS);

/**
 * The query that reproduces the screen; undefined without a result. It is the canonical one, or,
 * when a rewrite would lose ignored items (UC-02/A5), the query as it is with the data version
 * that was used (UC-03 A2, A3) and without foreign parameters such as `utm_*` (4.5.8).
 */
function shareQuery({ parsed, canonical, query, version }: ViewModel): string | undefined {
  if (parsed.state === undefined) {
    return undefined;
  }
  if (canonical !== undefined) {
    return canonical;
  }
  const params = new URLSearchParams(query);
  const foreign = [...params.keys()].filter((name) => !KNOWN.has(name));
  if (foreign.length === 0 && params.get('data') === version.id) {
    return query;
  }
  for (const name of foreign) {
    params.delete(name);
  }
  params.set('data', version.id);
  return params.toString();
}

/** The address `href` with the query of the result and without the fragment (skip link). */
function shareUrl(model: ViewModel, href: string): string | undefined {
  const query = shareQuery(model);
  if (query === undefined) {
    return undefined;
  }
  const url = new URL(href);
  url.search = query;
  url.hash = '';
  return url.href;
}

function button(kind: 'primary' | 'secondary', label: string): HTMLButtonElement {
  const node = element('button', `btn btn--${kind}`, label);
  node.type = 'button';
  return node;
}

/** The elements of the bar; `reset`, `confirm` and `fallBack` say what happened to the link. */
function createParts() {
  const copy = button('primary', 'Kopírovat odkaz');
  const share = button('secondary', 'Sdílet');
  const status = element('p', 'share__status');
  status.setAttribute('role', 'status');
  const field = element('input', 'input share__field');
  field.readOnly = true;
  field.hidden = true;
  field.setAttribute('aria-label', 'Odkaz na výsledek');
  const root = element('div', 'result__actions share');
  root.append(copy, share, status, field);

  const reset = (): void => {
    delete copy.dataset.state;
    status.textContent = '';
    field.hidden = true;
  };
  const confirm = (): void => {
    copy.dataset.state = 'done';
    status.textContent = COPIED;
  };
  /** The link could not be handed over: it is shown selected, to be copied by hand. */
  const fallBack = (url: string): void => {
    field.value = url;
    field.hidden = false;
    field.focus();
    field.select();
    status.textContent = COPY_FAILED;
  };
  return { root, copy, share, status, reset, confirm, fallBack };
}

/** False when there is no clipboard or writing is refused. */
async function written({ clipboard }: ShareTarget, url: string): Promise<boolean> {
  try {
    await clipboard?.writeText(url);
  } catch {
    return false;
  }
  return clipboard !== undefined;
}

/** False when sharing failed; closing the share sheet is no failure. */
async function shared(target: ShareTarget, url: string): Promise<boolean> {
  try {
    await target.share?.({ title: document.title, url });
  } catch (error) {
    return error instanceof Error && error.name === 'AbortError';
  }
  return true;
}

function createShareBar(target: ShareTarget = navigator): ShareBar {
  const { root, copy, share, status, reset, confirm, fallBack } = createParts();
  share.hidden = target.share === undefined;
  let current: string | undefined;

  const copyLink = async (url: string): Promise<void> => {
    reset();
    if (!(await written(target, url))) {
      fallBack(url);
    } else if (url === current) {
      // Otherwise the state has changed meanwhile: it would be about another link.
      confirm();
    }
  };
  const shareLink = async (url: string): Promise<void> => {
    reset();
    if (!(await shared(target, url))) {
      fallBack(url);
    }
  };

  copy.addEventListener('click', () => {
    if (current !== undefined) {
      void copyLink(current);
    }
  });
  share.addEventListener('click', () => {
    if (current !== undefined) {
      void shareLink(current);
    }
  });

  return {
    element: root,
    update: (url) => {
      if (url !== current) {
        current = url;
        reset();
        const blocked = url !== undefined && linkLength(url) === 'too_long';
        copy.disabled = blocked;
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
    bar.update(shareUrl(model, window.location.href));
  };
}

export { createShareBar, createSharing, linkLength, shareQuery, shareUrl };
export type { ShareTarget };
