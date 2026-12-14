/** The whole page over a data loader, driven through its controls, for tests without a browser. */
import { vi } from 'vitest';
import type { createDataLoader } from '../../src/data/loader';
import type { OnChange } from '../../src/ui/form-controls';
import { createRenderer } from '../../src/ui/render';
import { createStore } from '../../src/ui/store';
import { defined } from '../unit/url-helpers';
import { loader } from './v0-app';

const PAGE = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;

const find = (selector: string): HTMLElement =>
  defined(document.querySelector<HTMLElement>(selector) ?? undefined);

const input = (selector: string): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>(selector) ?? undefined);

async function openPage(search: string, data: ReturnType<typeof createDataLoader> = loader) {
  document.body.innerHTML = PAGE;
  const store = createStore({ loader: data });
  let done = Promise.resolve();
  let query = '';
  const onChange = vi.fn<OnChange>((patch, change) => {
    done = store.update(patch, change);
  });
  store.subscribe(createRenderer(onChange));
  store.subscribe((model) => {
    query = model.canonical ?? model.query;
  });
  await store.load(search);

  return {
    params: () => Object.fromEntries(new URLSearchParams(query)),
    /** Fires `type` on the element, after setting its value when one is given. */
    fire: async (selector: string, type: string, value?: string): Promise<void> => {
      if (value !== undefined) {
        input(selector).value = value;
      }
      find(selector).dispatchEvent(new Event(type, { cancelable: true }));
      await done;
    },
    choose: async (mode: string): Promise<void> => {
      const radio = input(`input[value="${mode}"]`);
      radio.checked = true;
      radio.dispatchEvent(new Event('change'));
      await done;
    },
  };
}

export { find, input, openPage };
