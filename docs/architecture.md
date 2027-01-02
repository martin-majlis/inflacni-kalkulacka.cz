# Inflační kalkulačka – architektura

Stav: návrh (IKA-2), revize 1 (review IKA-44); vstup: `docs/use-cases.md` (IKA-1, schváleno). Autor: architekt. Datum: 2026-12-13.

Dokument říká, **jak** web postavit. Co má dělat, je v `docs/use-cases.md`; odkazy typu UC-01, AC-02.5, NF-14, OQ-02 míří tam. Co jsem neověřil (hosting, licence, přesné datové sady), je označeno **[NEOVĚŘENO]**.

---

## 1. Shrnutí rozhodnutí

| Oblast           | Rozhodnutí                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Architektura     | **Čistě statický web** (HTML + TypeScript → JS bundle, data jako statické JSON soubory, build krok povolen). **Žádný serverový kód v základním návrhu.** Veškerá logika výpočtu existuje v **jediné implementaci (TypeScript)**. **Rozhodnutí vlastníka: žádná serverová část a žádné API** (kap. 2.4); náhledy odkazů jsou generické, `format=json` se nepodporuje.                                                                   |
| Build            | Vite 8 (build + dev server), Node 26 jen v CI a pro vývojáře; na hostingu Node není potřeba.                                                                                                                                                                                                                                                                                                                                           |
| UI a styly       | Vanilla TS (malé render funkce, žádný framework). **Bez Bootstrapu a bez CSS frameworku** (rozhodnutí vlastníka): ručně psané moderní CSS s design tokeny (CSS custom properties), světlý i tmavý režim, viz 2.5.                                                                                                                                                                                                                      |
| Graf             | **Chart.js 4**, tree-shaken (jen Line, Bar, scales, Tooltip, Legend, Filler) + 2 malé vlastní pluginy (referenční/svislá čára).                                                                                                                                                                                                                                                                                                        |
| Data             | Neměnné JSON balíky `data/<YYYY-MM-DD>/…` + `data/manifest.json`, součást repozitáře a nasazené jako statické soubory (jediný zdroj pravdy pro kalkulačku, metodiku i budoucí export).                                                                                                                                                                                                                                                 |
| Testy            | Vitest (jednotkové, V0 fixtury, legacy sada), Playwright + axe (e2e, přístupnost), Lighthouse CI (výkon).                                                                                                                                                                                                                                                                                                                              |
| Hosting a deploy | Statické soubory přímo z nginx na stávajícím droplete (`ubuntu-512mb-nyc1-01`): bez PHP-FPM, bez procesu → nejlevnější a nejodolnější vůči floodu scraperů. Deploy zůstává FTP upload `dist/` do `/inflacni-kalkulacka.cz/www/` (GitHub Actions: lint + test + build → FTP-Deploy-Action). **Změna nginx vhostu (index.html místo PHP) je samostatný krok vyžadující souhlas vlastníka** (sdílený produkční stroj, spravuje repo SRE). |

---

## 2. Technologie – zdůvodnění

### 2.1 Proč čistě statická SPA

Požadavky, které rozhodují:

- URL je jediné úložiště stavu (UC-03), kalkulace probíhá do 200 ms bez načtení stránky (NF-11) → logika v prohlížeči.
- Reprodukovatelnost přes `data=<verze>` → data jsou statické soubory, klient si načte právě tu verzi, kterou URL žádá.
- Téměř vše (UC-01…12, NF-01…13, 15, 16, 19…26, 29…32) je splnitelné staticky. Staticky **nelze plně splnit** jen AC-03.5 / NF-14 (`og:*` **s výsledkem** pro crawlery bez JS) a legacy `format=json`; vlastník to přijal (2.4).
- Hosting (informace od koordinátora, ověřeno z repa SRE): web běží na DigitalOcean droplet `ubuntu-512mb-nyc1-01` (1 vCPU, ~2 GB RAM sdíleno 8+ weby), nginx; dnes PHP-FPM sdílený pool `www` (5–8 procesů); v říjnu 2026 scraper flood (vč. GPTBot) vyčerpal PHP-FPM a poškodil všechny weby; pro tento vhost je zapnutý `fastcgi_cache`. **Čistě statický web servírovaný přímo nginx tuto třídu problémů odstraní** (žádné PHP-FPM, žádný proces; ostatní statické weby na stroji odpovídají za ~30 ms). `.htaccess` na nginx neexistuje – cache hlavičky, CSP, přesměrování `/metodika` → `/metodika/` jsou věcí nginx konfigurace (úkol s označením _owner approval_). Statický web lze později přesunout i jinam (GitHub/Cloudflare Pages), kód se nemění.

Jak statika pokryje SEO a sdílení bez serveru:

- `index.html` obsahuje plnohodnotné **generické** `<title>`, `description`, `og:*`, `twitter:*`, `canonical` a textový obsah (nadpis, vysvětlení, příklad s hotovým číslem, odkaz na Metodiku), indexovatelný bez JS (NF-16).
- JS po výpočtu **aktualizuje** `document.title`, `meta description`, `og:*`, `canonical` podle výsledku (Google JS vykonává; sociální sítě ne).
- `<noscript>` s vysvětlením a odkazem na Metodiku (OQ-01).

Zamítnuté alternativy:

| Alternativa                               | Proč ne                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| Zůstat u čistého PHP (server-side render) | Výpočet na serveru → odezva po každé změně (NF-11), graf stejně potřebuje JS.              |
| SSG předgenerující stránky pro dotazy     | Prostor dotazů je nekonečný (OQ-06).                                                       |
| React/Vue/Svelte                          | Jedna stránka, 3–4 formuláře, jeden graf; framework přidá 30–50 kB JS bez přínosu (NF-12). |
| Serverový kód                             | Rozhodnutí vlastníka: ne (2.4).                                                            |

### 2.2 Struktura repozitáře (cílový stav)

```text
.
├── index.html                # vstup SPA (generické meta + indexovatelný text)
├── src/
│   ├── main.ts               # vstupní bod, bootstrap
│   ├── data/                 # typy, loader, manifest, rozhodnutí o verzi
│   ├── calc/                 # jádro výpočtu (čisté funkce, bez DOM)
│   ├── url/                  # parse / serialize kanonické URL, legacy parser, values
│   ├── format/               # čísla cs-CZ, parsování čísel, plural
│   ├── texts/                # šablony vět, citace (jedno místo, NF-26)
│   ├── chart/                # obaly nad Chart.js
│   ├── ui/                   # stav, render, formuláře, tabulka, lišty, tlačítka
│   └── styles/               # tokens.css, base.css, components/*.css (design systém, 2.5)
├── styleguide.html           # stránka stylů, jen v `vite build --mode styleguide`, ne do produkčního dist/
├── public/                   # kopíruje se beze změny do dist/
│   ├── data/                 # manifest.json + <verze>/…  (viz kap. 6)
│   ├── robots.txt, sitemap.xml   # (cache hlavičky jsou věc nginx konfigurace, viz 10.3)
├── scripts/                  # data/new-version, data/validate, legacy golden generator, build metodiky
├── tests/
│   ├── unit/                 # Vitest
│   ├── e2e/                  # Playwright
│   └── fixtures/             # V0, TEST-W, legacy-urls.json
├── www/                      # DOČASNĚ: dnešní PHP web, smaže se při cutoveru (kap. 11)
├── docs/
└── dist/                     # výstup buildu (gitignore) = obsah, který se nahrává FTP
```

`dist/` po buildu: `index.html`, `assets/*.js|css` (hashované), `data/…`, `metodika/index.html`, `priklady/index.html`, `inflace/index.html`, `inflace/RRRR/index.html` (stránka pro každý rok řady), `robots.txt`, `sitemap.xml` (generuje build).

### 2.3 Jak se obsluhuje požadavek

1. `GET /?…` → nginx vrátí statický `index.html` (po změně vhostu, viz 10.3) (query string server ignoruje).
2. Prohlížeč načte JS bundle, `main.ts` přečte `location.search`, načte `data/manifest.json` a potřebné série, spočítá výsledek, vykreslí, přes `history.replaceState` přepíše URL na kanonickou a aktualizuje `title`/meta.
3. Statické cesty (`/assets/…`, `/data/…`, `/metodika/`, `/inflace/`, `/inflace/RRRR/`, `/embed/`) servíruje hosting přímo. `/metodika` → `metodika/index.html` (nginx adresář standardně přesměruje na `/metodika/`).
4. HTTP stav je vždy 200 (hlášky UC-12 jsou v HTML).

### 2.4 Rozhodnutí vlastníka: čistě statický web, bez serverové části

**Vlastník rozhodl (2026-12-13): začít čistě statickým webem. Žádný serverový kód (ani PHP, ani Go), žádné API.** Důsledky:

| Požadavek                           | Chování ve statickém řešení                                                                                                                                                                                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-03.5 / NF-14: `og:*` s výsledkem | Generické statické `og:*`/`twitter:*` pro všechny odkazy; po výpočtu JS aktualizuje `title`, `description`, `canonical` (pomůže vyhledávačům, ne crawlerům sociálních sítí). AC-03.5 je tedy splněno jen v oslabené podobě; **vědomě akceptováno vlastníkem**. |
| Legacy `?format=json`               | **Není podporováno.** Odkaz se otevře jako běžná stránka (query `format` se ignoruje a JS ji z URL odstraní); strojový JSON se nevrací. Dnešní odpověď byla stejně nefunkční (`result: null`).                                                                 |
| UC-13 JSON API                      | **Mimo rozsah.** Statické datové soubory `/data/<verze>/*.json` slouží webu samotnému; nejsou propagovány jako API ani zdokumentovány jako stabilní kontrakt pro třetí strany (Metodika je jen odkazuje jako zdroj hodnot).                                    |
| (F2) OG obrázek s grafem            | Nelze; odloženo.                                                                                                                                                                                                                                               |

