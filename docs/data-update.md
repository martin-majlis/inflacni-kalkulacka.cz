# Aktualizace dat

Postup, jak vydat novou datovou verzi (architecture.md 6.5, OQ-07, OQ-12). Publikovaná verze se
nikdy nemění; oprava i revize zdroje = nová verze.

## Automatická kontrola nových dat

Workflow `.github/workflows/data-watch.yaml` každé pondělí (NF-22: do 7 dní) spustí
`scripts/data/check-upstream.ts`. Ten stáhne CSV CEN0101H a MZDR, přečte je stejnými importéry
jako nástroj níže a porovná s poslední verzí v `public/data`:

- rok novější než `last_final_year` řady se hlásí vždy,
- jiná hodnota už publikovaného roku se hlásí, jen když ČSÚ soubor vydal (`Last-Modified`) po dni
  `source.retrieved`,
- řada, kterou data zatím nemají (dnes mzdy), se přeskočí.

Při nálezu otevře issue „Zkontrolovat nová data ČSÚ“. Nové neotevře, dokud je předchozí otevřené,
ani pokud už stejné hodnoty hlásilo dřívější (i zavřené) issue. Nic nepublikuje.

Ruční spuštění: _Actions → Data watch → Run workflow_ (výchozí `dry-run` jen vypíše rozhodnutí),
nebo lokálně `npm run data:check-upstream`. Pokud ČSÚ neodpoví nebo změní formát, workflow selže.
GitHub vypíná plánované workflow po 60 dnech bez aktivity v repozitáři; pak je potřeba je znovu
zapnout.

## 1. Stažení zdrojů

Stahujte do adresáře mimo repozitář.

```bash
curl --fail -L -o cen0101h.csv https://data.csu.gov.cz/opendata/sady/CEN0101H/distribuce/csv
curl --fail -L -o mzdr.csv https://data.csu.gov.cz/opendata/sady/MZDR/distribuce/csv
```

Oba soubory jsou CSV v UTF-8, oddělené čárkou, hodnoty v uvozovkách, desetinná tečka.

### Inflace – ČSÚ CEN0101H

Použité sloupce: `IndicatorType`, `CASRMX`, `Hodnota`. Importér bere řádky
`IndicatorType = 6134J06` („Průměrná roční míra inflace“), kde `CASRMX` je rok `YYYY`. Měsíční
řádky a ostatní ukazatele přeskakuje.

Otevřená data začínají rokem 1997. Roky 1993–1996 se přebírají beze změny z předchozí verze.

### Mzdy – ČSÚ MZDR

Agregát „národní hospodářství celkem“ za rok (ověřeno v datech stažených 14. 12. 2026, roky
2000–2025):

| Sloupec                                            | Hodnota | Význam                                               |
| -------------------------------------------------- | ------- | ---------------------------------------------------- |
| `IndicatorType`                                    | `5958P` | průměrná hrubá měsíční mzda na přepočtené počty (Kč) |
| `CZNACEMZDY`                                       | `A-S`   | všechna odvětví                                      |
| `KATPMZD`                                          | `0`     | všechny velikostní skupiny                           |
| `ZJIST`                                            | `0`     | údaje za ČR (`2` = pracovištní metoda)               |
| `ISEKTORMZDH.ISEKTOR2`                             | `0`     | všechny institucionální sektory                      |
| `ISEKTORMZDH.ISEKTOR5`, `Uz0123vm.REGION`, `.KRAJ` | prázdné | bez podsektoru, regionu a kraje                      |
| `Uz0123vm.STAT`                                    | `CZ`    | Česko                                                |

Rok je ve sloupci `CasR`. Otevřená data mají od roku 2017 desetinná místa; ukládá se hodnota
zaokrouhlená na celé koruny, jak ji ČSÚ publikuje. `5958F` je mzda na fyzické osoby a nepoužívá se.

### Prognóza – ČNB

