# Nasazení

Hosting je nginx na serveru `ubuntu-512mb-nyc1-01` (ne Apache, `.htaccess` neexistuje), před ním je
Cloudflare. Na server se nasazuje jen přes FTP (GitHub Actions); nic jiného na serveru
tento dokument nemění (vhost a cache hlavičky řeší úkoly nginx, viz `architecture.md` 10.3).

## Workflow

| Workflow                             | Kdy běží                         | Co dělá                                                  |
| ------------------------------------ | -------------------------------- | -------------------------------------------------------- |
| `.github/workflows/deploy.yaml`      | push do `main`                   | build a upload `dist/` do `/inflacni-kalkulacka.cz/www/` |
| `.github/workflows/deploy-beta.yaml` | push do `main` měnící web, ručně | build `dist/` + styleguide, upload do `.../www/beta/`    |

## Tajemství (repository secrets)

`FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` (Settings -> Secrets and variables -> Actions).
Stejná tajemství používá `deploy.yaml`, beta workflow je jen znovupoužívá. Bez nich upload selže.

## Nasazení bety

Automaticky po každém pushi (merge PR) do `main`, který mění web: `index.html`, `styleguide.html`,
`src/**`, `public/**`, konfigurace buildu (`vite.config.ts`, `tsconfig.json`, `package*.json`, `.nvmrc`)
nebo samotný workflow. Změny jen v dokumentaci či testech nic nenasazují.

Ručně: Actions -> Deploy beta -> Run workflow (větev `main`), nebo z příkazové řádky:

```bash
gh workflow run deploy-beta.yaml
gh run watch
```

Workflow: `npm ci`, `BETA=1 npm run build` (do `index.html` přidá `noindex`), `BETA=1 npm run build:styleguide`
(výstup se zkopíruje do `dist/styleguide/` bez duplicitního `data/` a `robots.txt`), kontrola výstupu a FTP upload `./dist/` do
`/inflacni-kalkulacka.cz/www/beta/`. Vite používá `base: './'`, takže relativní cesty fungují
v `/beta/` i `/beta/styleguide/`. Styleguide má `index.html` (adresář `/beta/styleguide/` se otevře
bez názvu souboru) a zároveň zůstává `styleguide.html` kvůli odkazu v hlavičce.

### Ochrana `data/**`

Upload má dva kroky. První nahraje vše kromě `data/**` (`exclude`); vyloučené soubory se nikdy
nedostanou do synchronizačního stavu (`.ftp-deploy-sync-state.json`), takže je tento krok nemůže
smazat. Druhý krok nahraje `dist/data/` do `beta/data/` jako poslední (`manifest.json` odkazuje na
verze, které už musí existovat) s vlastním stavovým souborem `.ftp-deploy-sync-state-data.json`.
FTP-Deploy-Action maže jen soubory, které sám dříve nahrál a které už lokálně nejsou; datové verze
jsou neměnné a v repu se nemažou, takže se v praxi nemaže nic. Akce nemá volbu „nikdy nemazat“.

## Ověření

```bash
curl -sI https://inflacni-kalkulacka.cz/beta/ | head -20
curl -s https://inflacni-kalkulacka.cz/beta/ | grep -i 'name="robots"'
curl -sI https://inflacni-kalkulacka.cz/beta/data/manifest.json | head -1
curl -sI https://inflacni-kalkulacka.cz/beta/styleguide/ | head -1
curl -sI https://inflacni-kalkulacka.cz/beta/metodika/ | head -1   # až bude stránka (MVP-2)
```

Očekává se `200`, `noindex` a v prohlížeči `/beta/styleguide/` ukazuje design systém.
Ověřit je potřeba také, že nginx vrací statické soubory podadresáře `/beta/` (vhost má PHP
`location`, statické soubory by ale měl obsloužit) a že adresář s lomítkem na konci funguje.
Plné ověření s reálnou aplikací (data, base path) dělá úkol Beta smoke (IKA-52).

## Ověření bety s aplikací (IKA-52, 2026-12-14)