**Možné budoucí rozšíření (bez úkolů):** Pokud by se někdy ukázaly náhledy s výsledkem nebo výpočetní API jako nutné, realistická cesta je malá Go služba podle vzoru `prime-numbers.info` (Docker image `FROM scratch` ~17 MB, ~41 MB RSS, GHCR, ruční „Release“ workflow, `pn-swap`, nginx proxy na loopback; změna vhostu přes repo SRE se souhlasem vlastníka). Výpočet by se tam musel buď zrcadlit (hlídat golden testy proti TypeScriptu), nebo sdílet přes edge funkci v TypeScriptu. PHP-FPM se nedoporučuje (sdílený pool zahlcený floodem scraperů v 10/2026). Go se nepoužije pro build.

### 2.5 Stylování a design systém (rozhodnutí vlastníka: bez Bootstrapu)

Bootstrap se v původním webu použil jen z neznalosti frontendu. Nový web má být **krásná, moderní aplikace**, ne šablona z frameworku. Zvolený přístup:

- **Ručně psané moderní CSS** bez frameworku, členěné `@layer reset, tokens, base, components, utilities`. Používáme to, co prohlížeče z NF-29 umí nativně: custom properties, `clamp()` pro fluidní typografii a spacing, grid a flex, container queries, `:focus-visible`, `color-scheme`, `prefers-color-scheme`, `prefers-reduced-motion`.
- **Design tokeny** (`src/styles/tokens.css`): barvy (povrchy, text, akcent, stavové ok/varování/chyba/info, prognóza), **datové barvy grafů** (`--chart-1..6`, `--chart-forecast`, osy, mřížka), typografie (fluidní měřítko, `tabular-nums` pro čísla), spacing (základ 4 px), radius, stíny, motion. Tmavý režim přepisuje jen hodnoty tokenů; ruční přepínač je později možný přes `data-theme` bez změny komponent.
- **Komponenty jako CSS třídy + HTML vzory** (tlačítka, pole formulářů, karta s výsledkem, tabulka, lišty a výstrahy, přepínač scénářů, štítek prognózy, patička, kostra stránky), dokumentované na `styleguide.html` (další vstup Vite jen v režimu `styleguide`, do produkčního `dist/` nejde; ověřuje se axe a Lighthouse).
- **Grafy** čtou barvy z tokenů (`src/chart/theme.ts`, `getComputedStyle(:root)`), takže světlý/tmavý režim a paleta jsou na jednom místě; prognóza se nikdy nerozlišuje jen barvou (NF-05).
- **Fonty:** systémový font stack, bez externích fontů a CDN (NF-13, žádná cena na výkon). Vlastní variabilní font jen na přání vlastníka (self-hosted woff2 subset, ~30 kB), ne v MVP.
- **Rozpočet (NF-12):** CSS < 20 kB gzip, JS < 150 kB gzip, hlídá `size-limit` v CI (IKA-23).
- **Úkol:** IKA-45 (Design systém) jde hned po scaffoldu IKA-5 paralelně s datovými úkoly; na něm závisí všechny UI a chart úkoly.

Zdůvodnění: framework (Bootstrap, Tailwind, utility knihovny) by přinesl vzhled, který vlastník nechce, a desítky kB CSS, z nichž web použije zlomek; aplikace má ~10 komponent, na které stačí vlastní CSS s tokeny. Dává plnou kontrolu nad vzhledem, tmavým režimem a grafy a nepřidává závislost. Cena: komponenty se píšou ručně a přístupnost se musí ověřovat sama (axe v CI).

---

## 3. Moduly

Všechna logika je v TypeScriptu (jedna implementace). Pravidlo: moduly `calc`, `url`, `format`, `texts`, `data` jsou **čisté** (bez DOM, bez `fetch` mimo `data/loader`, bez `Date.now()`), takže se testují v Node a lze je použít v budoucím embedu / exportu. Žádný modul nesmí číst aktuální datum (AC-03.6).

| Modul                        | Odpovědnost                                                                                                                                                                                                                                                                                                                         | Hlavní API (návrh)                                                                 | Pokrývá                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------- |
| `data/types`                 | typy `Manifest`, `VersionMeta`, `SeriesFile`, `Series`                                                                                                                                                                                                                                                                              | –                                                                                  | NF-31, NF-32              |
| `data/loader`                | načtení manifestu a sérií (`fetch`, cache v paměti), rozhodnutí o verzi (existuje / nejbližší novější / chybí), vyřešení `current`                                                                                                                                                                                                  | `loadManifest()`, `resolveVersion(id?, manifest)`, `loadSeries(version, seriesId)` | UC-03/A1–A3, 1.1          |
| `calc/series`                | z `SeriesFile` vyrobí `Series` (úroveň indexu `level(y)`, příznak roku `final/forecast/assumption`, meze)                                                                                                                                                                                                                           | `buildSeries(file)`                                                                | UC-07, UC-06              |
| `calc/convert`               | koeficient `k(Y→T)`, přepočet částky, průměrná roční změna, kumulativní změna, tabulka po letech                                                                                                                                                                                                                                    | `coefficient(series,y,t)`, `convertSingle(...)`, `yearTable(...)`                  | UC-01                     |
| `calc/multi`                 | součet částek po letech v cenách roku T                                                                                                                                                                                                                                                                                             | `convertMulti(entries, target, series)`                                            | UC-02                     |
| `calc/growth`                | nominální a reálná změna dvou hodnot                                                                                                                                                                                                                                                                                                | `growth({a, b, target}, series)`                                                   | UC-04 (MVP-2)             |
| `calc/rent`                  | nájem s inflační doložkou (IKA-98, UC-17): zvýšení o průměrnou roční míru předchozího roku, jen konečná data, zaokrouhlení na celé Kč po každém roce                                                                                                                                                                                | `rent({amount, from, to}, series)`                                                 | UC-17                     |
| `calc/validate`              | rozsahy let a řad vůči sérii, chyby UC-12 jako data (kód + parametry, ne text)                                                                                                                                                                                                                                                      | `validateRequest(state, ctx)`                                                      | UC-12, AC-07.2, AC-07.8   |
| `url/state`                  | typ `AppState`, defaulty (z datové verze), `parseQuery(search, ctx) → {state, errors, legacy}`                                                                                                                                                                                                                                      | –                                                                                  | UC-03, 4.5                |
| `url/serialize`              | `toCanonicalQuery(state)` dle pravidel 4.5 (pořadí, vynechání defaultů, čísla)                                                                                                                                                                                                                                                      | –                                                                                  | 4.5, AC-03.2              |
| `url/values`                 | parsování rozsahů/řádků, **kanonizace `values`** (5 kroků z UC-02), serializace                                                                                                                                                                                                                                                     | `parseValues(text)`, `canonicalValues(entries)`                                    | AC-02.5, AC-02.2          |
| `url/legacy`                 | rozpoznání a převod legacy URL (kap. 6 use casů): mode, `values` s `;` / `%0A`, české čísla, defaulty `year`/`target` dle 6.2                                                                                                                                                                                                       | `parseLegacy(query, ctx)`                                                          | AC-06C.*                  |
| `format/number`              | jediná funkce pro čísla cs-CZ: tisíce U+00A0, čárka, `%`, minus U+2212, koeficient, zkrácený tvar                                                                                                                                                                                                                                   | `fmtKc`, `fmtPercent`, `fmtCoef`, `fmtShort`                                       | 4.3, NF-25                |
| `format/parse`               | vstup od uživatele: `12 345,67`, `12345.67`, odmítnutí nesmyslů                                                                                                                                                                                                                                                                     | `parseAmount(text)`                                                                | AC-01.5                   |
| `format/plural`              | české skloňování roky/rok/let, krát                                                                                                                                                                                                                                                                                                 | `plural(n, forms)`                                                                 | AC-05.4                   |
| `texts/sentences`            | šablony vět (parametrizované názvem řady a typem roku), `result → {headline, sentence, secondary, forecastNote}`                                                                                                                                                                                                                    | –                                                                                  | UC-01/02/04/06/07, NF-26  |
| `texts/citation`             | text i HTML citace, zdroj z metadat série                                                                                                                                                                                                                                                                                           | `buildCitation(result, ctx)`                                                       | UC-05                     |
| `chart/*`                    | `renderSingleChart`, `renderMultiChart`, `renderGrowthChart`; dostanou hotová data, nic nepočítají                                                                                                                                                                                                                                  | –                                                                                  | UC-01/02/04               |
| `ui/store`                   | jediný stav `AppState` + odvozený `ViewModel`; `dispatch` → `calc` → render; synchronizace s URL                                                                                                                                                                                                                                    | –                                                                                  | 4.2, OQ-03                |
| `ui/history`                 | `replaceState` při psaní, `pushState` po ustálené změně (viz OQ-03), `popstate`                                                                                                                                                                                                                                                     | –                                                                                  | AC-03.4                   |
| `ui/*`                       | formulář single, formulář multi (a/b, vložení ze schránky), tabulka, lišty (A1/A2), tlačítka sdílení, patička, chybové hlášky u polí                                                                                                                                                                                                | –                                                                                  | UC-01…03, UC-12, NF-01…09 |
| `ui/meta`                    | po výpočtu aktualizuje `document.title`, `description`, `og:*`, `twitter:*`, `canonical` podle výsledku                                                                                                                                                                                                                             | –                                                                                  | NF-14 (JS část), NF-15    |
| `ui/chart-export`, `ui/csv*` | export výsledku (UC-09): PNG grafu (IKA-95) a CSV dat (IKA-38). `csv`: čistý zápis souboru (BOM, `;`, CRLF, uvozování, ochrana proti vzorcům), `csv-tables`: řádky tabulky po scénářích ze stejných modelů jako stránka, `csv-model`: soubor + metadata. Kód CSV se načítá až po kliknutí (dynamický import), Chart.js zůstává líný | `csvOf(model, href)`                                                               | UC-09, AC-09.2, AC-09.3   |

