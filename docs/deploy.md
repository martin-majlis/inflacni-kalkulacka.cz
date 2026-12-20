# Nasazení

Hosting je nginx na serveru `ubuntu-512mb-nyc1-01` (ne Apache, `.htaccess` neexistuje), před ním je
Cloudflare. Na server se nasazuje jen přes FTP (GitHub Actions); nic jiného na serveru
tento dokument nemění (vhost a cache hlavičky řeší úkoly nginx, viz `architecture.md` 10.3).

## Workflow

| Workflow                             | Kdy běží                         | Co dělá                                                       |
| ------------------------------------ | -------------------------------- | ------------------------------------------------------------- |
| `.github/workflows/deploy.yaml`      | push do `main`                   | dnes nahraje `./www/` (PHP) do `/inflacni-kalkulacka.cz/www/` |
| `.github/workflows/deploy-beta.yaml` | push do `main` měnící web, ručně | build `dist/` + styleguide, upload do `.../www/beta/`, smoke  |

## Tajemství (repository secrets)

`FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` (Settings -> Secrets and variables -> Actions).
Stejná tajemství používá `deploy.yaml`, beta workflow je jen znovupoužívá. Bez nich upload selže.

## Nasazení bety

Adresa bety: **<https://beta.inflacni-kalkulacka.cz/>** (kořen subdomény, vhost čte `www/beta/`).
Alias `https://inflacni-kalkulacka.cz/beta/` **není podporován** (IKA-138, rozhodnutí vlastníka): web, testy
ani smoke test s ním nepočítají (alias na serveru může zůstat, dokud vlastník nerozhodne jinak; v repu se
nemění). Relativní cesty (`base: './'`) zůstávají, protože jsou jednodušší než pevná základní cesta.

Automaticky po každém pushi (merge PR) do `main`, který mění web: `index.html`, `embed/**`, `styleguide.html`,
`src/**`, `public/**`, konfigurace buildu (`vite.config.ts`, `tsconfig.json`, `package*.json`, `.nvmrc`)
nebo samotný workflow. Změny jen v dokumentaci či testech nic nenasazují.

Ručně: Actions -> Deploy beta -> Run workflow (větev `main`), nebo z příkazové řádky:

```bash
gh workflow run deploy-beta.yaml
gh run watch
```

Po uploadu workflow spustí `scripts/ci/beta-smoke.sh` (jen čtení, jeden průchod, asi tucet požadavků:
HTML, `noindex`, žádný statický canonical, assets, manifest, `version.json` všech verzí dat a soubory
řad poslední verze). Lze spustit i ručně: `scripts/ci/beta-smoke.sh [url]`.

Workflow: `npm ci`, `BETA=1 npm run build` (do `index.html` přidá `noindex`), `BETA=1 npm run build:styleguide`
(výstup se zkopíruje do `dist/styleguide/` bez duplicitního `data/` a `robots.txt`), kontrola výstupu a FTP upload `./dist/` do
`/inflacni-kalkulacka.cz/www/beta/`. Vite používá `base: './'`, takže relativní cesty fungují
na kořeni subdomény. Styleguide má `index.html` (adresář `styleguide/` se otevře
bez názvu souboru) a zároveň zůstává `styleguide.html` kvůli odkazu v hlavičce.

### Ochrana `data/**`

Upload má dva kroky. První nahraje vše kromě `data/**` (`exclude`); vyloučené soubory se nikdy
nedostanou do synchronizačního stavu (`.ftp-deploy-sync-state.json`), takže je tento krok nemůže
smazat. Druhý krok nahraje `dist/data/` do `beta/data/` jako poslední (`manifest.json` odkazuje na
verze, které už musí existovat) s vlastním stavovým souborem `.ftp-deploy-sync-state-data.json`.
FTP-Deploy-Action maže jen soubory, které sám dříve nahrál a které už lokálně nejsou; datové verze
jsou neměnné a v repu se nemažou, takže se v praxi nemaže nic. Akce nemá volbu „nikdy nemazat“.

## Embed `/embed/` (IKA-39, UC-10)

`/embed/` je statická stránka stejného buildu (`embed/index.html`, vstup Vite vedle `index.html`).
Je `noindex` (vždy, i na produkci), nemá canonical a v `public/sitemap.xml` není; `robots.txt` ji
**nezakazuje** (`Disallow` by crawlerům zabránil vidět `noindex`). Nepoužívá cookies ani úložiště.
Data čte z `../data/` (stránka vloží `<base>` o úroveň výš), takže funguje na kořeni.

### Hlavičky: co je dnes v repu a co je potřeba

V repu **není žádná konfigurace hlaviček** (ani `_headers`, ani nginx vhost; návrh vhostu je v
`nginx-proposal.md`), a v něm ani v `architecture.md` není nikde `X-Frame-Options` ani
`Content-Security-Policy`. Skutečné hlavičky serveru a Cloudflare se z repa nedají ověřit (žádná
změna serveru se v tomto úkolu nedělala). Konflikt v repu tedy není; zbývá ověřit na serveru:

- `/embed/` **nesmí** vracet `X-Frame-Options` (ani `DENY`, ani `SAMEORIGIN`): `ALLOW-FROM` už
  prohlížeče nepodporují, takže jediná cesta je CSP `frame-ancestors`.
- Zbytek webu má dostat `Content-Security-Policy: frame-ancestors 'self'` (bez `X-Frame-Options`:
  prohlížeče, které znají CSP, ho při současném výskytu ignorují, takže stačí CSP). Tím nikdo cizí
  kalkulačku ani metodiku nevloží do rámu; `/embed/` je jediná výjimka.
- Cloudflare (Transform Rules, „Security headers“) nesmí `X-Frame-Options` přidávat sám.