Ověřen build z `main` `37aa2c9` (běh Deploy beta 49319938421) v systémovém Chromiu 156 přes
Playwright. Výsledek: **v pořádku**, s jednou výhradou k serveru (viz níže).

| Kontrola                                                            | Výsledek                                                                |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `/beta/`, `/beta/data/manifest.json`, `version.json`, `cpi.json`    | 200, `cf-cache-status: DYNAMIC`                                         |
| Úvodní stránka                                                      | `1 000 Kč` 2000 → 2025 = `2 145 Kč`, URL doplněná o všechny parametry   |
| Změna částky a roku, Zpět, „Kopírovat odkaz“                        | přepočet, `location.pathname` zůstává `/beta/`, odkaz = adresní řádek   |
| Legacy `/beta/?year=2000&value=1000&target=2025` (i po reloadu)     | `2 145 Kč`, přepsáno na kanonický dotaz pod `/beta/`                    |
| Legacy vícenásobný dotaz `values=` a nesmyslný dotaz `year=abc&...` | scénář „více částek“; 2 hlášky u polí bez výsledku                      |
| `noindex`, canonical                                                | `noindex` ve statickém HTML; canonical doplní až JS a míří na `/beta/…` |
| `/beta/styleguide/`                                                 | 200 včetně assets                                                       |
| Konzole a síť (při načítání s odstupem 20 s)                        | žádná chyba, žádné 404, nic se nenačítá mimo `/beta/`                   |

**Výhrada (server, ne aplikace):** při několika načteních stránky v rychlém sledu (bez cache
prohlížeče) vracel nginx na statické soubory `/beta/` HTTP 503, pravděpodobně `limit_req`. Když
503 dostane datový soubor, aplikace ukáže „Data se nepodařilo načíst“; když ho dostane JS,
zůstane „Kalkulačka se připravuje“. Jedno načtení (asi 10 požadavků) prošlo vždy. Před cutoverem
je potřeba limit pro statické soubory zkontrolovat ve vhostu (repo `sre-taking-care-of-servers`,
úkol nginx).

## Cloudflare cache (nutné pro /beta/)

Zjištěno 2026-12-14: `/` vrací `cf-cache-status: HIT` s `age` zhruba 15 dní a
`cache-control: max-age=86400`, tedy Cloudflare cachuje i HTML (pravděpodobně Cache Everything /
Edge TTL). Hlavičky z nginx (`no-cache` pro `index.html` a `manifest.json`) proto samy nestačí a
po novém nasazení by beta zobrazovala starou verzi.

Postup (nastavuje vlastník v Cloudflare): Caching -> Cache Rules -> Create rule:

- When: `URI Path` `starts with` `/beta/`
- Then: `Bypass cache`

Ověření (očekává se `DYNAMIC` nebo `BYPASS`, ne `HIT`):

```bash
curl -sI https://inflacni-kalkulacka.cz/beta/ | grep -i cf-cache-status
```

## Produkce

`deploy.yaml`: `npm ci`, `npm run build`, kontrola `dist/` (žádné `noindex`, canonical na
`https://inflacni-kalkulacka.cz/`, `data/manifest.json`) a FTP upload `./dist/` do
`/inflacni-kalkulacka.cz/www/`. `beta/**` je vyloučené. Kontrola po nasazení:

```bash
npm ci && npx playwright install chromium   # nebo E2E_CHROMIUM=/usr/bin/chromium
node scripts/check-legacy-prod.mjs          # statické soubory a staré URL na produkci
```

Očekávané výsledky jsou v `scripts/legacy-prod-urls.json`: s `data=2026-12-14` stejné jako na
starém PHP webu, bez `data` podle datové verze uvedené v souboru (po vydání nové verze se ta část
přeskočí).

### Jak akce maže soubory

Ověřeno ve zdrojovém kódu FTP-Deploy-Action v4.4.0 (knihovna `@samkirkland/ftp-deploy` 1.2.5):

- Maže se jen to, co je v `.ftp-deploy-sync-state.json` na serveru a není v nahrávaném adresáři
  (po odfiltrování `exclude`). Soubor, který akce sama nenahrála, nesmaže nikdy.
