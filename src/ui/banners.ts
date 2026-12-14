/**
 * Page banners about the link that was read: newer data give another number (UC-03 A1), its data
 * version does not exist (A2), items of its list were ignored or summed (UC-02). A link without
 * `data` (A3) needs none: the store uses the current version and `ui/history` writes it to the URL.
 */
import type { SingleResult } from '../calc/convert';
import type { MultiResult } from '../calc/multi';
import { fmtKc } from '../format/number';
import {
  describeDuplicateYear,
  describeError,
  describeIgnored,
  describeMissingVersion,
  describeNewerData,
} from '../texts/errors';
import type { ParsedQuery } from '../url/types';
import { renderNotice } from './errors';
import { ANNOUNCE_DELAY_MS } from './single-result';
import type { Change, ViewModel } from './store';

const TITLE_WARNING = 'Upozornění';
const TITLE_NEWER = 'Jsou k dispozici novější data';
const RECOMPUTE = 'Přepočítat s aktuálními daty';

interface NewerView {
  readonly text: string;
  /** Id of the current data version. */
  readonly versionId: string;
}

/** The big number of a result: the amount, or the sum in prices of the target year. */
function headline(result: SingleResult | MultiResult): string {
  return fmtKc('rows' in result ? result.realSum : result.result);
}

/** A1: what the current data give; undefined when the number on screen would be the same. */
function newerView({ result, version, newer }: ViewModel): NewerView | undefined {
  if (result === undefined || newer === undefined) {
    return undefined;
  }
  const oldAmount = headline(result);
  const newAmount = headline(newer.result);
  if (oldAmount === newAmount) {
    return undefined;
  }
  const text = describeNewerData({
    published: version.published,
    currentPublished: newer.version.published,
    oldAmount,
    newAmount,
  });
  return { text, versionId: newer.version.id };
}

type OnRecompute = (versionId: string) => void;

function newerNotice({ text, versionId }: NewerView, onRecompute: OnRecompute): HTMLElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--secondary';
  button.textContent = RECOMPUTE;
  button.addEventListener('click', () => {
    onRecompute(versionId);
  });
  return renderNotice({ kind: 'info', title: TITLE_NEWER, lines: [text], actions: [button] });
}

/**
 * The A1 banner in a node of its own, which stays in the page. While the user types, it changes
 * only after a pause, so that a screen reader does not read the number after every key (NF-07).
 */
function createNewerBanner(
  onRecompute: OnRecompute,
): (model: ViewModel, change: Change) => HTMLElement {
  const host = document.createElement('div');
  // Its content does not count when `ui/render` looks for changed notices.
  host.dataset.key = 'newer';
  host.hidden = true;
  let text: string | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  const show = (view: NewerView | undefined): void => {
    if (view?.text !== text) {
      text = view?.text;
      host.hidden = view === undefined;
      host.replaceChildren(...(view === undefined ? [] : [newerNotice(view, onRecompute)]));
    }
  };
  return (model, change) => {
    const view = newerView(model);
    clearTimeout(pending);
    if (change === 'input') {
      pending = setTimeout(() => {
        show(view);
      }, ANNOUNCE_DELAY_MS);
    } else {
      show(view);
    }
    return host;
  };
}

function warningNotices({ warnings, duplicateYears }: ParsedQuery): HTMLElement[] {
  const nodes: HTMLElement[] = [];
  if (warnings.length > 0) {
    const lines = [
      describeIgnored(warnings.length),
      ...warnings.map((warning) => describeError(warning).text),
    ];
    nodes.push(renderNotice({ kind: 'warning', title: TITLE_WARNING, lines }));
  }
  if (duplicateYears.length > 0) {
    const lines = duplicateYears.map((duplicate) => describeDuplicateYear(duplicate));
    nodes.push(renderNotice({ kind: 'info', title: 'Informace', lines }));
  }
  return nodes;
}

/**
 * The banners of one page. The missing data version of a link is reported until another state is
 * loaded: the first change rewrites `data`, but the numbers still are not those of the link.
 */
function createVersionBanners(
  onRecompute: OnRecompute,
): (model: ViewModel, change: Change) => HTMLElement[] {
  const newer = createNewerBanner(onRecompute);
  let missing: string | undefined;
  return (model, change) => {
    const { version } = model.parsed;
    if (version.status === 'missing-used-newer') {
      missing = describeMissingVersion(version.requested ?? '', version.versionId);
    } else if (change === 'load') {
      missing = undefined;
    }
    const warning =
      missing === undefined
        ? []
        : [renderNotice({ kind: 'warning', title: TITLE_WARNING, lines: [missing] })];
    return [...warning, ...warningNotices(model.parsed), newer(model, change)];
  };
}

export { createVersionBanners };
