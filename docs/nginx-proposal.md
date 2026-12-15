# Inflační kalkulačka – návrh nginx konfigurace pro statický web (IKA-26)

**Stav: fáze A nasazena 2026-12-15 (IKA-53), fáze D čeká (IKA-54).** Při nasazení fáze A zůstal `location /` beze změny (`try_files $uri $uri/ =404`), aby chybějící stránky dál vracely 404; fallback na `/index.html` a PHP popsaný v kap. 4.1 se nepoužil. Záloha původního vhostu: `/root/nginx-bak-2026-12-15/`. Konfiguraci na stroji `ubuntu-512mb-nyc1-01` spravuje repo `sre-taking-care-of-servers` a změny dělá SRE postupem v tom repu (IKA-53 = fáze A, IKA-54 = fáze D). Navazuje na `docs/architecture.md`, kap. 10.3 a 11.

---

## 1. Současný stav (zdroje, jen čtení)

**Skutečný soubor vhostu není v repu `sre-taking-care-of-servers` uložen.** Repo obsahuje jen poznámky o stroji; vhost žije na serveru v `/etc/nginx/sites-available/inflacni-kalkulacka.cz` (symlink v `sites-enabled`). Níže je proto jen to, co je v repu zdokumentováno. Před aplikací fáze A musí SRE vložit do PR skutečný obsah souboru (`cat`, jen čtení) a diff proti němu zkontrolovat.

Zdroj: `servers/ubuntu-512mb-nyc1-01.md` (repo `sre-taking-care-of-servers`).

| Fakt                                                                                                                                      | Citace / místo                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vhost je PHP-FPM, cert platí do 2026-12-03                                                                                                | tabulka „Nginx vhosts“: `inflacni-kalkulacka.cz \| ✓ \| 2026-12-03 \| PHP-FPM`                                                                         |
| Do všech 11 vhostů je vložen `snippets/block-bots.conf` před řádek `server_name`                                                          | změna 2026-10-22: „New `snippets/block-bots.conf` (`if ($ai_bot) { return 444; }`) included before every `server_name` line in all 11 enabled vhosts.“ |
| Vhost má `limit_req zone=perip` (zóna definována mimo vhost; parametry v repu nejsou)                                                     | „existing `limit_req zone=perip` now counts real visitors“ (2026-10-21) a „503s from `limit_req`“ (2026-10-22)                                         |
| Cloudflare `set_real_ip_from` + `real_ip_header CF-Connecting-IP` platí pro všechny vhosty (http-level `conf.d/00-protect.conf`)          | změna 2026-10-21                                                                                                                                       |
| Vhost má `fastcgi_cache` (zóna `pn`, 200 na 10 min, stale on error/timeout)                                                               | „`inflacni-kalkulacka.cz`: new fastcgi cache (zone `pn`, 200 for 10m, stale on error/timeout)“ (2026-10-22)                                            |
| `snippets/block-multipart.conf` je vložen na začátku `location ~ \.php$` (multipart POST -> 415)                                          | změna 2026-10-21 14:00 UTC                                                                                                                             |
| `snippets/busy.conf` (`error_page 502 503 504 = @busy`, vrací `503` s `Retry-After`) je vložen na úrovni serveru před `location ~ \.php$` | změna 2026-10-22 20:00 UTC                                                                                                                             |
| `fastcgi_pass` na `unix:/run/php/php-fpm.sock` (pool `www`, PHP 8.3)                                                                      | `tasks/todo/2026-10-22-ubuntu-512mb-nyc1-01-php-fpm-pool-split.md`                                                                                     |
| http-level časové limity: `keepalive_timeout 15s`, `client_*_timeout`/`send_timeout 10s`, `fastcgi_*_timeout 3s`                          | `conf.d/00-protect.conf`, 2026-10-22                                                                                                                   |
| Zálohy dosavadních změn se dělají do `/root/nginx-bak-<datum>/`                                                                           | tamtéž                                                                                                                                                 |