Sloučení historie (OQ-03, `ui/history`, `PUSH_INTERVAL_MS` = 1000 ms) je záměr: potvrzené změny, které přijdou do jedné sekundy po přidání záznamu, sdílejí tento jeden záznam. Například řada a režim přepnuté v rychlém sledu vytvoří jediný záznam, takže Zpět ukáže stav před oběma změnami (třeba bez `series=wage`), ne mezistav. Je to tak kvůli tomu, aby Zpět nevracel mezistavy; případná jemnější granularita by byla produktové rozhodnutí.

### 3.1 Stav aplikace (`AppState`)

```text
AppState = {
  mode: 'single' | 'multi' | 'growth' | 'rent',
  series: string,                 // default 'cpi'
  value?: number,                 // single, rent
  year?: number,                  // single, rent (rok poslední úpravy)
  values?: Entry[],               // multi, growth  (Entry = {year, amount})
  target: number,                 // rent: rok, pro který se počítá
  data: string,                   // YYYY-MM-DD, vždy rozlišená
}
```

`express`, `view`, `assume` jsou v typu připraveny jako volitelná pole (nepoužita v MVP) – URL parser je ukládá do „neznámých“ a UC-12 pro ně vrací hlášku jen když hodnota není platná.

### 3.2 Chyby jako data

`calc/validate` a `url/state` vrací chyby jako `{code, field, params}` (např. `YEAR_OUT_OF_RANGE {year:1980, first:1993, max:2033, series:'cpi'}`); texty hlášek jsou v `texts/errors` (NF-26). Tím se tabulka UC-12 testuje bez DOM (AC-12.1) a hlášky lze přeložit.

---

## 4. Odpovědi na otevřené otázky (OQ)

| OQ                                          | Rozhodnutí                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Zdůvodnění                                                                                                                                                                   |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **OQ-01** Bez JS?                           | **Ne (plná funkčnost vyžaduje JS).** `<noscript>` + indexovatelný statický obsah v `index.html` (nadpis, vysvětlení, příklad s hotovým číslem, odkaz na Metodiku).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Čistě statické řešení; doporučení designu. Výsledek na míru bez JS by vyžadoval server (2.4).                                                                                |
| **OQ-02** og:* a SEO                        | **Rozhodnuto vlastníkem (čistě statický web):** generické statické og/twitter/canonical v `index.html` + JS aktualizace `title`/description/canonical po výpočtu. Náhledy s výsledkem nejsou; OG obrázek (F2) také ne.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Žádná serverová část (2.4). AC-03.5 splněno jen oslabeně, akceptováno.                                                                                                       |
| **OQ-03** Historie                          | **Přijato doporučení designu:** `replaceState` při každé změně (debounce 150 ms), `pushState` pouze po „potvrzení“ (blur / Enter / změna selectu / klik na rok v tabulce nebo grafu) a nejvýše 1× za ustálenou změnu (debounce 1 s). Stav se při `popstate` vždy znovu spočítá z URL.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Jednoduché, a Zpět nevrací mezistavy při psaní (AC-03.4).                                                                                                                    |
| **OQ-04** `format=json`                     | **Rozhodnuto vlastníkem: nepodporuje se.** Stránka se otevře normálně, `format` se ignoruje a JS ho z URL odstraní; JSON se nevrací. UC-13 (API) mimo rozsah; `/data/<verze>/*.json` jsou interní zdroj webu.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Dnešní JSON vrací `result: null`. Před cutoverem jen informativně zkontrolovat logy.                                                                                         |
| **OQ-05** Délka URL                         | **Měkký limit 2 000 znaků kanonické URL, tvrdý 8 000.** Nad měkkým limitem: výpočet běží, URL se zapisuje, ale zobrazí se výstraha „Odkaz je dlouhý a nemusí fungovat ve všech aplikacích; zkraťte řady nebo použijte rozsahy“. Nad tvrdým: URL se nepřepisuje, „Kopírovat odkaz“ je zakázáno s vysvětlením. Bez komprese.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 100 řádků ≈ 1 500 znaků (UC-02) projde. Čitelnost a ruční editace URL jsou cennější než komprese; Apache má výchozí limit řádku požadavku 8 190.                             |
| **OQ-06** Předgenerované stránky            | **Změněno (IKA-99, rozhodnutí vlastníka 2026-12-21):** předgenerují se jen stránky `/inflace/` a `/inflace/RRRR/` (konečný počet, jeden na rok řady). Dotazy kalkulačky (`/?…`) se dál nepředgenerují. Do `sitemap.xml` `/`, `/metodika/`, `/priklady/`, `/inflace/` a každý rok.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Konečný prostor stránek s reálnou hodnotou (tabulka pro redakce, věta k citaci); nekonečný prostor dotazů zůstává mimo kvůli duplicitám. Revize podle dat ze Search Console. |
| **OQ-07** Aktualizace dat                   | **Ruční PR s nástrojem + automatické upozornění.** Skript `scripts/data/new-version` stáhne/načte zdroj (ČSÚ CSV, ČNB prognóza), vytvoří **celou kopii** nové verze a doplní manifest; člověk zkontroluje diff a přiloží PR; CI spustí validaci schématu a testy. Týdenní GitHub Action (cron) jen otevře issue „Zkontrolovat nová data ČSÚ“, pokud se změnilo datum vydání zdroje. Celé kopie verzí (desítky kB). Detail v kap. 6.5.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Důvěryhodnost dat je pro média klíčová – člověk musí schválit. NF-22 (do 7 dní) splní issue-notifikace.                                                                      |
| **OQ-08** Zmizí „Úspory“                    | **Potvrzení vlastníka doporučeno** (výchozí postup = přijato doporučení designu): „Úspory“ v MVP chybí, `view=drawer` je Později; opravená čísla (1 000 Kč z roku 2000, řádek 2025: „Úspory“ 460 → 466 Kč se starými daty, 467 Kč s daty V1) se uvedou v changelogu metodiky. **Rozhodnuto vlastníkem (2026-12-13): potvrzeno** - „Úspory“ vypuštěny, změna 460 → 466 Kč (1 000 Kč z roku 2000, rok 2025; 467 Kč s daty V1) přijata.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Dnešní číslo je metodicky chybné (0.3/1). **Needs owner decision (potvrzení)**, doporučená volba: přijmout.                                                                  |
| **OQ-09** Zdroj prognózy / `max_year`       | Prognóza: **ČNB (čtvrtletní „Prognóza“ – CPI, průměr roku)**, jinak MF „Makroekonomická predikce“ jako záloha. Za horizontem prognózy předpoklad 2 % (cíl ČNB). `max_year` = poslední rok prognózy + dopočet do 2 % tak, aby `max_year ≈ rok publikace + 7…10` (V0 pevně 2033 = beze změny dnešní chování). Volí se při přípravě verze, zapisuje do `version.json`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Beze změny oproti doporučení designu; formát to umožňuje bez kódu.                                                                                                           |
| **OQ-10** Čistá mzda                        | **Později**; nepočítat vlastním modelem. Pokud, pak jen z ověřeného oficiálního zdroje (ne zdroj ČSÚ pro roční řadu čisté mzdy neověřen **[NEOVĚŘENO]**).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Riziko chyb a kritiky; mimo MVP.                                                                                                                                             |
| **OQ-11** CPI: zaokrouhlené míry vs. indexy | **V0 = dnešní tabulka (zaokrouhlené míry na 0,1 %) beze změny**, aby testy a legacy sedly. **První aktualizace po V0 přechází na přesnější zdroj** (ČSÚ indexy; model dat to umí – `kind: "rate"` i `kind: "level"`, viz 6.2). Legacy odkazy bez `data` se počítají z aktuální verze (vědomé, UC-03/A3). **Needs owner decision (potvrzení)**: souhlas s tím, že čísla legacy odkazů se po první aktualizaci mohou o desetiny % změnit; doporučení: souhlasit a zapsat do changelogu. **Rozhodnuto vlastníkem (2026-12-13): potvrzeno** - V0 beze změny (parita s legacy); první nová verze může změnit čísla 2024/2025.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Přesnost zdroje; reprodukovatelnost zajišťuje `data=`.                                                                                                                       |
| **OQ-12** Revize dat                        | Každá revize = **nová verze** (nikdy editace staré). `version.json` má `changelog` (strojově i lidsky čitelný); Metodika ho zobrazuje; citace nese id verze. U řad, které se zpětně revidují (HDP, F2), se v metadatech uvede `revisions: true`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Plyne z 1.1.                                                                                                                                                                 |
| **OQ-13** Licence                           | Z veřejných zdrojů: otevřená data ČSÚ (data.csu.gov.cz, podmínky užití dat.gov.cz: „neobsahuje autorská díla…“, volné užití s uvedením zdroje); na stránce ČSÚ „CC BY 4.0“ – **[NEOVĚŘENO]** přesné znění pro každou datovou sadu. Povinnost: u každé řady uvádět „Zdroj: ČSÚ“ + dataset + datum stažení; to už požadují UC-05/11. Prognóza ČNB: citovat zdroj a datum vydání **[NEOVĚŘENO]** licenční podmínky. **Needs owner decision** (ověřit, než se datové soubory veřejně dokumentují jako „API“); doporučení: uvést CC BY 4.0 + odkaz na podmínky ČSÚ a v Metodice mít sekci „Licence“. **Rozhodnuto vlastníkem (2026-12-13): doporučený postup přijat**; znění licence/atribuce musí implementující úkol (IKA-30) ověřit proti skutečným podmínkám ČSÚ/ČNB (akceptační kritérium), bez samostatné brány vlastníka.                                                                                                                                                                                                                                                                                                                                                                                             | –                                                                                                                                                                            |
| **OQ-14** Embed                             | Samostatná statická stránka **`/embed/`** (`embed/index.html`, druhý vstup Vite se stejným bundlem a stylem, žádný zvláštní režim aplikace), ne parametr hlavní stránky. Hlavička CSP `frame-ancestors *` jen pro `/embed/` přes nginx (`add_header Content-Security-Policy "frame-ancestors *"` jen pro `location ^~ /embed/`; změna vhostu = úkol s _owner approval_, nejdřív beta). Hlavní web má dostat `Content-Security-Policy: frame-ancestors 'self'` (ne `X-Frame-Options`, ten by `/embed/` zablokoval); přesný návrh a ověření jsou v `deploy.md` (Embed). **Hotovo v IKA-39:** stránka `embed/index.html` (druhý vstup Vite, stejný bundle a styl, `src/embed/`), kód „Vložit na web“ u grafu (`ui/embed-code`), `theme` (light, dark, auto), `postMessage`výšky`{type:'ika-embed-height', height}`. Parametr `controls`se zatím nepoužívá (embed nemá formulář). Textová alternativa grafu je popis na`<canvas>` a titulek pod ním (tabulka po letech se do embedu nebere).                                                                                                                                                                                                                                | Oddělený CSP, jednodušší CSP (AC-10.2).                                                                                                                                      |
| **OQ-15** Analytika                         | **Rozhodnuto vlastníkem (2026-12-13): žádná analytika.** Web nemá žádný měřicí skript, cookies ani události; NF-27/NF-28 se neimplementují; v CSP se nepočítá s žádnými externími doménami.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Soukromí, výkon, jednoduchost.                                                                                                                                               |
| **OQ-16** Datová sada `wage`                | **ČSÚ „Mzdy, náklady práce – časové řady“ (produkt `pmz_cr`, kód 110030-26)**, tab. 1 „Průměrná hrubá měsíční mzda a průměrný počet zaměstnanců (na přepočtené počty)“, roční data; otevřená data: DataStat sada **MZDR** (`https://data.csu.gov.cz/opendata/sady/MZDR`, kumulace 1–4Q = rok, od roku 2000 – **ověřeno ve vyhledávání, obsah nestažen**). Pro 1993–1999 je třeba starší řada (ČSÚ „Časové řady základních ukazatelů statistiky práce“, tab. 40 – národní hospodářství, fyzické osoby, 1993–2008) → **metodický zlom (fyzické vs. přepočtené osoby, OKEČ vs. CZ-NACE)**. **Rozhodnutí:** `wage` začíná **rokem 2000** (v MVP bez zlomu), zlom 1993–1999 se neřeší; `first_year` v metadatech řady určuje nabídku let (UC-07/A1: „Řada je dostupná od roku 2000“). Medián (`wage_median`) F2. **Needs owner decision (potvrzení)**: souhlas s `wage` od roku 2000; doporučení: souhlasit (alternativa: spojit s řadou 1993–1999 a zobrazit poznámku o zlomu). **[NEOVĚŘENO]**: že MZDR obsahuje agregát „národní hospodářství celkem“ za rok a jeho přesný kód. **Rozhodnuto vlastníkem (2026-12-13): potvrzeno** - `wage` z ČSÚ MZDR od roku 2000; přesný kód datové sady ověří IKA-32 při implementaci. | Vyhnutí se nepřesné spojené řadě; poctivé metadaty.                                                                                                                          |

