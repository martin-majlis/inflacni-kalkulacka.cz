import '../styles/index.css';
import { createDataLoader } from '../data/loader';
import { createStore } from '../ui/store';
import { reportHeight } from './height';
import { applyTheme, useSiteBase } from './page';
import { readEmbedParams } from './params';
import { createEmbedRenderer, renderLoadFailure } from './render';

async function start(): Promise<void> {
  const { theme, search } = readEmbedParams(window.location.search);
  const root = document.querySelector<HTMLElement>('#embed');
  if (root === null) {
    return;
  }
  applyTheme(document, theme);
  useSiteBase(document);
  reportHeight(window);
  const store = createStore({ loader: createDataLoader() });
  store.subscribe(createEmbedRenderer(root, window.location.href));
  try {
    await store.load(search);
  } catch {
    renderLoadFailure(root);
  }
}

await start();