**Co v repu NENÍ a co je nutné ověřit na serveru (jen čtením) před implementací:**

- skutečný `root` (FTP deploy nahrává `./www/` do `/inflacni-kalkulacka.cz/www/` na FTP; jak se to mapuje na cestu pro nginx, v repu není),
- `listen`, cesty k certifikátu, `www` redirect, přesné parametry `limit_req` (rate, burst, `nodelay`) a `fastcgi_cache_key`/`fastcgi_cache_valid`,
- zda je `gzip` zapnutý a s jakými `gzip_types` (Ubuntu `nginx.conf` má `gzip on` a `gzip_types` zakomentované),
- zda je dostupný modul brotli (viz 3.2).

Dnešní PHP chování, které fáze A zachovává: `www/index.php` je jediná PHP vstupní stránka (`Calculator.php`, `Parser.php`, `ParsingException.php` jen `require`), parametry `year`, `value`, `values`, `target`, `format`; `format=json` vrací JSON, jiný `format` dává 301 na URL bez `format`, neplatný vstup HTTP 400.

---

## 2. Pořadí kroků

Shodné s `architecture.md`, kap. 11 (fáze 3-5):

1. **Fáze A** (IKA-53): zpětně kompatibilní vhost, chování webu se nemění. Ověřit, že `curl` na legacy URL vrací stejné odpovědi jako před změnou.
2. **Nasazení `dist/`** (IKA-25, cutover): merge, deploy workflow nahraje `dist/`; ověřit, že FTP sync-state smazal staré soubory a je tu `index.html`. Předem existuje tag `legacy-php-final`.
3. **Ověření legacy URL na produkci** (kap. 5, alespoň 15 URL, všechny 200 a očekávaný výsledek).
4. **Smazání zbylých `*.php` a `vendor/`** ze serveru (součást IKA-54, dělá se před změnou vhostu).
5. **Fáze D** (IKA-54): konfigurace z kap. 4, povinné `return 404` pro `\.php$`.
6. **Sledování 2 týdny** (404 v Search Console, access log).

Fáze A musí být nasazena **před** krokem 2: bez `index index.html index.php` a `try_files` s `index.html` by nový `index.html` nešlo obsloužit a PHP by dál vítězilo; s fází A začne `/` obsluhovat `index.html`, jakmile existuje (nginx bere první existující soubor z `index`).

---

## 3. Společné prvky (fáze A i D)

### 3.1 Cache hlavičky

| Cesta                               | Hlavička                                             | Důvod                                    |
| ----------------------------------- | ---------------------------------------------------- | ---------------------------------------- |
| `/assets/` (hashované JS/CSS/fonty) | `Cache-Control: public, max-age=31536000, immutable` | název souboru obsahuje hash              |
| `/data/<YYYY-MM-DD>/`               | `Cache-Control: public, max-age=31536000, immutable` | verze dat je neměnná (architecture 6.1)  |
| `/data/manifest.json`               | `Cache-Control: no-cache`                            | ukazuje na aktuální verzi dat            |
| `index.html` (a jiné `*.html`)      | `Cache-Control: no-cache`                            | odkazuje na aktuální hashované assety    |
| `robots.txt`, `sitemap.xml`         | `Cache-Control: public, max-age=3600`                | doplněno návrhem, vlastník může škrtnout |

`no-cache` neznamená „nekešovat“: prohlížeč i Cloudflare se vždy zeptají přes `ETag`/`Last-Modified` (nginx je posílá pro statické soubory) a dostanou levné 304.

Pozor na pravidlo nginx: `add_header` v `location` **nahrazuje** hlavičky zděděné z vyšší úrovně. Zde se na vyšších úrovních `add_header` nepoužívá (`block-bots` a `busy` používají `return`), takže kolize není; pokud SRE jinde `add_header` přidá, musí ho zopakovat v těchto `location`.

Nedatované a chybějící soubory pod `/assets/` a `/data/` musí vrátit **404**, ne HTML z fallbacku (jinak by JS dostal HTML místo JSON a spadl na parsování). Proto `try_files $uri =404`.

