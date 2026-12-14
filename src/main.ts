import './styles/index.css';
import { createDataLoader } from './data/loader';
import { syncHistory } from './ui/history';
import { createMetaUpdater } from './ui/meta';
import { createRenderer, renderLoadFailure } from './ui/render';
import { createStore } from './ui/store';
import type { Change, ParamPatch } from './ui/store';

const store = createStore({ loader: createDataLoader() });

async function apply(patch: ParamPatch, change: Exclude<Change, 'load'>): Promise<void> {
  try {
    await store.update(patch, change);
  } catch {
    renderLoadFailure();
  }
}

async function start(): Promise<void> {
  store.subscribe(
    createRenderer((patch, change) => {
      void apply(patch, change);
    }),
  );
  syncHistory(store, window, renderLoadFailure);
  store.subscribe(createMetaUpdater(document, window));
  try {
    await store.load(window.location.search);
  } catch {
    renderLoadFailure();
  }
}

await start();