### 4.1 Rozhodnutí vlastníka (souhrn, 2026-12-13)

| OQ               | Rozhodnutí                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------- |
| OQ-02, OQ-04     | Čistě statický web bez serverové části; generické og, `format=json` se nepodporuje (2.4). |
| OQ-08            | Potvrzeno: „Úspory“ vypuštěny, 460 → 466 Kč přijato (starými daty; 467 Kč s V1).          |
| OQ-11            | Potvrzeno: V0 beze změny, první nová verze může změnit 2024/2025.                         |
| OQ-13            | Doporučený postup přijat; znění licence ověří IKA-30 proti skutečným podmínkám.           |
| OQ-15            | Žádná analytika.                                                                          |
| OQ-16            | Potvrzeno: `wage` z ČSÚ MZDR od 2000.                                                     |
| Styly            | Bez Bootstrapu, vlastní CSS s tokeny (2.5).                                               |
| Nginx / produkce | **Zatím neschváleno**; změny vhostu (IKA-26, IKA-53, IKA-54) zůstávají `owner-approval`.  |

Zdroje a licence řad F2 (`wage_median`, `min_wage`, `gdp`) a ověření `wage` (MZDR) stažením jsou v [data-sources-research.md](data-sources-research.md) (IKA-141); u OQ-13 a OQ-16 platí tam uvedená zjištění (podmínky ČSÚ ověřeny, `pmz_cr#opendata` obsahuje průměrnou mzdu, ne medián).

### 4.2 Poznámky recenzenta (kap. 4.5 / UC-07)

- **`series=wage` s `data=V0`** (V0 má jen `cpi`): `calc/validate` vrací chybu `SERIES_NOT_IN_VERSION {series:'wage', data:'<V0>'}`; hláška: „Řada „Průměrná hrubá měsíční mzda“ není v datové verzi z 15. 12. 2026 k dispozici. Nejstarší verze s touto řadou: <id>. [Použít novější verzi]“ (id nalezeno v manifestu, kde `version.series` obsahuje řadu). **Nepřepíná se tiše** na jinou verzi ani řadu (AC-12.4); výsledek se nezobrazí. Pokud nová verze řadu má, tlačítko vytvoří novou URL.
- **`last_final_year` mzdy ≠ CPI** (AC-07.8): validace probíhá **po řadách**: každý rok v `year`, `target`, `values` musí ležet v `[first_year, max_year]` _zvolené_ řady. Mzda má `max_year = last_final_year` (bez prognózy), takže `series=wage&target=2026` při `last_final_year=2025` dává `YEAR_OUT_OF_RANGE` s textem „Data řady Průměrná hrubá měsíční mzda jsou k dispozici pro roky 2000–2025“. Defaulty (`target` při prázdné URL) se berou ze zvolené řady (`last_final_year` dané řady), ne z CPI. U přepnutí řady v UI se roky mimo rozsah **nepřepisují mlčky**: zobrazí se chyba UC-12 s tlačítkem „Použít rok …“.
- Srovnání s CPI (UC-07, hlavní scénář 2) se zobrazí jen tehdy, když CPI pokrývá všechny použité roky; jinak se vynechá (nikdy se nepočítá s extrapolací).

---

## 5. Výpočty

### 5.1 Datový model v paměti

Z každé série se vyrobí `level(y)` pro roky `first_year … max_year`:

- `kind: "rate"` (V0 CPI): hodnota je roční míra v %, `level(first_year) = 100`, `level(y) = level(y−1) × (1 + rate(y)/100)` pro `y > first_year`. (Míra prvního roku se nepoužívá – je to báze; shodně s dnešním „Nákup“, který bere inflaci let `Y+1 … T`.)
- `kind: "level"` (mzda, indexy ČSÚ, HDP…): hodnota je přímo úroveň (Kč, index); `level(y) = value(y)`.

Příznak roku `status(y) ∈ final | forecast | assumption` přichází z dat.

### 5.2 Vzorce

