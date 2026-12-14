/**
 * Synchronisation of the store with the address bar and the browser history (OQ-03, AC-03.4).
 * Editing rewrites the current entry; a confirmed change adds an entry, so that "Back" returns the
 * previously confirmed state. Only the query is written: the path (e.g. /beta/) is kept.
 */
import { modeOf } from './scenario-memory';
import { linkLength, shareQuery } from './share';
import type { Change, Store, ViewModel } from './store';

/** Delay of the URL update while the user is editing. */
const REPLACE_DELAY_MS = 150;
/** At most one new history entry per this interval; quicker confirmations share the entry. */
const PUSH_INTERVAL_MS = 1000;

type Timer = ReturnType<typeof setTimeout> | undefined;

/** What has been written to the address bar of one window. */
class AddressBar {
  private readonly win: Window;
  /** `location.search` last read or written. */
  private current: string;
  /** Query of the last confirmed state, restored into the entry before a new one is added. */
  private confirmed: string;
  private pending: Timer;
  /** Set for `PUSH_INTERVAL_MS` after a new entry was added. */
  private cooling: Timer;

  constructor(win: Window) {
    this.win = win;
    this.current = win.location.search;
    this.confirmed = win.location.search;
  }

  /** Reacts to one change of the store; `query` is undefined when the URL must not change. */
  apply(query: string | undefined, change: Change): void {
    clearTimeout(this.pending);
    if (query !== undefined && change === 'input') {
      this.pending = setTimeout(() => {
        this.write('replaceState', query);
      }, REPLACE_DELAY_MS);
    } else if (query !== undefined && change === 'commit') {
      this.commit(query);
    } else if (change === 'load') {
      if (query !== undefined) {
        this.write('replaceState', query);
      }
      this.confirmed = this.win.location.search;
    }
  }

  /** Takes over the query of a history entry; false when it did not change (skip link). */
  popped(): boolean {
    const { search } = this.win.location;
    if (search === this.current) {
      return false;
    }
    this.cancel();
    this.current = search;
    this.confirmed = search;
    return true;
  }

  /** Drops the delayed update and the push interval. */
  cancel(): void {
    clearTimeout(this.pending);
    clearTimeout(this.cooling);
    this.cooling = undefined;
  }

  private urlFor(query: string): URL {
    const url = new URL(this.win.location.href);
    url.search = query;
    return url;
  }

  private write(method: 'pushState' | 'replaceState', query: string): void {
    this.win.history[method](null, '', this.urlFor(query).href);
    this.current = this.win.location.search;
  }

  private commit(query: string): void {
    const next = this.urlFor(query).search;
    if (next !== this.confirmed && this.cooling === undefined) {
      this.write('replaceState', this.confirmed);
      this.write('pushState', query);
      this.cooling = setTimeout(() => {
        this.cooling = undefined;
      }, PUSH_INTERVAL_MS);
    } else {
      this.write('replaceState', query);
    }
    this.confirmed = next;
  }
}

/**
 * What is written without a result. A list of the multi scenario and the two values of the "real
 * change" one are written as typed, errors and all, so that nothing is lost by a reload. A scenario switch is written too: the address would
 * otherwise keep the scenario that was left, and a reload would show that one with other numbers
 * (IKA-16 review).
 */
function unsharedQuery(model: ViewModel, win: Window, change: Change): string | undefined {
  if (change === 'load') {
    return undefined;
  }
  // A year the series does not have is a whole entry: a change of the series must not undo it.
  const { errors } = model.parsed;
  const outside = errors.length > 0 && errors.every((error) => error.code === 'YEAR_OUT_OF_RANGE');
  if (modeOf(model) !== 'single' || outside) {
    return model.query;
  }
  const shown = new URLSearchParams(win.location.search);
  const next = new URLSearchParams(model.query);
  const switched = ['mode', 'series'].some((name) => next.get(name) !== shown.get(name));
  return change === 'commit' && switched ? model.query : undefined;
}

/** A link over the hard limit is not written to the address bar (OQ-05). */
function writableQuery(model: ViewModel, win: Window, change: Change): string | undefined {
  const query = shareQuery(model, win.location.href) ?? unsharedQuery(model, win, change);
  if (query === undefined) {
    return undefined;
  }
  const url = new URL(win.location.href);
  url.search = query;
  return linkLength(url.href) === 'too_long' ? undefined : query;
}

/**
 * Writes the changes of the store to the URL and loads the store on `popstate`. Call it before the
 * first `store.load`. `onError` gets failures of loading a state from history. Returns a disposer.
 */
function syncHistory(store: Store, win: Window, onError: (error: unknown) => void): () => void {
  const bar = new AddressBar(win);
  store.subscribe((model, change) => {
    bar.apply(writableQuery(model, win, change), change);
  });

  const onPopState = async (): Promise<void> => {
    if (!bar.popped()) {
      return;
    }
    try {
      await store.load(win.location.search);
    } catch (error) {
      onError(error);
    }
  };
  const listener = (): void => {
    void onPopState();
  };
  win.addEventListener('popstate', listener);

  return () => {
    bar.cancel();
    win.removeEventListener('popstate', listener);
  };
}

export { PUSH_INTERVAL_MS, REPLACE_DELAY_MS, syncHistory };