### 3.2 Komprese gzip / brotli

- **gzip: ano**, pro `text/css`, `application/javascript`, `text/javascript`, `application/json`, `image/svg+xml`, `text/plain`, `application/xml`, `text/xml` (`text/html` se komprimuje vždy). `gzip_vary on`, `gzip_comp_level 5` (1 vCPU je sdílený, vyšší úroveň zvyšuje CPU za nepatrný zisk), `gzip_min_length 256`.
- **brotli: neznámé, volitelné.** Poznámky k serveru ani repo `sre-taking-care-of-servers` o brotli nic neříkají (`grep brotli` je prázdný), takže není známo, zda je nainstalován `libnginx-mod-http-brotli-filter`/`-static` a zda je načten v `nginx.conf` (`load_module`). Návrh: brotli se **nezapíná**, dokud SRE na serveru neověří `nginx -V 2>&1 | grep -i brotli` a `ls /etc/nginx/modules-enabled/`. Pokud modul je, přidá se blok z 3.3. Za Cloudflarem (real IP z `CF-Connecting-IP` ukazuje, že vhost je za ním) Cloudflare klientům komprimuje sám (včetně brotli), takže přínos brotli na originu je malý; **doporučení: v MVP brotli vynechat.**
- Použít `gzip_static` nemá smysl, pokud `dist/` nenese `.gz` soubory (build je nevytváří).

Gzip blok (`http`/`server` úroveň; pokud už `gzip on` je v `nginx.conf`, stačí doplnit `gzip_types`, a to na úrovni `conf.d`, ne duplicitně ve vhostu):

```nginx
gzip on;
gzip_vary on;
gzip_comp_level 5;
gzip_min_length 256;
gzip_proxied any;
gzip_types
    text/plain
    text/css
    text/xml
    text/javascript
    application/javascript
    application/json
    application/xml
    image/svg+xml;
```

### 3.3 Brotli (volitelné, jen pokud je modul na serveru)

```nginx
# Vložit JEN když `nginx -t` s load_module brotli prošlo.
brotli on;
brotli_comp_level 5;
brotli_min_length 256;
brotli_types
    text/plain
    text/css
    text/xml
    text/javascript
    application/javascript
    application/json
    application/xml
    image/svg+xml;
```

### 3.4 Co zůstává (obě fáze)

- `include snippets/block-bots.conf;` před `server_name` (vrací 444 pro `$ai_bot`; mapa je v `conf.d/00-protect.conf` a je nezávislá na PHP). U statického webu to šetří přenos dat a CPU; **ponechat**.
- `limit_req zone=perip ...` **ponechat, ale jen na dokument**: ve fázi D v `location ~ \.html$` (tam končí `/`, SPA fallback `/index.html` i `/beta/` po interním přesměrování; v `location /` by se na `index.html` neuplatnil a při souběhu by se počítal dvakrát, proto tam **není**), ve fázi A navíc v PHP location (tam končí `/index.php` a legacy PHP odpovědi). Na `/assets/` a `/data/` ho **nedávat**: načtení jedné stránky pošle několik souběžných požadavků (JS, CSS, `manifest.json`, datový soubor) a omezení by legitimním návštěvníkům vracelo 503. Parametry se opíší ze stávajícího vhostu beze změny.
- `include snippets/busy.conf;` (zachytává 503 z `limit_req`; po fázi D pozor, že `error_page 502 503 504 = @busy` už nemá PHP co vyvolávat, ale 503 z `limit_req` ano).
- Cloudflare real IP (`conf.d/00-protect.conf`) je http-level, ve vhostu nic.

---

## 4. Konfigurace

Níže jsou **kostry celého `server` bloku**. Hodnoty označené `# OPSAT ZE STÁVAJÍCÍHO VHOSTU` jsou neověřené odhady a SRE je před aplikací nahradí hodnotami ze serveru. Blok `listen 80`/redirect na HTTPS a `www` redirect, které certbot dnes spravuje, se nemění a zde nejsou.

