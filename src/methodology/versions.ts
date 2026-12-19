/** The section about data versions, their changelogs and how to cite one. */
import { code, definitions, esc, linkify, list, time } from './html';
import type { MethodologyData, VersionEntry } from './types';

function versionCard(entry: VersionEntry, isCurrent: boolean): string {
  const { manifest, meta } = entry;
  const files = Object.entries(meta.series).map(
    // oxlint-disable-next-line typescript/prefer-readonly-parameter-types -- entries of readonly data
    ([id, { file }]) => `<a href="../data/${esc(meta.id)}/${esc(file)}">${esc(id)}</a>`,
  );
  const changelog = meta.changelog.filter((line) => line !== manifest.note);
  const changes =
    changelog.length === 0
      ? ''
      : `<p>Změny oproti předchozí verzi:</p>${list(changelog.map((line) => linkify(line)))}`;
  return `
          <li>
            <h3 id="verze-${esc(meta.id)}">Verze ${code(meta.id)}${isCurrent ? ' (aktuální)' : ''}</h3>
            ${definitions([
              ['Zveřejněna', time(manifest.published)],
              ['Data aktualizována', time(meta.updated)],
              ['Řady', esc(manifest.series.join(', '))],
              ['Souhrn', esc(manifest.note)],
              ['Zdrojové soubory hodnot', files.join(', ')],
            ])}
            ${changes}
          </li>`;
}

const EXPLANATION = `
          <p>
            Data jsou rozdělená do <strong>verzí</strong>. Zveřejněná verze se už nikdy neupravuje:
            revize zdroje nebo nová prognóza vytvoří verzi novou. Výsledek v kalkulačce proto jde
            vždy znovu zobrazit s týmiž daty. Odkaz na výsledek nese verzi v parametru
            <code>data</code> a bez něj se použije vždy nejnovější verze.
          </p>`;

const FILES = `
          <p>
            Hodnoty verzí jsou statické soubory ve formátu JSON. Slouží jako zdroj hodnot pro
            tuto stránku a pro kalkulačku, nejsou veřejným rozhraním (API) a jejich formát se může
            změnit.
          </p>`;

function citation(id: string, published: string): string {
  return `
          <p>
            Tlačítko „Kopírovat větu s citací“ v kalkulačce vloží větu s výsledkem, zdrojem a
            adresou, například <em>… Zdroj: ČSÚ, průměrná roční míra inflace (CEN0101H); výpočet
            inflacni-kalkulacka.cz (data ze dne ${time(published)}), https://…</em>. Zdroj je vždy ČSÚ
            a u odhadu je v závorce uvedeno, které roky jsou prognóza nebo předpoklad (ČNB).
            Adresa v citaci nese parametr ${code(`data=${id}`)}, takže vede přesně na výsledek
            z této verze dat. Pro odkaz na stránku s jinou verzí jen doplňte
            ${code(`data=<id verze>`)}.
          </p>
          <p>
            Odkaz může nést i nepovinný název a popis výpočtu v parametrech ${code('title')}
            (nejvýše 80 znaků) a ${code('desc')} (nejvýše 300 znaků). Zobrazují se jen jako prostý
            text, vždy s označením „Popis od autora odkazu“, protože je napsal ten, kdo odkaz
            vytvořil, ne provozovatel této stránky. V citaci jsou uvedeny větou „Autor odkazu
            uvádí: …“ a nejsou součástí popisu stránky pro vyhledávače ani náhledů při sdílení.
          </p>`;
}

function versionsSection(data: MethodologyData): string {
  const newestFirst = data.versions.toReversed();
  const cards = newestFirst.map((entry, index) => versionCard(entry, index === 0)).join('');
  const id = newestFirst[0]?.meta.id ?? '';
  const published = newestFirst[0]?.manifest.published ?? '';
  return `
        <section id="verze-dat" class="panel" aria-labelledby="verze-dat-h">
          <h2 id="verze-dat-h">Verze dat a jak je citovat</h2>${EXPLANATION}${citation(id, published)}${FILES}
          <ol class="versions">${cards}</ol>
        </section>`;
}

export { versionsSection };