- Nejdřív se nahrávají nové soubory, pak nahrazují změněné, mazání je až nakonec.
- Adresář, který z `dist/` zmizí, se maže i s obsahem (rekurzivně).
- Když stavový soubor nejde stáhnout, akce to bere jako první nasazení a nesmaže nic.
- Poslední nasazení PHP webu (2026-12-15) hlásilo 4 soubory na serveru: `index.php`,
  `Calculator.php`, `Parser.php`, `ParsingException.php`. Právě ty cutover smaže.

## Cutover z PHP (IKA-25)

Merge přepínacího PR nahradí živý web, proto ho schvaluje a provádí vlastník.

### Před mergem

1. Cloudflare (Caching -> Cache Rules): HTML a `/data/manifest.json` nesmí mít dlouhou edge ani
   browser TTL (bypass, nebo respektovat hlavičky originu); `/assets/` a `/data/<verze>/` mohou
   být dlouho. Ověřit, že `curl -sI https://inflacni-kalkulacka.cz/` nevrací dlouhé
   `max-age` ani `cf-cache-status: HIT` se starým `age`.
2. Ověřit, že platí nginx fáze A (IKA-53).
3. Volitelně zkontrolovat betu: `node scripts/check-legacy-prod.mjs https://inflacni-kalkulacka.cz/beta/`.
4. Větev PR musí být aktuální s `main` a CI zelené.
5. Označit poslední commit PHP webu (těsně před mergem, pak už do `main` nic neslučovat):

   ```bash
   git fetch origin
   git tag -a legacy-php-final origin/main -m "Posledni stav PHP webu pred cutoverem (IKA-25)"
   git push origin legacy-php-final
   git ls-tree --name-only legacy-php-final www/   # musí vypsat 4 soubory PHP
   ```

### Přepnutí

1. PR převést z draftu (`gh pr ready <číslo>`) a sloučit squashem.
2. `gh run watch` na běh „Deploy Website“. V logu kroku „Sync files“ musí být `Server Files: 4`,
   nahrání `index.html` a `Delete:` pro všechny 4 soubory PHP. Hláška „this must be your first
   publish“ znamená, že se nic nesmazalo (web běží, `index.html` má přednost; PHP smazat ručně).
3. Cloudflare: Purge Everything.
4. `node scripts/check-legacy-prod.mjs` musí skončit `All checks passed.`
5. Navíc:

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' https://inflacni-kalkulacka.cz/index.php       # 404
   curl -s -o /dev/null -w '%{http_code}\n' https://inflacni-kalkulacka.cz/Calculator.php  # 404
   curl -s https://inflacni-kalkulacka.cz/beta/ | grep -c noindex                          # 1
   ```

   PHP odpovědi mohou z `fastcgi_cache` doznívat asi 10 minut.

6. Potom: fáze D (IKA-54), sitemap do Search Console, access log na `format=json` (OQ-04).

### Rollback

`deploy.yaml` se spouští jen pushem do `main`, tag sám nasadit nejde. Obnoví se revertem:

```bash
git fetch origin
git switch -c rollback-ika-25 origin/main
git revert --no-edit <sha squash commitu cutoveru>
git push -u origin rollback-ika-25
gh pr create --fill   # po CI sloučit (v nouzi s právy admina hned)
```

Starý `deploy.yaml` nahraje `./www/` a podle stavového souboru smaže soubory z `dist/` (včetně
`index.html`, `assets/` a `data/`); `beta/` v něm není, takže zůstane. Pak Purge Everything
v Cloudflare a ověřit, že `/?year=2000&value=1000&target=2025` ukazuje starý web (2 145 Kč).

Když revert kvůli pozdějším změnám koliduje, stačí ve větvi
`git checkout legacy-php-final -- www .github/workflows/deploy.yaml .editorconfig`.

Pokud už proběhla fáze D, nejdřív obnovit zálohu vhostu s PHP location (`nginx -t`, reload),
teprve potom nasadit PHP.
