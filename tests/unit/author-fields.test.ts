import { describe, expect, it, vi } from 'vitest';
import { createRenderer } from '../../src/ui/render';
import type { OnChange } from '../../src/ui/form-controls';
import { createStore } from '../../src/ui/store';
import { OLD_ID, fakeLoader } from '../fixtures/app';
import { defined } from './url-helpers';

const PAGE = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;

async function setup(search: string) {
  document.body.innerHTML = PAGE;
  const store = createStore({ loader: fakeLoader });
  let done = Promise.resolve();
  const onChange = vi.fn<OnChange>((patch, change) => {
    done = store.update(patch, change);
  });
  let canonical: string | undefined;
  store.subscribe((model) => {
    ({ canonical } = model);
  });
  store.subscribe(createRenderer(onChange));
  await store.load(search);
  return { onChange, settled: () => done, canonical: () => canonical };
}

const title = (): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>('#author-title') ?? undefined);
const desc = (): HTMLTextAreaElement =>
  defined(document.querySelector<HTMLTextAreaElement>('#author-desc') ?? undefined);
const block = (): HTMLDetailsElement =>
  defined(document.querySelector<HTMLDetailsElement>('.author-fields') ?? undefined);

const radio = (mode: string): HTMLInputElement =>
  defined(
    document.querySelector<HTMLInputElement>(`input[name="mode"][value="${mode}"]`) ?? undefined,
  );

const BASE = `?mode=single&value=1000&year=2000&target=2002&data=${OLD_ID}`;

describe('title and description fields', () => {
  it('are collapsed and empty without a title in the URL', async () => {
    await setup(BASE);

    expect(block()).toHaveProperty('open', false);
    expect(block().querySelector('summary')?.textContent).toBe('Přidat název a popis');
    expect([title().value, desc().value]).toStrictEqual(['', '']);
    expect([title().maxLength, desc().maxLength]).toStrictEqual([80, 300]);
  });

  it('are open and filled when the URL has them', async () => {
    await setup(`${BASE}&title=Mzda%20babi%C4%8Dky&desc=Rok%202010`);

    expect(block()).toHaveProperty('open', true);
    expect([title().value, desc().value]).toStrictEqual(['Mzda babičky', 'Rok 2010']);
  });

  it('write the typed text into the URL and remove it when emptied', async () => {
    const { settled, canonical } = await setup(BASE);
    title().value = 'Důchod v roce 2010';
    title().dispatchEvent(new Event('input'));
    await settled();

    expect(canonical()).toContain('title=D%C5%AFchod%20v%20roce%202010');

    title().value = '  ';
    title().dispatchEvent(new Event('change'));
    await settled();

    expect(canonical()).not.toContain('title');
  });

  it('keep what is typed while typing and show the cleaned text afterwards', async () => {
    const { settled } = await setup(BASE);
    desc().value = 'a  b ';
    desc().dispatchEvent(new Event('input'));
    await settled();

    expect(desc().value).toBe('a  b ');

    desc().dispatchEvent(new Event('change'));
    await settled();

    expect(desc().value).toBe('a b');
  });

  it('are kept when the scenario is switched', async () => {
    const { settled, canonical } = await setup(`${BASE}&title=A&desc=B`);
    const multi = radio('multi');
    multi.checked = true;
    multi.dispatchEvent(new Event('change'));
    await settled();

    expect(canonical()).toContain('mode=multi');
    expect(canonical()).toContain('title=A&desc=B');
    expect(title().value).toBe('A');
  });
});
