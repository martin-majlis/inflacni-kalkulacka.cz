# Inflační kalkulačka – use casy

Stav: návrh (IKA-1), revize 1 podle review IKA-4; vstup pro architekturu (IKA-2).
Autor: designer. Datum: 2026-12-13.

Dokument popisuje, **co** má web inflacni-kalkulacka.cz dělat a jak se má chovat. **Jak** to postavit (technologie, formát dat, hosting) rozhoduje architekt v `docs/architecture.md`.

---

## 0. Výchozí stav (co existuje dnes)

Současná implementace: PHP (`www/index.php`, `www/Calculator.php`, `www/Parser.php`), Bootstrap 5, data inflace natvrdo v `Calculator.php` (průměrná roční míra inflace 1993–2026, od 2027 cílová inflace 2 %).

### 0.1 Dvě záložky

| Záložka        | Vstupy                                                              | Výstup                                                                                                                                                                              |
| -------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Jednotlivě** | částka (`value`), rok (`year`), cílový rok (`target`)               | 2 věty („Za X Kč v roce T se dalo nakoupit stejně jako za V Kč v roce Y“ a „X Kč … uložených v šuplíku …“), tabulka roky ±2 kolem `year`/`target` se sloupci Nákup, Úspory, Inflace |
| **V čase**     | textarea `rok;hodnota` po řádcích (`values`), cílový rok (`target`) | 2 věty se součtem, tabulka po letech + řádek „Celkem v roce T“                                                                                                                      |

### 0.2 Současný formát URL (musí zůstat funkční)

```text
/?year=2000&value=1000&target=2025
/?values=1994%3B10000%0A1995%3B10000&target=2025
/?year=2000&value=1000&values=&target=2025          (odkazy z tabulek)
/?...&format=json                                    (API; dnes vrací "result": null – chyba)
/?...&format=<cokoli jiného>                         (301 na kanonickou URL)
```

- `value` akceptuje české formáty: `12345`, `12345.67`, `12345,67`, `12 345,67`.
- `values` = řádky oddělené `\n` / `\r\n`, v řádku `rok;hodnota`, prázdné řádky se ignorují.
- Rok mimo rozsah 1993–2033 → chybová hláška, HTTP 400.
- Výběr záložky: je-li v URL `values` (i prázdné!) a `target`, otevře se „V čase“, jinak „Jednotlivě“.

### 0.3 Zjištěné problémy (důvod pro změny v návrhu)

1. **Dvě nekonzistentní metriky.** „Nákup“ používá inflaci let `Y+1 … T`, „Úspory“ let `Y … T-1` (posun o rok). Příklad z živého webu: 1000 Kč (2000) → 2025: Nákup 2 145 Kč, ale „Úspory“ 460 Kč místo 1000 / 2,145 = 466 Kč. Věta o „šuplíku“ je navíc pro laika těžko pochopitelná.
2. **Chybí graf.**
3. **Čísla bez oddělovačů tisíců** („181186 Kč“), procenta s tečkou („2.6%“).
4. **Prognóza není jasně odlišena** (jen hvězdička `*` u let ≥ aktuální rok); rok 2026 je dnes ještě prognóza, ale počítá se jako fakt.
5. **Výchozí cílový rok = rok − 5** (nečekané; uživatel chce typicky „dnes“).
6. **Chování závisí na dnešním datu:** výchozí `year` = aktuální rok − 1 a horní mez výběru cílového roku = aktuální rok + 5. Odkaz bez `year` proto dává za rok jiný výsledek a nabídka let se mění s časem.
7. **Odkaz z řádku tabulky „Jednotlivě“ obsahuje `values=`** → po kliknutí se přepne na „V čase“ s prázdnou tabulkou.
8. **`format=json` vrací `result: null`.**
9. **Jen CPI**, žádné jiné řady; zdroj dat a datum aktualizace nejsou uvedeny přesně.
10. Universal Analytics (`UA-…`) už nefunguje.

---

## 1. Slovník

| Pojem                                         | Význam v tomto dokumentu                                                                                                                      |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Nominální hodnota**                         | částka v Kč tak, jak byla v daném roce (bez přepočtu).                                                                                        |
| **Reálná hodnota / ve stálých cenách roku T** | částka přepočtená řadou (default CPI) na cenovou hladinu roku T.                                                                              |
| **Řada**                                      | časová řada, podle které se přepočítává (CPI, průměrná mzda, HDP, …).                                                                         |
| **Koeficient** `k(Y→T)`                       | `index(T) / index(Y)` dané řady; pro CPI z průměrných ročních indexů. `reálná = nominální × k(Y→T)`.                                          |
| **Datová verze**                              | neměnný balík všech řad + metadat, ze kterého byl výsledek spočítán; id ve formátu `YYYY-MM-DD` (viz 1.1).                                    |
| **V0**                                        | první datová verze = přesně tabulka `YEAR_TABLE` ze současného `Calculator.php`; testovací sada pro všechna AC s konkrétními čísly (viz 1.1). |
| **Prognóza**                                  | hodnoty řady, které ještě nejsou oficiálně zveřejněné (prognóza ČNB / MF, nebo předpoklad 2 %).                                               |

**Metodika (rozhodnutí designu):** existuje jediný koeficient `k(Y→T) = I(T)/I(Y)`, kde `I` je průměrný roční index řady. Obě současné metriky se z něj odvodí konzistentně:

- „Kolik je V Kč z roku Y v cenách roku T“ = `V × k(Y→T)` (odpovídá dnešnímu „Nákup“, čísla se nemění).
- „Kolik má V Kč z roku T hodnotu v cenách roku Y“ (peníze v šuplíku) = `V × k(T→Y) = V / k(Y→T)` (nahrazuje „Úspory“, čísla se mírně změní).

Kontrolní vlastnost: `k(Y→T) × k(T→Y) = 1` (± zaokrouhlení).

Pro necenové řady (mzda, HDP, …) platí stejný vzorec s indexem dané řady; význam výsledku se liší a popisuje ho UC-07.

### 1.1 Datové verze (závazné rozhodnutí designu)

1. **Formát id:** `YYYY-MM-DD` = datum publikace verze. Jiný formát se nepoužívá (žádné `legacy`, žádné `YYYY-MM`).
2. **Nejvýše jedna verze za kalendářní den.** Publikovaná verze je **neměnná**; oprava = nová verze s pozdějším datem. Dvě verze v jednom měsíci jsou tedy běžné a nijak nekolidují.
3. **Aktuální verze** = verze s nejvyšším id v seznamu verzí (manifestu) nasazeném na webu. Neurčuje se podle hodin uživatele ani serveru.
4. **Staré verze zůstávají dostupné navždy** (reprodukovatelnost, UC-03).
5. **Metadata verze pro každou řadu** (vše, co dnes závisí na kalendáři, je vlastností datové verze):
   - `first_year` – první rok řady,
   - `last_final_year` – poslední rok s definitivními (oficiálně zveřejněnými) daty → **výchozí cílový rok**,
   - `max_year` – poslední rok, který lze zvolit (konec prognózy / předpokladu) → **horní mez výběru let**,
   - pro každý rok příznak `final` / `forecast` (zdroj + datum prognózy) / `assumption` (např. 2 % cíl ČNB),
   - zdroj, jednotka, datum aktualizace.
6. **V0** = první publikovaná verze, obsahuje přesně hodnoty `YEAR_TABLE` z dnešního `Calculator.php`: CPI 1993–2034, `last_final_year = 2025`, 2026 = `forecast` 2,2 %, 2027–2034 = `assumption` 2 %, `max_year = 2033` (shodně s dnešním `YEAR_MAX`). Id V0 je datum jejího publikování (v testech se odkazuje symbolicky jako V0).
7. **Všechna akceptační kritéria s konkrétními čísly** (AC-01.1, 01.2, 02.1, 02.2, 04.1, 06.0, 06C.*) **platí pro datovou verzi V0** a testy je spouštějí s `data=<id V0>`. Po aktualizaci dat se tak nestanou netestovatelnými. AC pro řadu `wage` (AC-07.5–07.7) běží proti syntetické testovací sadě **TEST-W** (V0 + vymyšlené hodnoty mzdy, nepublikuje se).
8. Všechny hodnoty `data=` v příkladech tohoto dokumentu (např. `2026-12-15`) jsou **ilustrativní**.

---

## 2. Persony / cílové skupiny

| ID     | Persona                                                       | Kontext                                                                                                                                        | Co potřebuje                                                                                                                         | Typické zařízení                                   |
| ------ | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| **P1** | **Běžný uživatel** („Jana, 45“)                               | Přišla z Googlu („kolik je 1000 Kč z roku 2000 dnes“) nebo ze sdíleného odkazu na sociální síti. Porovnává plat, cenu bytu, kapesné z dětství. | Jedno jasné číslo a jedna věta, kterou pochopí bez ekonomického vzdělání. Graf „na první pohled“. Sdílení.                           | Mobil (> 60 % návštěv – odhad, ověřit v analytice) |
| **P2** | **Novinář / datová redakce** („Tomáš, ekonomická rubrika“)    | Píše pod tlakem deadlinu článek o rozpočtu, mzdách, dotacích. Často má jen nominální čísla ze zdroje.                                          | Správné reálné číslo, **citovatelnou větu**, **přesný zdroj dat a datum**, graf do článku (PNG/embed), odkaz pro editora na ověření. | Desktop                                            |
| **P3** | **Analytik, PR/komunikační agentura, NGO, asistent politika** | Porovnává rozpočty, platy, ceny napříč lety, připravuje podklady.                                                                              | Součty řad v reálných cenách, reálný růst v %, export CSV, přepočet na mzdy / % HDP.                                                 | Desktop                                            |
| **P4** | **Učitel / student** (finanční gramotnost, ekonomie)          | Výklad ve třídě, projekce na tabuli, domácí úkol.                                                                                              | Srozumitelné vysvětlení, co je inflace, čitelný graf ve velkém, sdílený odkaz pro třídu.                                             | Desktop + projektor, mobil                         |
| **P5** | **Střadatel / plánovač**                                      | Řeší, kolik ztratí úspory v šuplíku / na běžném účtu, kolik bude mít milion za 10 let.                                                         | Výpočet do budoucnosti s jasně označenou prognózou.                                                                                  | Mobil i desktop                                    |
| **P6** | **Vývojář / integrátor** (později)                            | Chce data/výpočet ve vlastní aplikaci nebo článku.                                                                                             | Stabilní strojově čitelný výstup (JSON/CSV), stabilní URL.                                                                           | –                                                  |

### 2.1 Typické chyby médií, které má web pomoci odstranit (zdůvodnění UC)

| Chyba                                                  | Příklad                                                                       | Řeší UC                 |
| ------------------------------------------------------ | ----------------------------------------------------------------------------- | ----------------------- |
| Sčítání nominálních částek z různých let               | „Stát za 20 let vydal na X celkem 100 mld. Kč“                                | UC-02                   |
| „Rekordní“ nominální hodnota                           | „Rekordní rozpočet ministerstva“ / „rekordní mzda“ – reálně nemusí být rekord | UC-04, UC-02            |
| Nominální růst vydávaný za skutečný                    | „Mzdy vzrostly o 7 %“ při inflaci 10 %                                        | UC-04                   |
| Porovnání ceny „tehdy a dnes“ bez přepočtu             | „Pivo stálo 10 Kč, dnes 50 Kč“                                                | UC-01, UC-07            |
| Přepočet inflací tam, kde dává smysl dostupnost (mzdy) | „Byt stál 1 mil. Kč, v dnešních cenách 2,5 mil.“ – ale kolik ročních platů?   | UC-07, UC-08            |
| Záměna prosincové meziroční a průměrné roční inflace   | „Inflace v roce 2023 byla 6,9 %“ (prosinec) vs 10,7 % (průměr)                | UC-11 (metodika), texty |
| Prognóza prezentovaná jako fakt                        | výpočet do roku 2026 v prosinci 2026                                          | UC-06                   |

