/**
 * The rent clause (IKA-98, UC-17) in the browser, with data version V0 (average annual rates
 * 2022 15,1 %, 2023 10,7 %, 2024 2,5 %, 2025 2,6 %): 15 000 Kč raised in 2023 to 2026 is 20 099 Kč.
 */
import { expect } from '@playwright/test';
import { V0_ID } from '../fixtures/v0';
import { clipboardText, queryOf, results, test } from './helpers';

const LINK = `./?mode=rent&value=15000&year=2022&target=2026&data=${V0_ID}`;
const flat = (text: string): string => text.replaceAll(' ', ' ').replaceAll(/\s+/gu, ' ');

test('the link shows the new rent, the raises by year and the warning about the contract', async ({
  page,
}) => {
  await page.goto(LINK);

  await expect(results(page)).toHaveText('20 099 Kč');
  const rows = page.locator('.rent-table tbody tr');

  await expect(rows).toHaveCount(4);
  await expect(rows.last()).toContainText('2026');
  await expect(rows.last()).toContainText('20 099');
  await expect(page.locator('.rent-table tfoot')).toContainText('5 099');
  await expect(
    page.getByText('Ověřte znění své smlouvy (jiný ukazatel, strop, měsíc)'),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Průměrná roční a prosincová inflace/u }),
  ).toHaveAttribute('href', /metodika\/#prumerna-a-prosincova-inflace$/u);
});

test('the form writes every input to the URL and the reloaded page shows them again', async ({
  page,
}) => {
  await page.goto(`./?mode=single&value=12000&year=2015&target=2020&data=${V0_ID}`);
  await page.getByRole('radio', { name: 'Nájem' }).check();

  await expect(page.getByLabel('Nájemné za měsíc')).toHaveValue(/^12\s000$/u);
  expect(queryOf(page)).toContain('mode=rent&value=12000');

  await page.getByLabel('Nájemné za měsíc').fill('15000');
  await page.getByLabel('Nájemné naposledy upraveno v roce').selectOption('2022');
  await page.getByLabel('Spočítat úpravu v roce').selectOption('2026');

  await expect(results(page)).toHaveText('20 099 Kč');
  expect(queryOf(page)).toBe(`mode=rent&value=15000&year=2022&target=2026&data=${V0_ID}`);

  await page.reload();

  await expect(results(page)).toHaveText('20 099 Kč');
  await expect(page.getByLabel('Spočítat úpravu v roce')).toHaveValue('2026');
});

test('a year without a final rate is an explained error with a fix', async ({ page }) => {
  await page.goto(`./?mode=rent&value=15000&year=2022&target=2027&data=${V0_ID}`);

  await expect(page.locator('.field__error').filter({ visible: true }).first()).toContainText(
    'ještě není zveřejněna jako konečná',
  );
  await page.getByRole('button', { name: 'Použít rok 2026' }).click();

  await expect(results(page)).toHaveText('20 099 Kč');
  expect(queryOf(page)).toContain('target=2026');
});

test('title and description stay in the link of the rent', async ({ page }) => {
  await page.goto(`${LINK}&title=Moje%20n%C3%A1jemn%C3%AD&desc=Smlouva%20z%202022`);

  const note = page.locator('.author-note').filter({ visible: true });

  await expect(note).toContainText('Moje nájemní');
  await expect(note).toContainText('Smlouva z 2022');
  await page.getByLabel('Nájemné za měsíc').fill('16000');
  await expect(results(page)).not.toHaveText('20 099 Kč');

  expect(queryOf(page)).toContain('title=Moje');
  expect(queryOf(page)).toContain('desc=Smlouva');
});

test('the copied sentence names the rates, the source and the data version, and its link reopens the result', async ({
  page,
}) => {
  await page.goto(LINK);
  await expect(results(page)).toHaveText('20 099 Kč');

  await page.getByRole('button', { name: 'Kopírovat větu s citací' }).click();
  await expect(page.locator('.share__status')).not.toBeEmpty();
  const text = flat(await clipboardText(page));

  expect(text).toContain('se podle inflační doložky');
  expect(text).toContain('na 20 099 Kč');
  expect(text).toContain('2022 (15,1 %)');
  expect(text).toContain('ČSÚ');
  expect(text).toContain(V0_ID.split('-').toReversed().map(Number).join('. '));
  expect(text).toContain(`data=${V0_ID}`);
});

test('the two year selects are on one line at 1280 px, whatever their labels wrap to', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(LINK);
  await expect(results(page)).toHaveText('20 099 Kč');

  const tops = await page.evaluate(() =>
    ['#rent-year', '#rent-target'].map(
      (id) => document.querySelector(id)?.getBoundingClientRect().top,
    ),
  );

  expect(tops[0]).toBe(tops[1]);
});
