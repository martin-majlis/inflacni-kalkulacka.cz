/**
 * Synchronisation of the store with the address bar and the browser history (OQ-03, AC-03.4).
 * Editing rewrites the current entry; a confirmed change adds an entry, so that "Back" returns the
 * previously confirmed state. Only the query is written: the path (e.g. /beta/) is kept.
 */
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

  /** Reacts to one change of the store; `canonical` is undefined when the URL must not change. */
  apply(canonical: string | undefined, change: Change): void {
    clearTimeout(this.pending);
    if (canonical !== undefined && change === 'input') {
      this.pending = setTimeout(() => {
        this.write('replaceState', canonical);
      }, REPLACE_DELAY_MS);
    } else if (canonical !== undefined && change === 'commit') {
      this.commit(canonical);
    } else if (change === 'load') {
      if (canonical !== undefined) {
        this.write('replaceState', canonical);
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
 * A scenario switch is written even when its inputs have errors: the address would otherwise keep
 * the scenario that was left, and a reload would show that one with other numbers (IKA-16 review).
 * A link with ignored items is never rewritten (UC-02/A5).
 */
function switchedQuery(
  { query, parsed }: ViewModel,
  win: Window,
  change: Change,
): string | undefined {
  const mode = new URLSearchParams(query).get('mode');
  const shown = new URLSearchParams(win.location.search).get('mode');
  const switched = change === 'commit' && mode !== null && mode !== shown;
  return switched && parsed.warnings.length === 0 ? query : undefined;
}

/**
 * Writes the changes of the store to the URL and loads the store on `popstate`. Call it before the
 * first `store.load`. `onError` gets failures of loading a state from history. Returns a disposer.
 */
function syncHistory(store: Store, win: Window, onError: (error: unknown) => void): () => void {
  const bar = new AddressBar(win);
  store.subscribe((model, change) => {
    bar.apply(model.canonical ?? switchedQuery(model, win, change), change);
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
