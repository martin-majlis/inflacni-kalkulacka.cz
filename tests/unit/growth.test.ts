/** Acceptance criteria of UC-04 on the V0 data and what the form reports, without a browser. */
import { describe, expect, it, vi } from 'vitest';
import { growthInputs, growthMessages, growthView } from '../../src/ui/growth-model';
import { createRenderer } from '../../src/ui/render';
import type { OnChange } from '../../src/ui/form-controls';
import { createStore } from '../../src/ui/store';
import { V0, loader, modelOf } from '../fixtures/v0-app';
import { defined } from './url-helpers';

const plain = (text: string | undefined): string => (text ?? '').replaceAll(' ', ' ');

const LINK = `?mode=growth&values=2015:30000,2025:46000&data=${V0}`;

const viewOf = async (search: string) => defined(growthView(await modelOf(search)));

describe('growthView', () => {
  it('computes the nominal and the real change (AC-04.1)', async () => {
    const { texts, label } = await viewOf(LINK);

    expect(plain(texts.headline)).toBe('−1,4 %');
    expect(plain(texts.nominalLine)).toContain('+53,3 %');
    expect(label).toBe('Reálná změna 2015 → 2025');
  });

  it.each([
    ['2015:30000,2025:46000', 'klesl'],
    ['2015:30000,2025:60000', 'vzrostl'],
  ])('says in a sentence which way %s went (AC-04.2)', async (values, verb) => {
    const { texts, chart } = await viewOf(`?mode=growth&values=${values}`);

    expect(plain(texts.sentence)).toContain('reálně');
    expect(plain(texts.sentence)).toContain(verb);
    expect(chart.description).toBe(texts.sentence);
  });

  it('keeps the real change for any comparison year (AC-04.3)', async () => {
    const views = await Promise.all(
      [2015, 2020, 2025].map((target) => viewOf(`${LINK}&target=${String(target)}`)),
    );

    expect(new Set(views.map(({ texts }) => texts.headline)).size).toBe(1);
    expect(new Set(views.map(({ chart }) => chart.change)).size).toBe(1);
    expect(new Set(views.map(({ chart }) => chart.bars[0]?.amount)).size).toBe(3);
  });

  it('shows two bars in prices of the year of B, the earlier first (A4)', async () => {
    const { chart, label } = await viewOf('?mode=growth&values=2025:46000,2015:30000&target=2025');

    expect(chart.bars.map((bar) => bar.axisLabel)).toStrictEqual([
      ['2015', 'v cenách 2025'],
      ['2025'],
    ]);
    expect(plain(chart.change)).toBe('Reálná změna: −1,4 %');
    expect(label).toBe('Reálná změna 2015 → 2025');
  });

  it('gives only crowns when the earlier value is zero (A3)', async () => {
    const { texts, chart } = await viewOf('?mode=growth&values=2015:0,2025:100');

    expect(plain(texts.headline)).toContain('Kč');
    expect(plain(chart.change)).toBe('Reálná změna: +100 Kč');
  });

  it('marks and hatches a result that depends on a forecast', async () => {
    const { texts, chart } = await viewOf('?mode=growth&values=2025:100,2030:100');

    expect(texts.forecastNote?.label).toBe('odhad');
    expect(chart.change).toContain('(odhad)');
    expect(chart.bars.map((bar) => bar.estimated)).toContain(true);
    expect(chart.estimateLegend).not.toBeNull();
  });
});

async function messagesOf(search: string) {
  const messages = growthMessages(await modelOf(search), (id) => id);
  const fields = (list: typeof messages.form) => list.map(({ field }) => field);
  return { ...messages, fields: fields(messages.form), pageFields: fields(messages.page) };
}

describe('growth form', () => {
  it.each([
    ['2015:abc,2025:1', ['amount-a']],
    ['2015:1,2025:', ['amount-b']],
    ['x:1,2025:1', ['year-a']],
    ['1800:1,2025:1', ['year-a']],
    ['1800:1,1800:2', ['year-a', 'year-b']],
  ])('reports the error of %s at its control', async (values, fields) => {
    const messages = await messagesOf(`?mode=growth&values=${values}`);

    expect(messages.fields).toStrictEqual(fields);
  });

  it('keeps invalid texts in the controls', async () => {
    const inputs = growthInputs(await modelOf('?mode=growth&values=2015:12x,:5'));

    expect(inputs.a).toStrictEqual({ year: '2015', amount: '12x' });
    expect(inputs.b).toStrictEqual({ year: '', amount: 5 });
  });

  it('offers to drop further values only on request', async () => {
    const search = '?mode=growth&values=2015:1,2020:2,2025:3';
    const { page } = await messagesOf(search);

    expect(growthInputs(await modelOf(search)).rest).toStrictEqual(['2025:3']);
    expect(page.map(({ fix }) => fix?.value)).toStrictEqual(['2015:1,2020:2']);
  });
});