### 4.1 Fáze A (zpětně kompatibilní)

Změny proti dnešnímu stavu (diff v textu):

1. `index index.php;` (nebo obdoba) -> `index index.html index.php;`
2. `location /` -> `try_files $uri $uri/ /index.html /index.php?$args;` (oproti architecture.md 10.3, která uvádí jen `/index.php?$args`, je přidán `/index.html` jako první fallback, viz níže)
3. Nové `location` pro `/assets/`, `/data/`, `index.html`, `robots.txt`, `sitemap.xml` (cache hlavičky, `=404`).
4. Doplnit `gzip_types` (a případně brotli).
5. `location ~ \.php$`, `fastcgi_cache` a `snippets/block-multipart.conf` **beze změny**.

Proč je to zpětně kompatibilní a proč fallback `/index.html`: **před** nasazením `dist/` `index.html` neexistuje, takže `try_files` padá na `/index.php?$args` a vše funguje jako dnes (cesta, která není soubor, vrací kalkulačku). **Po** nasazení `dist/` ale FTP sync-state smaže staré PHP soubory (architecture.md 11, krok 2), takže `/index.php` neexistuje a fallback jen na `/index.php?$args` by v okně mezi nasazením `dist/` a fází D vracel 404 pro `/neexistujici-cesta`. Proto navrhuji `try_files $uri $uri/ /index.html /index.php?$args;`: existuje-li `index.html`, obslouží se (SPA fallback jako ve fázi D), jinak PHP. Tím okno „A po cutoveru“ nemá žádnou nefunkční cestu pro `/` a legacy URL s query stringem (obsluhuje je `index.html` + JS). Zbývá jen zdokumentované chování: `/index.php?...` a `/Calculator.php` v tomto okně vrací 404, pokud sync-state soubory smazal (a 200, pokud na serveru zůstaly). Okno je krátké (dny), ale není to nulové riziko; viz řádky 19-20 v kap. 5.

```nginx
server {
    listen 443 ssl;                     # OPSAT ZE STÁVAJÍCÍHO VHOSTU (http2, ipv6)
    listen [::]:443 ssl;
    include snippets/block-bots.conf;   # před server_name, jako dnes
    server_name inflacni-kalkulacka.cz; # OPSAT (www variantu řeší dnešní konfigurace)

    ssl_certificate     /etc/letsencrypt/live/inflacni-kalkulacka.cz/fullchain.pem;  # OPSAT
    ssl_certificate_key /etc/letsencrypt/live/inflacni-kalkulacka.cz/privkey.pem;    # OPSAT
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root /var/www/inflacni-kalkulacka.cz/www;   # OPSAT: skutečný root
    index index.html index.php;                 # ZMĚNA A: index.html má přednost

    include snippets/busy.conf;                 # jako dnes (503 -> @busy)

    # --- gzip: viz 3.2 (pokud není už v http bloku) ---
    gzip on;
    gzip_vary on;
    gzip_comp_level 5;
    gzip_min_length 256;
    gzip_proxied any;
    gzip_types text/plain text/css text/xml text/javascript application/javascript
               application/json application/xml image/svg+xml;

    # --- statika s cache hlavičkami (NOVÉ) ---
    location ^~ /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable" always;
    }

    location ^~ /data/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable" always;

        location = /data/manifest.json {
            add_header Cache-Control "no-cache" always;
        }
    }

    location ~ \.html$ {
        limit_req zone=perip burst=20 nodelay;   # OPSAT: parametry ze stávajícího vhostu
        try_files $uri =404;
        add_header Cache-Control "no-cache" always;
    }

    location = /robots.txt  { try_files $uri =404; add_header Cache-Control "public, max-age=3600" always; }
    location = /sitemap.xml { try_files $uri =404; add_header Cache-Control "public, max-age=3600" always; }

    # --- dokument a legacy URL (ZMĚNA A: try_files s PHP fallbackem) ---
    # limit_req tu NENÍ záměrně: '/' se interně přesměruje do `location ~ \.html$`
    # (index.html) nebo do `location ~ \.php$` (index.php), kde limit platí.
    location / {
        try_files $uri $uri/ /index.html /index.php?$args;   # ZMĚNA A: index.html má přednost
    }

    # --- PHP: beze změny, zůstává ve fázi A ---
    location ~ \.php$ {
        include snippets/block-multipart.conf;
        include snippets/fastcgi-php.conf;                 # OPSAT: dnešní include/fastcgi_params
        fastcgi_pass unix:/run/php/php-fpm.sock;
        fastcgi_cache pn;                                  # OPSAT: dnešní fastcgi_cache_* řádky ponechat
        fastcgi_cache_key $scheme$request_method$host$request_uri;
        fastcgi_cache_valid 200 10m;
        fastcgi_cache_use_stale error timeout updating http_500 http_503;
        fastcgi_cache_lock on;
        limit_req zone=perip burst=20 nodelay;             # OPSAT: jako dnes
    }
}
```