---

## 3. Přehled use casů a priorit

Priority: **MVP** = první veřejná verze nového webu (nahrazuje dnešní PHP) = **MVP-1 + MVP-2**; MVP-1 je první realizační milník, MVP-2 dokončuje MVP. **F2** = druhá fáze (rozšíření o další řady a výstupy pro média). **Později** = backlog.

| ID       | Název                                                                    | Priorita                                            | Persony        |
| -------- | ------------------------------------------------------------------------ | --------------------------------------------------- | -------------- |
| UC-01    | Přepočet jedné částky mezi dvěma roky                                    | **MVP-1**                                           | P1, P2, P4, P5 |
| UC-02    | Částky po jednotlivých letech → reálný součet                            | **MVP-1**                                           | P2, P3, P1     |
| UC-03    | Sdílení odkazu a reprodukovatelnost výsledku                             | **MVP-1**                                           | všechny        |
| UC-12    | Zpracování neplatných a chybějících vstupů                               | **MVP-1**                                           | všechny        |
| UC-04    | Reálná změna mezi dvěma nominálními hodnotami (reálný růst)              | **MVP-2**                                           | P2, P3         |
| UC-05    | Citovatelná věta a citace zdroje pro média                               | **MVP-2**                                           | P2, P3         |
| UC-06    | Výpočet do budoucnosti s prognózou                                       | **MVP-2**                                           | P5, P1         |
| UC-11    | Stránka Metodika a zdroje dat                                            | **MVP-2**                                           | P2, P3, P4     |
| UC-07    | Výběr jiné řady pro přepočet – řada `wage` (průměrná hrubá měsíční mzda) | **MVP-2** (**rozhodnutí vlastníka**: součást MVP)   | P2, P3, P1     |
| UC-07    | Výběr jiné řady – ostatní řady                                           | **F2**                                              | P2, P3, P1     |
| UC-08    | Vyjádření částky v násobcích (kolik průměrných mezd, % HDP, …)           | **F2**                                              | P2, P3, P1     |
| UC-09    | Export grafu a dat (PNG, CSV)                                            | **F2**                                              | P2, P3, P4     |
| UC-10    | Vložení kalkulačky / grafu na cizí web (embed)                           | **F2**                                              | P2             |
| UC-04/A1 | Vývoj řady v reálných cenách (`mode=trend`)                              | **F2**                                              | P2, P3         |
| UC-13    | Strojový výstup (JSON API)                                               | **Později** (datové soubory v MVP-2, viz UC-13)     | P6             |
| UC-01/A2 | „Peníze v šuplíku“ (`view=drawer`)                                       | **Později**                                         | P1, P5         |
| UC-14    | Měsíční přesnost (měsíc + rok)                                           | **Později**                                         | P2, P3         |
| UC-15    | Ceny konkrétního zboží („kolik rohlíků“)                                 | **Později**                                         | P1, P4         |
| UC-16    | Přepočet na cizí měnu (EUR) v čase                                       | **Později**                                         | P2, P1         |
| UC-17    | Nájem: navýšení podle inflační doložky (`mode=rent`)                     | **MVP-2** (IKA-98, rozhodnutí vlastníka 2026-12-20) | P1, P5         |
| UC-18    | Statické stránky „Inflace v roce RRRR“ a přehled `/inflace/`             | **F2** (IKA-99, rozhodnutí vlastníka 2026-12-21)    | P2, P3, P1     |

### 3.1 MVP řez (pořadí realizace)

- **MVP-1 (jádro, nutné pro nahrazení dnešního PHP):** UC-01 (bez A2), UC-02, UC-03, UC-12, grafy UC-01 a UC-02, formát čísel 4.3, zpětná kompatibilita URL (kap. 6), datové verze 1.1 s verzí V0. Datový model, formát dat, URL (`series`) i UI (místo pro výběr řady) jsou už v MVP-1 **víceřadové** (NF-31), i když je k dispozici jen `cpi` a výběr řady se při jediné řadě nezobrazuje.
- **MVP-2 (do konce MVP):** UC-04 (bez A1), UC-05, UC-06, UC-11, UC-07 s řadami `cpi` + `wage` – **rozhodnutí vlastníka (2026-12-13): MVP musí obsahovat kromě CPI aspoň průměrnou hrubou měsíční mzdu**; `wage` se použije v UC-01, UC-02, UC-04 a UC-05.
- **F2:** ostatní řady UC-07, UC-08, UC-09, UC-10, UC-04/A1.
- **Později:** UC-01/A2 (`view`), UC-13 (výpočetní API), UC-14, UC-15, UC-16, druhý panel grafu s roční inflací (UC-01).

Grafy jsou součástí UC-01, UC-02, UC-04, UC-07, UC-08 (každý UC definuje svůj graf).

---

## 4. Společná pravidla pro všechny UC

### 4.1 Rozložení stránky (pořadí shora dolů)

1. Nadpis + jedna věta, co kalkulačka dělá.
2. Přepínač scénáře (UC-01 „Jedna částka“, UC-02 „Částky po letech“, od MVP-2 UC-04 „Reálná změna“) a výběr řady („Přepočítat podle“, UC-07; zobrazí se, jakmile jsou dostupné ≥ 2 řady).
3. Formulář (vstupy).
4. **Hlavní výsledek**: jedno velké číslo + věta (UC-05).
5. Graf.
6. Tlačítka: Kopírovat odkaz, Kopírovat větu s citací, (F2) Stáhnout PNG / CSV, Vložit na web.
7. Tabulka (sbalitelná na mobilu).
8. Vysvětlení „Co to znamená“ (2–4 věty pro laika) + odkaz na Metodiku.
9. Patička: zdroj dat, **datum poslední aktualizace dat**, poslední známé období, datová verze, odkaz na GitHub.

### 4.2 Chování formuláře

- Výsledek se přepočítá **okamžitě** při změně vstupu, nejpozději do **200 ms** od poslední změny (včetně případného debounce a aktualizace URL; platí i pro UC-02 se 100 řádky – shodně s NF-11) (bez tlačítka „Spočítej“); tlačítko může zůstat pro uživatele bez JS (viz OQ-01).
- URL v adresním řádku se při každé změně aktualizuje tak, aby vždy odpovídala zobrazenému výsledku (UC-03).
- Číselné pole: `inputmode="decimal"`, akceptuje `1000`, `1 000`, `1000,50`, `1000.50`, `1 000 000`; zobrazení po opuštění pole ve formátu `1 000,50`.
- Rok: výběr (select) nebo číselné pole; nabídka let = `first_year` … `max_year` zvolené řady **v datové verzi z URL** (1.1), nikoli podle kalendáře.
- Default bez parametrů (titulní stránka): UC-01, `value=1000`, `year=2000`, `target=` `last_final_year` řady v aktuální datové verzi (pro V0 = 2025); vše se hned zapíše do URL.

### 4.3 Formát čísel (čeština)

| Co                                                                   | Formát                                                                                       | Příklad                                         |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Oddělovač tisíců                                                     | nezlomitelná mezera (U+00A0)                                                                 | `2 145 Kč`                                      |
| Desetinný oddělovač                                                  | čárka                                                                                        | `2,6 %`                                         |
| Měna                                                                 | za číslem, nezlomitelná mezera                                                               | `1 000 Kč`                                      |
| Procenta                                                             | nezlomitelná mezera před `%`, 1 desetinné místo                                              | `15,1 %`                                        |
| Zaokrouhlení částek v hlavním výsledku, hlavní větě a citaci (UC-05) | **vždy na celé Kč** s oddělovači tisíců, bez zkracování                                      | `2 145 Kč`, `1 234 567 Kč`, `45 678 901 234 Kč` |
| Zkrácený tvar                                                        | jen v doplňkových větách a popiscích os grafu: od 1 mil. na 3 platné číslice s „mil.“/„mld.“ | `1,23 mil. Kč`, `45,7 mld. Kč`                  |
| Zaokrouhlení v tabulce a CSV                                         | celé Kč (tabulka), 2 desetinná místa (CSV)                                                   |                                                 |
| Koeficient                                                           | 3 desetinná místa                                                                            | `2,145×`                                        |
| Záporné hodnoty                                                      | znak minus U+2212                                                                            | `−3,2 %`                                        |

Zaokrouhluje se až při zobrazení, výpočty probíhají v plné přesnosti.

### 4.4 Označení prognózy

Každá hodnota, která závisí na neoficiálních datech (prognóza / předpoklad), musí být označena: v tabulce řádek kurzívou + štítek „prognóza“, v grafu čárkovaná čára / šrafované sloupce, ve větě dovětek „(podle prognózy ČNB z <měsíc rok>)“ nebo „(při předpokládané inflaci 2 %)“.

---

### 4.5 Pravidla kanonické URL (jediné závazné znění)

1. **Vždy** obsahuje `mode` a `data`.
2. Obsahuje **všechny vstupy relevantní pro daný `mode`** (UC-01: `value`, `year`, `target`; UC-02 a UC-04: `values`, `target`), i když se rovnají defaultu. Nic se neodvozuje z dnešního data.
3. **Parametry s výchozí hodnotou se vynechávají:** `series` (default `cpi`), `view` (default `value`, Později), `express` (default žádný). Při čtení URL chybějící parametr = default.
4. Parametry nerelevantní pro `mode` se do kanonické URL nezapisují (např. `value` v `mode=multi`).
5. Pevné pořadí: `mode, series, value, values, year, target, express, view, title, desc, data`.
6. Čísla s desetinnou tečkou, bez mezer, bez zbytečných nul (`1200.5`, ne `1200.50`).
7. Jen ASCII; URL musí přežít vložení do Wordu, e-mailu, Slacku (nekončí znakem `.`, `)` apod.).
8. Neznámé parametry (`utm_*`, `fbclid`, …) se do kanonické URL nepřenášejí.
9. Volitelné `title` (název, nejvýše 80 znaků) a `desc` (popis, nejvýše 300 znaků) jsou text od autora odkazu: čtou se jako jeden řádek čistého textu (bílé znaky se sloučí, řídicí, bidi a neviditelné znaky se odstraní, delší text se ořízne), po vyčištění prázdné se vynechají a v kanonické URL jsou kódovány jako UTF-8 v procentovém zápisu (jen ASCII, pravidlo 7). Nikdy se nezobrazují jako text webu, vždy s popiskem „Popis od autora odkazu“.

## 5. Use casy

### UC-01 Přepočet jedné částky mezi dvěma roky

- **Aktér:** P1, P2, P4, P5
- **Cíl:** Zjistit, jakou hodnotu má částka z roku Y v cenách roku T (např. 1000 Kč z roku 2000 v roce 2025).
- **Priorita:** MVP-1 (A2 Později)
- **Předpoklady:** Pro zvolenou řadu (default CPI) existují v datové verzi z URL data pro roky Y i T (případně prognóza, viz UC-06).

#### Hlavní scénář

1. Uživatel otevře web (bez parametrů) – zobrazí se UC-01 s defaulty (4.2) a rovnou výsledek.
2. Zadá částku (např. `1000`), rok „z roku“ (`2000`) a „v roce“ (`2025`).
3. Systém okamžitě zobrazí:
   - hlavní číslo: **2 145 Kč**,
   - větu: „**1 000 Kč** v roce **2000** mělo stejnou kupní sílu jako **2 145 Kč** v roce **2025**.“
   - doplňkovou větu: „Ceny mezi lety 2000 a 2025 vzrostly **2,145krát** (o **114,5 %**). Průměrná roční inflace v tomto období byla **3,1 %**.“ (geometrický průměr)
   - graf (viz níže), tabulku, tlačítka sdílení.
