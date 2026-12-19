# Průzkum: reálné časové řady pro stránku s příklady (IKA-112)

Stav k 19. 12. 2026. Průzkum bez kódu, podklad pro IKA-113 (stránka s příklady). Výsledek posoudí vlastník.

## 1. Shrnutí

- Je zpracováno **9 příkladů** (kap. 3; 6 jich je bez zásadní výhrady, potraviny a pivo jsou s výhradou o zlomu v datech) ze dvou zdrojů: ČSÚ (otevřená data) a MPSV (přehled vývoje minimální mzdy). Každé číslo v kap. 4 pochází ze souboru nebo stránky, kterou jsem 19. 12. 2026 skutečně stáhl. U každé řady je URL a datum stažení.
- Odkazy do kalkulačky jsou **ověřené proti kódu aplikace**: každý odkaz z kap. 4 prošel skutečným parserem (`parseUrl`, `src/url/legacy.ts`) nad skutečnými daty `public/data` (verze `2026-12-15`). Žádný nehlásil chybu ani varování a kanonický zápis (`toCanonicalQuery`) je shodný se zadaným odkazem. Procenta v titulcích spočítal kód aplikace (`growth()`, `convertMulti()`), ne já.
- Většina příkladů má v kalkulačce přirozený tvar **`mode=growth`** (dvě hodnoty: nominální a reálná změna), ne `mode=multi`. `multi` sčítá částky po letech v cenách cílového roku, takže dává smysl jen pro roční úhrny (kap. 4.2, varianta B). Pro cenu za kus nebo měsíční mzdu by součet nedával smysl.
- Nezařazeno a označeno jako **neověřené**: nájemné, cena piva v hospodě, ERÚ (kap. 6). Jízdné MHD, poštovné a Eurostat jsou nově zpracovány v kap. 8.
- **Delší historie** (kap. 8, IKA-118): data o inflaci sahají do 1993 (a tabulka ČSÚ je potvrzuje); minimální mzdu lze prodloužit na 1993, důchod na 1994, potraviny na 1993, benzin se prodloužit nedá (příklad již začíná 2001; jen začátek 1994 by byl skutečné prodloužení a jeho definice je neověřená), elektřinu na 2007 (Eurostat); byty a mzdy v odvětví ne.
- Licence: zadání uvádí CC BY 4.0 a stránka podmínek ČSÚ to potvrzuje (kap. 5). Metadata jednotlivých datových sad v katalogu ale uvádějí jen „podmínky užití“ bez názvu licence (neobsahuje autorská díla, není chráněná databáze). Obojí je použitelné. Je nutné uvést zdroj a **odvozené hodnoty označit jako odvozené**: týká se ročních průměrů, které jsem spočítal z měsíčních cen.

## 2. Metoda

1. Katalog ČSÚ `https://data.csu.gov.cz/api/katalog/v1/sady` (1 105 sad); z něj vybrány sady o cenách, mzdách a důchodech.
2. CSV z `https://data.csu.gov.cz/opendata/sady/<KÓD>/distribuce/csv` (UTF-8, čárka, hodnoty v uvozovkách, desetinná tečka), metadata z `https://data.csu.gov.cz/opendata/sady/<KÓD>` (JSON-LD). Stahováno 19. 12. 2026.
3. Roční hodnota z měsíčních cen = prostý průměr 12 měsíců (u všech použitých řad a let je k dispozici všech 12 měsíců, ověřeno počtem). Jde o **odvozenou** hodnotu, ne publikovanou ČSÚ.
4. Minimální mzda: oficiální tabulka MPSV (na stránce „Poslední aktualizace: 18. prosince 2026“), stažena 19. 12. 2026.
5. Odkazy ověřeny dočasným unit testem nad `public/data` (verze `2026-12-15`), test není součástí PR.

## 3. Doporučené příklady (seřazeno podle vhodnosti)

Pořadí zohledňuje ověřenost a stabilitu zdroje, souvislé roky, srozumitelnost příběhu a rizika. Procenta počítá aplikace (cílový rok 2025, řada `cpi`, není-li uvedeno jinak).

| #   | Příklad                                                  | Zdroj                   | Roky      | Titulek (příběh)                                                                                                                                                                                               | Hlavní výhrada                                                                          |
| --- | -------------------------------------------------------- | ----------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 1   | Minimální mzda (Kč/měsíc, stav k 1. lednu)               | MPSV                    | 2001–2025 | Minimální mzda vzrostla z 5 000 na 20 800 Kč (+316 %), reálně o 103,5 %, vůči průměrné mzdě o 22,9 %. Pozor: jde o hodnoty k 1. lednu srovnávané s ročním průměrem inflace a v řadě jsou změny uprostřed roku. | Hodnota k 1. lednu vs. roční průměr CPI; licence stránky neuvedena                      |
| 2   | Průměrný plný starobní důchod, sólo (Kč/měsíc)           | ČSÚ WSZB03 (data ČSSZ)  | 2010–2025 | Důchod se víc než zdvojnásobil (+108,9 %), reálně vzrostl o 25,2 %, ale vůči mzdám jen o 2,4 %.                                                                                                                | Prosincová hodnota; jen důchody vyplácené ČSSZ; „plný“ bez poměrného                    |
| 3   | Mzda v pohostinství a ve financích (Kč/měsíc)            | ČSÚ MZDR                | 2000–2025 | Pohostinství +278,2 % (reálně +76,7 %), peněžnictví +218,6 % (reálně +48,8 %), rozdíl je i tak stále 2,8násobný.                                                                                               | Nepoužít 2012 ani 2013 jako začátek či konec (zlom u financí); revize posledních let    |
| 4   | Průměrná kupní cena bytů (Kč/m²)                         | ČSÚ CEN0402 (data ČÚZK) | 2019–2025 | Byty zdražily o 84,2 %, reálně o 28,6 %, vůči mzdám o 30,9 %.                                                                                                                                                  | Jen 7 let; před 2019 jiný zdroj a 3leté průměry                                         |
| 5   | Benzin Natural 95 (Kč/l)                                 | ČSÚ CEN0101J            | 2001–2025 | Benzin zdražil o 27,6 %, reálně zlevnil o 37,6 %.                                                                                                                                                              | Odvozený roční průměr; reálná změna je vůči CPI celého koše; od 2026 jiná sada          |
| 6   | Elektřina pro domácnosti (Kč/MWh), ceníková vs. skutečná | ČSÚ CEN0101K            | 2021–2025 | V roce 2022 ceníková cena skočila o 71 %, ale skutečně placená cena zůstala jako v roce 2021 (4 735 vs. 4 743 Kč/MWh).                                                                                         | Jen 5 let, dvě definice ceny (realizovaná neověřena), nevážený průměr půlroků           |
| 7   | Chléb konzumní kmínový 1 kg (Kč)                         | ČSÚ CEN0101D            | 2009–2025 | Chléb zdražil o 127,2 %, reálně o 34,2 %.                                                                                                                                                                      | Zlom ve struktuře dat od 2019, šetření skončilo 2025; orientační ceny                   |
| 8   | Máslo 1 kg (Kč)                                          | ČSÚ CEN0101D            | 2009–2025 | Máslo zdražilo o 124,6 %, reálně o 32,6 %, po cestě s velkými výkyvy.                                                                                                                                          | Zlom ve struktuře dat (leden 2021 −14 %), silné výkyvy                                  |
| 9   | Pivo výčepní světlé lahvové 0,5 l (obchod, Kč)           | ČSÚ CEN0101D            | 2009–2025 | Lahvové pivo zdražilo o 40,1 %, ale reálně zlevnilo o 17,3 %.                                                                                                                                                  | NEDOPORUČENO bez výhrady: zlom v řadě 2021 (−5,8 % v jednom měsíci), obchod, ne hospoda |

Potraviny z CEN0101D (řádky 7–9) leží celé přes zlom ve struktuře dat z ledna 2019 a ledna 2021 (kap. 4.5), proto jsou řazeny až za benzin a elektřinu. Pivo je v tabulce jen pro úplnost a **nedoporučuje se** bez výhrady: titulek „reálně zlevnilo“ může být zčásti artefakt zlomu v datech. Kdyby se mělo vybrat jen 6 příkladů: 1 až 6.