Poznámky k fázi A:

- `location ~ \.html$` zachytí interní přesměrování z `/` na `/index.html` (a z fallbacku), takže `index.html` dostane `no-cache` i `limit_req`. Zatímco `dist/` není nasazen, `index.html` neexistuje a `/` jde na `index.php`.
- Soubory pod `/assets/` a `/data/` mimo `index.php` nikdy nepadají na PHP fallback (`=404`).
- Cesta `/beta/` (IKA-24) je statický adresář s vlastním `index.html`; `try_files $uri $uri/` ji obslouží a `index index.html` také. Pokud beta používá hashované assety pod `/beta/assets/`, `^~ /assets/` se jí netýká, zdědí `no-cache` z `\.html$` a ostatní soubory bez dlouhé cache (což je pro betu v pořádku).
- Fastcgi cache klíč a doby se **nemění**; zde uvedené hodnoty jsou jen kostra.

### 4.2 Fáze D (po cutoveru)

Předpoklad: ze serveru jsou smazány `*.php` a `vendor/`, `dist/` běží a všechny legacy URL prošly kontrolou (kap. 5). Změny proti fázi A:

1. `index index.html;`
2. `location /` -> `try_files $uri $uri/ /index.html;` (SPA fallback; `/cokoli` dál vrací 200 s kalkulačkou, jako PHP).
3. **Odstranit** `location ~ \.php$` s `fastcgi_*` a `snippets/block-multipart.conf` (nemá už k čemu sloužit).
4. **POVINNĚ** přidat `location ~ \.php$ { return 404; }` (bez PHP location by nginx zbylý `*.php` soubor, např. `Calculator.php`, vydal jako text se zdrojovým kódem).
5. `block-bots` ponechat; `limit_req` ponechat v `location ~ \.html$`.