4. Systém aktualizuje URL (UC-03).

#### Alternativní scénáře

- **A1 – směr do minulosti** (T < Y, např. 1000 Kč z 2025 v roce 2000): věta „**1 000 Kč** v roce **2025** mělo stejnou kupní sílu jako **466 Kč** v roce **2000**.“
- **A2 – „peníze v šuplíku“** (odpovídá dnešním „Úsporám“) – **Později** (do té doby se dnešní „Úspory“ nezobrazují, viz OQ-08): přepínač/odkaz „Co když jsem peníze nechal ležet?“ zobrazí: „Pokud jste v roce **2000** dali **1 000 Kč** do šuplíku, v roce **2025** si za ně koupíte jen tolik, kolik v roce 2000 stálo **466 Kč**. Ztratily **53,4 %** kupní síly.“ Stav přepínače se ukládá do URL (`view=drawer`).
- **A3 – Y = T:** výsledek = vstupní částka, věta „Stejný rok – hodnota se nemění.“
- **A4 – T nebo Y v prognóze:** viz UC-06.
- **A5 – neplatný vstup:** viz UC-12.
- **A6 – klik na rok v tabulce nebo bod v grafu:** nastaví ho jako cílový rok T (URL se změní, scénář zůstává UC-01 – oprava chyby 0.3/7).

#### Výstupy

- Hlavní číslo, 2 věty (viz výše), vysvětlivka pro laika.
- **Graf:** spojnicový, osa X = všechny roky řady (1993 … max), osa Y = „kolik Kč v daném roce odpovídá V Kč z roku Y“ (`V × k(Y→x)`). Zvýrazněné body Y (výchozí) a T (cíl) s popiskem hodnoty. Prognózní část čárkovaně. Vodorovná referenční čára = V (nominál). Tooltip: rok, částka, inflace v daném roce. (Později: volitelný druhý panel se sloupcovým grafem roční míry inflace.)
- **Tabulka:** Rok | Odpovídající částka (Kč) | Inflace v roce (%) | Kumulativní změna od Y (%), všechny roky řady, řádky Y a T zvýrazněné; na mobilu sbalená, zobrazeno ±2 roky kolem Y a T (jako dnes) s tlačítkem „Zobrazit vše“.

#### URL parametry

| Parametr | Význam                                                        | Příklad      | V kanonické URL (pravidlo 4.5) |
| -------- | ------------------------------------------------------------- | ------------ | ------------------------------ |
| `mode`   | scénář; `single`                                              | `single`     | vždy                           |
| `series` | řada; default `cpi`                                           | `wage`       | jen když ≠ `cpi`               |
| `value`  | částka, kanonicky desetinná tečka, bez mezer                  | `1000`       | vždy                           |
| `year`   | výchozí rok                                                   | `2000`       | vždy                           |
| `target` | cílový rok                                                    | `2025`       | vždy                           |
| `view`   | (Později) varianta výstupu: `value` (default) / `drawer` (A2) | `drawer`     | jen když ≠ `value`             |
| `data`   | datová verze (1.1)                                            | `2026-12-15` | vždy                           |

Kanonická URL: `/?mode=single&value=1000&year=2000&target=2025&data=2026-12-15` (id verze ilustrativní)

**Zpětná kompatibilita:** `/?year=2000&value=1000&target=2025` (bez `mode`) → UC-01 se stejným výsledkem „Nákup“ jako dnes (2 145 Kč). Viz kap. 6.

#### Akceptační kritéria

- AC-01.1 (V0) Otevření `/?mode=single&value=1000&year=2000&target=2025&data=<V0>` i legacy `/?year=2000&value=1000&target=2025` (při aktuální verzi = V0) zobrazí hlavní výsledek `2 145 Kč` bez jakékoli další akce uživatele.
- AC-01.2 (V0) Otevření `/?mode=single&value=1000&year=2025&target=2000&data=<V0>` zobrazí `466 Kč`.
- AC-01.3 Pro libovolné Y, T platí `výsledek(V, Y→T) × výsledek(1, T→Y) = V` s chybou < 0,5 Kč před zaokrouhlením.
- AC-01.4 Změna kteréhokoli vstupu přepočte výsledek a URL do 200 ms od poslední změny bez načtení stránky (4.2, NF-11).
- AC-01.5 Vstup `12 345,67` i `12345.67` dá stejný výsledek; v URL se objeví `value=12345.67`.
- AC-01.6 Graf obsahuje zvýrazněné body pro Y a T, prognózní roky jsou vizuálně odlišené.
- AC-01.7 Klik na rok v tabulce změní jen `target` a ponechá `mode=single`.
- AC-01.8 Bez parametrů se zobrazí 1000 Kč, 2000 → `last_final_year` aktuální datové verze (V0: 2025) a URL obsahuje všechny tyto hodnoty včetně `data`.

---

### UC-02 Částky po jednotlivých letech → reálný součet

- **Aktér:** P2, P3, P1
- **Cíl:** Sečíst částky z různých let správně, ve stálých cenách cílového roku. Např. „1000 Kč každý rok 2000–2026 není 26 000 Kč“ – zadání vlastníka uvádí 26 000, ale roky 2000–2026 včetně jsou **27 let**, nominální součet je tedy správně **27 000 Kč** (není to chyba); v cenách 2026 ~43 600 Kč.
- **Priorita:** MVP-1 (A7 Později)
- **Předpoklady:** Data řady pro všechny zadané roky a cílový rok.

#### Hlavní scénář

1. Uživatel přepne na „Částky po letech“.
2. Zvolí způsob zadání:
   - **a) Stejná částka každý rok:** částka `1000`, od `2000` do `2026` (nejčastější případ; generuje řádky).
   - **b) Tabulka rok × částka:** editovatelná tabulka (přidat řádek, smazat řádek) + **vložení ze schránky** (sloupce z Excelu/Google Sheets oddělené tabulátorem, nebo `rok;hodnota` po řádcích – současný formát).
3. Zvolí cílový rok (default: `last_final_year` datové verze; je-li nejvyšší zadaný rok vyšší, pak ten).
4. Systém zobrazí:
   - dvě velká čísla vedle sebe: **Nominální součet 27 000 Kč** | **Součet v cenách roku 2026: 43 628 Kč**,
   - větu: „Částky z let **2000–2026** dávají nominálně **27 000 Kč**, v cenách roku **2026** ale odpovídají **43 628 Kč** (o **61,6 %** více).“
   - graf, tabulku.

#### Alternativní scénáře

- **A1 – cílový rok uprostřed / před zadanými roky:** pozdější částky se přepočítají dolů; věta „v cenách roku 2010“.
- **A2 – duplicitní rok / překrývající se rozsahy:** částky téhož roku se sečtou. Příklad `2000-2010:1000,2005:500` → rok 2005 = 1 500 Kč, ostatní roky 1 000 Kč. Tabulka zobrazuje vždy **jeden řádek na rok** (rozbalené rozsahy, sečtené duplicity). Uživatel vidí upozornění „Rok 2005 je zadán 2×, částky byly sečteny.“ Kanonický `values` po sloučení: `2000-2004:1000,2005:1500,2006-2010:1000`. Adresa a kopírovaný odkaz ale ponechají `values` tak, jak je uživatel zadal (jako u A5), aby se po obnovení nebo sdílení neztratily jednotlivé částky ani upozornění; starý odkaz bez `mode` se přepíše na kanonický tvar. Stejně tak se sečte odkaz, který by s hodnotami tak, jak byly zadány, překročil tvrdý limit délky (OQ-05).
- **A3 – záporné částky** (např. příjmy/výdaje): povoleny, součet může být záporný.
- **A4 – roky nejsou souvislé / mají mezery:** povoleno, v grafu chybějící roky prázdné.
- **A5 – vložení dat s chybami:** platné řádky se použijí, neplatné se označí (číslo řádku + důvod) – viz UC-12; výsledek se zobrazí jen pokud je aspoň jeden platný řádek, s výraznou výstrahou „N řádků bylo ignorováno“.
- **A6 – klik na řádek tabulky:** otevře UC-01 pro tuto částku a rok se stejným `target` (jako dnes).
- **A7 – „peníze v šuplíku“** (`view=drawer`): „Kdybyste si částky každý rok odkládali do šuplíku, v roce 2026 by měly kupní sílu jen X Kč v cenách roku 2000.“ – **Později**, viz OQ-08.

#### Výstupy

- 2 hlavní čísla + věta + rozdíl v % a v Kč.
- **Graf:** sloupcový po letech; pro každý rok dva sloupce (nebo překryv): nominální částka (šedá) a částka v cenách cílového roku (barva). Volitelně čára kumulativního součtu (nominál vs reálně). Cílový rok vyznačen svislou čarou.
- **Tabulka:** Rok | Nominálně (Kč) | Koeficient | V cenách roku T (Kč) ; patička „Celkem“.

#### URL parametry

| Parametr         | Význam                                                                                                              | Příklad                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `mode`           | `multi`                                                                                                             | `multi`                                    |
| `values`         | seznam položek. **Kanonicky**: položky oddělené čárkou, rok a částka dvojtečkou, rozsah let pomlčkou. Viz příklady. | `2000-2026:1000` / `2000:1000,2001:1200.5` |
| `target`         | cílový rok                                                                                                          | `2026`                                     |
| `series`, `data` | jako UC-01 (`series` jen když ≠ `cpi`, `data` vždy)                                                                 |                                            |

Příklady (id verze ilustrativní):

- stejná částka každý rok: `/?mode=multi&values=2000-2026:1000&target=2026&data=2026-12-15`
- různé částky: `/?mode=multi&values=2000:1000,2001:1200.5,2005:-300&target=2025&data=2026-12-15`

**Kanonizace `values`** (deterministický algoritmus): (1) rozbalit rozsahy na jednotlivé roky, (2) sečíst částky stejného roku, (3) roky s výslednou částkou 0 ponechat (0 je platná zadaná hodnota), (4) seřadit podle roku, (5) sloučit souvislé roky se stejnou částkou do rozsahu `od-do:částka` (rozsah min. 2 roky), (6) položky spojit čárkou, čísla dle pravidla 4.5.

Režim zadání (a/b) se z `values` odvodí: obsahuje-li `values` jedinou položku s rozsahem, otevře se režim „stejná částka“, jinak tabulka. Délka URL: musí fungovat pro alespoň 100 řádků (~1 500 znaků v kanonickém formátu). Pro víc řádků viz OQ-05.

**Zpětná kompatibilita:** `values` ve starém formátu (`rok;hodnota` oddělené `\n`, URL-enkódované `%3B` a `%0A`, české desetinné čárky) se musí přijmout a dát stejný „Nákup“ součet jako dnes. Po načtení se URL přepíše na kanonický tvar (replaceState). Prázdné `values=` = parametr chybí.

#### Akceptační kritéria

- AC-02.1 (V0) `/?mode=multi&values=2000-2026:1000&target=2026&data=<V0>` zobrazí nominální součet `27 000 Kč` a reálný `43 628 Kč` (2026 jako prognóza 2,2 % – s označením prognózy).
- AC-02.2 (V0, aktuální verze = V0) Legacy `/?values=1994%3B10000%0A1995%3B10000%0A1996%3B10000%0A1997%3B10000%0A1998%3B10000%0A1999%3B10000%0A2000%3B10000&target=2025` zobrazí nominálně `70 000 Kč` a v cenách 2025 `181 186 Kč` (shodně s dnešním webem).
- AC-02.3 Vložení 3 řádků zkopírovaných z Excelu (`2000\t1000`, `2001\t1 200,50`, `2002\t900`) vytvoří 3 řádky tabulky.
- AC-02.4 Řádek `20x0;1000` se označí chybou „Řádek 1: rok „20x0“ není platný…“ a ostatní řádky se spočítají.
- AC-02.5 Kanonický `values` je deterministický dle algoritmu výše: stejné vstupy → stejný řetězec. Testovací případy: `2005:1,2000:1` → `2000:1,2005:1`; `2000:1000,2001:1000,2002:1000` → `2000-2002:1000`; `2000-2010:1000,2005:500` → `2000-2004:1000,2005:1500,2006-2010:1000` a tabulka má 11 řádků; `2000:1,2000:2` → `2000:3`.
- AC-02.6 Odkaz se 100 položkami se otevře a dá stejný výsledek.
- AC-02.7 Klik na řádek roku 2005 otevře `mode=single&value=<částka>&year=2005&target=<T>`.

