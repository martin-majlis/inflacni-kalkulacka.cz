# Nasazení

Hosting je nginx na serveru `ubuntu-512mb-nyc1-01` (ne Apache, `.htaccess` neexistuje), před ním je
Cloudflare. Na server se nasazuje jen přes FTP (GitHub Actions); nic jiného na serveru
tento dokument nemění (vhost a cache hlavičky řeší úkoly nginx, viz `architecture.md` 10.3).

## Workflow

| Workflow                             | Kdy běží                         | Co dělá                                                       |
| ------------------------------------ | -------------------------------- | ------------------------------------------------------------- |
| `.github/workflows/deploy.yaml`      | push do `main`                   | dnes nahraje `./www/` (PHP) do `/inflacni-kalkulacka.cz/www/` |
| `.github/workflows/deploy-beta.yaml` | push do `main` měnící web, ručně | build `dist/` + styleguide, upload do `.../www/beta/`         |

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

## Cutover (IKA-25)

`deploy.yaml` má v komentáři na konci připravené kroky pro cutover: Node, `npm ci`,
`npm run build` a upload `./dist/` do stejného `server-dir`. Zatím jsou neaktivní; při cutoveru
nahradí krok „Sync files“. Po cutoveru ověřit, že sync-state smazal staré PHP soubory a že
`/beta/` zůstal na místě. Rollback: tag `legacy-php-final`.
