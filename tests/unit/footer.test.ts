import { describe, expect, it } from 'vitest';
import { renderFooter } from '../../src/ui/footer';
import { getLayoutSlots } from '../../src/ui/layout';

const REPO = 'https://github.com/example/repo';
const cpi = {
  institution: 'ČSÚ',
  title: 'Průměrná roční míra inflace',
  dataset: 'CEN0101H',
  url: 'https://data.csu.gov.cz/opendata/sady/CEN0101H',
};
const wage = { institution: 'ČSÚ', title: 'Průměrná hrubá měsíční mzda' };

const one = (): HTMLElement =>
  renderFooter({
    dataVersionId: '2026-12-14',
    updatedAt: '2026-12-14',
    sources: [cpi],
    repoUrl: REPO,
    lastFinalYear: 2025,
  });

describe('renderFooter', () => {
  it('renders one source with a link to the dataset', () => {
    const footer = one();

    expect(footer.tagName).toBe('FOOTER');
    expect(footer.classList).toContain('footer');
    expect(footer.querySelector('h2')?.textContent).toBe('Zdroj dat');
    expect(footer.querySelectorAll('li')).toHaveLength(1);
    expect(footer.querySelector('li')?.textContent).toMatch(/^ČSÚ,\u00A0/u);
  });

  it('links the dataset by its title and code', () => {
    const link = one().querySelector<HTMLAnchorElement>('li a');

    expect(link?.textContent).toBe('Průměrná roční míra inflace (CEN0101H)');
    expect(link?.href).toBe(cpi.url);
  });

  it('shows date, version and last final year', () => {
    const footer = one();
    const time = footer.querySelector('time');

    expect(time?.dateTime).toBe('2026-12-14');
    expect(time?.textContent).toBe('14.\u00A012.\u00A02026');
    expect(footer.querySelector('code')?.textContent).toBe('2026-12-14');
    expect(footer.textContent).toContain('poslední známý rok 2025');
  });

  it('links the repository and does not mention the methodology', () => {
    const footer = one();

    expect(footer.querySelector(`a[href="${REPO}"]`)).not.toBeNull();
    expect(footer.textContent).not.toMatch(/metodik/iu);
  });

  it('renders two sources, one without a link', () => {
    const footer = renderFooter({
      dataVersionId: '2026-12-14',
      updatedAt: '2026-12-14',
      sources: [cpi, wage],
      repoUrl: REPO,
    });

    expect(footer.querySelector('h2')?.textContent).toBe('Zdroje dat');

    const items = footer.querySelectorAll('li');

    expect(items).toHaveLength(2);
    expect(items[1]?.querySelector('a')).toBeNull();
    expect(items[1]?.textContent).toBe('ČSÚ,\u00A0Průměrná hrubá měsíční mzda');
    expect(footer.textContent).not.toContain('poslední známý rok');
  });

  it('keeps an unparsable date unchanged', () => {
    const footer = renderFooter({
      dataVersionId: 'x',
      updatedAt: 'brzy',
      sources: [wage],
      repoUrl: REPO,
    });

    expect(footer.querySelector('time')?.textContent).toBe('brzy');
  });
});

describe('getLayoutSlots', () => {
  it('finds the slots and fails on a missing one', () => {
    document.body.innerHTML =
      '<div id="slot-alerts"></div><div id="slot-switcher"></div><div id="slot-calculator"></div><footer id="site-footer"></footer>';

    expect(getLayoutSlots().footer.tagName).toBe('FOOTER');

    document.querySelector('#slot-alerts')?.remove();

    expect(() => getLayoutSlots()).toThrow(/slot-alerts/u);
  });
});