---

### UC-03 Sdílení odkazu a reprodukovatelnost výsledku

- **Aktér:** všechny persony
- **Cíl:** Poslat odkaz, který příjemci (i za rok) zobrazí **přesně stejný výsledek**.
- **Priorita:** MVP (tvrdý požadavek vlastníka)
- **Předpoklady:** Uživatel má zobrazen výsledek kteréhokoli UC.

#### Hlavní scénář

1. Uživatel klikne „Kopírovat odkaz“ (nebo zkopíruje URL z adresního řádku – musí být totožná).
2. Systém zkopíruje kanonickou URL a zobrazí potvrzení „Odkaz zkopírován“ (aria-live).
3. Příjemce otevře odkaz → vidí stejné vstupy, stejná čísla, stejný graf, stejný scénář a stejnou variantu zobrazení.
4. Na mobilu je navíc tlačítko „Sdílet“ (Web Share API), pokud je k dispozici.

#### Alternativní scénáře

- **A1 – data byla mezitím aktualizována** (odkaz má `data=2026-12-15`, aktuální je `2027-01-20`; ilustrativní): systém spočítá výsledek **z verze 2026-12-15** (výsledek se nezmění) a zobrazí lištu: „Výsledek je spočítán z dat zveřejněných 15. 12. 2026. S aktuálními daty (20. 1. 2027) vychází **2 151 Kč** (ilustrativní číslo) místo 2 145 Kč. [Přepočítat s aktuálními daty]“. Lišta se zobrazí jen při rozdílu.
- **A2 – datová verze neexistuje** (překlep, nebo verze, která nikdy nebyla publikována – vyřazování verzí se nepřipouští, 1.1): spočítá se z nejbližší novější verze, výsledek se **viditelně označí** výstrahou „Datová verze X neexistuje, použita verze Y“ a URL se přepíše na Y.
- **A3 – odkaz bez `data`** (všechny legacy odkazy): spočítá se z aktuálních dat, URL se doplní o aktuální `data`.
- **A4 – odkaz bez `target`** (legacy): `target` se doplní dle pravidel kap. 6 a zapíše do URL.
- **A5 – náhled na sociálních sítích / v chatu** (Facebook, X, LinkedIn, WhatsApp, Slack): náhled obsahuje titulek a popis s výsledkem (např. „1 000 Kč z roku 2000 = 2 145 Kč v roce 2025 | Inflační kalkulačka“). Obrázek s grafem – F2, viz OQ-02.

**Výstupy:** kanonická URL; potvrzení zkopírování; `<title>`, `og:title`, `og:description`, `canonical` odpovídající výsledku.

**URL:** zavádí parametr `data` (datová verze, formát výhradně `YYYY-MM-DD`, viz 1.1). Pravidla kanonické URL jsou v **4.5** a platí pro všechny UC.

#### Akceptační kritéria

- AC-03.1 Pro každý UC: otevření zkopírované URL v novém anonymním okně zobrazí identická čísla a stav formuláře.
- AC-03.2 URL v adresním řádku je po každé změně vstupu rovna URL z tlačítka „Kopírovat odkaz“.
- AC-03.3 Po aktualizaci dat (nová datová verze) dává starý odkaz s `data=` stále původní čísla a lišta A1 ukáže nové číslo.
- AC-03.4 Tlačítko Zpět v prohlížeči vrátí předchozí _potvrzený_ stav (viz OQ-03, jak granularitu historie řešit).
- AC-03.5 Stažené HTML (bez spuštění JS, jak ho vidí crawler sociální sítě) obsahuje `og:title` a `og:description` s výsledkem – viz OQ-02 (požadavek může vyžadovat server-side část).
- AC-03.6 Žádný parametr kanonické URL, výchozí hodnota ani rozsah nabízených let nezávisí na aktuálním datu (hodinách); závisí jen na URL a datové verzi.

---

### UC-04 Reálná změna mezi dvěma nominálními hodnotami

- **Aktér:** P2, P3
- **Cíl:** Zjistit, o kolik se hodnota **reálně** změnila. Např. „Průměrná mzda vzrostla z 30 000 Kč (2015) na 46 000 Kč (2025) – nominálně +53 %, reálně −1,4 %?“ / „Rozpočet ministerstva 2010: 50 mld., 2025: 80 mld. – je to rekord?“
- **Priorita:** MVP-2 (A1 F2)
- **Předpoklady:** Data zvolené řady (default CPI) pro oba roky.

#### Hlavní scénář

1. Uživatel zvolí „Reálná změna“.
2. Zadá: hodnota A + rok A, hodnota B + rok B.
3. Systém zobrazí:
   - nominální změnu: „+16 000 Kč (+53,3 %)“,
   - reálnou změnu: „A v cenách roku B = 46 651 Kč; reálná změna −651 Kč (**−1,4 %**)“,
   - větu: „Hodnota vzrostla nominálně o **53,3 %**, ale po započtení inflace (ceny +55,5 %) **reálně klesla o 1,4 %**.“
   - průměrnou roční reálnou změnu (geometricky).

4. (IKA-97, „Stačilo mi zvýšení platu?“) Při řadě `cpi` a dvou různých letech navíc část „Srovnání s cenami a průměrnou mzdou“: částka, která by udržela kupní sílu (`A · k(A→B)`, o kolik % víc), rozdíl proti B a změna průměrné hrubé mzdy (`wage`) mezi týmiž lety vedle změny zadané hodnoty. Mzda se srovná jen tehdy, když řada `wage` v datové verzi pokrývá oba roky (bez extrapolace); jinak zůstane srovnání s cenami. Text vždy uvádí, že průměrná inflace není osobní a že průměrná mzda je hrubá, ne medián ani čistá. Věta s citací a obrázek obsahují obě srovnání, „Jak jsme to spočítali“ jejich výpočet. Vstup: tlačítko „Stačilo mi zvýšení platu?“ ve formuláři vyplní 40 000 Kč (2022) → 46 000 Kč (2025). URL se nemění.

#### Alternativní scénáře

- **A1 – víc než 2 hodnoty** (časová řada, např. rozpočet po letech): vstup jako v UC-02 (`values`) a cíl „vývoj v reálných cenách“; výstup = řada přepočtená na ceny roku T + identifikace reálného maxima („reálně nejvyšší hodnota byla v roce 2009“). → **F2** (sdílí vstup s UC-02, jiný výstup; parametr `mode=trend`).
- **A2 – rok A = rok B:** reálná = nominální změna.
- **A3 – hodnota A = 0:** procentní změna se nezobrazí („nelze spočítat %“).
- **A4 – rok A > rok B:** změna se počítá i popisuje od dřívějšího roku k pozdějšímu („hodnota A“ je pak částka dřívějšího roku). Pořadí v URL se nemění a výchozí `target` zůstává rok B. Při stejném roku (A2) platí zadané pořadí.

#### Výstupy

- 2 dvojice čísel (nominálně / reálně), věta.
- **Graf:** dva sloupce (A přepočtené na ceny roku B vs B) + popisek reálné změny; u A1 spojnicový graf nominální vs reálná řada se zvýrazněným nominálním a reálným maximem.

#### URL parametry

| Parametr | Příklad                                                                 |
| -------- | ----------------------------------------------------------------------- |
| `mode`   | `growth`                                                                |
| `values` | `2015:30000,2025:46000` (přesně 2 položky; stejný formát jako UC-02)    |
| `target` | rok, v jehož cenách se porovnává; default = rok B; v kanonické URL vždy |
| `series` | jen když ≠ `cpi` (MVP-2: `wage`), viz UC-07                             |
| `data`   | `2026-12-15` (ilustrativní)                                             |

Příklad: `/?mode=growth&values=2015:30000,2025:46000&target=2025&data=2026-12-15`

#### Akceptační kritéria

- AC-04.1 (V0) Pro `2015:30000,2025:46000` (koeficient CPI 1,555) zobrazí nominální změnu `+53,3 %` a reálnou `−1,4 %`.
- AC-04.2 Věta obsahuje slovo „reálně“ a znaménko odpovídá výpočtu (vzrostla/klesla).
- AC-04.3 Změna `target` mezi rokem A a B nemění procentní reálnou změnu (jen Kč vyjádření).

---

### UC-05 Citovatelná věta a citace zdroje pro média

- **Aktér:** P2, P3, P4
- **Cíl:** Vložit do článku správnou větu s čísly a s citací zdroje dat a odkazem pro ověření.
- **Priorita:** MVP-2
- **Předpoklady:** Zobrazen výsledek UC-01/02/04 (i s `series=wage`; v F2 i UC-08).

#### Hlavní scénář

1. Uživatel klikne „Kopírovat větu s citací“.
2. Systém zkopíruje do schránky prostý text (a zároveň HTML s odkazem):
   > 1 000 Kč z roku 2000 odpovídá v cenách roku 2025 částce 2 145 Kč (ceny vzrostly 2,145krát). Zdroj: ČSÚ, průměrný roční index spotřebitelských cen; výpočet inflacni-kalkulacka.cz (data ze 15. 12. 2026), <https://inflacni-kalkulacka.cz/?mode=single&value=1000&year=2000&target=2025&data=2026-12-15>
3. Zobrazí potvrzení.

#### Alternativní scénáře

- **A1 – krátká citace** (jen zdroj): „Zdroj: ČSÚ, výpočet inflacni-kalkulacka.cz“.
- **A2 – výsledek obsahuje prognózu:** věta končí „(rok 2026 podle prognózy ČNB z 11/2026)“; nelze ji kopírovat bez této poznámky.
- **A3 – UC-02:** „Částky z let 2000–2026 v nominálním součtu 27 000 Kč odpovídají v cenách roku 2026 částce 43 628 Kč.“
- **A4 – UC-04:** „…nominálně vzrostla o 53,3 %, reálně (po očištění o inflaci) klesla o 1,4 %.“
- **A5 – kopírování zakázáno prohlížečem** (Clipboard API nedostupné): zobrazí text v označeném textovém poli s instrukcí „Zkopírujte Ctrl+C“.

**Výstupy:** text věty (formát čísel dle 4.3, s nezlomitelnými mezerami), zdroj (instituce + název ukazatele), datová verze, kanonická URL. Tvar vět viz šablony v jednotlivých UC; šablony musí být gramaticky správně i pro 1/2–4/5+ („1 rok“, „2 roky“, „5 let“) a pro záporné hodnoty.

**URL:** nezavádí parametry; používá kanonickou URL z UC-03.

#### Akceptační kritéria

- AC-05.1 Zkopírovaný text obsahuje: obě částky, oba roky, název zdroje, datovou verzi a kanonickou URL, která po otevření zobrazí totéž.
- AC-05.2 Pokud výpočet zahrnuje prognózu, text obsahuje slovo „prognóza“ nebo „předpoklad“.
- AC-05.3 Částky ve zkopírované větě jsou na celé Kč, ve formátu 4.3 (bez zkracování na mil./mld.) a shodné s hlavním výsledkem na stránce.
- AC-05.4 Šablony mají unit testy na skloňování (1, 2, 5, 21, 22, 25 let) a záporné hodnoty.

