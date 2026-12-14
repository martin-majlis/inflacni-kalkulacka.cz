import './styles/index.css';
import { createDataLoader } from './data/loader';
import type { ErrorFix } from './texts/errors';
import { syncHistory } from './ui/history';
import { render, renderLoadFailure } from './ui/render';
import { createStore } from './ui/store';

const store = createStore({ loader: createDataLoader() });

async function applyFix({ param, value }: ErrorFix): Promise<void> {
  try {
    await store.update({ [param]: value }, 'commit');
  } catch {
    renderLoadFailure();
  }
}

async function start(): Promise<void> {
  store.subscribe((model) => {
    render(model, (fix) => {
      void applyFix(fix);
    });
  });
  syncHistory(store, window, renderLoadFailure);
  try {
    await store.load(window.location.search);
  } catch {
    renderLoadFailure();
  }
}

await start();
