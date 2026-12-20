// @vitest-environment jsdom
/** IKA-131: a frame of the page of examples gets its address when its chart is open. */
import { describe, expect, it } from 'vitest';
import { connectFrames } from '../../src/examples/frames';

const SRC = '../embed/?mode=single';

function mount(open: boolean): HTMLDetailsElement {
  document.body.innerHTML = `<details class="example__chart"${open ? ' open' : ''}>
    <summary>Zobrazit graf</summary><iframe data-src="${SRC}"></iframe></details>`;
  connectFrames(document);
  const details = document.querySelector<HTMLDetailsElement>('details');
  if (details === null) {
    throw new Error('no details');
  }
  return details;
}

const srcOf = (details: HTMLDetailsElement): string | null =>
  details.querySelector('iframe')?.getAttribute('src') ?? null;

describe('connectFrames', () => {
  it('loads the frame of an open chart at once', () => {
    expect(srcOf(mount(true))).toBe(SRC);
  });

  it('loads nothing in a closed one until it is opened', () => {
    const details = mount(false);

    expect(srcOf(details)).toBeNull();

    details.open = true;
    details.dispatchEvent(new Event('toggle'));

    expect(srcOf(details)).toBe(SRC);
  });
});

describe('the entry of the page', () => {
  it('connects the frames of the page when it is loaded', async () => {
    document.body.innerHTML = `<details class="example__chart" open><iframe data-src="${SRC}"></iframe></details>`;

    await import('../../src/examples/main');

    expect(document.querySelector('iframe')?.getAttribute('src')).toBe(SRC);
  });
});