---

### UC-06 Výpočet do budoucnosti s prognózou

- **Aktér:** P5, P1
- **Cíl:** Zjistit, kolik bude mít dnešní částka hodnotu za N let (nebo kolik bude potřeba za N let na stejnou kupní sílu).
- **Priorita:** MVP-2 (MVP-1 musí budoucí roky z V0 aspoň spočítat a označit dle 4.4, protože to dnešní web umí)
- **Předpoklady:** Datová verze má pro roky po `last_final_year` příznaky `forecast` (zdroj + datum prognózy) / `assumption` (dnes: 2 % = inflační cíl ČNB) a `max_year` (1.1).

#### Hlavní scénář

1. V UC-01 uživatel zvolí cílový rok v budoucnosti (např. `year=2025`, `target=2030`).
2. Systém spočítá a výsledek **výrazně** označí: „**1 000 Kč** z roku 2025 bude v roce 2030 odpovídat přibližně **1 106 Kč** – _odhad_: rok 2026 podle prognózy ČNB (11/2026), roky 2027–2030 při předpokládané inflaci 2 % ročně.“
3. Graf: prognózní úsek čárkovaně, s popiskem „prognóza“ / „předpoklad 2 %“.

#### Alternativní scénáře

- **A1 – vlastní předpoklad inflace** (např. 4 % ročně): pole „Předpokládaná budoucí inflace“ → **Později**; URL parametr `assume=4`.
- **A2 – cílový rok za `max_year`** datové verze (V0: 2033): rok nelze zvolit; v URL → chyba dle UC-12.
- **A3 – rok, který byl prognózou a mezitím má definitivní data:** chování dle UC-03/A1 (odkaz s `data` drží původní čísla).

**Výstupy:** jako UC-01 + povinné označení odhadu ve větě, grafu, tabulce a citaci (4.4).

**URL:** jako UC-01, žádný nový parametr v MVP. (`assume` později.)

#### Akceptační kritéria

- AC-06.0 (V0) `/?mode=single&value=1000&year=2025&target=2030&data=<V0>` (2026 = 2,2 %, dál 2 %) zobrazí `1 106 Kč` se štítkem „odhad“.
- AC-06.1 Každý výsledek s rokem s příznakem `forecast`/`assumption`, obsahuje viditelný štítek „odhad“ a vysvětlení zdroje odhadu.
- AC-06.2 Maximální volitelný rok = `max_year` řady v datové verzi z URL (V0: 2033); v UI nelze zvolit vyšší. Jak daleko `max_year` sahá, se rozhoduje při přípravě datové verze (OQ-09), ne podle kalendáře.
- AC-06.3 (V0) Rok 2026 je označen jako odhad (příznak `forecast`). Po vydání verze s definitivním rokem 2026 zůstává v odkazech s `data=<V0>` dál označen jako odhad.

---

### UC-07 Výběr jiné řady pro přepočet

- **Aktér:** P2, P3, P1
- **Cíl:** Přepočítat částku jinou řadou než CPI, protože odpovídá na jinou otázku (např. „kolik by to bylo dnes vzhledem k růstu mezd“).
- **Priorita:** MVP-2 pro `wage` (**rozhodnutí vlastníka: průměrná hrubá měsíční mzda je součástí MVP**), ostatní řady F2. **Víceřadovost datového modelu, formátu dat, URL a UI je požadavek MVP-1** (NF-31): přidání řady nesmí vyžadovat změnu výpočtu, URL formátu ani struktury UI – jen nová data + texty.
- **Předpoklady:** Řada je v datové verzi, má definovaný zdroj, roky (`first_year`, `last_final_year`, `max_year`), jednotku, datum aktualizace.

**Navržené řady pro ČR** (ověřit dostupnost a licenci v IKA-2):

Sloupec **Použitelná pro**: _přepočet_ = hodnota `series` (index řady přepočítává částku mezi roky, UC-07); _násobky_ = hodnota `express` (částka se dělí hodnotou řady v daném roce, UC-08).

| `series` / `express` | Řada                                     | Zdroj                              | Od roku (orient.)  | Otázka, na kterou odpovídá                                                         | Použitelná pro                                                                 | Priorita                                          |
| -------------------- | ---------------------------------------- | ---------------------------------- | ------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------- |
| `cpi`                | Index spotřebitelských cen (průměr roku) | ČSÚ                                | 1993 (index 1995+) | Kolik by to stálo dnes při stejných cenách zboží a služeb?                         | přepočet                                                                       | MVP-1                                             |
| `wage`               | Průměrná hrubá měsíční mzda              | ČSÚ                                | 1993               | Kolik by to bylo dnes, kdyby to rostlo jako mzdy? / Kolik měsíčních platů to bylo? | přepočet + násobky                                                             | přepočet MVP-2 (rozhodnutí vlastníka), násobky F2 |
| `wage_median`        | Medián hrubé měsíční mzdy                | ČSÚ (ISPV)                         | 2011               | Totéž pro „typického“ zaměstnance (průměr je tažen vysokými příjmy).               | přepočet + násobky                                                             | F2                                                |
| `min_wage`           | Minimální mzda (měsíční)                 | MPSV / nařízení vlády              | 1991               | Kolik minimálních mezd to bylo?                                                    | násobky (přepočet jen výjimečně – skokové politické změny)                     | F2                                                |
| `gdp`                | HDP v běžných cenách                     | ČSÚ                                | 1995               | Jaký podíl ekonomiky to byl? (rozpočty, dluh, dotace)                              | násobky (% HDP); přepočet „při stejném podílu na HDP“ jako sekundární varianta | F2                                                |
| `gdp_pc`             | HDP na obyvatele                         | ČSÚ                                | 1995               | Totéž na hlavu.                                                                    | přepočet + násobky                                                             | Později                                           |
| `pension`            | Průměrný starobní důchod                 | ČSSZ / MPSV                        | 1995?              | Kolik průměrných důchodů to bylo?                                                  | násobky                                                                        | Později                                           |
| `flats`              | Index cen bytů (realizované ceny)        | ČSÚ                                | 1998?              | Kolik by to bylo dnes při růstu cen bytů?                                          | přepočet                                                                       | Později                                           |
| `eur`                | Kurz CZK/EUR (průměr roku)               | ČNB                                | 1999               | Kolik to bylo eur? (viz UC-16)                                                     | násobky (převod měny)                                                          | Později                                           |
| `wage_net`           | Průměrná čistá mzda (odvozená)           | výpočet z `wage` + daňová pravidla | ?                  | Kolik to bylo čistých platů?                                                       | násobky                                                                        | Později, viz OQ-10                                |

#### Hlavní scénář

1. Uživatel v UC-01 / UC-02 rozbalí „Přepočítat podle“ a zvolí „Průměrné mzdy“.
2. Systém přepočte: „1 000 Kč z roku 2000 odpovídá vzhledem k růstu průměrné mzdy **X Kč** v roce 2025.“ Vedle zůstává pro srovnání výsledek podle CPI (malým písmem: „Podle cen (inflace): 2 145 Kč“).
3. Graf zobrazí obě řady (zvolená + CPI pro srovnání).
4. URL obsahuje `series=wage`.

#### Alternativní scénáře

- **A1 – zvolené roky mimo rozsah řady:** výběr roků se omezí; při otevření URL s takovými roky chyba dle UC-12 s textem „Řada Medián mzdy je dostupná od roku 2011“.
- **A3 – `series` v UC-02 (součet):** každá částka se přepočte indexem zvolené řady na úroveň roku T a sečte se. Význam pro `wage`: „součet odpovídá X Kč při mzdové úrovni roku T“ – tj. kolik by stejné částky představovaly, kdyby rostly stejně jako průměrná mzda. Věta: „Částky z let 2000–2026 (nominálně 27 000 Kč) odpovídají vzhledem k růstu průměrné mzdy **X Kč** v roce 2026.“ Ekvivalentně (a pro laika srozumitelněji) se vedle zobrazí součet v násobcích mzdy, až bude UC-08.
- **A4 – `series` v UC-04 (reálná změna):** změna se očišťuje indexem zvolené řady. Pro `wage`: „Hodnota vzrostla nominálně o 53,3 %, **vzhledem k růstu průměrné mzdy** o Y %“ (tj. rostla rychleji/pomaleji než mzdy). Slovo „reálně“ se používá **jen pro `cpi`**.
- **A2 – porovnání více řad naráz** (CPI vs mzdy vs HDP v jednom grafu): `series=cpi,wage,gdp` → Později.

**Výstupy:** věta se jménem řady, hlavní číslo, graf s 2 řadami, u řady v patičce zdroj + datum aktualizace.

#### Řada `wage` v MVP (rozhodnutí vlastníka)

| Vlastnost         | Hodnota                                                                                                                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `series`          | `wage`                                                                                                                                                                                                                               |
| Název v UI        | „Průměrná hrubá měsíční mzda“ (krátce „průměrné mzdy“)                                                                                                                                                                               |
| Zdroj             | ČSÚ – průměrná hrubá měsíční mzda (na přepočtené počty zaměstnanců), národní hospodářství celkem, roční průměr; přesnou tabulku/kód datové sady a délku řady (od 1993?) a metodické zlomy ověří architekt (IKA-2) a uvede v metodice |
| Frekvence         | roční (MVP); ČSÚ zveřejňuje roční průměr obvykle začátkem března následujícího roku                                                                                                                                                  |
| `last_final_year` | poslední rok se zveřejněným ročním průměrem                                                                                                                                                                                          |
| Prognóza          | **žádná** v MVP: `max_year = last_final_year` (roky za ním nelze pro `wage` zvolit, UC-12)                                                                                                                                           |
| Vzorec            | `k(Y→T) = W(T) / W(Y)`, kde `W` = roční průměr mzdy                                                                                                                                                                                  |
| Věta UC-01        | „**1 000 Kč** v roce **2000** odpovídá vzhledem k růstu průměrné mzdy **X Kč** v roce **2025**.“ + malým písmem srovnání s CPI                                                                                                       |
| Věta UC-02        | viz A3                                                                                                                                                                                                                               |
| Věta UC-04        | viz A4 (slovo „reálně“ se nepoužívá)                                                                                                                                                                                                 |
| Citace UC-05      | „Zdroj: ČSÚ, průměrná hrubá měsíční mzda; výpočet inflacni-kalkulacka.cz (data z <datum verze>), <URL>“                                                                                                                              |
| Datová verze      | V0 obsahuje jen `cpi` (= dnešní `Calculator.php`); `wage` přibude v první následující verzi                                                                                                                                          |

**URL:** `series` (hodnota ze sloupce „přepočet“ tabulky výše; default `cpi`, v kanonické URL se vynechává, 4.5). Platí pro `mode=single`, `multi`, `growth`. Příklad: `/?mode=single&series=wage&value=1000&year=2000&target=2025&data=2027-03-10` (ilustrativní).

#### Akceptační kritéria

