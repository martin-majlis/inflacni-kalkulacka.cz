/** Less common ways through the UC-04 scenario: other scenarios, errors, banner and metadata. */
import { describe, expect, it, vi } from 'vitest';
import { growthMessages } from '../../src/ui/growth-model';
import { createMetaUpdater } from '../../src/ui/meta';
import { createStore } from '../../src/ui/store';
import { OLD_ID, revisedLoader } from '../fixtures/app';
import { find, input, openPage } from '../fixtures/page';
import { loader, modelOf } from '../fixtures/v0-app';

const LINK = '?mode=growth&values=2015:30000,2025:46000';

describe('growth form events', () => {
  it('formats on leaving a field and on Enter, and writes the chosen years', async () => {
    const { fire, params } = await openPage(LINK);
    await fire('#growth-amount-a', 'blur', '1000,5');

    expect(input('#growth-amount-a').value.replaceAll(' ', ' ')).toBe('1 000,50');

    await fire('.growth-form', 'submit');
    await fire('#growth-year-a', 'change', '2014');
    await fire('#growth-target', 'change', '2020');

    expect(params()).toMatchObject({ values: '2014:1000.5,2025:46000', target: '2020' });
  });

  it('asks for a year that is not given and leaves an untouched B out of the URL', async () => {
    const { fire, params } = await openPage('?mode=growth');

    expect(input('#growth-year-a').value).toBe('');

    await fire('#growth-amount-a', 'input', '5');

    expect(params().values).toBe(':5');

    await fire('#growth-amount-a', 'input', '');

    expect(['', undefined]).toContain(params().values);
  });

  it('drops further values only on the offered button', async () => {
    const { params } = await openPage('?mode=growth&values=2015:1,2020:2,2025:3');
    find('#slot-alerts button').click();
    await vi.waitFor(() => {
      expect(params().values).toBe('2015:1,2020:2');
    });
  });

  it('opens the comparison year when it has an error', async () => {
    await openPage(`${LINK}&target=1800`);

    expect(find('.growth-form__target')).toHaveProperty('open', true);
  });
});

describe('leaving the real change', () => {
  it('goes to the list from a growth link', async () => {
    const { choose, params } = await openPage(LINK);
    await choose('multi');

    expect(params()).toMatchObject({ mode: 'multi', target: '2025' });
    expect(params().values).toContain('2015');
  });

  it('goes to another scenario than the one it was entered from', async () => {
    const { choose, params } = await openPage('?mode=multi&values=2001:5,2003:7&target=2020');
    await choose('growth');
    await choose('single');

    expect(params()).toMatchObject({ mode: 'single', value: '5', year: '2001' });

    await choose('growth');
    await choose('multi');

    expect(params().values).toBe('2001:5,2003:7');
  });

  it('starts from a list of one amount, also one with errors', async () => {
    const one = await openPage('?mode=multi&values=2001:5&target=2020');
    await one.choose('growth');

    expect(one.params().values).toBe('2001:5,2020:5');

    const broken = await openPage('?mode=multi&values=x&target=2020');
    await broken.choose('growth');

    expect(broken.params()).toMatchObject({ mode: 'growth', target: '2020' });
  });

  it('keeps nothing of an empty link', async () => {
    const { choose, params } = await openPage('?mode=growth');
    await choose('single');

    expect(params()).toMatchObject({ mode: 'single' });
  });
});

describe('growth messages', () => {
  it.each([
    ['', /dvě částky/u],
    ['2015:1', /právě dvě/u],
    ['2015:1,2025:1,20x:1', /./u],
    ['2015:99999999999999999999,2025:1', /./u],
    ['2015-2016:1,2025:1', /./u],
  ])('explains values=%s', async (values, text) => {
    const messages = growthMessages(await modelOf(`?mode=growth&values=${values}`), (id) => id);

    expect([...messages.form, ...messages.page].map((one) => one.text).join(' ')).toMatch(text);
  });
});

describe('outside the form', () => {
  it('titles the page by the change', async () => {
    const doc = document.implementation.createHTMLDocument('x');
    const store = createStore({ loader });
    store.subscribe(
      createMetaUpdater(doc, { location: { origin: 'https://a.test', pathname: '/' } }),
    );
    await store.load(LINK);

    expect(doc.title).toContain('Reálná změna 2015 → 2025');
  });

  it('says what the newer data version gives for a link with an older one', async () => {
    await openPage(`?mode=growth&values=2000:100,2002:200&data=${OLD_ID}`, revisedLoader);

    await vi.waitFor(() => {
      expect(find('#slot-alerts').textContent).toContain('%');
    });
  });
});
