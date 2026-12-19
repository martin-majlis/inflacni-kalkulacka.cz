import { describe, expect, it } from 'vitest';
import { createAuthorNotes } from '../../src/ui/author-note';
import { citationOf } from '../../src/ui/citation-model';
import { createMetaUpdater } from '../../src/ui/meta';
import { createStore } from '../../src/ui/store';
import type { ViewModel } from '../../src/ui/store';
import { loader } from '../fixtures/v0-app';
import { defined } from './url-helpers';

const BASE = 'mode=single&value=1000&year=2000&target=2025&data=2026-12-14';
const XSS = '<img src=x onerror=alert(1)><script>alert(2)</script>"\'&amp;[x](javascript:alert(3))';

async function modelOf(query: string): Promise<ViewModel> {
  const store = createStore({ loader });
  let model: ViewModel | undefined;
  store.subscribe((next) => {
    model = next;
  });
  await store.load(`?${query}`);
  return defined(model);
}

function render(model: ViewModel): HTMLElement {
  document.body.innerHTML = '<div id="scenario"><section class="result"><h2>x</h2></section></div>';
  const scenario = defined(document.querySelector<HTMLElement>('#scenario') ?? undefined);
  createAuthorNotes()(model, scenario);
  return scenario;
}

const note = (scenario: HTMLElement): HTMLElement =>
  defined(scenario.querySelector<HTMLElement>('.author-note') ?? undefined);
const part = (scenario: HTMLElement, name: string): HTMLElement =>
  defined(scenario.querySelector<HTMLElement>(`.author-note__${name}`) ?? undefined);

describe('author note', () => {
  it('is hidden without a title and a description', async () => {
    const scenario = render(await modelOf(BASE));

    expect(note(scenario)).toHaveProperty('hidden', true);
  });

  it('shows the title and the description under a label, above the card content', async () => {
    const scenario = render(await modelOf(`${BASE}&title=Mzda%20babi%C4%8Dky&desc=Rok%202010`));
    const box = note(scenario);

    expect(box).toHaveProperty('hidden', false);
    expect(box.parentElement?.firstElementChild).toBe(box);
    expect(box.textContent).toBe('Popis od autora odkazuMzda babičkyRok 2010');
    expect(box.getAttribute('role')).toBe('group');
  });

  it('shows a title alone, and a description alone', async () => {
    const scenario = render(await modelOf(`${BASE}&desc=Jen%20popis`));

    expect(part(scenario, 'title')).toHaveProperty('hidden', true);
    expect(part(scenario, 'desc').textContent).toBe('Jen popis');
  });

  it('shows hostile text as text: no element, no attribute, no handler', async () => {
    const scenario = render(
      await modelOf(`${BASE}&title=${encodeURIComponent(XSS)}&desc=${encodeURIComponent(XSS)}`),
    );
    const box = note(scenario);

    expect(box.querySelectorAll('img, script, a')).toHaveLength(0);
    expect(box.children).toHaveLength(3);
    expect(part(scenario, 'title').textContent).toBe(XSS.slice(0, 80));
    expect(part(scenario, 'desc').textContent).toBe(XSS);
  });

  it('shows a very long text cut at the limits', async () => {
    const scenario = render(
      await modelOf(`${BASE}&title=${'ž'.repeat(5000)}&desc=${'č'.repeat(5000)}`),
    );

    expect(part(scenario, 'title').textContent).toHaveLength(80);
    expect(part(scenario, 'desc').textContent).toHaveLength(300);
  });

  it('is hidden when the query has errors', async () => {
    const scenario = render(await modelOf(`mode=single&value=abc&title=A&data=2026-12-14`));

    expect(note(scenario)).toHaveProperty('hidden', true);
  });
});

async function head(query: string) {
  const doc = document.implementation.createHTMLDocument('Obecný titulek');
  doc.head.insertAdjacentHTML('beforeend', '<meta name="description" content="Obecný popis" />');
  const store = createStore({ loader });
  store.subscribe(
    createMetaUpdater(doc, { location: { origin: 'https://x.test', pathname: '/' } }),
  );
  await store.load(`?${query}`);
  return doc;
}
const content = (doc: Document, selector: string): string | null | undefined =>
  doc.head.querySelector(selector)?.getAttribute('content');

describe('citation of a link with an author text', () => {
  it('says it is the author who wrote it', async () => {
    const model = await modelOf(`${BASE}&title=Mzda%20babi%C4%8Dky`);

    expect(citationOf(model, 'https://x.test/')?.text).toMatch(
      /^Autor odkazu uvádí: název „Mzda babičky“\. /u,
    );
  });
});

describe('page head with an author text', () => {
  it('puts the title in the tab title only, never in description, og or canonical', async () => {
    const doc = await head(`${BASE}&title=Mzda%20babi%C4%8Dky&desc=Tajn%C3%BD%20popis`);

    expect(doc.title).toMatch(/^Mzda babičky \| /u);
    expect(doc.head.innerHTML).not.toContain('Tajný');
    expect(content(doc, 'meta[name="description"]')).not.toContain('Mzda');
    expect(content(doc, 'meta[property="og:title"]')).not.toContain('Mzda');
  });

  it('keeps the author text out of og:url and canonical, and asks for noindex', async () => {
    const doc = await head(`${BASE}&title=Mzda%20babi%C4%8Dky&desc=Tajn%C3%BD%20popis`);

    expect(content(doc, 'meta[property="og:url"]')).toBe(`https://x.test/?${BASE}`);
    expect(doc.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).not.toContain(
      'title',
    );
    expect(content(doc, 'meta[name="robots"]')).toBe('noindex');
  });

  it('asks for noindex on a description alone, and not at all without text', async () => {
    const withDesc = await head(`${BASE}&desc=Popis`);
    const without = await head(BASE);

    expect(content(withDesc, 'meta[name="robots"]')).toBe('noindex');
    expect(without.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