- AC-07.1 Pro každou řadu je ve UI zobrazen název, zdroj, jednotka, dostupné roky a datum aktualizace.
- AC-07.2 `series` s neznámou hodnotou nebo hodnotou použitelnou jen pro násobky → chyba dle UC-12 (výsledek se nepočítá potichu s CPI).
- AC-07.4 Přidání nové řady do datové verze nevyžaduje změnu kódu výpočtu ani formátu URL (jen data + texty).
- AC-07.5 (MVP-2, syntetická testovací sada `TEST-W`: `W(2000) = 10 000`, `W(2025) = 40 000`, CPI jako V0; čísla mzdy nejsou reálná) `/?mode=single&series=wage&value=1000&year=2000&target=2025&data=<TEST-W>` zobrazí `4 000 Kč` a pod tím srovnání „Podle cen (inflace): 2 145 Kč“.
- AC-07.6 (TEST-W) `/?mode=multi&series=wage&values=2000:1000,2025:1000&target=2025&data=<TEST-W>` zobrazí nominální součet `2 000 Kč` a součet při mzdové úrovni 2025 `5 000 Kč`.
- AC-07.7 (TEST-W) `/?mode=growth&series=wage&values=2000:1000,2025:3000&target=2025&data=<TEST-W>` zobrazí nominální změnu `+200,0 %` a změnu vzhledem k růstu mezd `−25,0 %`; text neobsahuje slovo „reálně“.
- AC-07.8 `series=wage` s `target` > `last_final_year` mzdy (např. rok s prognózou CPI) → chyba dle UC-12, žádný výsledek.
- AC-07.9 Patička i metodika uvádějí pro `wage` zdroj ČSÚ a datum aktualizace mzdových dat (může se lišit od CPI).
- AC-07.3 Věta i citace (UC-05) obsahuje název použité řady; nikde se pro jinou řadu než CPI nepoužije slovo „inflace“.

---

### UC-08 Vyjádření částky v násobcích jiné veličiny

- **Aktér:** P2, P3, P1
- **Cíl:** Vyjádřit částku srozumitelnou jednotkou: „Byt za 1,2 mil. Kč v roce 2000 = 89 průměrných měsíčních mezd; v roce 2025 stojí 6 mil. Kč = 130 mezd.“ / „Dotace 5 mld. Kč = 0,08 % HDP.“
- **Priorita:** F2
- **Pozn.:** čísla v příkladech tohoto UC jsou ilustrativní, ne spočítaná ze skutečných dat.
- **Předpoklady:** Řada `wage`, `min_wage`, `gdp`, … dostupná pro daný rok.

#### Hlavní scénář

1. V UC-01/UC-02/UC-04 uživatel zvolí „Vyjádřit jako“: počet průměrných mezd / mediánových mezd / minimálních mezd / % HDP / (později) počet průměrných důchodů.
2. Systém zobrazí pro rok Y (a rok T, resp. každý rok v UC-02): „**1 000 Kč** v roce **2000** = **0,07** průměrné měsíční mzdy (**2,1 dne práce**)“.
3. U UC-04 (dvě hodnoty): „Byt stál v roce 2000 **89** průměrných měsíčních mezd, v roce 2025 **130** – dostupnost se zhoršila o **46 %**.“

#### Alternativní scénáře

- **A1 – malé částky:** zobrazit v hodinách/dnech práce (průměrná mzda / 21 dní / 8 h; konstanta popsaná v metodice).
- **A2 – rok bez dat řady:** hodnota „není k dispozici“, zbytek výsledku se zobrazí.

**Výstupy:** násobek s 2 platnými desetinnými místy pod 10, jinak celé číslo; **graf** násobku v čase (UC-02/UC-04).

**URL:** `express=wage|wage_median|min_wage|gdp|pension`. Příklad: `/?mode=growth&values=2000:1200000,2025:6000000&target=2025&express=wage&data=2027-03-10` (ilustrativní).

#### Akceptační kritéria

- AC-08.1 Násobek = částka / hodnota řady v daném roce (test s ručně spočítaným příkladem).
- AC-08.2 Pro `gdp` výstup v % s 2–3 platnými číslicemi.
- AC-08.3 Citovatelná věta (UC-05) obsahuje použitou jednotku a zdroj řady.

---

### UC-09 Export grafu a dat

- **Aktér:** P2, P3, P4
- **Cíl:** Stáhnout graf jako obrázek do článku/prezentace a data do Excelu.
- **Priorita:** F2
- **Stav:** implementováno – PNG (IKA-95) i CSV (IKA-38).
- **Předpoklady:** Zobrazený výsledek.

#### Hlavní scénář

1. Uživatel klikne „Stáhnout PNG“ → stáhne se obrázek 1200×675 px (16:9) s grafem, titulkem (hlavní věta), zdrojem, datovou verzí a krátkou URL/logem webu v patičce.
2. Klik „Stáhnout CSV“ → CSV (UTF-8 s BOM, oddělovač `;`, desetinná čárka – aby se otevřelo v českém Excelu) s tabulkou výsledků + hlavičkou se zdrojem a URL.
   _Implementace (IKA-38):_ tlačítko „Stáhnout data (CSV)“ vedle PNG (jednotlivá částka, částky po letech, reálná změna; nájem export nemá). Soubor má v prvním řádku záhlaví tabulky (Excel pozná sloupce), pak řádek na rok se stejnými zaokrouhlenými čísly jako tabulka na stránce (bez jednotek, ty jsou v záhlaví), a až za prázdným řádkem metadata: název, zdroje s verzí dat a adresa výsledku. Metadata nejsou nad tabulkou, aby je Excel nepovažoval za záhlaví. Buňky začínající `=`, `+`, `-`, `@` se u textů předsazují apostrofem (ochrana proti vzorcům).

#### Alternativní scénáře

- **A1 – SVG** pro grafiky redakcí → Později.
- **A2 – čtvercový formát 1080×1080** pro sociální sítě → Později.

**URL:** žádné nové parametry (export reflektuje aktuální stav).

#### Akceptační kritéria

- AC-09.1 PNG obsahuje titulek, osy s popisky v češtině, zdroj, datovou verzi a URL.
- AC-09.2 CSV se otevře dvojklikem v Excelu (cs-CZ) se správně rozpoznanými čísly a diakritikou.
- AC-09.3 Čísla v CSV odpovídají tabulce na stránce.

---

### UC-10 Vložení kalkulačky / grafu na cizí web (embed)

- **Aktér:** P2 (redakce), blogeři
- **Cíl:** Vložit do článku interaktivní graf/výsledek, který zůstane správný a odkazuje na zdroj.
- **Priorita:** F2
- **Předpoklady:** Výsledek; redakční systém povoluje `<iframe>`.

#### Hlavní scénář

1. Uživatel klikne „Vložit na web“.
2. Systém zobrazí kód `<iframe src="https://inflacni-kalkulacka.cz/embed/?<kanonické parametry>" title="…" width="100%" height="420" loading="lazy"></iframe>` a tlačítko Kopírovat.
3. Embed zobrazí hlavní větu, graf, zdroj, odkaz „Otevřít v kalkulačce“; bez formuláře (volitelně `controls=1` zobrazí formulář; zatím neimplementováno, F2).

#### Alternativní scénáře

- **A1 – výška obsahu:** embed posílá `postMessage` s výškou pro auto-resize (volitelné pro redakce).
- **A2 – tmavý režim stránky redakce:** `theme=dark`.

**URL:** cesta `/embed/` + stejné parametry jako hlavní stránka + `controls=0|1` (zatím neimplementováno, F2), `theme=light|dark`.

#### Akceptační kritéria

- AC-10.1 Embed s parametry X zobrazí stejná čísla jako hlavní stránka s parametry X (včetně `data`).
- AC-10.2 Embed nenačítá analytiku s cookies třetích stran a nemá cookie lištu.
- AC-10.3 Embed je čitelný při šířce 300 px.

---

### UC-11 Stránka Metodika a zdroje dat

- **Aktér:** P2, P3, P4
- **Cíl:** Ověřit, odkud data jsou, jak se počítá a kdy byla aktualizována.
- **Priorita:** MVP-2 (MVP-1: aspoň zdroj a datum aktualizace v patičce)
- **Předpoklady:** –

#### Hlavní scénář

1. Uživatel klikne „Metodika a zdroje“ (patička, u výsledku, v citaci).
2. Stránka obsahuje pro každou řadu: název, přesný zdroj (instituce, název tabulky / kód datové sady, URL), jednotku, frekvenci, roky, datum poslední aktualizace, datum příští očekávané aktualizace, použité prognózy (zdroj + datum), pravidlo za horizontem prognózy (2 %).
3. Vysvětlení výpočtu (vzorec `k(Y→T)`), rozdíl mezi průměrnou roční a prosincovou meziroční inflací, proč nesčítat nominální částky, příklad.
4. Tabulka všech hodnot řady + stažení CSV (MVP: aspoň tabulka).
5. Changelog datových verzí (co se změnilo, např. revize HDP).

**URL:** samostatná stránka `/metodika` (kotvy `#cpi`, `#wage`, …).

#### Akceptační kritéria

- AC-11.1 Pro každou řadu použitou v kalkulačce existuje sekce s položkami z bodu 2.
- AC-11.2 Datum aktualizace dat v patičce kalkulačky = datum v metodice = datum v datech.
- AC-11.3 Hodnoty v tabulce metodiky jsou totožné s daty, ze kterých se počítá (jeden zdroj pravdy).

---

### UC-12 Zpracování neplatných a chybějících vstupů

- **Aktér:** všechny persony (často P2 vkládající data, nebo poškozený odkaz)
- **Cíl:** Nikdy neskončit prázdnou stránkou; srozumitelně říct, co je špatně, a ukázat co nejvíc výsledku.
- **Priorita:** MVP-1

**Pravidla** (všechny rozsahy a defaulty se berou z datové verze v URL, pravidla jsou tedy deterministická vůči URL; **neplatný vstup se nikdy tiše nenahrazuje jinou hodnotou**)

| Situace                                                             | Chování                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Parametr chybí                                                      | default dle 4.2 / kap. 6 (explicitní, ne oprava chyby); do URL se doplní                                                                                                                                                                           |
| `value` neparsovatelná (`abc`)                                      | hláška „„abc“ není platná částka. Příklady: 12345; 12 345,67“; pole označeno chybou, ponechá původní text; **výsledek se nezobrazí** (místo něj hláška)                                                                                            |
| Rok mimo rozsah řady (`< first_year` nebo `> max_year` verze z URL) | hláška „Rok 1980 není podporován. Data řady Inflace jsou v této datové verzi k dispozici pro roky 1993–2033.“ + tlačítko „Použít rok 1993“ (nejbližší platný); **výsledek se nezobrazí**, dokud uživatel nezvolí platný rok (tím vznikne nová URL) |
| `values` s chybnými řádky                                           | viz UC-02/A5; hláška per řádek s číslem řádku                                                                                                                                                                                                      |
| Neznámý `mode`, `series`, `express`, `view`                         | hláška; výsledek se nezobrazí, nabídne se odkaz na výpočet s defaultem (nová URL)                                                                                                                                                                  |
| Částka 0                                                            | povolena, výsledek 0                                                                                                                                                                                                                               |
| Záporná částka                                                      | povolena (UC-02 součty), v UC-01 zobrazit s minusem                                                                                                                                                                                                |
| Extrémně velká částka (> 10^15)                                     | hláška „Částka je příliš velká“                                                                                                                                                                                                                    |
| Neznámé parametry (např. `utm_*`, `fbclid`)                         | ignorovat, z kanonické URL odstranit                                                                                                                                                                                                               |

- Chyby se zobrazují u příslušného pole (ne jen nahoře), jsou čitelné čtečkou obrazovky (`aria-describedby`, `aria-live`).
- Pokud architektura obsahuje serverovou část, nevalidní požadavek vrací HTTP 400 jen u API (UC-13); stránka pro člověka vždy 200 s hláškou (viz OQ-04).

#### Akceptační kritéria

- AC-12.1 Každý řádek tabulky výše má automatický test.
- AC-12.2 URL `/?year=abc&value=xyz` zobrazí stránku s formulářem, 2 hláškami u polí a **bez** výsledku; URL se nepřepíše (uživatel vidí, co bylo ve sdíleném odkazu špatně).
- AC-12.4 Žádný sdílený odkaz s neplatnou hodnotou nezobrazí číslo spočítané z jiné hodnoty bez viditelného označení.
- AC-12.3 Žádná kombinace parametrů nevede k JS chybě v konzoli ani prázdné stránce (vždy formulář + výsledek nebo hláška).