| Veličina                                  | Vzorec                                                                                                                                                                                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Koeficient                                | `k(Y→T) = level(T) / level(Y)` (platí pro oba směry; `k(T→Y) = 1/k(Y→T)`)                                                                                                                                                                  |
| UC-01 výsledek                            | `R = V · k(Y→T)`                                                                                                                                                                                                                           |
| Cena vzrostla `k`-krát, o `(k − 1)·100 %` | z koeficientu                                                                                                                                                                                                                              |
| Průměrná roční inflace                    | `(k^(1/\|T−Y\|) − 1)·100 %` (geometrický průměr; `Y = T` → nezobrazit)                                                                                                                                                                     |
| Tabulka UC-01                             | pro každý rok `x` řady: odpovídající částka `V · k(Y→x)`; inflace v roce `x`: `level(x)/level(x−1) − 1` (u `kind: "rate"` = zadaná míra); kumulativní změna od Y: `k(Y→x) − 1`                                                             |
| UC-02                                     | `S_nom = Σ aᵢ`, `S_real = Σ aᵢ · k(yᵢ→T)`, rozdíl `S_real/S_nom − 1` (pokud `S_nom ≠ 0`)                                                                                                                                                   |
| UC-04                                     | `k = k(A→B)`; `nominální = (B−A)/A`; `A v cenách B = A·k`; `reálná změna = B − A·k`; `reálná % = B/(A·k) − 1`; průměrná roční reálná změna `((B/(A·k))^(1/\|yB−yA\|) − 1)`; `target ≠ yB`: Kč hodnoty se přepočtou, % beze změny (AC-04.3) |
| UC-07 `wage`                              | stejné vzorce s `level = W(y)`; slovo „reálně“ ani „inflace“ se u `wage` nepoužije (texty z `texts/sentences` závisí na `series.kind_label`)                                                                                               |

Pravidla přesnosti: IEEE-754 `double`; **zaokrouhluje se až při zobrazení** (4.3), `Math.round` s polovinou od nuly (u záporných hodnot se zaokrouhluje na absolutní hodnotu a znaménko se vrací zpět, aby `−0,5 → −1`, shodně s dnešním PHP `round`). Žádná desetinná knihovna: rozsah (≤ 10^15, 40 řetězených násobení) je v double bezpečný; testy porovnávají s tolerancí 1e-9 relativně.

Kontrolní hodnoty z V0 (ověřeno výpočtem): `k(2000→2025) = 2,144984` (→ 2 145 Kč); `1000·k(2025→2000) = 466,2` (→ 466 Kč); `1000·k(2025→2030) = 1 106,25` (2026 = 2,2 %, dál 2 %); `k(2015→2025) = 1,555047`; součet `Σ1000·k(y→2026), y=2000…2026 = 43 627,77` (→ 43 628 Kč); legacy součet `Σ10000·k(y→2025), y=1994…2000 = 181 186,33`.

### 5.3 Jediná implementace

Výpočet, formátování i texty existují **pouze v TypeScriptu** (`src/calc`, `src/format`, `src/texts`). Žádná jiná jazyková implementace neexistuje a podle rozhodnutí vlastníka (2.4) se nezavádí.

---

## 6. Data

### 6.1 Rozložení souborů

```text
public/data/
├── manifest.json                    # seznam všech verzí; current = nejvyšší id
├── schema/                          # JSON Schema draft-07 (manifest, version, series)
└── 2026-12-15/                      # = V0, id ilustrativní; skutečné id = datum publikace
    ├── version.json                 # metadata verze + changelog + seznam řad
    └── cpi.json                     # jedna řada = jeden soubor
```

Schémata validuje `scripts/data/validate.ts` (`npm run data:validate`, ajv; běží i jako pre-commit hook a v CI) a odpovídají jim typy v `src/data/types.ts`. Validátor kromě schématu kontroluje: id verze je skutečné datum `YYYY-MM-DD`; `manifest.versions` je unikátní a vzestupně seřazené podle `id`; `manifest.series` = klíče `version.series`; adresář verze existuje a jeho `version.id` = id v manifestu; id řady = klíč ve `version.series`; adresář `public/data/*` nelistovaný v manifestu je chyba; pro řady `first_year ≤ last_final_year ≤ max_year`, `values` pokrývá `first_year … max_year`, roky ≤ `last_final_year` mají `status` `final`, roky nad ním `forecast`/`assumption` (s `source`), `kind: "level"` má `max_year = last_final_year`.

Soubory publikované verze se **nikdy nemění**; validační skript v CI porovná obsah všech verzí s git `main` a selže, pokud se změnil bajt v již existující verzi (kromě nové).

### 6.2 `manifest.json`

```json
{
  "schema": 1,
  "versions": [
    {
      "id": "2026-12-15",
      "published": "2026-12-15",
      "series": ["cpi"],
      "note": "První verze (V0): převzato z původní tabulky."
    }
  ]
}
```

- Prázdný `versions: []` je platný (stav před V0). Všechna pole položky jsou povinná (`note` může být prázdný řetězec).
- `current` se **neukládá** (odvodí se jako nejvyšší `id`; 1.1 bod 3).
- Pole `series` v manifestu umožňuje rozhodnout o chybě `SERIES_NOT_IN_VERSION` bez stahování `version.json`.
- Soubor se načítá s `cache: 'no-cache'` (revalidace), soubory verzí jsou `immutable`.

### 6.3 `version.json`

```json
{
  "schema": 1,
  "id": "2026-12-15",
  "published": "2026-12-15",
  "updated": "2026-12-15",
  "changelog": ["První verze. CPI 1993–2026 z původního kódu, 2027–2034 předpoklad 2 %."],
  "series": {
    "cpi": { "file": "cpi.json" }
  }
}
```

### 6.4 Soubor řady (`cpi.json`, V0)

```json
{
  "schema": 1,
  "id": "cpi",
  "name": "Index spotřebitelských cen (inflace)",
  "short_name": "inflace",
  "kind": "rate",
  "unit": "%",
  "period": "year",
  "source": {
    "institution": "ČSÚ",
    "title": "Průměrná roční míra inflace",
    "dataset": "CEN0101H",
    "url": "https://data.csu.gov.cz/opendata/sady/CEN0101H",
    "retrieved": "2026-12-15",
    "license": "viz Metodika"
  },
  "first_year": 1993,
  "last_final_year": 2025,
  "max_year": 2033,
  "notes": [],
  "values": {
    "1993": { "v": 20.8 },
    "2025": { "v": 2.6 },
    "2026": {
      "v": 2.2,
      "status": "forecast",
      "source": "ČNB",
      "issued": "2026-11"
    } /* hodnota issued je ILUSTRATIVNÍ; skutečné datum vydání prognózy určí úkol IKA-7 (nebo pole vynechá) */,
    "2027": { "v": 2.0, "status": "assumption", "source": "cíl ČNB" }
  }
}
```

- `values` obsahuje všechny roky `first_year … max_year`, **navíc může** obsahovat roky za `max_year` (V0: 2034 existuje v dnešní tabulce, ale `max_year = 2033`); roky za `max_year` kalkulačka nikdy nenabízí. `status` default `final`.
- `kind: "level"` (mzda): `"values": {"2000": {"v": 17466}, …}`, `unit: "Kč/měsíc"`, `max_year = last_final_year`.
- `short_name` a `name` vstupují do šablon vět (parametrizace dle NF-31). U řady, která není cenová (wage), je `terms: "level_growth"` místo `"prices"` – vybírá sadu slovníku v `texts/` („inflace“, „reálně“ se použijí jen u `prices`).
- Hodnoty V0 jsou přesně `YEAR_TABLE` z `www/Calculator.php`; **kontrolní test** porovná `cpi.json` s regex-extrahovanou tabulkou z `Calculator.php`, dokud soubor v repu existuje.
- Pozor, **zjištění z výzkumu**: aktuální ČSÚ sada CEN0101H uvádí roční míru 2024 = 2,4 % a 2025 = 2,5 %, V0 (dnešní kód) má 2,5 a 2,6. Jde buď o dřívější zveřejnění/revizi, nebo o chybu v kódu **[NEOVĚŘENO]**; V0 se **nemění** (testy, legacy); rozdíl se řeší v první aktualizaci (OQ-11) a zapíše do changelogu.

### 6.5 Proces aktualizace dat

1. Spustí se `scripts/data/new-version --date YYYY-MM-DD --cpi <csv> [--wage <csv>] [--forecast <cnb.json>]` – zkopíruje poslední verzi, přepíše upravené řady, doplní `version.json`, `manifest.json`, spustí validaci.
2. Člověk prohlédne `git diff`, doplní `changelog` a `note`, otevře PR.
3. CI: JSON Schema validace všech verzí; kontrola neměnnosti starých verzí; test, že každý `last_final_year ≤ max_year`; golden testy.
4. Po merge do `main` se deploy provede automaticky (FTP upload `dist/`). Cíl NF-22: do 7 dní od publikace ČSÚ; týdenní cron Action otevře issue, pokud ČSÚ zveřejnil novější data.
5. Zdroje (k ověření vždy při aktualizaci): CPI roční míra – ČSÚ otevřená data **CEN0101H** (`https://data.csu.gov.cz/opendata/sady/CEN0101H/distribuce/csv`, měsíční i roční řádky; v ukázce od 1997; 1993–1996 z publikací ČSÚ „Inflace 1993–…“ **[NEOVĚŘENO]**); mzda – **MZDR** (viz OQ-16); prognóza – ČNB „Prognóza“ (`https://www.cnb.cz/cs/menova-politika/prognoza/`). Starší Veřejná databáze ČSÚ se ruší (ČSÚ ji od 2026 neaktualizuje) → nenavazovat na ni.

### 6.6 Načítání a velikost

Série se načítají jen pro použitou `series` (+ `cpi` pro srovnání u wage); soubor CPI je ~3 kB. Žádná komprese mimo gzip serveru. Manifest ~1 kB × počet verzí (i při 100 verzích < 20 kB).

---

## 7. Graf

### Volba: Chart.js 4 (tree-shaken)