Kap. 4 je řazena podle tématu, ne podle pořadí z této tabulky.

## 4. Ověřená data a odkazy

Všechny odkazy mají tvar `/?mode=growth&…&target=2025&data=2026-12-15`. `data=2026-12-15` zafixuje datovou verzi (kap. 7). Procenta níže jsou výstup aplikace pro daný odkaz.

### 4.1 Minimální mzda (MPSV)

- Zdroj: MPSV, „Přehled o vývoji částek minimální mzdy“, <https://mpsv.gov.cz/web/cz/prehled-o-vyvoji-castek-minimalni-mzdy>. Stažena 19. 12. 2026 (stránka: poslední aktualizace 18. 12. 2026). Formát: HTML tabulka (bez CSV/JSON), takže hodnoty by se do `public/data` opisovaly ručně. Jednotka: Kč za měsíc (týdenní doba 40 hodin).
- Licence: stránka žádnou licenci neuvádí (hledáno v textu stránky). Samotná výše minimální mzdy je ustanovení právního předpisu (nařízení vlády č. 567/2006 Sb.) a podle § 3 písm. a) zákona č. 121/2000 Sb. právní předpis není chráněn autorským právem (ověřeno na <https://www.zakonyprolidi.cz/cs/2000-121>). Číselnou řadu lze tedy použít, zdroj uvést. Právní posouzení ať potvrdí vlastník.
- Definice a zlomy: tabulka uvádí změny **v průběhu roku** (1999 leden a červenec, 2000 leden a červenec, 2006 leden a červenec, 2013 srpen). Pro příklady je zvolena hodnota **platná k 1. lednu** daného roku. Roky 2007–2013 mají 8 000 Kč (od srpna 2013 je to 8 500 Kč, takže leden 2014 = 8 500). Roční průměr CPI porovnáváme s lednovou hodnotou, což je zjednodušení; v titulku to musí být uvedeno.
- Hodnoty k 1. lednu (Kč/měsíc): 2001: 5 000, 2002: 5 700, 2003: 6 200, 2004: 6 700, 2005: 7 185, 2006: 7 570, 2007–2013: 8 000, 2014: 8 500, 2015: 9 200, 2016: 9 900, 2017: 11 000, 2018: 12 200, 2019: 13 350, 2020: 14 600, 2021: 15 200, 2022: 16 200, 2023: 17 300, 2024: 18 900, 2025: 20 800, 2026: 22 400. MPSV uvádí i „2027 leden: 24 900“, tuto hodnotu nepoužívat (rok 2027 je v kalkulačce prognóza CPI a hodnota ještě není platná).
- Odkazy:
  - `/?mode=growth&values=2001:5000,2025:20800&target=2025&data=2026-12-15`: nominálně +316,0 %, reálně +103,5 %; 5 000 Kč z roku 2001 je v cenách 2025 10 223,51 Kč.
  - `/?mode=growth&series=wage&values=2001:5000,2025:20800&target=2025&data=2026-12-15`: vůči růstu průměrné mzdy +22,9 % (text kalkulačky pak nepoužívá slovo „reálně“).
- Příběh: „Minimální mzda vzrostla čtyřikrát, vyšší než inflace i než průměrná mzda.“ Zvolené roky ovlivňují výsledek: začátek v roce 2001 je po zvýšení z roku 2000, kdy se zvyšovalo dvakrát.
- Nepoužívat rok 2026 jako koncový: CPI 2026 je prognóza ČNB (odkaz `2001:5000,2026:22400&target=2025` funguje, ale kalkulačka ho označí jako závislý na prognóze).

### 4.2 Průměrný starobní důchod (ČSÚ, data ČSSZ)

- Zdroj: ČSÚ, sada WSZB03 „Průměrná měsíční výše důchodů a příjemci důchodu“, <https://data.csu.gov.cz/opendata/sady/WSZB03>, CSV <https://data.csu.gov.cz/opendata/sady/WSZB03/distribuce/csv> (soubor Last-Modified 12. 5. 2026), stažen 19. 12. 2026. Pokrytí 2000–2025 (starobní složky od 2010). Výběr řádku: `Pohlaví = Celkem`, `Druh důchodu = Starobní plný celkem`, `Způsob vyplacení = Samostatně (sólo)`, `Území = CZ`, indikátor „Průměrná (měsíční) výše vyplaceného důchodu (Kč)“. Starší sada SZB04 (2001–2023, <https://data.csu.gov.cz/opendata/sady/SZB04>) má stejné hodnoty s drobnou revizí (2019: 13 487 vs. 13 488 Kč, 2020: 14 502 vs. 14 503 Kč).
- Licence: CC BY 4.0 (kap. 5).
- Definice: průměrná měsíční výše **plného starobního důchodu, sólo** (bez souběhu), **prosinec** daného roku (stránka ČSÚ <https://csu.gov.cz/duchody> uvádí „prosinec 2025“, 21 175 Kč). Jen důchody vyplácené ČSSZ (civilní sektor, bez ozbrojených složek, <https://csu.gov.cz/metodika-duchody>); „plný starobní“ nezahrnuje poměrný starobní důchod (ten je v sadě samostatná kategorie „Starobní poměrný“). Ke srovnání s ročním CPI je to zjednodušení (prosinec vs. roční průměr).
- Hodnoty (Kč/měsíc): 2010: 10 138, 2011: 10 567, 2012: 10 793, 2013: 10 985, 2014: 11 090, 2015: 11 363, 2016: 11 475, 2017: 11 866, 2018: 12 435, 2019: 13 488, 2020: 14 503, 2021: 15 453, 2022: 18 098, 2023: 20 310, 2024: 20 736, 2025: 21 175.
- Odkazy:
  - A: `/?mode=growth&values=2010:10138,2025:21175&target=2025&data=2026-12-15`: nominálně +108,9 %, reálně +25,2 %.
  - A (vůči mzdám): `/?mode=growth&series=wage&values=2010:10138,2025:21175&target=2025&data=2026-12-15`: +2,4 % vůči průměrné mzdě.
  - B (`multi`, roční úhrn = 12 × měsíční výše, **odvozeno**): `/?mode=multi&values=2010:121656,2011:126804,2012:129516,2013:131820,2014:133080,2015:136356,2016:137700,2017:142392,2018:149220,2019:161856,2020:174036,2021:185436,2022:217176,2023:243720,2024:248832,2025:254100&target=2025&data=2026-12-15`: nominální součet 2 693 700 Kč, v cenách 2025 3 625 446 Kč (+34,6 %). Úhrn je modelový (dvanáctinásobek prosincového průměru, ne skutečně vyplacená částka), takže by měl být popsán jako ilustrace.
- Příběh: „Důchod vzrostl víc než inflace, ale jen tak, jako mzdy.“ Skok 2022 a 2023 je v datech patrný (15 453 → 18 098 → 20 310 Kč); jeho příčinu (mimořádná valorizace) jsem v tomto průzkumu z otevřeného zdroje nepotvrdil, proto se do titulku nedává.

### 4.3 Mzdy podle odvětví (ČSÚ MZDR)

- Zdroj: ČSÚ, sada MZDR (stejná jako řada `wage` v aplikaci), <https://data.csu.gov.cz/opendata/sady/MZDR>, CSV <https://data.csu.gov.cz/opendata/sady/MZDR/distribuce/csv> (Last-Modified 1. 6. 2026), stažen 19. 12. 2026. Řádky: `IndicatorType = 5958P`, `KATPMZD = 0`, `ZJIST = 0`, `ISEKTORMZDH.ISEKTOR2 = 0`, `Uz0123vm.STAT = CZ`, prázdný region, kraj a sektor V; odvětví `CZNACEMZDY` = `I` (ubytování, stravování a pohostinství) a `K` (peněžnictví a pojišťovnictví). Zaokrouhleno na celé Kč. Celkový průměr za rok 2025 (`A-S`) vychází 48 670, tedy stejně jako `public/data/2026-12-15/wage.json`.
- Licence: CC BY 4.0.
- Hodnoty `I` (Kč/měsíc): 2000: 7 526, 2001: 8 665, 2002: 9 586, 2003: 9 825, 2004: 10 182, 2005: 10 638, 2006: 11 676, 2007: 12 380, 2008: 12 474, 2009: 12 330, 2010: 13 204, 2011: 13 133, 2012: 13 257, 2013: 13 736, 2014: 13 971, 2015: 14 845, 2016: 15 701, 2017: 17 480, 2018: 19 272, 2019: 20 934, 2020: 20 296, 2021: 22 032, 2022: 23 173, 2023: 24 505, 2024: 26 938, 2025: 28 467.
- Hodnoty `K` (Kč/měsíc): 2000: 25 125, 2001: 28 649, 2002: 31 283, 2003: 32 878, 2004: 35 232, 2005: 37 298, 2006: 40 020, 2007: 42 351, 2008: 45 655, 2009: 46 124, 2010: 46 188, 2011: 47 663, 2012: 50 807, 2013: 46 321, 2014: 48 263, 2015: 48 729, 2016: 50 103, 2017: 52 051, 2018: 54 882, 2019: 59 181, 2020: 59 578, 2021: 62 244, 2022: 66 852, 2023: 71 514, 2024: 75 814, 2025: 80 041.
- Odkazy:
  - Pohostinství: `/?mode=growth&values=2000:7526,2025:28467&target=2025&data=2026-12-15`: nominálně +278,2 %, reálně +76,7 %.
  - Peněžnictví: `/?mode=growth&values=2000:25125,2025:80041&target=2025&data=2026-12-15`: nominálně +218,6 %, reálně +48,8 %.
- Příběh: „Pohostinství, odvětví s nejnižší mzdou, vzrostlo 3,8×, peněžnictví 3,2×, ale peněžnictví má stále 2,8× vyšší mzdu (80 041 vs. 28 467 Kč).“ Poměr 80 041 / 28 467 = 2,81; pohostinství má v obou letech nejnižší mzdu ze všech odvětví A–S. Nejrychleji ze všech odvětví vzrostla mzda ve zdravotní a sociální péči (`Q`, 4,5×), takže „nejrychleji“ o pohostinství netvrdit.
- Zlomy a rizika: u peněžnictví klesla mzda mezi 2012 a 2013 z 50 807 na 46 321 Kč (−8,8 %); příčinu jsem ze zdroje neověřil, proto ji do textu nedávat. **Roky 2012 a 2013 se nesmí použít jako počáteční ani koncový rok** příkladu s mzdou ve financích. Celkový průměr 2012 → 2013 se prakticky nezměnil (25 067 → 25 035 Kč). ČSÚ upozorňuje, že řada podle CZ-NACE není srovnatelná se staršími daty podle OKEČ a že údaje za léta před 2010 byly přepočteny a nepokrývaly podniky s méně než 10 zaměstnanci (zdroj: ČSÚ, publikace o zaměstnancích a mzdách, <https://csu.gov.cz/zamestnanci-a-mzdy>, zjištěno z výsledku vyhledávání, samotný dokument jsem nečetl, **neověřeno**). Řada začíná rokem 2000 už přepočtená (stejně jako `wage`). ČSÚ může údaje posledních let revidovat (u 2025 se hodnota od zveřejnění změnila z 49 215 na 48 670 Kč, viz `public/data/2026-12-15/version.json`).
- Kandidáti k případnému rozšíření (data stažena, ale nezařazena do odkazů): `P` vzdělávání (2000: 12 207, 2025: 46 986) a `Q` zdravotní a sociální péče (2000: 11 969, 2025: 53 533), stejné řádky MZDR.

### 4.4 Cena bytů (ČSÚ CEN0402, data ČÚZK)

- Zdroj: ČSÚ, sada CEN0402 „Průměrné kupní ceny nemovitostí - zdroj dat ČÚZK (od 2019)“, <https://data.csu.gov.cz/opendata/sady/CEN0402>, CSV <https://data.csu.gov.cz/opendata/sady/CEN0402/distribuce/csv> (Last-Modified 15. 7. 2026), stažen 19. 12. 2026. Řádky: `Druh nemovitosti = Byty [Kč/m2]`, `Počet obyvatel obce = Celkem`, `Území = Česko`, roční období (ne tříleté).
- Licence: CC BY 4.0.
- Hodnoty (Kč/m², Česko): 2019: 39 306, 2020: 44 082, 2021: 54 461, 2022: 61 742, 2023: 58 641, 2024: 63 521, 2025: 72 410.
- Odkazy:
  - `/?mode=growth&values=2019:39306,2025:72410&target=2025&data=2026-12-15`: nominálně +84,2 %, reálně +28,6 %.
  - `/?mode=growth&series=wage&values=2019:39306,2025:72410&target=2025&data=2026-12-15`: +30,9 % vůči průměrné mzdě (byt zdražil víc než mzdy).
- Příběh: „Metr čtvereční bytu zdražil od roku 2019 o 84 %.“ Pozor: pokles 2022 → 2023 (61 742 → 58 641) je v datech skutečný.
- Zlom: sada ČÚZK začíná 2019. Starší sada CEN0404 „Průměrné ceny nemovitostí - data MF ČR (do roku 2019)“ (<https://data.csu.gov.cz/opendata/sady/CEN0404>) je jiný zdroj a má jen **tříletá období** (2006–2008 … 2017–2019), proto se řady nespojují a před 2019 příklad nenabízet. Nejde o cenu konkrétního bytu, ale o průměr za metr čtvereční (složení prodaných bytů se mění).

### 4.5 Pivo, chléb, máslo (ČSÚ CEN0101D)

- Zdroj: ČSÚ, sada CEN0101D „Průměrné spotřebitelské ceny vybraných druhů zboží“ (do 2025), <https://data.csu.gov.cz/opendata/sady/CEN0101D>, CSV <https://data.csu.gov.cz/opendata/sady/CEN0101D/distribuce/csv> (Last-Modified 13. 1. 2026), stažen 19. 12. 2026. Řádky: `Území = Česko`, měsíční ceny 2009-01 až 2025-12, **roční hodnota = průměr 12 měsíců (odvozeno)**.
- Licence: CC BY 4.0.
- Zlom (doloženo, stránka <https://csu.gov.cz/aktualni-produkt/41391>, zkontrolováno znovu 19. 12. 2026, aktualizováno 17. 7. 2026): „Od ledna 2019 došlo ke změně struktury publikovaných dat.“ Kvůli „postupné implementaci administrativních scanner dat“ (data z pokladen obchodních řetězců) se „nově zveřejňují pouze celorepublikové průměrné ceny za užší výběr reprezentantů“ a „uváděné ceny mají orientační charakter“. Šetření průměrných cen potravin bylo „ke konci roku 2025 zrušeno“. Zlom tedy **nastal už v letech 2019 až 2021, ne až po 2025**: všechny příklady z CEN0101D (2009–2025) leží přes něj.
- Zlom (viditelný v datech CEN0101D, spočítáno 19. 12. 2026): počet druhů zboží v měsíci je 96 do prosince 2020 a 86 od ledna 2021 (zůstává do prosince 2025). „Pivo ležák - značkové“ končí v prosinci 2020 (17,17 Kč). U lahvového piva, které zde používáme, je skok 11,53 Kč (2020-12) → 10,86 Kč (2021-01), tedy −5,8 % za jeden měsíc; u másla 151,91 → 130,76 Kč (−13,9 %), u chleba 27,67 → 28,32 Kč (+2,3 %). Příčinu skoku (změna výběru reprezentantů, zdroje cen) ze stránky neumím potvrdit. Proto titulek „pivo reálně zlevnilo o 17,3 %“ může být zčásti **artefakt zlomu v datech**.
- Doporučení: potraviny z CEN0101D uvádět jen s touto výhradou a nejlépe zvolit příklad z úseku bez zlomu (2009–2018 nebo 2021–2025), např. chléb 2021–2025 (odkaz v seznamu níže). Pivo v seznamu doporučených nepoužít bez výhrady. Od 2026 je to jiná sada CEN0101N (<https://data.csu.gov.cz/opendata/sady/CEN0101N>, jiná struktura, jiné jednotky); řada se po 2025 nespojuje s touto sadou automaticky. Příklady končí 2025.
- Hodnoty, pivo výčepní světlé lahvové 0,5 l (Kč): 2009: 9,18, 2010: 9,87, 2011: 10,02, 2012: 10,12, 2013: 10,55, 2014: 10,65, 2015: 10,69, 2016: 11,23, 2017: 11,36, 2018: 11,76, 2019: 11,59, 2020: 11,62, 2021: 10,83, 2022: 11,32, 2023: 12,48, 2024: 13,02, 2025: 12,86.
- Hodnoty, chléb konzumní kmínový 1 kg (Kč): 2009: 19,54, 2010: 18,36, 2011: 21,55, 2012: 22,89, 2013: 23,06, 2014: 23,00, 2015: 22,46, 2016: 21,79, 2017: 24,15, 2018: 24,21, 2019: 26,23, 2020: 27,41, 2021: 29,15, 2022: 39,47, 2023: 44,49, 2024: 42,92, 2025: 44,39.
- Hodnoty, máslo 1 kg (Kč): 2009: 96,10, 2010: 119,03, 2011: 138,73, 2012: 136,05, 2013: 153,92, 2014: 161,78, 2015: 155,20, 2016: 147,16, 2017: 197,32, 2018: 205,58, 2019: 183,00, 2020: 156,81, 2021: 139,48, 2022: 202,39, 2023: 167,06, 2024: 196,00, 2025: 215,80.
- Odkazy:
  - Pivo: `/?mode=growth&values=2009:9.18,2025:12.86&target=2025&data=2026-12-15`: nominálně +40,1 %, reálně −17,3 %.
  - Chléb: `/?mode=growth&values=2009:19.54,2025:44.39&target=2025&data=2026-12-15`: nominálně +127,2 %, reálně +34,2 %.
  - Chléb bez zlomu (2021–2025, ověřeno parserem): `/?mode=growth&values=2021:29.15,2025:44.39&target=2025&data=2026-12-15`: nominálně +52,28 %, reálně +13,87 %; 29,15 Kč z roku 2021 je v cenách 2025 38,98 Kč.
  - Máslo: `/?mode=growth&values=2009:96.1,2025:215.8&target=2025&data=2026-12-15`: nominálně +124,6 %, reálně +32,6 %.
- Příběh a výhrady (viz též zlom výše): sada je „pivo **lahvové z obchodu**“, ne cena půllitru v hospodě (tu v otevřených datech ČSÚ jsem nenašel). U másla a vajec (`Vejce slepičí čerstvá [10 ks]`) ceny kolísají o desítky procent mezi roky, takže výsledek hodně závisí na zvolených letech: máslo (2017: 197,32, 2021: 139,48) ukazuje obě strany. Doporučuji uvádět konkrétní roky v titulku. Chléb zdražil nejvíc v letech 2022 a 2023 (29,15 → 39,47 → 44,49 Kč), což je v datech vidět; příčinu neuvádět.

### 4.6 Benzin Natural 95 (ČSÚ CEN0101J)

- Zdroj: ČSÚ, sada CEN0101J „Průměrné spotřebitelské ceny pohonných hmot - měsíční“ (2001-01 až 2025-12), <https://data.csu.gov.cz/opendata/sady/CEN0101J>, CSV <https://data.csu.gov.cz/opendata/sady/CEN0101J/distribuce/csv> (Last-Modified 13. 1. 2026), stažen 19. 12. 2026. Řádek `Benzin automobilový bezolovnatý Natural 95 [Kč/l]`, `Území = Česko`; roční hodnota = průměr 12 měsíců (odvozeno). Od 2026 pokračuje sada CEN0101O (<https://data.csu.gov.cz/opendata/sady/CEN0101O>), jejíž shodu definice jsem neověřoval.
- Licence: CC BY 4.0. Metodiku zjišťování jsem z webu ČSÚ nezískal (stránka DataStat se nenačetla), proto definice „průměrná cena v Česku“ vychází jen z názvu sady.
- Hodnoty (Kč/l): 2001: 27,25, 2002: 24,57, 2003: 24,81, 2004: 26,73, 2005: 28,48, 2006: 29,59, 2007: 29,54, 2008: 30,32, 2009: 27,15, 2010: 31,74, 2011: 34,58, 2012: 36,68, 2013: 36,17, 2014: 36,16, 2015: 31,37, 2016: 28,63, 2017: 30,33, 2018: 32,09, 2019: 31,86, 2020: 28,20, 2021: 32,76, 2022: 41,75, 2023: 37,79, 2024: 37,40, 2025: 34,76. Sada obsahuje i Super plus 98, naftu, LPG (od 2024 CNG).
- Odkaz: `/?mode=growth&values=2001:27.25,2025:34.76&target=2025&data=2026-12-15`: nominálně +27,6 %, reálně −37,6 %. Litr z roku 2001 by v cenách 2025 stál 55,72 Kč.
- Příběh: „Benzín je reálně levnější než před čtvrtstoletím, i když to tak necítíme.“ Vrchol 2022 (41,75 Kč) se projeví při zvolení jiného začátku. Tvrzení „reálně levnější“ je vůči CPI celého spotřebního koše (ne vůči jiné veličině) a závisí na zvolených letech: titulek ho musí takto formulovat. Reálná změna závisí na CPI celého spotřebního koše (u benzínu je to jiná věc než jeho vlastní inflace).

### 4.7 Elektřina pro domácnosti (ČSÚ CEN0101K)

- Zdroj: ČSÚ, sada CEN0101K „Ceny elektřiny pro domácnosti“ (pololetní data od 1. pololetí 2021), <https://data.csu.gov.cz/opendata/sady/CEN0101K>, CSV <https://data.csu.gov.cz/opendata/sady/CEN0101K/distribuce/csv> (Last-Modified 14. 5. 2026), stažen 19. 12. 2026. Řádky `Pásmo spotřeby = Celkem`, `Území = Česko`. Ukazatele: `9952CC` ceníková cena a `9952RC` realizovaná cena (Kč/MWh); metadata sady nemají popis, takže **definici „realizovaná cena“ (a jejího vztahu ke státním opatřením) jsem neověřil**. Roční hodnota = **nevážený** průměr dvou půlroků (odvozeno).
- Licence: CC BY 4.0.
- Hodnoty (Kč/MWh), půlroky 1/2: ceníková 2021: 4 879 / 5 152, 2022: 7 536 / 9 599, 2023: 8 329 / 7 851, 2024: 8 251 / 7 889, 2025: 7 709 / 7 634. Realizovaná 2021: 4 497,33 / 4 973,48, 2022: 5 670,45 / 3 815,14, 2023: 7 181,98 / 7 539,65, 2024: 8 279,13 / 8 265,44, 2025: 7 811,80 / 7 770,90.
- Roční průměry: ceníková 2021: 5 015,5, 2022: 8 567,5, 2023: 8 090,0, 2024: 8 070,0, 2025: 7 671,5. Realizovaná 2021: 4 735,4, 2022: 4 742,8, 2023: 7 360,81, 2024: 8 272,28, 2025: 7 791,35.
- Odkazy:
  - Ceníková: `/?mode=growth&values=2021:5015.5,2025:7671.5&target=2025&data=2026-12-15`: nominálně +53,0 %, reálně +14,4 %.
  - Realizovaná: `/?mode=growth&values=2021:4735.4,2025:7791.35&target=2025&data=2026-12-15`: nominálně +64,5 %, reálně +23,0 %.
- Příběh a výhrada: rok 2022 ukazuje, že „cena“ není jedna věc. Ceníková cena vyskočila z 5 015,5 na 8 567,5 Kč/MWh (+70,8 %), ale realizovaná cena (to, co domácnosti skutečně zaplatily) zůstala 4 735,4 → 4 742,8; ve 2. pololetí 2022 je dokonce nižší než před rokem (3 815,14). Vysvětlení (státní kompenzace) jsem z dokumentace sady nepotvrdil, jde o můj výklad a do titulku se nesmí dát bez ověření. Řada je krátká (5 let) a odvozený roční průměr je prostý průměr půlroků.

## 5. Licence a použití

- Stránka podmínek ČSÚ <https://csu.gov.cz/podminky_pro_vyuzivani_a_dalsi_zverejnovani_statistickych_udaju_csu> (zkontrolováno 19. 12. 2026): statistické informace jsou „licencovány v souladu s CC BY 4.0“. Při šíření je nutné uvést licenční podmínky (nejlépe odkazem na web ČSÚ); upravené nebo odvozené údaje musí být označeny jako upravené nebo odvozené a nesmí být prezentovány jako nezměněné oficiální statistiky ČSÚ. ČSÚ neodpovídá za škody.
- Metadata sad (JSON-LD, pole `distribuce[].podmínky_užití`) pro WSZB03, CEN0101D, CEN0101J, CEN0101K a CEN0402 shodně uvádějí odkazy data.gov.cz „neobsahuje autorská díla“, „není autorskoprávně chráněnou databází“, „není chráněna zvláštním právem pořizovatele databáze“, „neobsahuje osobní údaje“. Konfliktní to není, jen to není označeno jako „CC BY 4.0“.
- Důsledek pro stránku s příklady: u každého příkladu zdroj (ČSÚ, kód sady, URL, datum stažení), odkaz na podmínky ČSÚ a označení „odvozeno“ u ročních průměrů z měsíčních a půlročních cen a u 12× důchodu v kap. 4.2.
- MPSV: licence na stránce neuvedena (kap. 4.1). Použitelnost opírám o to, že hodnoty jsou obsahem právního předpisu a že jde o fakta; výslovné potvrzení nemám.

## 6. Nezařazeno (neověřeno nebo nevhodné)

Pozor: řádky o jízdném MHD, poštovném a Eurostatu zde zůstávají jako původní stav z IKA-112. **Kapitola 8 je nahrazuje**: jízdné MHD a poštovné jsou ověřeny z ČSÚ Tab. 03.04 (ne však ceník Prahy ani Česká pošta), Eurostat pro elektřinu je otevřen a zpracován. Nadále neověřeno: nájemné, pivo v hospodě, ERÚ.

| Kandidát                                | Důvod nezařazení                                                                                                                                                                                                                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Jízdné MHD (Praha, DPP/PID)             | Našel jsem jen zpravodajské články a stránky PID (např. <https://pid.cz/neplatvicnezmusis/>, <https://www.ceskenoviny.cz/zpravy/2709847>) s několika údaji (2021: 24 → 30 Kč; od 2026 zdražení z 30 na 39 Kč). Souvislou řadu ani ceník v otevřeném formátu jsem neotevřel. **Neověřeno.** |
| Poštovné (Česká pošta)                  | Jen novinové články s několika údaji (2016: 16 Kč, 2018: 19 Kč, 2023: 27 Kč, později 31 Kč); roky u části údajů z nich nejsou zřejmé a nemám oficiální ceník v historii. **Neověřeno.**                                                                                                    |
| Nájemné                                 | Zvláštní řadu v otevřených datech ČSÚ jsem nehledal do hloubky; nenalezena. **Neověřeno.**                                                                                                                                                                                                 |
| Cena piva v hospodě                     | V otevřených datech ČSÚ jen lahvové pivo z obchodu (kap. 4.5). Starší PDF tabulka ČSÚ 03.04 s výčepním pivem existuje (výsledek vyhledávání), ale nečetl jsem ji a není strojově čitelná. **Neověřeno.**                                                                                   |
| Eurostat (ceny elektřiny/plynu)         | Hodnoty jsou v EUR, kalkulačka počítá v Kč a CPI; měnový kurz by přidal další předpoklad. Nezkoumáno.                                                                                                                                                                                      |
| ERÚ                                     | Zdroj jsem neotevřel. ČSÚ (kap. 4.7) cenu elektřiny publikuje; jaký je vztah k datům ERÚ, jsem neověřoval. **Neověřeno.**                                                                                                                                                                  |
| Důchody před 2010, „Důchody celkem“     | Sada WSZB03 má od 2000 jen „Důchody celkem“ (zahrnuje invalidní a pozůstalostní). Pro srozumitelný příběh je lepší plný starobní důchod od 2010; delší řadu 2001–2023 má SZB04, ale končí 2023.                                                                                            |
| Ceny nemovitostí před 2019              | Jiný zdroj (MF) a tříletá období (CEN0404), nespojitelné (kap. 4.4).                                                                                                                                                                                                                       |
| Potraviny od 2026 (CEN0101N)            | Jiná metodika (scanner data), jiná struktura (kap. 4.5).                                                                                                                                                                                                                                   |
| Příklady typu „vstupné“, „kino“, „taxi“ | V sadě CEN0101D nejsou (jen potraviny a nápoje). Nehledáno jinde. **Neověřeno.**                                                                                                                                                                                                           |

## 7. Formát odkazu a jak jsem ho ověřil

Podle `docs/architecture.md` a `src/url/`: parametry kanonické URL jsou v pořadí `mode`, `series` (jen když není `cpi`), `value` / `values`, `year`, `target`, `express`, `view`, `data`. `values` je `rok:částka` nebo `od-do:částka` oddělené čárkou (desetinná tečka, bez mezer), `mode=growth` vyžaduje **přesně dvě** položky (A, B) a nesloučí je ani neseřadí (`src/url/types.ts`, `src/url/serialise.ts`). `series=wage` je platné pro roky 2000–2025 (`public/data/2026-12-15/wage.json`), `cpi` pro 1993–2033 (rok 2025 je poslední skutečný). Příklady proto používají `target=2025` (nezávisí na prognóze).

Ověření (jednorázový dočasný test, nezahrnut do PR): pro každý odkaz z kap. 4 se přes `loadContext` načetla data z `public/data`, `parseUrl` vrátil prázdný seznam chyb, 0 varování a `toCanonicalQuery(state)` se rovnal zadanému řetězci (včetně `data=2026-12-15`); výsledky `growth()` a `convertMulti()` jsou uvedeny výše. Odkaz `values=2021:4735.4,…` (v kap. 4.7) jsem po zaokrouhlení z 4735,405 na 4735,4 ověřil znovu.

Poznámky k použití v IKA-113:

- Odkazy pevně fixují `data=2026-12-15`. Při vydání nové verze dat vzniknou nové odkazy (`resolveDataParam`, UC-03/A1–A3), čísla zůstanou stejná jen dokud se příklady neaktualizují.
- Vynechání `data` kanonizuje aplikace na aktuální verzi: příklady by se pak mohly změnit, pokud ČSÚ revidoval hodnoty. Proto `data=` ponechat.
- Parametr `express` (násobky mezd, UC-08) je v parseru (`src/url/params.ts`), ale UC-08 je podle `docs/use-cases.md` až F2; příklady ho nepoužívají.
- Nominal vs. real: všechny „reálné“ změny používají roční průměr inflace ČSÚ (`cpi`). U hodnot k jednomu měsíci (minimální mzda: leden; důchod: prosinec) je srovnání zjednodušené.

## 8. Delší historie (IKA-118)

Stav k 19. 12. 2026. Všechny zdroje v této kapitole jsem 19. 12. 2026 skutečně stáhl a otevřel. Co jsem neotevřel, je označeno **neověřeno**.

### 8.1 Jak daleko sahají data o inflaci

- `public/data/2026-12-15/cpi.json` má `first_year` **1993**. Poznámky v souboru: roky 1997–2025 pocházejí z ČSÚ (CEN0101H), roky 1993–1996 „v otevřených datech ČSÚ nejsou a jsou převzaty beze změny z datové verze 2026-12-14“ (`docs/data-update.md`: „Otevřená data začínají rokem 1997“). Původ 1993–1996: tabulka `YEAR_TABLE` ve starém `Calculator.php` (shoda s historií repa: IKA-7, V0; `docs/architecture.md` je dosud vede jako „NEOVĚŘENO“).
- **Nově ověřeno**: ČSÚ, publikace „Česko od roku 1989 v číslech“, Tab. 03.04 „Míra inflace, vývoj spotřebitelských cen vybraných výrobků (1989–2025)“, vydání publikace z 10. 12. 2026 (samotná Tab. 03.04 je na stránce publikace vedena jako „Aktualizováno dne 21. 5. 2026“), soubor <https://csu.gov.cz/docs/107508/c4467313-c4dd-3033-3008-cf003c0e8392/32018126_0304.xlsx?version=1.0> (stránka publikace <https://csu.gov.cz/produkty/cesko-od-roku-1989-v-cislech-aktualizace-10-12-2026>), stažen 19. 12. 2026, licence CC BY 4.0 (kap. 5). Průměrná roční míra inflace: 1989: 1,4, 1990: 9,7, 1991: 56,6, 1992: 11,1, **1993: 20,8, 1994: 10,0, 1995: 9,1, 1996: 8,8**, 1997: 8,5, 1998: 10,7. Porovnal jsem všech 33 let 1993–2025 s `cpi.json`: **žádný rozdíl** nad 0,05 p. b. Hodnoty 1993–1996 v kalkulačce tedy odpovídají oficiální tabulce ČSÚ. Pomocná kontrola: z indexů ČSÚ CEN0101B (2005 = 100, roční průměr) vychází 1997: 76,2/70,2 = +8,55 % a 1998: 84,4/76,2 = +10,76 %, tj. v souladu s 8,5 a 10,7.
- **Důsledek**: žádný příklad nesmí začínat před **1993**. Kalkulačka při `values=1992:…` vrátí chybu `YEAR_OUT_OF_RANGE` (ověřeno, `first: 1993`). Pro růst od roku 1993 se použijí míry let 1994 a dál, takže samotná míra 1993 (20,8 %) výsledek neovlivní.
- Řada mezd (`wage`) začíná rokem **2000**. Odkazy se `series=wage` proto nelze prodloužit před 2000 (ověřeno: `1999` dá `YEAR_OUT_OF_RANGE`, `first: 2000`).
- **Měna**: Měna ČSFR se dělila 1 : 1 (zákon č. 60/1993 Sb. o oddělení měny ze dne 2. 2. 1993; 8. 2. 1993 byl den oddělení, výměna proběhla 8.–12. 2.; <https://www.cnb.cz/export/sites/cnb/cs/legislativa/.galleries/zakony/oddel_meny.pdf>; ČNB, <https://www.historie.cnb.cz/cs/menova_politika/6_menova_politika_na_ceste_ke_standardu_vyspelych_zemi/3_menova_odluka_cr_a_sr>). Hodnoty od 1993 jsou v Kč bez přepočtu. Hodnoty před 1993 jsou v Kčs (1 : 1).
- **Návrh samostatného úkolu (neprovedeno)**: prodloužit řadu `cpi` před 1993 až do 1989 z téže Tab. 03.04 (1989: 1,4, 1990: 9,7, 1991: 56,6, 1992: 11,1). Pozor na skok v roce 1991 (liberalizace cen), jiný koš a Kčs. Dopady, které je nutné zvážit: (a) `scripts/data/plausibility.ts` má pro roční inflaci rozsah −5 až 25 % (komentář uvádí historii od 1993 jako 0,1 až 20,8), hodnota 56,6 z roku 1991 by neprošla (bez `--allow-unusual`); (b) `scripts/legacy-urls.list` má pravidlo pro roky před 1993 (`year=1990` je chyba, řádek „nginx 18“) a okrajové případy 1993; (c) `tests/fixtures/data` předpokládají `first_year` 1993; (d) Tab. 03.04 **není otevřená datová sada** jako CEN0101H (je to xlsx publikace), takže postup v `docs/data-update.md` (importér CSV) by se lišil; (e) kontrola kódu a UI pro roky před 1993. Pro IKA-113 to není nutné, 1993 stačí.

### 8.2 Souhrnná tabulka

Procenta spočítal kód aplikace (`growth()`, cílový rok 2025, řada `cpi`, není-li uvedeno jinak). Hodnoty jsou ze zdrojů v kap. 8.3.

| Příklad                      | Dosud      | Nový začátek              | Zdroj (kap. 8.3)           | Nespojitost                                                                              | Doporučení                            |
| ---------------------------- | ---------- | ------------------------- | -------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------- |
| Minimální mzda               | 2001       | **1993**                  | MPSV / ČSÚ Tab. 13.11      | změny uprostřed roku od 1999; hodnota k 1. 1.                                            | prodloužit                            |
| Důchod (plný starobní, sólo) | 2010       | **1994**                  | ČSÚ Tab. 13.04 (data MPSV) | do 1993 jen část důchodců; prosinec; ČSSZ jen od 2001 (SZB04)                            | prodloužit (od 1994)                  |
| Benzin Natural 95            | 2001       | 2001 (1994 jen neověřeně) | ČSÚ Tab. 03.04             | definice 1994–2000 **neověřena**; prosincová cena                                        | zůstává 2001; 1994 jen s výhradou     |
| Chléb, máslo, pivo lahvové   | 2009       | 1993 (jen s výhradou)     | ČSÚ Tab. 03.04             | prosinec místo ročního průměru; nevysvětlený skok 2008 → 2009; zlom CEN0101D 2019 a 2021 | chléb a máslo jen s výhradou; pivo ne |
| Elektřina                    | 2021       | **2007**                  | Eurostat nrg_pc_204        | jiná definice (zahrnuje podpory od 2021); jiný zdroj než ČSÚ                             | volitelně jako samostatný příklad     |
| Jízdné MHD (silniční)        | nezařazeno | **1993**                  | ČSÚ Tab. 03.04             | změny definice 2001 a 2007; revize 2011                                                  | nově možné, s výhradou                |
| Poštovné za dopis            | nezařazeno | **1993**                  | ČSÚ Tab. 03.04             | hodnoty od 2023 v tabulce chybí (".")                                                    | nově možné, jen 1993–2022             |
| Mzda v odvětví               | 2000       | beze změny                | ČSÚ Tab. 05.03 (1993–2009) | jiná metodika (fyzické osoby, OKEČ, firmy 20+)                                           | **neprodlužovat**                     |
| Byty                         | 2019       | beze změny                | ČSÚ CEN0404 / CEN0402      | jiný zdroj, 3leté průměry, skok 2017–2019 vs. 2019 (příčina neověřena)                   | **neprodlužovat**                     |

### 8.3 Podrobně po příkladech

U všech příkladů z Tab. 03.04 a 13.04 platí společně: zdroj ČSÚ „Česko od roku 1989 v číslech“ (viz 8.1), vydání publikace 10. 12. 2026 (Tab. 03.04 a 13.04 jsou na stránce publikace „Aktualizováno dne 21. 5. 2026“, Tab. 13.11 „10. 12. 2026“), stažen 19. 12. 2026, CC BY 4.0, hodnoty jsou prosincové (ceny i důchody), nikoli roční průměry. Srovnání prosincové ceny s ročním průměrem inflace je zjednodušení (kap. 7). Různá vydání se liší (např. benzin 1994: 19,13 ve vydání 2014 vs. 19,32 v 2026; MHD 2011: 10,39 vs. 10,60), proto vždy jen **nejnovější vydání**.

#### Minimální mzda: začátek 1993

- Zdroj: MPSV, „Přehled o vývoji částek minimální mzdy“, <https://mpsv.gov.cz/prehled-o-vyvoji-castek-minimalni-mzdy> (poslední aktualizace stránky 18. 12. 2026), stažen 19. 12. 2026; shodné hodnoty má ČSÚ Tab. 13.11 (`32018126_1311.xlsx`, „Zdroj: MPSV“, CC BY 4.0). Licence MPSV na stránce neuvedena (kap. 5).
- Hodnoty k 1. 1. (Kč/měsíc): 1993: 2 200, 1994: 2 200, 1995: 2 200, 1996: 2 500, 1997: 2 500, 1998: 2 650, 1999: 3 250 (od 1. 7. 3 600), 2000: 4 000 (od 1. 7. 4 500), 2001: 5 000. Řada sahá do 1991 (únor 1991: 2 000), ale inflace začíná 1993.
- Změna definice: žádná, jen měna (kap. 8.1). Nespojitost: od 1999 se mění dvakrát ročně, k 1. 1. tedy vynecháme polovinu růstu.
- Odkaz: `/?mode=growth&values=1993:2200,2025:20800&target=2025&data=2026-12-15`: nominálně +845,5 %, reálně **+165,5 %**.
- Alternativa od 1996: `/?mode=growth&values=1996:2500,2025:20800&target=2025&data=2026-12-15`: +732,0 %, reálně +205,0 %.
- Srovnání s průměrnou mzdou (`series=wage`) možné jen od 2000.

#### Důchod: začátek 1994

- Zdroj: ČSÚ Tab. 13.04, „Pramen: MPSV“, plný starobní důchod (sólo), průměrná měsíční výše k 31. 12. Hodnoty: 1993: 2 824, 1994: 3 388, 1995: 3 797, 1996: 4 610, 2000: 6 292, 2010: 10 138, 2025: 21 175. Pro roky 2001–2025 shodné s ČSÚ SZB04 a WSZB03 (kap. 4.2), kromě 2019 a 2020, kde se liší o 1 Kč (13 488 vs. 13 487; 14 503 vs. 14 502).
- Nespojitost: poznámka tabulky „V letech 1989 až 1993 důchody pouze ze zabezpečení pracovníků (bez družstevních rolníků a samostatně hospodařících)“. Rok 1993 je tedy v jiném rozsahu než 1994+, proto začátek **1994**.
- Odkaz: `/?mode=growth&values=1994:3388,2025:21175&target=2025&data=2026-12-15`: nominálně +525,0 %, reálně **+93,0 %**.
- Se mzdou (od 2000): `/?mode=growth&series=wage&values=2000:6292,2025:21175&target=2025&data=2026-12-15`: nominálně +236,5 %, **vůči mzdám −8,6 %** (důchod zaostal za mzdou; 2000 je první rok řady `wage`).

#### Benzin Natural 95: 2001 zůstává, 1994 jen s výhradou

- Zdroj: Tab. 03.04, řádek „Benzin automobilový 95 oktanů – natural“ (Kč/l). Hodnoty 2001–2025 jsem ověřil proti ČSÚ CEN0101J (prosinec): **shodné ve všech letech**. 1993: 18,79, 1994: 19,32, 1995: 19,26, 1996: 21,34, 1999: 26,26, 2000: 28,90, 2001: 24,44, 2025: 33,88.
- Nespojitost: poznámka tabulky stále uvádí „do roku 2009 benzin automobilový 91 oktanů – special“, ale hodnoty 2001–2025 se rovnají Natural 95. **Definici pro 1993–2000 jsem nepotvrdil.** Skok 2000 → 2001 (28,90 → 24,44) je v datech skutečný, příčinu (definice, daň) jsem neověřil.
- Odkazy: od 2001 (bez výhrady) `/?mode=growth&values=2001:24.44,2025:33.88&target=2025&data=2026-12-15`: +38,6 %, reálně −32,2 %. Od 1994 (**neověřená definice**) `/?mode=growth&values=1994:19.32,2025:33.88&target=2025&data=2026-12-15`: +75,4 %, reálně −45,8 %.
- Poznámka: v odkazu z kap. 4.6 (roční průměr CEN0101J) jsou jiné hodnoty než zde (prosinec). Neslučovat do jednoho příkladu.

#### Chléb, máslo, pivo lahvové: začátek 1993

- Zdroj: Tab. 03.04. Hodnoty 2009–2025 jsem ověřil proti CEN0101D (prosinec): **shodné ve všech letech**. Pro 2006–2010 existuje také týdenní CEN0101G (do 2018), jehož prosincový průměr se od Tab. 03.04 liší o 0–1 % (např. chléb 2009: 18,79 vs. 18,77), neslouží proto jako jiná řada.
- Prosinec, Kč: chléb (1 kg) 1993: 9,60, 1994: 10,22, 1996: 15,74, 2000: 14,80, 2008: 22,67, 2009: 18,77, 2018: 24,65, 2025: 45,14. Máslo (1 kg) 1993: 78,32, 2000: 91,00, 2009: 111,99, 2018: 204,75, 2025: 186,13. Pivo výčepní světlé lahvové 0,5 l: 1993: 5,80, 2000: 7,61, 2009: 9,10, 2018: 11,85, 2025: 12,68.
- Nespojitost: zlomy CEN0101D z ledna 2019 a ledna 2021 (kap. 4.5) leží v části 2009–2025. Část 1993–2008 má jen prosincovou hodnotu. Mezi 2008 a 2009 je v Tab. 03.04 **nevysvětlený skok** u více položek najednou (chléb 22,67 → 18,77, pečivo pšeničné bílé 52,39 → 33,87, mouka hladká 11,87 → 8,90, mléko polotučné 17,28 → 15,32; máslo naopak 104,79 → 111,99 a pivo 9,13 → 9,10 se nemění tolik), vypadá jako změna zdroje či metodiky. Příčinu jsem **nezjistil**. Každý odkaz, který leží přes 2008/2009, tím trpí. Tabulka uvádí hodnoty i za 2025, ale šetření průměrných cen potravin skončilo koncem 2025 (kap. 4.5).
- Odkazy (cíl 2025): chléb `/?mode=growth&values=1993:9.6,2025:45.14&target=2025&data=2026-12-15`: +370,2 %, reálně **+32,0 %**. Máslo `/?mode=growth&values=1993:78.32,2025:186.13&target=2025&data=2026-12-15`: +137,7 %, reálně −33,3 %. Pivo `/?mode=growth&values=1993:5.8,2025:12.68&target=2025&data=2026-12-15`: +118,6 %, reálně −38,6 %.
- Odkazy 1993 → 2018 (cíl 2018) obcházejí zlom 2019/2021, ale **leží přes nevysvětlený skok 2008 → 2009**, takže je nelze považovat za bezpečné: chléb `/?mode=growth&values=1993:9.6,2018:24.65&target=2018&data=2026-12-15`: +156,8 %, reálně +6,2 %. Pivo `/?mode=growth&values=1993:5.8,2018:11.85&target=2018&data=2026-12-15`: +104,3 %, reálně −15,5 %.
- Varianta bez obou zlomů (2009 → 2018, tedy bez prodloužení; ověřeno parserem i `growth()`): chléb `/?mode=growth&values=2009:18.77,2018:24.65&target=2018&data=2026-12-15`: +31,3 %, reálně +14,2 %. Máslo `/?mode=growth&values=2009:111.99,2018:204.75&target=2018&data=2026-12-15`: +82,8 %, reálně +59,0 %. Pivo `/?mode=growth&values=2009:9.1,2018:11.85&target=2018&data=2026-12-15`: +30,2 %, reálně +13,3 %.
- Pivo: kap. 3 a 4.5 ho bez výhrady nedoporučují (v CEN0101D skok −5,8 % v lednu 2021), proto ani zde nepatří mezi doporučená prodloužení.

#### Elektřina: začátek 2007 (Eurostat)

- Zdroj: Eurostat, tabulka `nrg_pc_204`, ČR, pásmo DC (2 500–4 999 kWh), všechny daně, národní měna (Kč/kWh): <https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nrg_pc_204?format=JSON&lang=EN&geo=CZ&nrg_cons=KWH2500-4999&tax=I_TAX&currency=NAC&unit=KWH> (data aktualizována 19. 10. 2026), stažen 19. 12. 2026. Licence: Eurostat, <https://ec.europa.eu/eurostat/web/main/help/copyright-notice>: opakované použití povoleno s uvedením zdroje (rozhodnutí z 12. 12. 2011); změny označit.
- Pololetní hodnoty (1. / 2. pololetí): 2007–2017 vždy shodné (2007: 3,22, 2010: 3,85, 2013: 4,32, 2014: 3,81, 2017: 3,85; že jde o zduplikovaný roční údaj, jsem **nepotvrdil**), 2018: 4,01 / 4,09, 2020: 4,85 / 4,77, 2021: 4,66 / 4,79, 2022: 6,0269 / 4,2145, 2023: 7,5546 / 7,6648, 2024: 8,4583 / 8,3277, 2025: 7,948 / 7,845.
- Roční hodnota = **nevážený průměr půlroků (odvozeno)**: 2007: 3,22, 2020: 4,81, 2025: 7,8965.
- Nespojitost: popis Eurostatu uvádí, že od 2021 zahrnuje dotace a příspěvky; hodnoty tedy nejsou souvislé přes 2021 (zjevné i v roce 2022: 2. pololetí 4,21 proti 6,03). S ČSÚ CEN0101K se **neshodují** (2021: ČSÚ ceníková 5,02 Kč/kWh vs. Eurostat 4,725), jde o jinou řadu; nespojovat s kap. 4.7.
- Odkazy: `/?mode=growth&values=2007:3.22,2025:7.9&target=2025&data=2026-12-15`: +145,3 %, reálně +35,0 % (s nezaokrouhleným 7,8965: +145,2 %, +34,9 %). Bez zlomu 2021 (cíl 2020): `/?mode=growth&values=2007:3.22,2020:4.81&target=2020&data=2026-12-15`: +49,4 %, reálně +14,1 %.
- Plyn (ČSÚ CEN0101I je od 2021, Eurostat `nrg_pc_202`) jsem neotevřel: **neověřeno**. ERÚ jsem také neotevřel: **neověřeno**.

#### Jízdné MHD a poštovné (nově ověřeno z Tab. 03.04)

- Tím se překonává „neověřeno“ z kap. 6 (ne však pro ceník Prahy ani novinové údaje). Jde o celostátní vážené ceny ČSÚ, ne o ceník konkrétního dopravce.
- MHD: řádek „Jednotlivé jízdné v MHD silniční“ (Kč za jízdenku), 1993: 3,43, 1994: 4,02, 2000: 6,96, 2001: 5,81, 2009: 9,98, 2025: 16,87. Poznámka tabulky: změny definice 1991, 2001 (autobus), 2007 („silniční“); hodnota 2011 byla mezi vydáními revidována. Pokles 2000 → 2001 je změna definice, ne zlevnění. Odkaz neuvádím jako doporučený; zlom 2001 jej zkresluje.
- Poštovné: „Poštovné za dopis v tuzemsku“ (Kč): 1992: 3 (z 1 Kč), 1993: 3, 1995: 3,60, 2000: 5,40, 2009: 10, 2015: 13, 2018: 19, 2020: 26, 2021: 26, 2022: 28; od 2023 je v tabulce „.“ (nedostupné). Odkaz 1993–2022: `/?mode=growth&values=1993:3,2022:28&target=2022&data=2026-12-15`: +833,3 %, reálně **+204,5 %**. Údaj z kap. 6 (2023: 27 Kč, později 31 Kč) s tabulkou nesouhlasí a zůstává **neověřený**.

#### Další položky Tab. 03.04 (volitelné)

Stejné vydání obsahuje i vstupenku do kina (1993: 20,36, 2025: 176,10; `/?mode=growth&values=1993:20.36,2025:176.1&target=2025&data=2026-12-15`: +764,9 %, reálně +142,9 %) a oběd ve školní jídelně (1993: 8,01, 2025: 33,81; reálně +18,5 %). U kadeřníka je zlom definice (do 2010 jen střih, od 2011 s mytím), proto ne. Pro IKA-113 jsou to jen náměty.

#### Mzda v odvětví: neprodlužovat

ČSÚ Tab. 05.03 (<https://csu.gov.cz/docs/107508/fd0fa62b-6dda-8646-e2a4-f7f55adee459/32018122_0503.xlsx?version=1.0>, Last-Modified 9. 4. 2024, CC BY 4.0) má hrubou měsíční mzdu 1993–2009 (celkem: 1993: 5 904, 2000: 13 594, 2009: 24 242) podle OKEČ. Nespojitost vůči MZDR (kap. 4.3): fyzické osoby místo přepočtených počtů (2000: 13 594 vs. 13 219), firmy s 20+/25+ zaměstnanci, OKEČ místo CZ-NACE (např. ubytování a stravování 2000: 10 551 vs. 7 526), revize od 2000. Řada **není navazující**, `wage` tedy zůstává od 2000 (shodně s OQ-16 v `docs/architecture.md`).

#### Byty: neprodlužovat

MF (CEN0404, tříletá období 2006–2008 … 2017–2019, Kč/m² kupní cena, poslední změna 3. 7. 2026) a ČÚZK (CEN0402, od 2019, 15. 7. 2026): 2017–2019: 26 514 (shodné v CEN0404 i WCEN04), ale roční 2019: 39 306. Skok mezi 3letým průměrem a ročním údajem může znamenat rozdílnou metodiku, ale také jen to, že tříletý průměr za rostoucí řadou zaostává; příčinu jsem neověřil. Navazující řadu to v každém případě neumožňuje. Izolovaný příklad 2006–2008 → 2017–2019 (18 561 → 26 514; střední roky 2007 a 2018: `/?mode=growth&values=2007:18561,2018:26514&target=2018&data=2026-12-15`, nominálně +42,8 %, reálně +15,7 %) by byl jen orientační. Cenové mapy MF ani data ČNB o nemovitostech jsem neotevřel: **neověřeno**.

### 8.4 Ověření odkazů

Jednorázový dočasný test (není součástí PR) načetl přes `loadContext` data z `public/data` (verze `2026-12-15`) a pro každý odkaz v kap. 8 provedl `parseUrl`: seznam chyb prázdný, 0 varování, `toCanonicalQuery(state)` shodné se zadaným řetězcem; výsledky jsou z `growth()`. Negativní kontroly: `values=1992:…` a `series=wage` s rokem 1999 vrátily `YEAR_OUT_OF_RANGE`. Příklad s hodnotou 2026 (`values=1993:2200,2026:22400&target=2025`) projde, ale vychází z prognózy, proto se nepoužívá.

### 8.5 Doporučení

1. **Prodloužit**: minimální mzdu na 1993 a důchod na 1994. **Chléb a máslo** na 1993 jen s výslovnou výhradou (prosincové ceny, nevysvětlený skok 2008 → 2009, zlom CEN0101D 2019 a 2021); bez výhrady jen varianta 2009 → 2018. **Pivo** neprodlužovat (v kap. 3 a 4.5 nedoporučeno kvůli zlomu z ledna 2021, −5,8 %). **Benzin** zůstává od 2001 (aktuální začátek); skutečným prodloužením by byl jen začátek 1994, jehož definice je neověřená, proto ho nedoporučuji bez této výhrady. Poštovné 1993–2022 je nový příklad s velkým reálným růstem.
2. **Elektřina od 2007**: volitelně jako samostatný příklad z Eurostatu, výslovně označit jinou definici od 2021.
3. **Neprodlužovat**: byty a mzdy v odvětví.
4. **Samostatný úkol (není součástí IKA-118)**: prodloužit `cpi` na 1989–1992 z Tab. 03.04 a doplnit odkaz na zdroj 1993–1996 do `docs/data-update.md` a `docs/architecture.md` (původ už není „neověřeno“).
5. Pro stránku s příklady (IKA-113) platí kap. 5 o licenci i zde: uvést zdroj (ČSÚ, MPSV, Eurostat), datum stažení a označit odvozené hodnoty (roční průměry půlroků u elektřiny).
