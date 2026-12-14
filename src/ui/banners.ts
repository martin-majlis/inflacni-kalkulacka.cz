/**
 * Page banners about the link that was read: newer data give another number (UC-03 A1), its data
 * version does not exist (A2), items of its list were ignored or summed (UC-02). A link without
 * `data` (A3) needs none: the store uses the current version and `ui/history` writes it to the URL.
 */
import type { SingleResult } from '../calc/convert';
import type { GrowthResult } from '../calc/growth';
import type { MultiResult } from '../calc/multi';
import { fmtKc, fmtPercent } from '../format/number';
import {
  describeDuplicateYear,
  describeError,
  describeIgnored,
  describeMissingVersion,
  describeMoreDuplicates,
  describeNewerData,
  LINK_LONG,
  LINK_TOO_LONG,
} from '../texts/errors';
import type { ParsedQuery } from '../url/types';
import { renderNotice } from './errors';
import { linkLength, shareQuery } from './share';
import { ANNOUNCE_DELAY_MS } from './single-result';
import type { Change, ViewModel } from './store';

const TITLE_WARNING = 'Upozornění';
const TITLE_NEWER = 'Jsou k dispozici novější data';
const RECOMPUTE = 'Přepočítat s aktuálními daty';
const ROWS_MARKED = 'Chybné řádky jsou označené v tabulce.';
/** Years entered more than once that get a line of their own. */
const DUPLICATES_LISTED = 3;

interface NewerView {
  readonly text: string;
  /** Id of the current data version. */
  readonly versionId: string;
}

/** The big number of a result: the amount, the sum in prices of the target year, or the change. */
function headline(result: SingleResult | MultiResult | GrowthResult): string {
  if ('realPct' in result) {
    return result.realPct === null ? fmtKc(result.realAbs) : fmtPercent(result.realPct);
  }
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

interface NewerNotice {
  readonly node: HTMLElement;
  /** Another number changes the text only: the button stays the same element. */
  readonly update: (view: NewerView) => void;
}

function newerNotice(view: NewerView, onRecompute: OnRecompute): NewerNotice {
  let { versionId } = view;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--secondary';
  button.textContent = RECOMPUTE;
  button.addEventListener('click', () => {
    onRecompute(versionId);
  });
  const node = renderNotice({
    kind: 'info',
    title: TITLE_NEWER,
    lines: [view.text],
    actions: [button],
  });
  // The line after the title.
  const line = node.children[1];
  return {
    node,
    update: (next) => {
      ({ versionId } = next);
      if (line !== undefined) {
        line.textContent = next.text;
      }
    },
  };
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
  let notice: NewerNotice | undefined;
  // A blur shows the newest number between the press and the release of a click on the button, so
  // the button must not be replaced then (IKA-78).
  const show = (view: NewerView | undefined): void => {
    if (view?.text === text) {
      return;
    }
    text = view?.text;
    host.hidden = view === undefined;
    if (view === undefined) {
      notice = undefined;
      host.replaceChildren();
    } else if (notice === undefined) {
      notice = newerNotice(view, onRecompute);
      host.replaceChildren(notice.node);
    } else {
      notice.update(view);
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

/** OQ-05: the link is long, or too long to be written and copied. */
function linkNotices(model: ViewModel): HTMLElement[] {
  const url = new URL(window.location.href);
  url.search = shareQuery(model, url.href) ?? model.query;
  const length = linkLength(url.href);
  if (length === 'ok') {
    return [];
  }
  const lines = [length === 'long' ? LINK_LONG : LINK_TOO_LONG];
  return [renderNotice({ kind: 'warning', title: TITLE_WARNING, lines })];
}

/** `inTable`: the rows with errors are marked in the table, which also numbers them. */
function warningNotices(
  { warnings, duplicateYears }: ParsedQuery,
  inTable: boolean,
): HTMLElement[] {
  const nodes: HTMLElement[] = [];
  if (warnings.length > 0) {
    const lines = [
      describeIgnored(warnings.length),
      ...(inTable ? [ROWS_MARKED] : warnings.map((warning) => describeError(warning).text)),
    ];
    nodes.push(renderNotice({ kind: 'warning', title: TITLE_WARNING, lines }));
  }
  if (duplicateYears.length > 0) {
    const lines = duplicateYears
      .slice(0, DUPLICATES_LISTED)
      .map((duplicate) => describeDuplicateYear(duplicate));
    const hidden = duplicateYears.length - DUPLICATES_LISTED;
    if (hidden > 0) {
      lines.push(describeMoreDuplicates(hidden));
    }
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
): (model: ViewModel, change: Change, inTable: boolean) => HTMLElement[] {
  const newer = createNewerBanner(onRecompute);
  let missing: string | undefined;
  return (model, change, inTable) => {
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
    return [
      ...warning,
      ...linkNotices(model),
      ...warningNotices(model.parsed, inTable),
      newer(model, change),
    ];
  };
}

export { createVersionBanners };