ČNB nemá stabilní CSV, soubor se píše ručně. Zdroj: [Prognóza ČNB](https://www.cnb.cz/cs/menova-politika/prognoza/),
„Tabulka klíčových makroekonomických indikátorů“, řádek „Spotřebitelské ceny (%, meziročně,
průměr)“, roční sloupce (ne čtvrtletní). Hodnoty zaokrouhlete na 0,1.

```json
{
  "source": "ČNB",
  "issued": "2026-11",
  "values": { "2026": 2.1, "2027": 3.2, "2028": 2.3 },
  "assumption": { "v": 2, "source": "cíl ČNB", "max_year": 2033 }
}
```

- `issued`: měsíc zveřejnění prognózy (`YYYY-MM`, případně celé datum).
- `values`: souvislé roky počínaje prvním rokem bez konečných dat. Roky, které už ČSÚ uzavřel,
  neuvádějte.
- `assumption` (nepovinné): hodnota pro všechny roky po prognóze. `max_year` (nepovinné) je poslední
  rok, který kalkulačka nabízí; bez něj zůstává z předchozí verze. Bez `assumption` zůstanou
  dosavadní předpoklady i `max_year`.

## 2. Vytvoření verze

```bash
npm run data:new-version -- --date 2027-01-20 \
  --cpi ../cen0101h.csv --wage ../mzdr.csv --forecast ../cnb.json \
  --note "Konečná inflace za rok 2026."
```

- `--date`: id nové verze = datum publikace; musí být pozdější než poslední verze.
- Stačí kterýkoli z `--cpi`, `--wage`, `--forecast`. Řada bez vstupu se zkopíruje beze změny.
- Nástroj zkopíruje poslední verzi, přepíše upravené řady, vytvoří `version.json`, doplní
  `manifest.json` a výsledek zvaliduje. Při chybě nezapíše nic.
- Odmítne mimo jiné: existující id, hodnotu za rok, který ještě neskončil, chybějící rok, CSV starší
  než předchozí verze a vstupy, které nemění žádnou hodnotu.

`changelog` se sestaví z `--note` a ze seznamu změněných hodnot.

Atom feed novinek (`/data/novinky.atom`, IKA-100) se generuje při buildu z `manifest.json` a
`version.json` (jedna položka na verzi, nejnovější první). Nová verze se v něm objeví sama,
**žádný ruční krok**; feed není v `public/` a nepatří do `sitemap.xml`.

### Kontroly vstupů

- `--date`: skutečné datum `YYYY-MM-DD`, nejvýše 7 dní po dnešku.
- CSV inflace musí začínat nejpozději rokem 1997.
- CSV mezd musí začínat rokem 2000 a končit nejméně předloňským rokem, od dubna loňským.
- Čísla jsou obyčejná desetinná (bez exponentu, mezer a desetinné čárky).
- Meze hodnot: inflace, prognóza i předpoklad −5 až 25 %; mzda 10 000 až 200 000 Kč a meziroční
  změna −10 až 25 %. Skutečnou hodnotu mimo meze povolí `--allow-unusual`; ostatní kontroly tím
  nevypnete.

## 3. PR checklist

- [ ] `git diff` / nový adresář `public/data/<datum>/`: změněné hodnoty odpovídají zdroji
      (namátkou ověřit na webu ČSÚ a ČNB).
- [ ] Poslední rok každé řady (`last_final_year`) odpovídá tomu, co zdroj zveřejnil; u nové řady
      changelog uvádí jen rozsah, hodnoty zkontrolujte v souboru.
- [ ] Revize už publikovaných hodnot (např. inflace 2024 a 2025 proti V0, OQ-11) jsou v changelogu a
      vlastník o nich ví.
- [ ] `changelog` v `version.json` a `note` v `manifest.json` jsou srozumitelné pro čtenáře.
- [ ] `notes` a `source` u řad platí (`retrieved` = den stažení; jiný den opravte ručně).
- [ ] `max_year` odpovídá tomu, co má kalkulačka nabízet.
- [ ] Příklad výpočtu v `index.html` odpovídá nové verzi (hlídá `tests/unit/seo.test.ts`).
- [ ] Žádná starší verze se nezměnila: `npm run data:immutable`.
- [ ] `npm run data:validate`, `npm test` a `npm run lint` jsou zelené.
- [ ] Po nasazení: výpočet s novou verzí a starý odkaz s `data=<starší id>` dávají očekávané
      výsledky.

## Otevřená otázka pro vlastníka (OQ-11)

OQ-11 v architecture.md počítá s tím, že první aktualizace po V0 přejde na přesnější zdroj (indexy
ČSÚ). Nástroj to zatím nedělá: CEN0101H index neobsahuje, a ukládá se proto roční míra
zaokrouhlená na 0,1 %, stejně jako ve V0. Vlastník musí potvrdit, že to tak může zůstat, nebo
zadat jiný zdroj.

## 4. Když import selže

Zpráva `missing column` nebo `no annual rows found` znamená, že ČSÚ změnil formát. Porovnejte
hlavičku a kódy s tímto dokumentem, upravte importér v `scripts/data/importers/` a vzorky v
`tests/fixtures/import/`.