---

### UC-13 Strojový výstup (JSON API)

- **Aktér:** P6
- **Cíl:** Získat výsledek / data řad strojově.
- **Priorita:** Později (dnešní `format=json` je nefunkční – `result: null` – takže reálně nikdo nemůže záviset na obsahu; závisí nanejvýš na tom, že URL odpoví).
- **Návrh:** statické soubory dat řad (`/data/<verze>/cpi.json`, CSV) jako veřejné, zdokumentované „API“ v MVP (zadarmo, pokud architektura data stejně servíruje jako soubory); výpočetní API později.
- **URL:** legacy `?...&format=json` → viz OQ-04.
- **Akceptační kritéria:** AC-13.1 Datové soubory mají stabilní URL per datová verze a jsou popsány v metodice.

### UC-14 Měsíční přesnost

- **Priorita:** Později. Částka z „března 2008“ do „října 2026“ podle měsíčního CPI (ČSÚ, index od 1995). URL: `year=2008-03`, `target=2026-10` (rozšíření formátu roku – parser musí akceptovat obojí). Důvod: novináři porovnávají ceny v konkrétním měsíci (energie 2022).

### UC-15 Ceny konkrétního zboží („kolik rohlíků“)

- **Priorita:** Později. Řady průměrných spotřebitelských cen vybraných výrobků (ČSÚ: chléb, máslo, mléko, pivo, benzín…). Výstup: „(ilustrativně) Za 1 000 Kč jste si v roce 2000 koupili N kg másla, v roce 2025 X kg.“ URL: `express=item:maslo`. Silný „sdílecí“ obsah pro P1 a P4.

### UC-16 Přepočet na cizí měnu v čase

- **Priorita:** Později. „Kolik to bylo eur / dolarů?“ podle průměrného ročního kurzu ČNB; volitelně kombinace s inflací v eurozóně (HICP Eurostat). URL: `express=eur`.

### UC-17 Nájem: navýšení podle inflační doložky (`mode=rent`, IKA-98)

- **Priorita:** MVP-2, rozhodnutí vlastníka (2026-12-20). Čtvrtá volba přepínače scénáře („Nájem“). **Pomůcka k výpočtu, ne právní porada**: u výsledku je vždy text „Ověřte znění své smlouvy (jiný ukazatel, strop, měsíc)“.
- **Jediná varianta:** nájemné se v roce _t_ zvýší o **průměrnou roční míru inflace roku _t_ − 1** podle ČSÚ (řada `cpi`), pro _t_ = `year`+1 … `target`. Jiný ukazatel (prosincová inflace), strop, spodní mez ani jiný měsíc úpravy se nezkoumají.
- **Vstupy (všechny v URL):** `value` (nájemné za měsíc), `year` (rok poslední úpravy, nejdřív druhý rok řady (u CPI 1994: první rok je základ bez vlastní míry, model ji nepoužívá, i když ji soubor pro 1993 uvádí) a nejpozději poslední konečný), `target` (rok, pro který se počítá; po `year`, nejpozději poslední konečný rok + 1), volitelně `title`, `desc`, `data`. Defaulty: `year` = poslední konečný rok, `target` = `year` + 1. Řada je jen `cpi`, jiná dává chybu.
- **Zaokrouhlení (závazné):** nové nájemné se po každém roce zaokrouhlí na celé koruny (půlka nahoru) a další rok z něj vychází, protože tak se nájemné zapisuje a platí. Míra se bere v desetinách procenta (`před × (1000 + 10·míra) / 1000`), aby nevznikal šum binárních čísel. Záporná míra nájemné snižuje (žádný strop ani spodní mez).
- **Příklad (ručně ověřeno, data 2026-12-15):** 15 000 Kč upraveno v roce 2022, počítá se do 2026: míry 2022 15,1 %, 2023 10,7 %, 2024 2,4 %, 2025 2,5 % dávají 17 265 → 19 112 → 19 571 → 20 060 Kč, tedy +5 060 Kč (+33,7 %).
- **Chyby (UC-12):** rok bez konečné míry (prognóza, např. `target=2027`) vysvětlená chyba s nabídkou posledního možného roku; `target` ≤ `year`; `year` mimo rozsah; částka mimo meze; `series` jiná než `cpi`. Nic se nedopočítává (žádná extrapolace).
- **Výstup:** nájemné v roce `target`, tabulka po letech (rok zvýšení, použitá míra, nájemné před, po, zvýšení) a celkem, blok „Jak jsme to spočítali“ se zaokrouhlením po krocích, a věta do dopisu s použitými mírami, zdrojem a verzí dat (tlačítko kopírování citace). Bez grafu a bez exportu PNG. Odkaz do Metodiky: průměrná vs. prosincová inflace.

### UC-18 Statické stránky „Inflace v roce RRRR“ a přehled `/inflace/` (IKA-99)

- **Priorita:** F2, rozhodnutí vlastníka (2026-12-21): implementovat hned (mění OQ-06). Cíl: lidé i novináři hledají „inflace 2023“; stránky jsou prostý HTML text čitelný bez JS s vlastním `title`, popisem a og.
- **Cesty:** `/inflace/` (tabulka všech let) a `/inflace/RRRR/` pro každý rok `first_year … max_year` aktuální verze dat. Při nové verzi dat se přegenerují při buildu, žádná nová data ani parametry.
- **Obsah roku:** `h1` „Inflace v roce RRRR“, věta „Průměrná roční míra inflace v roce RRRR byla X % (ČSÚ)“ (u let před otevřenými daty ČSÚ „(údaj ze starší verze kalkulačky)“; u prognózy „Pro rok RRRR se očekává … (prognóza ČNB, vydáno …)“, u předpokladu „kalkulačka předpokládá … (cíl ČNB)“; prognóza a předpoklad jsou výslovně označeny), co odpovídá 1 000 Kč z toho roku v cenách posledního roku se známou inflací (stejný výpočet `convertSingle` jako v kalkulačce), odkaz do kalkulačky v kanonickém tvaru `/?mode=single&value=1000&year=RRRR&target=T&data=V`, upozornění na rozdíl průměrné a prosincové inflace (odkaz na `/metodika/#prumerna-a-prosincova-inflace`), odkazy na předchozí a další rok, verze a datum dat a zdroj.
- **Přehled:** tabulka (rok, průměrná roční inflace, 1 000 Kč z roku v cenách posledního známého roku, údaj: skutečnost/prognóza/předpoklad, odkaz do kalkulačky), `WebPage` + `Dataset` v JSON-LD.
- **Sitemap:** `sitemap.xml` se generuje buildem a obsahuje `/`, `/metodika/`, `/priklady/`, `/inflace/` a každý rok.

---

## 6. Zpětná kompatibilita URL (závazný požadavek)

Všechny dnes existující odkazy (vyhledávače, sociální sítě, články) musí dál fungovat a dávat **stejné hodnoty „Nákup“** (ty se stávají hlavním výsledkem). Hodnoty „Úspory“ se mění kvůli opravě metodiky (0.3/1) – zdokumentovat v changelogu metodiky.

### 6.1 Rozpoznání legacy URL

URL je legacy, pokud **nemá** `mode`. Pak:

**Výjimka:** URL bez `mode`, která nemá ani žádný legacy parametr (`value`, `values`, `year`, `target`, `format`) – tedy holá adresa nebo jen `utm_*`, `fbclid` apod. – je titulní stránka a platí defaulty z 4.2, nikoli převod dle 6.2 (i když staré PHP zde počítalo 10 000 Kč z roku 2025 do roku 2020).

| Podmínka (v tomto pořadí)                | Výsledný `mode`                                                 |
| ---------------------------------------- | --------------------------------------------------------------- |
| `values` existuje a po trim není prázdné | `multi` (shodně s dnešním chováním; i když je přítomno `value`) |
| jinak                                    | `single`                                                        |

### 6.2 Převod parametrů