| Kritérium                          | Chart.js                                | uPlot              | ECharts | Ručně SVG   |
| ---------------------------------- | --------------------------------------- | ------------------ | ------- | ----------- |
| Velikost (min+gz)                  | ~50–70 kB s tree-shakingem              | ~15 kB             | 300+ kB | ~0 + kód    |
| Čára + sloupce + zvýraznění bodů   | ano                                     | sloupce jen plugin | ano     | vše ručně   |
| Čárkovaná prognóza (po segmentech) | `segment.borderDash`                    | ano                | ano     | ručně       |
| Tooltip, dotyk (NF-04)             | vestavěné                               | slabší             | ano     | ručně       |
| Přístupnost                        | canvas + `aria-label` + tabulka (NF-06) | canvas             | canvas  | lze nejlépe |
| Údržba                             | velmi rozšířené                         | menší komunita     | velké   | vlastní     |

Rozhodnutí: Chart.js pro canvas; **přístupnost řeší dvojice textová věta + datová tabulka vedle grafu** (NF-06), canvas má `role="img"` a `aria-label` s hlavní větou. Prognóza: čárkovaný segment + šrafování sloupců (`pattern` přes canvas gradient) + text štítku (informace ne jen barvou). Barvy: dvě barvy + šedá, kontrast ≥ 3:1 vůči pozadí, respektuje `prefers-color-scheme`. Animace vypnuté při `prefers-reduced-motion`. Rozpočet: celkem JS < 150 kB gz (NF-12) – hlídá size-limit v CI. Chart.js se načítá **jako součást bundlu**, bez CDN (NF-13); modul grafu se dá lazy-importovat, aby LCP (hlavní číslo) nečekalo na graf.

Alternativa při překročení rozpočtu: uPlot + ruční plugin pro sloupce (rozhodnout jen pokud size-limit selže).

---

## 8. Formátování a texty (cs-CZ)

- `format/number` je **vlastní** implementace (ne `Intl.NumberFormat`), protože výstup nesmí záviset na verzi ICU/prohlížeče (4.3 vyžaduje U+00A0 a U+2212; `Intl` pro `cs` v některých prostředích používá jiné mezery). Testovací tabulka: `2145 → "2 145 Kč"`, `1234567 → "1 234 567 Kč"`, `-3.2 → "−3,2 %"`, `45678901234 → "45 678 901 234 Kč"`, `fmtShort(1230000) → "1,23 mil. Kč"`.
- `format/parse` akceptuje `1000`, `1 000` (vč. U+00A0, U+202F), `1000,50`, `1000.50`, `1 000 000`; odmítne `1,000.50`, `1.000,50` (nejednoznačné → chyba, ne hádání), prázdné, `NaN`, `Infinity`, > 1e15.
- `texts/sentences` jsou funkce `(result, seriesMeta) → string` v jednom souboru na UC; plural přes `plural(n,['rok','roky','let'])`; slovník podle `terms` (viz 6.4). Prognózní dovětek vždy ze stavu `status` roků (4.4).
- Srovnání s cenami u jiné řady (`texts/comparison`) vzniká jen tehdy, když CPI téže datové verze pokrývá všechny roky požadavku. Řada s nepovinným polem `uses` bez `convert` (jen násobky) není hodnotou `series` (AC-07.2).

---

## 9. Testovací strategie