```nginx
server {
    listen 443 ssl;                     # OPSAT ZE STÁVAJÍCÍHO VHOSTU
    listen [::]:443 ssl;
    include snippets/block-bots.conf;
    server_name inflacni-kalkulacka.cz; # OPSAT

    ssl_certificate     /etc/letsencrypt/live/inflacni-kalkulacka.cz/fullchain.pem;  # OPSAT
    ssl_certificate_key /etc/letsencrypt/live/inflacni-kalkulacka.cz/privkey.pem;    # OPSAT
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    root /var/www/inflacni-kalkulacka.cz/www;   # OPSAT
    index index.html;

    include snippets/busy.conf;

    gzip on;
    gzip_vary on;
    gzip_comp_level 5;
    gzip_min_length 256;
    gzip_proxied any;
    gzip_types text/plain text/css text/xml text/javascript application/javascript
               application/json application/xml image/svg+xml;

    # POVINNĚ: žádný *.php se nesmí vydat jako text.
    location ~ \.php$ {
        return 404;
    }

    location ^~ /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable" always;
    }

    location ^~ /data/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable" always;

        location = /data/manifest.json {
            add_header Cache-Control "no-cache" always;
        }
    }

    location ~ \.html$ {
        limit_req zone=perip burst=20 nodelay;   # OPSAT: parametry ze stávajícího vhostu
        try_files $uri =404;
        add_header Cache-Control "no-cache" always;
    }

    location = /robots.txt  { try_files $uri =404; add_header Cache-Control "public, max-age=3600" always; }
    location = /sitemap.xml { try_files $uri =404; add_header Cache-Control "public, max-age=3600" always; }

    # limit_req tu NENÍ záměrně: dokument jde interně do `location ~ \.html$`, kde limit platí.
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Pozn.: fallback `/index.html` provede interní přesměrování, takže `location ~ \.html$` přidá `no-cache` a `limit_req` i pro fallback odpovědi.

**Volitelná otázka (viz kap. 7, bod 5):** dnes `GET /index.php?year=...` funguje (je to skutečný soubor). Po fázi D by vrátil 404. Pokud se vlastník domnívá, že v odkazech existují URL s `/index.php`, lze nad `location ~ \.php$` přidat:

```nginx
    location = /index.php {
        return 301 /$is_args$args;
    }
```

To je výjimka z pravidla „žádné přesměrování“ (architecture, kap. 11) a vyžaduje rozhodnutí; bez něj `/index.php` vrací 404.

---

## 5. Legacy URL k ověření

Zdroje: `docs/use-cases.md` kap. 0.2 (formát URL), 6.1-6.3 (převod, AC-06C.1-3) a `www/index.php` (parametry `year`, `value`, `values`, `target`, `format`; jiné PHP trasy neexistují, `index.php` obsluhuje všechny cesty). Doména `https://inflacni-kalkulacka.cz`. Ověřuje se `curl -sS -o /dev/null -w '%{http_code}'` (kód) a v prohlížeči (hodnota „Nákup“ proti výstupu legacy sady z IKA-47).

| #   | URL                                                   | Očekávání (fáze A po nasazení `dist/` i fáze D)                                                            |
| --- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | `/`                                                   | 200, formulář s defaulty                                                                                   |
| 2   | `/?year=2000&value=1000&target=2025`                  | 200, režim „Jednotlivě“                                                                                    |
| 3   | `/?values=1994%3B10000%0A1995%3B10000&target=2025`    | 200, „V čase“                                                                                              |
| 4   | `/?year=2000&value=1000&values=&target=2025`          | 200, prázdné `values` ignorováno, „Jednotlivě“                                                             |
| 5   | `/?values=1994%3B10000%0D%0A1995%3B10000&target=2025` | 200, `%0D%0A` jako oddělovač                                                                               |
| 6   | `/?year=2000&value=1%20000&target=2025`               | 200, české mezery v čísle                                                                                  |
| 7   | `/?year=2000&value=1000,50&target=2025`               | 200, desetinná čárka                                                                                       |
| 8   | `/?year=2000&target=2025`                             | 200, chybí `value` -> 10000                                                                                |
| 9   | `/?year=2000&value=1000`                              | 200, chybí `target` -> pravidlo `year - 5`                                                                 |
| 10  | `/?value=1000`                                        | 200, chybí `year` -> poslední finální rok                                                                  |
| 11  | `/?target=2025`                                       | 200, defaulty                                                                                              |
| 12  | `/?values=1994%3B10000&target=2020`                   | 200, jediný řádek                                                                                          |
| 13  | `/?year=2000&value=1000&target=2025&format=html`      | 200                                                                                                        |
| 14  | `/?year=2000&value=1000&target=2025&format=json`      | 200, HTML (JSON se ruší, OQ-04)                                                                            |
| 15  | `/?year=2000&value=1000&target=2025&format=xml`       | 200, HTML (dnes 301; vědomá změna)                                                                         |
| 16  | `/?year=abc&value=xyz`                                | 200 s hláškou (dnes 400; vědomá změna, UC-12)                                                              |
| 17  | `/?year=2025&value=1000&target=2020`                  | 200, cílový rok před rokem počátku                                                                         |
| 18  | `/?year=1990&value=1000&target=2025`                  | 200 s hláškou o nedostupném roce (hranice V0)                                                              |
| 21  | `/robots.txt`, `/sitemap.xml`                         | 200 po nasazení `dist/` (před ním dnes padají na PHP)                                                      |
| 22  | `/neexistujici-cesta`                                 | 200 (SPA fallback na `/index.html`; dnes také 200). Platí ve fázi A jen díky fallbacku `/index.html` z 4.1 |

