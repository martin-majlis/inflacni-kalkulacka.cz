// @vitest-environment jsdom
/** IKA-131: the charts of the page of examples are frames of the embed with the query of the link. */
import { describe, expect, it } from 'vitest';
import { loadExamplesData } from '../../scripts/examples/load';
import { embedHref } from '../../src/examples/embed';
import { linkQuery } from '../../src/examples/link';
import { renderExamples } from '../../src/examples/page';
import type { PageOptions } from '../../src/methodology/page';
import { readEmbedParams } from '../../src/embed/params';
import { ALL, DATA } from './examples-helpers';

const OPTIONS: PageOptions = {
  origin: 'https://x.cz',
  isBeta: false,
  stylesheets: [],
  scripts: [],
};
const doc = new DOMParser().parseFromString(
  renderExamples(loadExamplesData(DATA), OPTIONS),
  'text/html',
);
const charted = ALL.filter((row) => row[2].mode !== 'rent');

describe('embedHref', () => {
  it.each(charted)('%s: the embed reads the query of the link unchanged', (name, example, link) => {
    const href = String(embedHref(example, link));
    const { search } = new URL(href, 'https://x.cz/priklady/');
    const params = readEmbedParams(search);

    expect(href).toMatch(/^\.\.\/embed\/\?/u);
    expect(params.search).toBe(`?${linkQuery(example, link)}`);
    expect(params).toMatchObject({ theme: 'auto', chartOnly: true });
  });

  it('has no chart for a rent link (it is one number)', () => {
    const rent = ALL.filter((row) => row[2].mode === 'rent');

    expect(rent.length).toBeGreaterThan(0);
    expect(rent.map(([, example, link]) => String(embedHref(example, link)))).toStrictEqual(
      rent.map(() => 'undefined'),
    );
  });
});

describe('page of examples: charts', () => {
  const frames = [...doc.querySelectorAll('iframe')];

  it('has a lazy, titled frame per link with a chart', () => {
    expect(frames).toHaveLength(charted.length);
    expect(frames.map((frame) => frame.getAttribute('loading'))).toStrictEqual(
      frames.map(() => 'lazy'),
    );
    expect(frames.filter((frame) => frame.title.startsWith('Graf: '))).toHaveLength(frames.length);
    expect(frames.map((frame) => String(frame.dataset.src).slice(0, 15))).toStrictEqual(
      frames.map(() => '../embed/?mode='),
    );
  });

  it('gives no frame an address: a script adds it (nothing is fetched without one)', () => {
    expect(frames.filter((frame) => frame.hasAttribute('src'))).toHaveLength(0);
  });

  it('opens the chart of the first link of an example only', () => {
    const open = doc.querySelectorAll('details.example__chart[open]');
    const firsts = [...doc.querySelectorAll('.example__links')].filter((list) =>
      list.querySelector('details'),
    );

    expect(open.length).toBeLessThanOrEqual(firsts.length);
    expect(open.length).toBeGreaterThan(0);
    expect(doc.querySelectorAll('details.example__chart').length).toBeGreaterThan(open.length);
  });

  it('keeps the link to the calculator next to every chart', () => {
    for (const details of doc.querySelectorAll('details.example__chart')) {
      expect(details.closest('li')?.querySelector('a.btn')).not.toBeNull();
    }
  });

  it('has no chart in the rent example', () => {
    expect(doc.querySelectorAll('#najem iframe')).toHaveLength(
      charted.filter(([name]) => name.startsWith('najem/')).length,
    );
  });
});