| Vrstva             | Nástroj                                                                                                                | Co                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Odkaz  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Jednotkové – jádro | Vitest                                                                                                                 | `calc/*` s fixturou **V0** a **TEST-W** (`W(2000)=10000`, `W(2025)=40000`); AC-01.1–01.3, 02.1, 02.2, 04.1, 06.0, 06.3, 07.5–07.8; vlastnost `k·k⁻¹ = 1` (fast-check nebo smyčka přes všechny páry let)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | AC     |
| Jednotkové – URL   | Vitest                                                                                                                 | `url/serialize` (pořadí, vynechání defaultů, čísla), `url/values` (AC-02.5 – 4 uvedené případy + náhodné round-trip), UC-12 tabulka (řádek = test, AC-12.1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | 4.5    |
| Legacy sada        | Vitest                                                                                                                 | `tests/fixtures/legacy-urls.json`: **≥ 15** záznamů `{query, expectedMode, expectedCanonical, expectedMain}`. Starý PHP (`scripts/legacy-golden.php` volá `Calculator`/`Parser`, IKA-47) vygeneruje **jen hlavní výsledek** (`expectedMain`); `expectedMode` a `expectedCanonicalQuery` se **odvodí ručně** podle use-cases 6.2. Výsledek nesmí záviset na datu spuštění: u URL bez `year`/`target` generátor dostane pevné datum, nebo se očekávání odvodí ručně z V0 (`last_final_year` = 2025). Chybí-li PHP: Docker `php:8.3-cli` nebo jednorázový workflow se `setup-php`. AC-06C.1/.2. Obsahuje: příklady z 0.2; `%3B`/`%0A`/`%0D%0A`; české čísla (`12 345,67`, `10+000.24`); chybějící `year`/`target`/`value`; `values=` prázdné; `values`+`value` současně; `format=json`, `format=xml`; roky na hranicích 1993, 2033; neplatné (`year=2040`); odkazy z tabulek. | AC-06C |
| Formát a texty     | Vitest                                                                                                                 | tabulka čísel (kap. 8), `plural` (1, 2, 5, 21, 22, 25), záporné, šablony (AC-05.4)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | NF-25  |
| Datová integrita   | Vitest + skript v CI                                                                                                   | schema validace verzí; neměnnost; shoda V0 s `YEAR_TABLE`; `first_year ≤ last_final_year ≤ max_year`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | NF-32  |
| E2E                | Playwright (Chromium, + WebKit a Firefox v nočním běhu) proti `dist/` obslouženému statickým serverem (`vite preview`) | UC-01…03, 12 scénáře; AC-01.4 (měřit < 200 ms), 01.7, 01.8, 02.3 (paste), 02.6 (100 položek), 03.1–03.4, 12.2, 12.3 (žádná chyba v konzoli), legacy sada v prohlížeči; **axe-core** na všech stavech (NF-05, NF-09)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | AC     |
| E2E data           | `npm run build:e2e`                                                                                                    | Proměnná `E2E_DATA_DIR=tests/fixtures/data` při buildu zkopíruje fixture (V0, TEST-W) místo `public/data` do `dist-e2e/`; `vite preview` obsluhuje `dist-e2e/`. **E2E nikdy neběží proti `public/data`** (po publikaci V1 by se změnila čísla). Noční běh WebKit a Firefox (NF-29) definuje IKA-23.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | NF-29  |
| Výkon              | Lighthouse CI (mobile, Slow 4G) + `size-limit`                                                                         | NF-10, NF-12; práh jako varování → později chyba                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | NF     |
| Vizuální           | ručně / screenshoty v e2e na 320 a 375 px (bez porovnávání)                                                            | NF-01, NF-02                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |        |

Pokrytí: cíl 90 % řádků v `src/calc`, `src/url`, `src/format`, `src/texts` (Vitest coverage → Codecov, nahrazuje pcov), jinde bez prahu.

**E2E bez souběhů:** test nesmí číst stav hned po akci, která doběhne asynchronně.

- Před čtením schránky počkat na hlášku aplikace o zkopírování.
- Před jednorázovým čtením (`inputValue()`, `textContent()`, `allTextContents()`) počkat opakující se podmínkou (`toHaveValue`, `toHaveText`, `expect.poll`) na samotný obsah; viditelnost prvku nestačí.
- Přečtenou hodnotu před použitím zkontrolovat (`goto()` s prázdnou adresou tiše otevře výchozí stránku).
- Nestabilní test opravit odstraněním souběhu, ne opakováním nebo delším timeoutem. Opravu ověřit dočasným zpomalením asynchronního kroku: starý test musí selhat, nový projít.

---

## 10. CI a deploy – změny

### 10.1 Co je dnes

- `code-quality.yaml`: PHP 8.3, composer, pre-commit (PHP lint, phpcs PSR12, phpunit), phpcbf, `make coverage` → Codecov.
- `deploy.yaml`: při push na `main` FTP-Deploy-Action: `./www/` → `/inflacni-kalkulacka.cz/www/`.
- `Makefile` s `check-web` (curl proti lokálnímu `inflacni-kalkulacka.test`).

### 10.2 Cílový stav

`code-quality.yaml` (PR a push do `main`, týdenní cron jako dnes). **Základní Node CI (kroky 1-4 + build) přichází hned po scaffoldu (IKA-46)**, aby všechny další úkoly měly lint/test/build kontrolu; e2e, size-limit, Lighthouse a noční běh WebKit/Firefox (NF-29) přidává IKA-23:

1. `setup-node` (`node-version-file: .nvmrc`, Node 26) + `npm ci`.
2. `npm run lint` (všechny kontroly z `package.json`: oxlint, tsc 7, Prettier, Stylelint, html-validate, markdownlint, knip, jscpd, lockfile-lint).
3. `npm test` (Vitest + coverage).
4. `npm run data:validate`.
5. `npm run build` + `size-limit`.
6. `playwright install --with-deps chromium` + e2e proti `dist/` (`vite preview`).
7. Lighthouse CI (nejdřív jen reportování).
8. Codecov upload (lcov z Vitestu, flag `ts`; PHP má flag `php`).
9. `pre-commit` zůstává (JSON/YAML/whitespace); PHP hooky a PHP kroky CI (composer, phpcs, phpunit) se **odstraní při cutoveru** spolu se starým `www/`.

`deploy.yaml`: po CI na `main`: `npm ci && npm run build`, FTP-Deploy-Action s `local-dir: ./dist/`, **stejné `server-dir`** jako dnes (aktivuje se až při cutoveru, kap. 11). Do cutoveru: `workflow_dispatch` nasazující na zkušební podadresář `.../www/beta/` (IKA-24, hned po scaffoldu; vyžaduje `FTP_*` secrets, jinak skončí popisem pro vlastníka). **Base path:** Vite `base: './'`, data a manifest se načítají přes `dataUrl()` relativně k `document.baseURI`, `replaceState` zachovává `location.pathname`, canonical se skládá z `location.origin + location.pathname`, statický canonical v `index.html` bere `SITE_ORIGIN`; beta build (`BETA=1`) má `noindex`. Funkčnost v `/beta/` ověřuje IKA-52. FTP akce nesmí vynechat `data/**`, `dangerous-clean-slate` zůstává vypnutý. Hosting lze později nahradit jen výměnou deploy kroku.

### 10.3 Změny na serveru (nginx) – vyžadují souhlas vlastníka

Na sdíleném produkčním stroji (`ubuntu-512mb-nyc1-01`, konfigurace v repu `sre-taking-care-of-servers`; **toto repo je pro architekta jen ke čtení**). Nic se na stroji neděje bez schválení vlastníka. Úkoly: IKA-26 (návrh + žádost, bez závislostí), IKA-53 (aplikace fáze A), IKA-54 (fáze D), všechny `owner-approval`.

**Fáze A - zpětně kompatibilní (před nasazením `dist/`):** `index index.html index.php;`, `try_files $uri $uri/ /index.php?$args` (PHP zatím funguje dál), `location ~ \.php$` a `fastcgi_cache` **zatím ponechat**; cache hlavičky: `/assets/` a `/data/<YYYY-MM-DD>/` `Cache-Control: public, max-age=31536000, immutable`, `/data/manifest.json` a `index.html` `no-cache`; gzip/brotli pro `.json`, `.js`, `.css`, `.html`.

**Fáze D - po cutoveru:** nejdřív smazat ze serveru zbylé `*.php` a `vendor/`; potom `location / { try_files $uri $uri/ /index.html; }`, odstranit `location ~ \.php$` a `fastcgi_cache` a **povinně** `location ~ \.php$ { return 404; }` (bez PHP location by nginx zbylé `.php` soubory, např. `Calculator.php`, vydával jako text). Zvážit ponechání `block-bots.conf` a `limit_req`.

CSP pro `/embed/` a `frame-ancestors 'self'` pro zbytek: návrh v `deploy.md` (Embed), čeká na souhlas vlastníka. Rollback: záloha vhostu, `nginx -t`, reload; stará PHP verze je v tagu `legacy-php-final` (redeploy).

Makefile: `check-all` rozšířit o npm cíle; `check-web` po cutoveru nahradit e2e testem (každá legacy URL vrací 200; AC-06C.3).

---

## 11. Migrace ze současného PHP webu (bez rozbití URL)

Principy: stejná doména, stejná cesta `/`, stejné query parametry; **žádné přesměrování mezi doménami ani cestami**; staré `?year=&value=&target=` a `?values=&target=` dál obsluhuje `/` (NF-19, kap. 6 use casů).

| Fáze | Obsah                                                                                                                                                                                                                                               | Kritérium                                             |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 0    | Dnešní `www/` zůstává v produkci beze změny. Vývoj nového kódu mimo `www/`.                                                                                                                                                                         | Žádný zásah do provozu.                               |
| 1    | Jádro (data V0, calc, url, legacy, format, texty) + testy proti legacy sadě generované starým PHP (IKA-47).                                                                                                                                         | Legacy sada zelená.                                   |
| 2    | Design systém, UI + graf + statické SEO; build do `dist/`; **beta** na subdom. (IKA-24 workflow, IKA-52 ověření dat a base path); IKA-26 návrh vhostu a souhlas vlastníka.                                                                          | e2e zelené, beta funguje s daty.                      |
| 3    | **Nginx fáze A** (IKA-53): vhost zpětně kompatibilní, PHP dál funguje.                                                                                                                                                                              | Web beze změny chování.                               |
| 4    | **Cutover** (IKA-25): merge (deploy workflow nasazuje `dist/`, smazat PHP z repa, tag `legacy-php-final` předem) -> deploy `dist/` (ověřit, že FTP sync-state smazal staré soubory a je tu `index.html`) -> **ověřit ≥ 15 legacy URL na produkci**. | Všech ≥ 15 legacy URL vrací 200 a očekávaný výsledek. |
| 5    | **Nginx fáze D** (IKA-54): smazat zbylé `*.php`/`vendor` na serveru, pak odstranit PHP location a `fastcgi_cache`, přidat `return 404` pro `\.php$`.                                                                                                | `/Calculator.php` vrací 404, legacy URL dál fungují.  |
| 6    | Sledování 2 týdny (Search Console), opravy; sitemap do Search Console.                                                                                                                                                                              | Žádný nárůst 404.                                     |

**Metodika a cutover (rozhodnutí):** stránka Metodika (UC-11, IKA-30) se generuje při buildu pluginem Vite z `public/data/*` (`src/methodology/`, `scripts/methodology/load.ts`; v e2e buildu z fixtur přes `METHODOLOGY_DATA_DIR`) do `dist/metodika/index.html`. Odkaz je v patičce, `<noscript>` i `sitemap.xml` (relativní `./metodika/`, takže funguje na beta subdoméně, v aliasu `/beta/` i později v produkci). Beta build má `noindex` a bez canonical jako ostatní stránky.

**Atom feed verzí dat (IKA-100):** plugin `atom-feed` ve `vite.config.ts` vygeneruje při buildu `dist/data/novinky.atom` (`src/feed/atom.ts`, data ze stejného loaderu jako Metodika). Atom 1.0 (RFC 4287), `xml:lang="cs"`, autor = název webu, jedna položka na verzi seřazená od nejnovější podle id; `id` jsou tag URI (`tag:inflacni-kalkulacka.cz,2026-12-14:data/<id verze>`), takže jsou stabilní a nová verze jen přidá položku. Odkazy položky vedou na `/metodika/#verze-<id>` a na kalkulačku s `?data=<id>`. Na betě (`BETA=1`) má feed vlastní `id` (`…:beta/novinky`) a odkazy relativní k feedu, takže neukazuje na produkci. Odkaz je v `<head>` (`rel="alternate"`) a v patičce stránek; ze sitemapu je vynechán. Žádná data o čtenářích, žádná analytika.

**Inflace po letech (IKA-99):** plugin `inflation-pages` ve `vite.config.ts` generuje `dist/inflace/index.html` a `dist/inflace/RRRR/index.html` pro každý rok `first_year … max_year` řady `cpi` aktuální verze dat (`src/inflation/`, data ze stejného loaderu jako Metodika, `METHODOLOGY_DATA_DIR` v e2e buildu). Čísla počítá `convertSingle` a odkaz do kalkulačky skládá `toCanonicalQuery` (`mode=single&value=1000&year=RRRR&target=<poslední konečný rok>&data=<verze>`), nic není psané ručně. Stránky nemají žádný JS, jen CSS kalkulačky; beta je `noindex` bez canonical a s relativními odkazy jako ostatní generované stránky. Plugin generuje i `sitemap.xml` (dříve statický `public/sitemap.xml`), který tak vždy obsahuje všechny roky. Hosting musí pro `/inflace/RRRR/` obsloužit adresářový index (`index.html`), stejně jako pro `/metodika/`; žádná změna serveru není potřeba.

**Příklady (IKA-113):** stránka `/priklady/` se generuje stejným způsobem (`src/examples/`, `scripts/examples/load.ts`, v datech pinnutá verze `2026-12-15`). Náhledy výsledků se při buildu počítají kódem aplikace, odkazy „Otevřít v kalkulačce“ nesou `title` a `desc`; testy ověřují, že je aplikace přečte bez chyb a kanonicky stejně. E2E build má třetí variantu `dist-e2e/real` (základ `/real/`, skutečná data). Od IKA-128 má stránka sekci příkladů z veřejných rozpočtů (obrana, vysoké školy, zdravotnictví; MF ČR státní závěrečný účet a Eurostat COFOG) a `ExampleLink` umí vedle `mode=growth` (dvě hodnoty) i `mode=multi` (libovolný počet párů ROK:ČÁSTKA, součet po letech v cenách cílového roku). Hodnoty jsou v mld. Kč, kalkulačka je píše jako „Kč“, proto každý popis začíná „Hodnoty v mld. Kč (kalkulačka píše Kč).“. Od IKA-98 je na stránce i příklad nájemného s inflační doložkou (`mode=rent`, smyšlená částka 15 000 Kč, reálné míry). Adresy mfcr.cz dnes přesměrovává kód 308 na mf.gov.cz.

**Grafy u příkladů (IKA-131):** každý odkaz s grafem (growth, multi; nájem je jedno číslo, tam graf není) má pod výsledkem `<details class="example__chart">` s `<iframe loading="lazy" data-src="../embed/?<kanonický dotaz odkazu>&theme=auto&only=chart">` (`src/examples/embed.ts`; `only=chart` je parametr embedu, který skryje kartu s číslem, poznámku autora a patičku, protože čísla jsou na stránce kolem; kalkulačka ho nikdy nevidí; nejde o `view` kalkulačky, ten embed předává dál). První odkaz příkladu je otevřený, ostatní se otevřou kliknutím. Adresu rámu (`src`) doplní až malý skript `src/examples/main.ts` (otevřený odkaz hned, zavřený po otevření, `toggle`), protože `loading=lazy` bez JavaScriptu neplatí a prohlížeč by načetl všech 26 rámů; bez JavaScriptu se nenačte nic. V `@media print` se rámy skryjí. Na telefonu se zmenší vnitřní okraje karet a rám jde k okraji karty (jinak má graf ~200 px). V režimu `only=chart` embed nemá okraj, pozadí ani vlastní kartu. Rám má pevnou výšku (28 rem od 40 rem šířky okna, jinak 36 rem), takže se stránka při načtení neposune (CLS 0). Bez JavaScriptu se rámy skryjí (`@media (scripting: none)`) a zůstává text a tlačítko „Otevřít v kalkulačce“. Rozhodnutí (A vs B vs hybrid) a měření jsou v popisu PR; stručně: iframe pro každý odkaz = 26 plných instancí aplikace (+Chart.js) po projetí stránky, což je moc; `<details>` + nativní `lazy` drží nahoře nejvýš 10 (jedna na příklad) a zbytek jen na žádost, bez skriptu. Rámy přidávají tabulátorové zastávky (odkaz v rámu je skrytý, takže jen rám samotný, s `title`), klávesnicí se z nich dá odejít; `tabindex="-1"` se nepoužívá (rám by byl nedostupný).

Chování po cutoveru, které se **vědomě liší**: „Úspory“ nahrazeny (OQ-08); `format=json` ignorován (OQ-04); `format=<jiné>` už nedává 301, ale HTML 200 (JS nastaví canonical na čistou URL); neplatný vstup už nevrací HTTP 400, ale 200 s hláškou (UC-12). Náhledy odkazů mají do případného zavedení 2.4 generický text.

---

## 12. Rizika a otevřené body architektury

| Riziko                                                              | Dopad                                        | Opatření                                                                        |
| ------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------- |
| nginx vhost je dnes nastaven pro PHP (`index.php`, `fastcgi_cache`) | cutover nefunguje bez zásahu na serveru      | Samostatný úkol IKA-26 (10.3) se souhlasem vlastníka; rollback = záloha vhostu. |
| Staré `index.php` zůstane na serveru                                | při `index index.php index.html` má přednost | Krok v IKA-26/cutoveru (smazat přes FTP), kontrola `curl`.                      |
| Generické og náhledy                                                | slabší sdílení                               | Vědomě akceptováno vlastníkem (2.4).                                            |
| ČSÚ změní strukturu otevřených dat                                  | import selže                                 | Skript vstup validuje; verze se nepublikuje bez člověka.                        |
| V0 se liší od ČSÚ (2024, 2025)                                      | důvěryhodnost                                | Dokumentovat; první aktualizace sjedná (OQ-11).                                 |
| Chart.js nad rozpočtem 150 kB                                       | NF-12                                        | size-limit v CI, lazy import, případně uPlot.                                   |

---

## 13. Mapování UC / NF → moduly → úkoly

Klíče úkolů jsou v todo aplikaci (projekt `inflacni-kalkulacka`).

| UC / NF / OQ                        | Moduly                                                                      | Úkoly                                          |
| ----------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------- |
| UC-01                               | `calc/convert`, `texts`, `chart/single`, `ui` (single, tabulka)             | IKA-8, IKA-14, IKA-16, IKA-49, IKA-17          |
| UC-02                               | `url/values`, `calc/multi`, `chart/multi`, `ui` (multi, režim a a b)        | IKA-10, IKA-18, IKA-50, IKA-19                 |
| UC-03                               | `url/*`, `data/loader`, `ui/history`, `ui` (lišty), `ui/meta`               | IKA-11, IKA-13, IKA-15, IKA-20, IKA-21         |
| UC-04                               | `calc/growth`, `texts`, `chart/growth`, `ui`                                | IKA-27, IKA-28                                 |
| UC-05                               | `texts/citation`, `ui`                                                      | IKA-29                                         |
| UC-06                               | `data` (status roků), `calc/series`, `texts`, `chart`                       | IKA-8, IKA-14, IKA-17, IKA-16 (štítky), IKA-27 |
| UC-07 / `wage`                      | `calc/series`, `calc/validate`, `texts`, `ui` (výběr řady), data            | IKA-31, IKA-32, IKA-33, IKA-34                 |
| UC-11, NF-17, NF-18                 | build metodiky, `sitemap.xml`, schema.org                                   | IKA-30                                         |
| UC-12                               | `calc/validate`, `url/state`, `texts/errors`, `ui`                          | IKA-11, IKA-15, IKA-16                         |
| UC-13                               | **mimo rozsah** (rozhodnutí vlastníka, 2.4); datové soubory slouží jen webu | IKA-7                                          |
| kap. 6 (legacy)                     | `url/legacy`, golden sada                                                   | IKA-47, IKA-12, IKA-22, IKA-25                 |
| NF-01…NF-09 (mobil, a11y)           | `ui`, `styles` (design systém 2.5)                                          | IKA-45, IKA-48, IKA-16, IKA-18, IKA-51         |
| NF-10…NF-13 (výkon)                 | build, size-limit                                                           | IKA-5, IKA-45, IKA-23                          |
| NF-14…NF-16                         | `ui/meta`, `index.html` (generické og, 2.4)                                 | IKA-21                                         |
| NF-19                               | cutover, nginx vhost                                                        | IKA-26, IKA-53, IKA-25, IKA-54                 |
| NF-23                               | `data` (`issued` u prognózy), `texts`                                       | IKA-7, IKA-14                                  |
| NF-29                               | e2e Chromium na PR, WebKit + Firefox v nočním běhu                          | IKA-22, IKA-23                                 |
| NF-30                               | bez JS: noscript + indexovatelný text (OQ-01)                               | IKA-21                                         |
| NF-20, NF-21, NF-24, NF-32          | `data/*`, patička                                                           | IKA-6, IKA-7, IKA-13, IKA-48                   |
| NF-22                               | skript + cron                                                               | IKA-31, IKA-35                                 |
| NF-25, NF-26                        | `format`, `texts`                                                           | IKA-9, IKA-14                                  |
| NF-27, NF-28, OQ-15                 | **neimplementuje se** (rozhodnutí vlastníka: žádná analytika)               | -                                              |
| NF-31                               | datový formát, `calc/series`, `texts`                                       | IKA-6, IKA-8, IKA-33                           |
| OQ-11, OQ-16                        | datová verze s wage (potvrzeno vlastníkem)                                  | IKA-32                                         |
| UC-08/09/10, UC-04/A1 (F2), Později | –                                                                           | IKA-38–IKA-42 (placeholdery, `later`)          |

### 13.1 Přehled úkolů

Plný graf závislostí: `$T graph -p inflacni-kalkulacka` (todo aplikace); níže jen seznam po skupinách.

MVP-1 (`mvp1`, high): IKA-5 scaffold (base path); **IKA-45 design systém (hned po IKA-5, paralelně s daty)**; IKA-46 základní Node CI; IKA-47 legacy golden generátor; IKA-6 formát dat; IKA-7 data V0; IKA-8 výpočetní jádro + chyby; IKA-9 formát čísel; IKA-10 `values` + multi; IKA-11 URL stav; IKA-12 legacy parser; IKA-13 loader; IKA-14 texty; IKA-48 layout a patička; IKA-15 aplikační kostra; IKA-16 UI Jedna částka; IKA-49 tabulka let; IKA-17 graf single; IKA-18 UI Částky po letech (režim a); IKA-50 režim b; IKA-19 graf multi; IKA-20 sdílení a lišty; IKA-21 SEO a meta; IKA-22 e2e část 1; IKA-51 e2e část 2; IKA-23 CI e2e/size-limit/Lighthouse/noční; IKA-24 beta deploy; IKA-52 beta smoke; IKA-26 nginx návrh (**owner approval**); IKA-53 nginx fáze A (**owner approval**); IKA-25 cutover; IKA-54 nginx fáze D (**owner approval**).

MVP-2 (`mvp2`, medium): IKA-27 growth výpočet + texty; IKA-28 growth UI + graf; IKA-29 citace; IKA-30 Metodika + odkaz v patičce + sitemap (znění licence ověřit proti podmínkám ČSÚ/ČNB, akceptační kritérium); IKA-31 nástroj nové verze dat; IKA-32 datová verze V1 s `wage` (OQ-11, OQ-16 potvrzeny); IKA-33 více řad (+TEST-W); IKA-34 výběr řady + 2. řada v grafu; IKA-35 kontrola nových dat; IKA-37 e2e MVP-2.

Později (`later`, low): IKA-38 export CSV (UC-09; PNG hotovo v IKA-95); IKA-39 embed (UC-10); IKA-40 další řady + `express`; IKA-41 `mode=trend`; IKA-42 měsíční přesnost, `view=drawer`, ceny zboží, měny. Serverová část / API se nezavádí (2.4).

Vlastnictví (aby se úkoly nepřekrývaly): typy chyb a `calc/validate` = IKA-8, české texty chyb = IKA-11, loader jen vrací data o verzích (IKA-13); `index.html` SEO obsah, JSON-LD, robots, sitemap a `ui/meta.ts` = IKA-21, IKA-15 vytváří jen kostru; styly, patička a layout = IKA-45/IKA-48.