Řádky 19 a 20 závisí na stavu, proto zvlášť:

| #   | URL                                           | Před nasazením `dist/` (fáze A) | Fáze A po nasazení `dist/` (okno do fáze D)                             | Fáze D                                           |
| --- | --------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------ |
| 19  | `/index.php?year=2000&value=1000&target=2025` | 200 (PHP)                       | **404**, pokud sync-state `index.php` smazal (200, pokud soubor zůstal) | 404, nebo 301 na `/?...` při schválení 4.2       |
| 20  | `/Calculator.php`                             | 200 (PHP, soubor existuje)      | **404**, pokud smazán; jinak 200 a vydá PHP přes FPM                    | **404** (po smazání `*.php` i díky `return 404`) |

Pozn.: tvrzení „`/index.php` a `/Calculator.php` vrací 200“ platí jen dokud je sync-state nesmazal. V okně A po cutoveru je jejich přesný stav třeba **zjistit** při ověření (krok 3), ne předpokládat.

Doplňková kontrola hlaviček:

```bash
curl -sI https://inflacni-kalkulacka.cz/ | grep -i -E 'HTTP/|cache-control|content-type'
curl -sI https://inflacni-kalkulacka.cz/data/manifest.json | grep -i cache-control      # no-cache
curl -sI -H 'Accept-Encoding: gzip' https://inflacni-kalkulacka.cz/data/manifest.json | grep -i content-encoding
curl -s -o /dev/null -w '%{http_code}\n' https://inflacni-kalkulacka.cz/data/neexistuje.json   # 404
```

Po fázi D navíc: `/Calculator.php`, `/Parser.php`, `/vendor/autoload.php`, `/composer.json` vrací 404.

---

## 6. Rollback

Společný postup (stejný styl jako dosavadní zásahy SRE):

1. **Před** změnou: záloha `cp -a /etc/nginx/sites-available/inflacni-kalkulacka.cz /root/nginx-bak-<datum>-ika/` (a vždy i pro případné další dotčené soubory).
2. Aplikace: `nginx -t`; teprve při úspěchu `systemctl reload nginx` (ne restart).
3. Ověření kap. 5.
4. **Rollback:** vrátit zálohu, `nginx -t`, `systemctl reload nginx`, znovu kap. 5.

Podle fáze:

| Situace                            | Postup                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fáze A rozbila web                 | Vrátit zálohovaný vhost (viz výše). Žádná data nejsou dotčena.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `dist/` nasazen, ale web nefunguje | Vhost ve fázi A zůstává; redeploy PHP verze z tagu `legacy-php-final` (FTP deploy vrátí `www/*.php`). **Předpoklad (neověřeno):** FTP sync-state po redeployi smaže i `index.html` (na rozdíl od `assets/` a `data/`, které mohou zůstat), takže `/` převezme `index.php`. **Kontrola:** `curl -s https://inflacni-kalkulacka.cz/ \| grep -c bootstrap` (PHP stránka načítá Bootstrap, nový web ne) a `curl -sI .../` (hlavička `Cache-Control: no-cache` + PHP `X-Cache`). **Fallback:** pokud `/` stále vrací nový `index.html`, ručně ho smazat přes FTP (spolu s `assets/` a `data/`, aby nezůstaly osiřelé); fallback v nginx `index index.php;` v zálohovaném vhostu fáze A lze použít také. |
| Fáze D rozbila web                 | Vrátit vhost z fáze A (záloha). Pokud už byly smazány `*.php`/`vendor/`, nejdřív redeploy tagu `legacy-php-final`, potom vhost, jinak by PHP location vracela 404/502. Proto se `*.php` nemažou dřív než po úspěšném ověření v kap. 5 a záloha je tag + vhost.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `nginx -t` selže                   | Nereloadovat; opravit nebo vrátit zálohu. Běžící nginx dál používá starou konfiguraci.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Cloudflare drží starý `index.html` | **Ano, dnes se HTML kešuje** (zjištěno 2026-12-14: `/` vrací `cf-cache-status: HIT`, `cache-control: max-age=86400`). Před cutoverem upravit pravidlo v Cloudflare pro HTML a `/data/manifest.json` a po nasazení purge cache.                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