const PAGE = `<div id="slot-alerts"></div><div id="slot-switcher"></div>
<div id="slot-calculator"></div><footer id="site-footer"></footer>`;

const control = (id: string): HTMLElement =>
  defined(document.querySelector<HTMLElement>(`#${id}`) ?? undefined);
const input = (id: string): HTMLInputElement =>
  defined(document.querySelector<HTMLInputElement>(`#${id}`) ?? undefined);

async function openPage(search: string) {
  document.body.innerHTML = PAGE;
  const store = createStore({ loader });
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
    choose: async (mode: string): Promise<void> => {
      const radio = defined(
        document.querySelector<HTMLInputElement>(`input[value="${mode}"]`) ?? undefined,
      );
      radio.checked = true;
      radio.dispatchEvent(new Event('change'));
      await done;
    },
    enter: async (id: string, value: string, type = 'change'): Promise<void> => {
      const node = input(id);
      node.value = value;
      node.dispatchEvent(new Event(type));
      await done;
    },
  };
}

describe('growth scenario in the page', () => {
  it('writes every input to the URL without rebuilding the form', async () => {
    const { enter, params } = await openPage(LINK);
    const amount = input('growth-amount-a');
    amount.focus();
    await enter('growth-amount-a', '12x', 'input');

    expect(control('growth-amount-a')).toBe(amount);
    expect(document.activeElement).toBe(amount);
    expect(amount.value).toBe('12x');
    expect(params().values).toBe('2015:12x,2025:46000');
  });

  it('lets the comparison year follow the year of B until it is chosen', async () => {
    const { enter, params } = await openPage(LINK);
    await enter('growth-year-b', '2024');

    expect(params().target).toBe('2024');

    await enter('growth-target', '2020');
    await enter('growth-year-b', '2023');

    expect(params()).toMatchObject({ target: '2020', values: '2015:30000,2023:46000' });
  });

  it('says from which year the change is counted when A is later than B (A4)', async () => {
    await openPage('?mode=growth&values=2025:46000,2015:30000');

    expect(document.querySelector('.growth-form__note')?.textContent).toContain(
      'od roku 2015 k roku 2025',
    );
  });

  it('keeps a third value of a link while the first two are edited', async () => {
    const { enter, params } = await openPage('?mode=growth&values=2015:1,2020:2,2025:3');
    await enter('growth-amount-a', '9');

    expect(params().values).toBe('2015:9,2020:2,2025:3');
  });
});

const INPUTS = ['mode', 'value', 'year', 'values', 'target'] as const;

const inputsOf = (params: Readonly<Record<string, string>>) =>
  Object.fromEntries(INPUTS.map((name) => [name, params[name]]));

describe('switching to and from the real change', () => {
  it.each([
    ['single', '?mode=single&value=500&year=2001&target=2020'],
    ['single', '?mode=single&value=abc&year=2001&target=2020'],
    ['multi', '?mode=multi&values=2001:5,2003:7,2005:9&target=2020'],
    ['multi', '?mode=multi&values=2001:5,x&target=2020'],
  ])('restores %s of %s', async (mode, search) => {
    const { choose, params } = await openPage(search);
    const before = inputsOf(params());
    await choose('growth');
    await choose(mode);

    expect(inputsOf(params())).toStrictEqual(before);
  });

  it('starts from the one amount in its year and the target year', async () => {
    const { choose, params } = await openPage('?mode=single&value=500&year=2001&target=2020');
    await choose('growth');

    expect(params()).toMatchObject({ values: '2001:500,2020:500', target: '2020' });
  });

  it('starts from the ends of a list', async () => {
    const { choose, params } = await openPage(
      '?mode=multi&values=2001:5,2003:7,2005:9&target=2020',
    );
    await choose('growth');

    expect(params()).toMatchObject({ values: '2001:5,2005:9', target: '2005' });
  });

  it('remembers the two values the user entered', async () => {
    const { choose, enter, params } = await openPage(
      '?mode=single&value=500&year=2001&target=2020',
    );
    await choose('growth');
    await enter('growth-amount-b', '900');
    await choose('multi');
    await choose('growth');

    expect(params().values).toBe('2001:500,2020:900');
  });

  it('derives the values anew when they were not touched', async () => {
    const { choose, enter, params } = await openPage(
      '?mode=single&value=500&year=2001&target=2020',
    );
    await choose('growth');
    await choose('single');
    await enter('single-value', '700');
    await choose('growth');

    expect(params().values).toBe('2001:700,2020:700');
  });

  it('takes the first value of a link when another scenario is chosen', async () => {
    const { choose, params } = await openPage(LINK);
    await choose('single');

    expect(params()).toMatchObject({ value: '30000', year: '2015', target: '2025' });

    await choose('growth');

    expect(params().values).toBe('2015:30000,2025:46000');
  });
});