### Embed na `/priklady/` (IKA-131)

`/priklady/` vkládá `/embed/` do vlastních rámů (stejný původ, `../embed/?…&only=chart`). Funguje bez
jakékoli změny hlaviček, pokud `/embed/` nevrací `X-Frame-Options: DENY` (a v repu žádná taková
hlavička není). Po zavedení návrhu níže stačí `frame-ancestors 'self'` i `*`, tedy `/embed/` může mít
`*` a `/priklady/` zůstane pod `'self'`: rám je na stejném původu jako stránka. `only=chart` je
parametr jen pro embed (`view` patří kalkulačce a embed ho předává dál). Rámům doplní `src` skript
`assets/examples-*.js`, takže `script-src 'self'` stačí.

### Návrh nginx (neaplikováno, vyžaduje souhlas vlastníka; nejdřív beta)

`add_header` v `location` **nahrazuje** hlavičky z vyšší úrovně, proto `/embed/` potřebuje vlastní
`location` s `^~` (regulární `location ~ \.html$` se pak nepoužije, ani po interním přesměrování
na `index.html`) a musí zopakovat `Cache-Control` a `limit_req`:

```nginx
# jen /embed/: smí se vložit kamkoli
location ^~ /embed/ {
    limit_req zone=perip burst=20 nodelay;      # stejné parametry jako u `~ \.html$`
    try_files $uri $uri/index.html =404;
    add_header Cache-Control "no-cache" always;
    add_header Content-Security-Policy "frame-ancestors *" always;
}

# hlavní web: nikdo cizí ho do rámu nevloží (do `location ~ \.html$` a ke `location /`)
add_header Content-Security-Policy "frame-ancestors 'self'" always;
```

Pokud se `add_header` pro hlavní web dá na úroveň `server`, pamatujte, že každý `location` s vlastním
`add_header` (`/assets/`, `/data/`, `~ \.html$`, `= /robots.txt`) ho nedědí; stačí ho dát jen tam,
kde se servíruje HTML (`~ \.html$` a `/`). Ověření po nasazení na betu:

```bash
curl -sI https://beta.inflacni-kalkulacka.cz/embed/ | grep -i 'content-security-policy\|x-frame'   # frame-ancestors *, bez X-Frame-Options
curl -sI https://beta.inflacni-kalkulacka.cz/ | grep -i 'content-security-policy\|x-frame'         # frame-ancestors 'self'
```

`scripts/ci/beta-smoke.sh` a `deploy-beta.yaml` kontrolují jen stránku (200, `noindex`, žádný
canonical, `/embed/` mimo sitemapu); hlavičky smoke test nekontroluje, dokud je server nenastaví.

## Feed novinek `/data/novinky.atom` (IKA-100)

Feed generuje build, nasazuje se s `data/`. **To-do vyžadující souhlas vlastníka (server se
nemění):** nginx má pro `*.atom` posílat `Content-Type: application/atom+xml; charset=utf-8`
(do `types { application/atom+xml atom; }` nebo `location = /data/novinky.atom`); bez toho čtečky
feed obvykle stejně přečtou, ale validátory si stěžují. Smoke test a E2E kontrolují jen obsah
souboru (200, `<feed …>`, alespoň jedna položka, feed není v sitemapě), ne hlavičku.

## Ověření

```bash
scripts/ci/beta-smoke.sh https://beta.inflacni-kalkulacka.cz/
curl -sI https://beta.inflacni-kalkulacka.cz/ | head -20
curl -sI https://beta.inflacni-kalkulacka.cz/styleguide/ | head -1
curl -sI https://beta.inflacni-kalkulacka.cz/metodika/ | head -1   # stránka Metodika (IKA-30)
curl -sI https://beta.inflacni-kalkulacka.cz/priklady/ | head -1   # stránka Příklady (IKA-113)
curl -sI https://beta.inflacni-kalkulacka.cz/embed/ | head -1      # embed (IKA-39)
```

Očekává se `200`, `noindex` (i na `/metodika/`) a v prohlížeči
`https://beta.inflacni-kalkulacka.cz/styleguide/` ukazuje design systém.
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

## Cloudflare cache (jen pro alias /beta/, nepodporovaný od IKA-138)

Od IKA-108 běží beta na subdoméně `beta.inflacni-kalkulacka.cz`, na kterou se pravidlo hlavní domény
nevztahuje (ověřeno 2026-12-19: `cf-cache-status: DYNAMIC`, `cache-control: no-cache`), takže
pravidlo níže už pro beta není potřeba; týká se jen aliasu `/beta/` na hlavní doméně.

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

## Beta na subdoméně (IKA-108, 2026-12-19)

Smoke test proti `https://beta.inflacni-kalkulacka.cz/` (jeden průchod) prošel: HTML 200 s
`noindex` a bez statického canonicalu, assets (`./assets/*`, `favicon.svg`) 200, `data/manifest.json`
s verzemi `2026-12-14` (`cpi`) a `2026-12-15` (`cpi`, `wage`), jejich `version.json` a soubory řad 200. Build s `base: './'` na kořeni subdomény funguje beze změny; JS doplní canonical
`origin + pathname`, tedy `https://beta.inflacni-kalkulacka.cz/`. Indexace bety nevadí
(rozhodnutí vlastníka), `robots.txt` se nemění.

## Cutover (IKA-25)

`deploy.yaml` má v komentáři na konci připravené kroky pro cutover: Node, `npm ci`,
`npm run build` a upload `./dist/` do stejného `server-dir`. Zatím jsou neaktivní; při cutoveru
nahradí krok „Sync files“. Po cutoveru ověřit, že sync-state smazal staré PHP soubory a že
`/beta/` zůstal na místě. Rollback: tag `legacy-php-final`.