Riziko: 1 vCPU sdílený s dalšími 8+ weby. Změna vhostu je jen `reload` (bez výpadku), staticky obsluhované požadavky jsou levnější než PHP (fáze D sníží zatížení PHP-FPM poolu `www`, který sdílí `submit-sitemap.com`).

---

## 7. Žádost o souhlas vlastníka

Prosím o odpověď ano/ne (zapsat do úkolu IKA-26 nebo do PR). Do schválení se na serveru nic nemění.

1. Souhlasíte s **fází A** (4.1: `index index.html index.php`, `try_files` s fallbackem `/index.html` a pak PHP, PHP location a `fastcgi_cache` beze změny)? **ano / ne**
2. Souhlasíte, že fázi A provede SRE postupem v repu `sre-taking-care-of-servers` (IKA-53)? **ano / ne**
3. Souhlasíte s cache hlavičkami z 3.1 (immutable pro `/assets/` a `/data/<datum>/`, `no-cache` pro `manifest.json` a `*.html`, 1 h pro `robots.txt` a `sitemap.xml`)? **ano / ne**
4. Souhlasíte s kompresí gzip podle 3.2? **ano / ne**
5. Souhlasíte, že **brotli se v MVP nezapíná**? **ano / ne**
6. Povolujete SRE ověřit (jen čtením), zda je na serveru brotli modul? **ano / ne**
7. Povolujete SRE brotli modul na serveru doinstalovat, pokud tam není? **ano / ne**
8. Souhlasíte s **fází D** (4.2: odstranění PHP location a `fastcgi_cache`, povinné `return 404` pro `\.php$`) až po úspěšném cutoveru a ověření ≥ 15 legacy URL? **ano / ne**
9. Souhlasíte, že fázi D provede SRE postupem v repu (IKA-54)? **ano / ne**
10. Souhlasíte s **mazáním zbylých `*.php` a `vendor/`** ze serveru těsně před fází D (tag `legacy-php-final` je zálohou)? **ano / ne**
11. Má se `/index.php?...` po fázi D **přesměrovat** na `/?...` (301, kap. 4.2)? **ano** (přesměrovat) **/ ne** (vrací 404)
12. Souhlasíte s ponecháním `snippets/block-bots.conf`? **ano / ne**
13. Souhlasíte s ponecháním `snippets/busy.conf`? **ano / ne**
14. Souhlasíte s ponecháním `limit_req` jen v `location ~ \.html$` (dokument), ne na `/assets/` a `/data/`? **ano / ne**
15. Souhlasíte, že `root`, `listen`, certifikát a parametry `limit_req` se přejmou ze stávajícího vhostu beze změny? **ano / ne**
16. Souhlasíte s rollbackem z kap. 6 (včetně neověřeného předpokladu o sync-state a ručního fallbacku přes FTP)? **ano / ne**
17. Souhlasíte se sledováním po fázi D po dobu 2 týdnů (Search Console, access log)? **ano / ne**

Čeká se jen na vlastníka; nic dalšího na serveru se bez odpovědí nespustí.
