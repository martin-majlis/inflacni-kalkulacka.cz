# inflacni-kalkulacka.cz

Inflační kalkulačka pro přepočet hodnoty peněz podle inflace v jednotlivých letech.

## Web

- <https://inflacni-kalkulacka.cz>

Statický web (TypeScript, Vite, Chart.js) bez serverové části; počítá se v prohlížeči.

## Vývoj

Požadavky: Node 26 (`.nvmrc`).

```bash
npm ci
npm run dev        # vývojový server
npm test           # jednotkové testy (Vitest)
npm run build      # produkční výstup v dist/
npm run preview    # náhled dist/ na http://localhost:4173/
```

## Data

Data jsou v `public/data/` po neměnných verzích. Nová verze se vydává podle
[docs/data-update.md](docs/data-update.md).

## Dokumentace

- [Use casy](docs/use-cases.md), [architektura](docs/architecture.md), [design](docs/design.md)
- [Nasazení, přepnutí z PHP a rollback](docs/deploy.md), [nginx](docs/nginx-proposal.md)
- [Aktualizace dat](docs/data-update.md)

Merge do `main` se nasadí sám (FTP). Kontrola nasazeného webu a starých URL:
`node scripts/check-legacy-prod.mjs` (lokálně proti náhledu s adresou `http://localhost:4173/`).

## Změny oproti původnímu PHP webu

Poslední verze PHP webu je v git tagu `legacy-php-final`. Staré adresy (`?year=&value=&target=`,
`?values=&target=`) fungují dál.

- Výsledky bez parametru `data` se počítají z nejnovější datové verze, a proto se mohou od starého
  webu lišit o revize ČSÚ a nové prognózy. S `&data=2026-12-14` vychází přesně jako dřív.
- „Úspory“ se nezobrazují (rozhodnutí OQ-08). Až se vrátí jako „peníze v šuplíku“, bude výpočet
  opravený (v příkladu 1 000 Kč 2000 → 2025 s původními daty 466 Kč místo dřívějších 460 Kč).
- Parametr `format` (JSON API) se ignoruje, neplatný vstup vrací HTTP 200 s hláškou.

## E2E testy

`npm run test:e2e` sestaví web s testovacími daty (`tests/fixtures/data`, nikdy `public/data`) do
`dist-e2e/` a spustí Playwright. Prohlížeč: `npx playwright install chromium`, nebo systémový
Chromium (např. Raspberry Pi): `E2E_CHROMIUM=/usr/bin/chromium npm run test:e2e`. Na Raspberry Pi se nevejde překreslení do
200 ms z AC-01.4; lokálně jde limit zvýšit (`E2E_UPDATE_LIMIT_MS=1500`), CI drží výchozí.

`npm run test:e2e` běží jen v Chromiu; WebKit a Firefox zkouší noční běh
(`.github/workflows/nightly.yaml`, lze spustit i ručně).

## Kontroly kódu

Požadavky: Node 26 (`.nvmrc`), `npm ci`. Verze všech nástrojů jsou přesně pinnované jen v
`package.json` (devDependencies, `save-exact`), upgraduje je Dependabot. Pre-commit hooky i CI
spouštějí stejné npm skripty (`npm run lint:<x>`), takže verze nikde jinde nejsou.

| Skript                   | Nástroj                        | Co kontroluje                                   |
| ------------------------ | ------------------------------ | ----------------------------------------------- |
| `npm run lint`           | všechny níže                   | souhrn, spustí vše                              |
| `npm run lint:tsc`       | TypeScript 7 (`tsc --noEmit`)  | typy (strict, noUncheckedIndexedAccess, ...)    |
| `npm run lint:oxlint`    | oxlint + oxlint-tsgolint       | JS/TS pravidla včetně typově informovaných      |
| `npm run lint:prettier`  | Prettier                       | formátování (TS, CSS, HTML, JSON, YAML)         |
| `npm run lint:stylelint` | Stylelint                      | CSS (standard + pořadí vlastností)              |
| `npm run lint:html`      | html-validate                  | HTML (`index.html`)                             |
| `npm run lint:markdown`  | markdownlint-cli2              | `README.md`, `docs/`                            |
| `npm run lint:knip`      | knip                           | nepoužité soubory, exporty a závislosti         |
| `npm run lint:jscpd`     | jscpd                          | duplicitní kód (práh 3 %)                       |
| `npm run lint:lockfile`  | lockfile-lint                  | `package-lock.json` (https, npm registry, hash) |
| `npm run audit`          | `npm audit --audit-level=high` | zranitelnosti (jen CI, ne v hooku)              |

Hooky: `pip install -r requirements-dev.txt && pre-commit install`, pak `pre-commit run --all-files`.

Kontroly repozitáře (mimo npm) běží jako pre-commit hooky; verze je `rev` v
`.pre-commit-config.yaml` (upgraduje Dependabot ecosystem `pre-commit`), verze samotného
pre-commitu je v `requirements-dev.txt` (Dependabot `pip`). CI spouští `pre-commit run --all-files` (job `node`).

| Nástroj              | Co kontroluje                                   | Konfigurace     |
| -------------------- | ----------------------------------------------- | --------------- |
| actionlint           | syntaxe GitHub workflow (a shellcheck v `run:`) | -               |
| zizmor               | bezpečnost GitHub Actions                       | -               |
| shellcheck           | shell skripty                                   | -               |
| yamllint             | YAML                                            | `.yamllint`     |
| gitleaks             | tajemství v souborech                           | -               |
| editorconfig-checker | styl dle `.editorconfig`                        | `.editorconfig` |
| check-jsonschema     | schéma workflows a `dependabot.yml`             | -               |
| pre-commit-hooks     | základní kontroly souborů                       | -               |

Rozhodnutí: typescript-eslint nepodporuje TypeScript 7, proto je místo ESLintu oxlint
(typově informovaná pravidla přes oxlint-tsgolint). `eslint-plugin-sonarjs` a `type-coverage`
zatím s TypeScriptem 7 nefungují (potřebují JS API kompilátoru), proto nejsou zapnuté.
Výjimky z "vše v nejnovější verzi": žádné.