| Legacy                      | Nový                       | Pravidlo                                                                                                                                            |
| --------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`                     | `value`                    | parsovat i české formáty (mezery, čárka); prázdné = 10000 (dnešní default)                                                                          |
| `year`                      | `year`                     | stejné; chybí-li v `single`: `last_final_year` aktuální datové verze (dnes PHP používá aktuální rok − 1, což je pro V0 totéž: 2025) a zapsat do URL |
| `target`                    | `target`                   | stejné; chybí-li: dnešní pravidlo (`year − 5`, je-li < 1993 pak `year + 5`) **jen pro legacy URL**, a zapsat do URL                                 |
| `values` (`rok;hodnota\n…`) | `values` (`rok:hodnota,…`) | převést; české čísla akceptovat                                                                                                                     |
| `values=` (prázdné)         | –                          | ignorovat                                                                                                                                           |
| `format=json`               | ?                          | viz OQ-04                                                                                                                                           |
| `format=<jiné>`             | –                          | ignorovat a odstranit (dnes 301 na URL bez formátu)                                                                                                 |
| chybí `data`                | `data=<aktuální>`          | doplnit (aktuální = nejvyšší id v manifestu, 1.1)                                                                                                   |

Po načtení legacy URL se adresní řádek přepíše na kanonickou URL (bez nového záznamu v historii). `<link rel="canonical">` ukazuje na kanonickou URL.

**Pozn.:** Dnešní default pro chybějící `values` (1994–2000 po 10 000 Kč) a pro chybějící `target` jsou nezvyklé; pro nové (ne-legacy) URL platí defaulty z 4.2 a UC-02.

### 6.3 Akceptační kritéria

- AC-06C.1 Sada min. 15 legacy URL (vč. všech příkladů z kap. 0.2, URL s `%3B`/`%0A`, `%0D%0A`, s českými čísly, s chybějícími parametry, z odkazů v tabulkách) je v automatických testech a pro každou se ověřuje `mode` a hlavní výsledek.
- AC-06C.2 (V0) Při aktuální datové verzi = V0 je hlavní výsledek legacy URL = dnešní hodnota „Nákup“ na celé Kč. (Legacy URL bez `data` se vždy počítá z **aktuální** verze – po aktualizaci dat se čísla mohou změnit; to je vědomé rozhodnutí, viz OQ-11. Testy proto běží s fixním manifestem, kde aktuální = V0.)
- AC-06C.3 Žádná legacy URL nevrací 404 ani prázdnou stránku.

---

## 7. Nefunkční požadavky

### 7.1 Mobil

- NF-01 Plně použitelné od šířky 320 px bez horizontálního scrollu stránky (jen tabulka může scrollovat uvnitř svého kontejneru).
- NF-02 Hlavní výsledek je viditelný bez scrollování na 375×667 po zadání vstupů (formulář kompaktní, výsledek hned pod ním).
- NF-03 Ovládací prvky min. 44×44 px; číselná pole otevírají numerickou klávesnici.
- NF-04 Graf na mobilu: popisky os čitelné (min. 12 px), tooltip na tap.

### 7.2 Přístupnost

- NF-05 WCAG 2.1 AA (kontrast, focus, ovládání klávesnicí, popisky polí).
- NF-06 Graf má textovou alternativu: shrnutí (hlavní věta) + přístupná tabulka dat; informace není předávána jen barvou (prognóza = vzor čáry + text).
- NF-07 Přepočet výsledku je oznámen čtečce (`aria-live="polite"`, s debounce, ne při každém stisku).
- NF-08 Respektuje `prefers-reduced-motion` (bez animací grafu) a `prefers-color-scheme` (volitelně).
- NF-09 Lighthouse Accessibility ≥ 95.

### 7.3 Rychlost

- NF-10 LCP < 2,0 s na „Slow 4G“ (Lighthouse mobile), Lighthouse Performance ≥ 90.
- NF-11 Výsledek a URL aktualizované do 200 ms od poslední změny vstupu (UC-02 se 100 řádky) – shodně s 4.2 a AC-01.4.
- NF-12 (SHOULD, cíl) Celkový přenos první načtení < 300 kB (gzip), z toho JS < 150 kB; data se načítají jen pro použité řady.
- NF-13 Funguje bez cookies třetích stran a bez CDN třetích stran nutných pro výpočet (výpadek CDN nesmí rozbít kalkulačku).

### 7.4 SEO a sdílení

- NF-14 `<title>`, `meta description`, `og:*`, `twitter:*` odpovídají výsledku (jako dnes) – musí je vidět i crawler bez JS (viz OQ-02).
- NF-15 `canonical` = kanonická URL (UC-03). Výjimka: je-li titulní stránka otevřena bez parametrů kalkulačky (parametry dle 4.5.5; `utm_*` apod. se nepočítají), zůstává `canonical` i `og:url` na `/` (v betě `/beta/`), shodně se statickým HTML a `sitemap.xml`, i když adresní řádek dostane kanonickou query.
- NF-16 Titulní stránka a `/metodika` mají v HTML textový obsah indexovatelný bez JS (nadpis, popis, příklad výsledku).
- NF-17 (SHOULD, cíl) `sitemap.xml` s titulní stránkou, metodikou a (volitelně, OQ-06) předgenerovanými populárními dotazy.
- NF-18 (SHOULD, cíl) Strukturovaná data `schema.org/WebApplication` (+ `Dataset` na metodice).
- NF-19 Změna architektury nesmí změnit doménu ani zrušit indexované URL (viz kap. 6).

### 7.5 Data, zdroje, aktualizace

- NF-20 Každý výsledek uvádí zdroj dat a **datum aktualizace dat** (patička + citace).
- NF-21 Datový balík má verzi; staré verze zůstávají dostupné pro reprodukovatelnost (UC-03).
- NF-22 Nová data CPI publikovaná ČSÚ (roční průměr – typicky v lednu) jsou na webu do 7 dní (způsob: OQ-07).
- NF-23 Prognózy mají uvedený zdroj a datum vydání.
- NF-24 Jediný zdroj pravdy pro data (kalkulačka, metodika, export, embed čtou totéž).
- NF-31 (MVP-1) **Víceřadovost od začátku:** datový formát, výpočet, URL (`series`) a UI (místo pro výběr řady, texty šablon parametrizované názvem řady) podporují libovolný počet řad. MVP-1 obsahuje jen `cpi`; přidání řady = nová data + texty, bez změny kódu (AC-07.4).
- NF-32 (MVP-1) Datové verze dle 1.1 (neměnné, id `YYYY-MM-DD`, manifest, metadata `first_year`/`last_final_year`/`max_year`, V0 jako testovací sada).

### 7.6 Lokalizace a texty

- NF-25 Veškerý text v češtině, formát čísel dle 4.3 (implementováno jednou funkcí s unit testy, ne ad-hoc).
- NF-26 Texty vět jsou šablony na jednom místě (pro budoucí úpravy copywritingu a případnou angličtinu – Později).

### 7.7 Soukromí a provoz

- NF-27 Analytika bez osobních údajů a bez cookie lišty (cookieless, např. serverové logy / Plausible-like); nahradit nefunkční UA.
- NF-28 Měřit (anonymně): použité `mode`, `series`, kliky na Kopírovat odkaz / větu / export / embed – pro rozhodování o prioritách F2.
- NF-29 Funguje v posledních 2 verzích Chrome, Firefox, Safari (vč. iOS), Edge.
- NF-30 Bez JS: viz OQ-01.

---

## 8. Otevřené otázky pro architekta (IKA-2)

| ID        | Otázka                                                                                                                                                                                                           | Kontext / doporučení designu                                                                                                                                                                                                                                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **OQ-01** | Musí web fungovat bez JS?                                                                                                                                                                                        | Dnešní PHP funguje bez JS. Doporučení: výsledek UC-01 v HTML bez JS je „nice to have“; pokud čistě statické řešení, stačí `<noscript>` s odkazem na metodiku.                                                                                                                                                                                          |
| **OQ-02** | Jak zajistit `og:title/description` s výsledkem (náhledy při sdílení) a SEO, pokud bude web statický HTML+JS? Crawlery sociálních sítí JS nespouštějí.                                                           | Možnosti: malá serverová/edge funkce jen pro meta tagy, předgenerování, nebo přijmout obecný náhled. Pro média a sdílení důležité – rozhodnout vědomě. Totéž pro generovaný OG obrázek s grafem (F2).                                                                                                                                                  |
| **OQ-03** | Granularita historie prohlížeče: `replaceState` při psaní, `pushState` při „potvrzení“ (blur / Enter / změna selectu)?                                                                                           | Doporučení: replaceState při psaní, pushState max. 1× za ustálenou změnu (debounce ~1 s).                                                                                                                                                                                                                                                              |
| **OQ-04** | Co s legacy `format=json`? Dnes vrací `result: null`.                                                                                                                                                            | Statický hosting neumí odpovědět JSONem na query parametr. Návrh: ignorovat (zobrazit HTML) a nabídnout datové soubory (UC-13). Ověřit v serverových logech, zda to někdo volá.                                                                                                                                                                        |
| **OQ-05** | Limit délky URL pro UC-02 (stovky řádků)?                                                                                                                                                                        | Kanonický formát + rozsahy pokryjí běžné případy; pro velké vstupy případně komprese (base64url/deflate) – ale za cenu čitelnosti. Rozhodnout limit a chování nad limitem (hláška).                                                                                                                                                                    |
| **OQ-06** | Předgenerované stránky pro populární dotazy (např. „hodnota 1000 Kč z roku 1995“) kvůli SEO?                                                                                                                     | Jen pokud levné; nesmí vzniknout duplicitní obsah (canonical).                                                                                                                                                                                                                                                                                         |
| **OQ-07** | Jak a kdo aktualizuje data (ruční PR vs. GitHub Action stahující z ČSÚ/ČNB API, kontrola člověkem)? Uložení verzí (celé kopie vs. diffy) a formát manifestu?                                                     | Id a sémantika verzí jsou rozhodnuty v 1.1. Data jsou malá (desítky KB), uchovávat celé verze je nejjednodušší.                                                                                                                                                                                                                                        |
| **OQ-08** | Vlastník: vadí, že v MVP zmizí dnešní „Úspory“ (UC-01/A2 je Později)?                                                                                                                                            | Doporučení designu: ano, odložit; později jen jako přepínač/věta v UC-01. Opravená čísla se liší od dnešních (460 → 466 Kč) – je to přijatelné? (Design: ano, s poznámkou v changelogu.)                                                                                                                                                               |
| **OQ-09** | Zdroj prognózy (ČNB – čtvrtletní prognóza, MF – makroekonomická predikce) a jak daleko nastavovat `max_year` při přípravě datové verze?                                                                          | `max_year` je vlastnost datové verze (1.1). Doporučení: prognóza ČNB na její horizont, dál 2 % (cíl ČNB), `max_year` ≈ rok publikace verze + 10.                                                                                                                                                                                                       |
| **OQ-10** | Čistá mzda: ČSÚ ji nepublikuje jako oficiální řadu; výpočet z hrubé mzdy závisí na daňových pravidlech (sleva na poplatníka, pojistné…) v každém roce. Má smysl ji počítat, nebo jen převzít z ověřeného zdroje? | Riziko chyb a kritiky od médií; spíš Později.                                                                                                                                                                                                                                                                                                          |
| **OQ-11** | CPI z průměrných ročních měr inflace zaokrouhlených na 0,1 % (dnes) vs. z indexů ČSÚ (2015=100) s větší přesností?                                                                                               | Řetězení zaokrouhlených měr dává jiná čísla než oficiální indexy (řádově desetiny %). Rozhodnuto v 1.1: dnešní tabulka = datová verze V0 (dostupná navždy, testovací sada AC). Legacy URL bez `data` se počítají z aktuální verze. Otevřené zůstává jen: od které verze přejít na oficiální indexy (doporučení designu: hned první aktualizace po V0). |
| **OQ-12** | Revize dat (HDP se reviduje i zpětně o roky) – jak se promítnou do datových verzí a do citací?                                                                                                                   | Souvisí s OQ-07 a UC-03/A1.                                                                                                                                                                                                                                                                                                                            |
| **OQ-13** | Licence a podmínky užití dat ČSÚ/ČNB/MPSV pro redistribuci (CSV export, datové soubory).                                                                                                                         | ČSÚ data jsou otevřená s povinností uvést zdroj – ověřit pro každou řadu.                                                                                                                                                                                                                                                                              |
| **OQ-14** | Embed (UC-10): samostatná stránka `/embed/` vs. stejná stránka s parametrem; CSP / `X-Frame-Options` na hostingu.                                                                                                | –                                                                                                                                                                                                                                                                                                                                                      |
| **OQ-16** | Řada `wage`: přesná datová sada ČSÚ, od kterého roku je řada srovnatelná (metodické zlomy) a jak zlomy zobrazit uživateli? Zahrnout i medián (`wage_median`, od 2011) už v MVP?                                  | **Rozhodnuto vlastníkem:** `wage` je v MVP. Otevřené jsou jen datové detaily; medián doporučuji F2.                                                                                                                                                                                                                                                    |
| **OQ-15** | Analytika: jaký nástroj bez cookies (NF-27) je dostupný na současném hostingu (FTP deploy)?                                                                                                                      | –                                                                                                                                                                                                                                                                                                                                                      |

---

## 9. Shrnutí URL parametrů (kanonický tvar)

| Parametr            | Hodnoty                                                                                        | Použití                    | V kanonické URL (4.5)    | Priorita                          |
| ------------------- | ---------------------------------------------------------------------------------------------- | -------------------------- | ------------------------ | --------------------------------- |
| `mode`              | `single`, `multi`, `growth`, `rent` (F2: `trend`)                                              | všechny                    | vždy                     | MVP-1 (`growth` MVP-2)            |
| `series`            | `cpi` (default), `wage` (MVP-2, rozhodnutí vlastníka); F2: `wage_median`, `gdp_pc`, `flats`, … | UC-01, UC-02, UC-04, UC-07 | jen když ≠ `cpi`         | MVP-1 (parsování), MVP-2 (`wage`) |
| `value`             | číslo, desetinná tečka                                                                         | UC-01, UC-06               | vždy v `single`          | MVP-1 (legacy)                    |
| `values`            | `rok:částka` / `od-do:částka`, oddělené `,`                                                    | UC-02, UC-04               | vždy v `multi`, `growth` | MVP-1 (legacy, nový formát)       |
| `year`              | `YYYY` (Později `YYYY-MM`)                                                                     | UC-01, UC-06               | vždy v `single`          | MVP-1 (legacy)                    |
| `target`            | `YYYY` (Později `YYYY-MM`)                                                                     | všechny                    | vždy                     | MVP-1 (legacy)                    |
| `express`           | `wage`, `wage_median`, `min_wage`, `gdp`, `pension`, později `eur`, `item:<id>`                | UC-08, UC-15, UC-16        | jen když zadán           | F2                                |
| `view`              | `value` (default), `drawer`                                                                    | UC-01/A2                   | jen když ≠ `value`       | Později                           |
| `data`              | `YYYY-MM-DD` (1.1)                                                                             | všechny                    | vždy                     | MVP-1                             |
| `controls`, `theme` | `0/1`, `light/dark`                                                                            | jen `/embed/`              | jen když ≠ default       | F2                                |
| `assume`            | číslo (% ročně)                                                                                | UC-06/A1                   | jen když zadán           | Později                           |
| `format`            | legacy, ignoruje se / OQ-04                                                                    | –                          | –                        | MVP-1 (legacy)                    |
