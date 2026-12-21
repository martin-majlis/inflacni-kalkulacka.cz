# Průzkum: zdroje a licence řad `wage_median`, `min_wage`, `gdp` (IKA-141, OQ-13)

Stav k 21. 12. 2026 (datum stažení všech zdrojů níže). Průzkum bez kódu a bez nových dat: do `public/data` se nic nepřidává, žádná nová datová verze nevzniká. Výsledek je podklad pro rozhodnutí vlastníka v IKA-142 (40b). Každé tvrzení je buď **ověřeno stažením** (soubor skutečně stažen a přečten), nebo výslovně označeno **NEOVĚŘENO**.

## 1. Shrnutí pro rozhodnutí

| Řada          | Zdroj                                                      | Strojově čitelné  | Od roku                     | Licence                                                 | Revize zpětně                                      | Riziko  | Doporučení                                        |
| ------------- | ---------------------------------------------------------- | ----------------- | --------------------------- | ------------------------------------------------------- | -------------------------------------------------- | ------- | ------------------------------------------------- |
| `min_wage`    | MPSV, tabulka na webu + sbírka zákonů (sdělení MPSV)       | ne (HTML tabulka) | 1991 (únor)                 | právní předpis; web MPSV bez licenční doložky           | ne (zákon/sdělení se nemění zpětně)                | nízké   | ano, ručně psané JSON, `express` only             |
| `wage_median` | ČSÚ 110080 (do 2024); 2025 jen text na webu ČSÚ            | CSV do 2024       | 2011                        | CC BY 4.0 dle podmínek ČSÚ; metadata sady „bez ochrany“ | prakticky ne; zdroj ISPV končí rokem 2025          | střední | ano s omezením: poslední rok 2024 nebo 2025 ručně |
| `gdp`         | ČSÚ 050111-26 (stejné hodnoty jako Eurostat `nama_10_gdp`) | CSV               | 1990 (ČSÚ), 1995 (Eurostat) | CC BY 4.0 dle podmínek ČSÚ; Eurostat: reuse se zdrojem  | ano (červen a leden, plus rebase každé 4 až 5 let) | střední | druhá vlna, jen `express`, `revisions: true`      |

Nejdůležitější zjištění (liší se od předběžného výzkumu architekta):

1. **`pmz_cr#opendata` nejsou mediány.** Nová lokace `https://csu.gov.cz/produkty/pmz_cr` (kód 110030-26) nabízí otevřená data **průměrné** mzdy (sady `MZDQ1`, `MZDKQ`, `MZDR`), tedy totéž co stávající řada `wage` (OQ-16). **Medián tam není.** Starý produkt 110080 (medián, kraje) má data jen do roku 2024 a podle ČSÚ se od 2026 neaktualizuje.
2. **Medián 2025 existuje jen jako text** na stránce <https://csu.gov.cz/struktura-mezd-zamestnancu> (44 337 Kč, zveřejněno 22. 5. 2026), ne jako soubor ke stažení. Od referenčního roku 2026 přechází zdroj z ISPV na JMHZ a ČSÚ data za 2026 publikuje „až ve chvíli ověření nového způsobu zpracování“. Řada `wage_median` tedy nemá jistou budoucnost.
3. **ČSÚ má ověřeně shodné hodnoty HDP jako Eurostat** (CZ, B1GQ, běžné ceny, 1995 až 2025, všechny porovnané roky stejné). Eurostat je tedy použitelná záloha.
4. **Minimální mzda se od 2025 valorizuje zákonem** (zákon č. 230/2024 Sb.): MPSV každoročně do 30. září vyhlásí výši na další rok **sdělením** ve Sbírce (pro 2027: č. 171/2026 Sb., 24 900 Kč). Architektův údaj „nařízení vlády v říjnu“ už neplatí; nařízení vlády dnes stanoví jen koeficienty (č. 164/2026 Sb.: 0,446 pro 2027, 0,458 pro 2028). Termín ruční kontroly je tedy **po 30. září**.
5. **Licence ČSÚ: text ověřen**, ale vztahuje se na „statistické informace zveřejněné prostřednictvím internetových stránek csu.gov.cz“ obecně, ne na konkrétní sadu. Metadata sad (DCAT) uvádějí jen „neobsahuje autorská díla / není chráněna“ a CC BY nezmiňují. Praktický závěr: CC BY 4.0 platí, povinnost je uvést zdroj, odkaz na podmínky a označit odvozené údaje.

## 2. Licence ČSÚ (platí pro `wage_median` i `gdp`)

Zdroj: <https://csu.gov.cz/podminky_pro_vyuzivani_a_dalsi_zverejnovani_statistickych_udaju_csu> (staženo 21. 12. 2026, stránka datovaná 13. 8. 2026). Doslovné znění:

> Statistické informace Českého statistického úřadu zveřejněné prostřednictvím internetových stránek <https://csu.gov.cz> jsou licencovány v souladu s CC BY 4.0.

Další podmínky použití dat ČSÚ (doslovně, zkráceně na to podstatné):

- „v případě šíření dat ČSÚ vzniká povinnost uvést podmínky této licence, nejlépe přímým odkazem na tuto webovou stránku“,
- „upravené nebo odvozené údaje musí být označeny jako upravené nebo odvozené a nesmí být prezentovány jako nezměněné oficiální statistiky Českého statistického úřadu“,
- ČSÚ nenese odpovědnost za škody, může dočasně omezit přístup.

Důsledek pro nástroj a citace: řadu uložit jako „Zdroj: ČSÚ, <sada>, staženo <datum>, licence CC BY 4.0, podmínky <URL>“ a u přepočtů (roční průměr, převod mil. Kč na % HDP) uvést „vlastní výpočet na základě údajů ČSÚ“. To odpovídá dnešní citaci řady `wage`.

DCAT metadata konkrétních sad (např. <https://data.csu.gov.cz/opendata/sady/MZDR>) mají `podmínky_užití` jen jako čtyři odkazy na data.gov.cz („neobsahuje autorská díla“, „není autorskoprávně chráněnou databází“, „není chráněna zvláštním právem pořizovatele databáze“, „neobsahuje osobní údaje“). Licence tedy nijak nezužují; CC BY 4.0 vychází z obecných podmínek výše. Katalog NKOD (data.gov.cz) u sady „Hlavní souhrnné ukazatele HDP - roční údaje“ navíc uvádí CC BY 4.0 (z výsledku vyhledávání, **stránka NKOD sama nestažena**).

## 3. `wage_median`: ČSÚ medián mezd

### 3.1 Co je ověřeno stažením

| Položka      | Ověřený obsah                                                                                                                                                                                                                                                                                                         |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Produkt      | „Průměrná hrubá měsíční mzda a medián mezd v krajích“, kód **110080-25**, vydáno 23. 5. 2025, roční, rok 2011 až 2024. Stránka: <https://csu.gov.cz/produkty/prumerna-hruba-mesicni-mzda-a-median-mezd-v-krajich>                                                                                                     |
| Poznámka ČSÚ | „Z důvodu ukončování provozu Veřejné databáze ČSÚ nebude tento produkt od roku 2026 už dále aktualizován. Aktuální data budou nově poskytována na adrese: <https://csu.gov.cz/produkty/pmz_cr#opendata>. Informace o mediánech mezd do roku 2025 najdete na stránce <https://csu.gov.cz/struktura-mezd-zamestnancu>.“ |
| Data (CSV)   | <https://csu.gov.cz/docs/107508/9643ae62-f3a1-75c4-1ebd-23c9cdb5d81a/110080-25data052325.csv?version=1.0> (`text/csv`, 170 421 B, 1 260 datových řádků, `Last-Modified` 22. 5. 2025). URL obsahuje identifikátor souboru, **není stabilní** (mění se s vydáním).                                                      |
| Schéma       | <https://csu.gov.cz/docs/107508/f3dcc902-8fc9-0b87-7aa2-2e560f5830df/110080-25schema052325.json?version=1.0> (CSVW JSON); dokumentace <https://csu.gov.cz/docs/107508/159084c6-c6c7-d955-2ef9-fd89e33d7800/110080-22dds.htm?version=1.0>                                                                              |
| Sloupce      | `idhod`, `hodnota`, `stapro_kod` (vždy 5958), `SPKVANTIL_cis`, `SPKVANTIL_kod` (**`Q5` = medián, prázdné = průměr**), `POHLAVI_cis`, `POHLAVI_kod` (1 muž, 2 žena, prázdné = oba), `rok`, `uzemi_cis`, `uzemi_kod` (ČR: cis 97, kod 19), `STAPRO_TXT`, `uzemi_txt`, `SPKVANTIL_txt`, `POHLAVI_txt`                    |
| Formát       | CSV s uvozovkami, oddělovač čárka, desetinná tečka, UTF-8 (s BOM v schématu)                                                                                                                                                                                                                                          |
| Pokrytí      | 2011 až 2024, ČR + kraje, celkem/muži/ženy. Medián = **Q5 pro ČR, bez pohlaví**                                                                                                                                                                                                                                       |
| Výběr řádků  | `uzemi_cis=97`, `SPKVANTIL_kod=Q5`, `POHLAVI_kod` prázdné                                                                                                                                                                                                                                                             |

Vzorek (medián, ČR, oba pohlaví, Kč): 2011 21 782; 2012 21 997; 2015 23 726; 2019 31 449; 2020 33 195; 2021 35 169; 2022 37 418; 2023 39 518; **2024 41 742**. Průměr stejné sady 2024: 48 936 Kč.

### 3.2 Nová lokace `pmz_cr#opendata` (110030-26)

Stránka <https://csu.gov.cz/produkty/pmz_cr> (kód 110030-26, vydáno 4. 12. 2026) odkazuje na tři sady „Průměrný evidenční počet zaměstnanců a průměrné hrubé měsíční mzdy z čtvrtletního zjišťování“: čtvrtletí (`MZDQ1`), kumulace čtvrtletí (`MZDKQ`) a kumulace 1 až 4Q = rok (`MZDR`), vždy s odkazy `https://data.csu.gov.cz/opendata/sady/<kód>/distribuce/csv` a `.../schema/csv`. **Staženo `MZDR`:** 2 337 771 B, 9 649 řádků, roky 2000 až 2025, ukazatele jen počty zaměstnanců a **průměrná** mzda (`5958P` přepočtené, `5958F` fyzické osoby) včetně indexů. **Žádný medián.** Sada `MZDR` je přesně zdroj řady `wage` (OQ-16), takže pro `wage_median` nepřináší nic nového.

### 3.3 Medián 2025 a dál

- 2025: pouze text na <https://csu.gov.cz/struktura-mezd-zamestnancu> (staženo): „Medián mezd vzrostl mezi roky 2024 a 2025 o 6,2 % na 44 337 Kč.“ a „Medián mezd celkem, datum zveřejnění 22. 05. 2026, 2025: 44 337 Kč“. Tabulka CZ-ISCO na stejné stránce uvádí u „Celkem“ průměr 52 202 Kč a medián 44 337 Kč. Soubor ke stažení jsem nenašel (**strojová cesta pro 2025 NEOVĚŘENA**, jisté je jen, že data nejsou v `110080` ani `MZDR`).
- DataStat katalog (<https://data.csu.gov.cz/opendata/katalog>, 1 079 sad, metadata všech stažena): mediány obsahují jen sady `ZAMG08` „Průměrné hrubé měsíční mzdy a mediány mezd“ a `WGEN02B` „Ženy a muži – průměrná mzda a medián mezd“, obě s pokrytím **2011 až 2024** (jen metadata, data nestažena).
- Zdroj dat: „až do referenčního roku 2025 resortní statistika MPSV ISPV. Od referenčního roku 2026 přechází zpracování strukturální mzdové statistiky na ČSÚ a hlavním zdrojem se stanou data JMHZ … data za 1. pololetí a celý rok 2026 budou publikována až ve chvíli ověření nového způsobu zpracování.“ Metodická nejasnost: nový zdroj může způsobit zlom v řadě.
- Starší medián před 2011: v ČSÚ sadě není. ISPV (<https://www.ispv.cz>) publikuje mediány dále zpět, **NEOVĚŘENO** (nestaženo).

### 3.4 Závěr

Levné a bezpečné: **ano, s omezením.** Licence je v pořádku; zdroj je strojově čitelný jen do 2024 (2025 by byl ruční zápis jedné hodnoty z textu stránky, s citací stránky). Nový rok se nedá automaticky zkontrolovat (`check-upstream`), protože URL souboru se mění a nová lokace medián nenabízí. Rozumný postup: `max_year` = poslední ověřený rok, bez prognózy, rok navíc jen po ruční kontrole.

## 4. `min_wage`: minimální mzda

### 4.1 Zdroj a licence

- Stránka MPSV „Přehled o vývoji částek minimální mzdy“: <https://mpsv.gov.cz/prehled-o-vyvoji-castek-minimalni-mzdy> (staženo 21. 12. 2026, „Poslední aktualizace: 18. prosince 2026“). **Jediná HTML tabulka**, sloupce „Období“ (např. „1999 červenec“), „v Kč za měsíc“, „v Kč za hodinu“; 30 řádků od „1991 únor“ do „2027 leden“. Text stránky: „Stanovení minimální mzdy od 1. ledna 2027 je dvacátou devátou změnou této mzdové veličiny od jejího zavedení.“ Žádný CSV/JSON, žádné API.
- **Licence stránky MPSV: NEOVĚŘENO.** Na stránce ani v její patičce (Prohlášení o přístupnosti, Mapa stránek, Cookies) není licenční doložka; stránka <https://mpsv.gov.cz/open-data> vrací 404. Obecné podmínky užití otevřených dat MPSV (<https://data.mpsv.cz/web/data/podminky-uziti>) uvádějí, že distribuce „neobsahuje autorská díla“ a „není chráněna zvláštním právem pořizovatele databáze“, ale vztahují se na sady portálu data.mpsv.cz, **ne na tuto webovou tabulku**.
- Právní stav: výše minimální mzdy je údaj z právního předpisu (nařízení vlády do 2024, sdělení MPSV od 2025), a právní předpisy a úřední akty nejsou autorským dílem (§ 3 písm. a) zákona č. 121/2000 Sb.). Z toho plyne nízké licenční riziko; tabulku samotnou stejně nekopírujeme, ukládáme jen čísla s odkazem na předpisy a na MPSV jako rozcestník. Doporučená citace: „Zdroj: MPSV, Přehled o vývoji částek minimální mzdy; sbírka zákonů (nařízení vlády č. 567/2006 Sb. a předchozí, sdělení MPSV)“.

### 4.2 Druhý zdroj a kontrola hodnot

Porovnáno všech 29 řádků tabulky MPSV (bez 2027) s **ČSÚ Tab. 13.11** „Vývoj minimální mzdy v ČR od jejího zavedení v roce 1991“ (PDF vydání 2025, `32018125_1311.pdf`, <https://csu.gov.cz/docs/107508/ffd816cb-bb4d-0649-96df-1530a484f5c6/32018125_1311.pdf?version=1.0>): **všechny řádky shodné** (měsíční i hodinová sazba). Pozor: ČSÚ uvádí jako pramen MPSV, takže to není nezávislé; proto jsou navíc ověřeny hodnoty proti **textům předpisů** (zakonyprolidi.cz, staženo):

| Datum účinnosti | Hodnota (Kč/měsíc, Kč/h) | Ověřeno proti                                                                                                                                                   |
| --------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. 1. 2005      | 7 185; 42,50             | nař. vlády č. 699/2004 Sb., „6 700 Kč nahrazuje 7 185 Kč“, „39,60 nahrazuje 42,50“, účinnost 1. 1. 2005 (potvrzuje i 2004: 6 700)                               |
| 1. 1. 2006      | 7 570; 44,70             | nař. vlády č. 513/2005 Sb., „7185 Kč nahrazuje 7570 Kč“, účinnost 1. 1. 2006                                                                                    |
| 1. 7. 2006      | 7 955; 48,10             | nař. vlády č. 513/2005 Sb., čl. I body 3 a 4, účinnost 1. 7. 2006                                                                                               |
| 1. 8. 2013      | 8 500; 50,60             | nař. vlády č. 210/2013 Sb., „číslo 8000 se nahrazuje číslem 8500“, účinnost 1. 8. 2013 (potvrzuje i předchozí 8 000 / 48,10)                                    |
| 1. 1. 2027      | 24 900; 148,30           | sdělení MPSV č. 171/2026 Sb. (PDF <https://www.epravo.cz/_dataPublic/sbirky/2026/Sb_2026_171_PZZ.pdf>), „měsíční minimální mzda 24 900 Kč a hodinová 148,30 Kč“ |

Další ověření: ČSÚ ve studii „Vývoj mezd v letech 1993 až 2003“ (`3111rr01t.pdf`) uvádí „minimální mzda“ jako roční hodnotu 1999: 3 425, 2000: 4 250, 2001: 5 000, což přesně odpovídá **časově váženému průměru** měsíčních sazeb (1999: (3 250 · 6 + 3 600 · 6) / 12 = 3 425; 2000: (4 000 + 4 500) / 2 = 4 250). Doporučená agregace z IKA-142 bod 4 tedy odpovídá postupu ČSÚ. Zároveň ČSÚ v téže studii uvádí 1996 až 1998 shodně s tabulkou (2 500; 2 500; 2 650).

Jedno zjištění pro agregaci: **1991 má sazbu od února**. Leden 1991 v tabulce chybí (údaj o platnosti v lednu 1991 NEOVĚŘEN). Roční řada by pro 1991 měla buď průměr za 11 měsíců (2 000), nebo řadu začít 1992.

### 4.3 Vzorek: časově vážený roční průměr (vlastní výpočet z tabulky MPSV, zaokrouhleno na celé Kč)

Roky se změnou během roku jsou jen pět: 1999 (3 425), 2000 (4 250), 2006 (7 762,5, tedy 7 763 při zaokrouhlení půlky nahoru), 2013 (8 208) a 1991 (jen 11 měsíců). Ostatní roky = sazba platná celý rok: 1992 až 1995 2 200; 1996, 1997 2 500; 1998 2 650; 2001 5 000; 2002 5 700; 2003 6 200; 2004 6 700; 2005 7 185; 2007 až 2012 8 000; 2014 8 500; 2015 9 200; 2016 9 900; 2017 11 000; 2018 12 200; 2019 13 350; 2020 14 600; 2021 15 200; 2022 16 200; 2023 17 300; 2024 18 900; 2025 20 800; 2026 22 400; 2027 24 900 (už vyhlášeno).

### 4.4 Závěr

Levné a bezpečné: **ano.** Hodnoty ověřeny dvěma zdroji a pěti daty proti předpisům; bez revizí zpětně. Nevýhoda: žádná strojová sada, vstup je ruční JSON (jako prognóza ČNB). Kontrola nového roku: ručně **po 30. září** (sdělení MPSV ve Sbírce; MPSV stránku obvykle aktualizuje až později, 2027 bylo na stránce 18. 12. 2026). Hodnota pro rok, který ještě nezačal (2027), je již závazně vyhlášena, ale roční průměr 2027 by byl „plánovaný“; rozhodnutí, zda ji publikovat, patří vlastníkovi.

## 5. `gdp`: hrubý domácí produkt

### 5.1 ČSÚ: Základní ukazatele národních účtů (050111)

| Položka     | Ověřený obsah                                                                                                                                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Produkt     | „Základní ukazatele národních účtů“, kód **050111-26**, roční, rok 1990 až 2025, datum vydání „30. 06. 2026, 05. 01. 2027“. Stránka <https://csu.gov.cz/produkty/zakladni-ukazatele-narodnich-uctu>. Dokumentace 050111-24 (aktualizováno 28. 6. 2024) <https://csu.gov.cz/docs/107508/63fd8019-43f6-c97b-4bb6-808f2d7b3e3c/050111-24dds.htm?version=1.0>           |
| Data (CSV)  | <https://csu.gov.cz/docs/107508/d26355d1-9ddc-c7bf-11e6-fcacc9104052/050111-26data063026.csv?version=1.0> (`text/csv`, 533 822 B, 3 008 řádků, `Last-Modified` 29. 6. 2026). **URL není stabilní** (změní se s vydáním 5. 1. 2027), schéma <https://csu.gov.cz/docs/107508/38f560ee-3e0b-6182-15e8-f7b856b2547b/050111-26schema063026.json?version=1.0>             |
| Sloupce     | `idhod`, `hodnota`, `stapro_kod` (**9988 = HDP**), `esa_kod` (`B.1*g`), `sektor_cis/kod`, `oceneni_cis/kod` (prázdné = běžné ceny, `L` = ceny předchozího roku, `P` = stálé ceny 2020), `casz_cis/kod` (prázdné = absolutní údaj, `B`/`Z` = index), `rok`, `rok_baz`, `uzemi_cis/kod`, `stapro_txt`, `mj_txt`, `sektor_txt`, `oceneni_txt`, `casz_txt`, `uzemi_txt` |
| Výběr řádků | `stapro_kod=9988`, `oceneni_kod` prázdné, `casz_kod` prázdné: 36 hodnot, **1990 až 2025**, jednotka „mil.Kč“                                                                                                                                                                                                                                                        |
| Aktualizace | dokumentace: „obvykle v polovině roku s tím, že v lednu dalšího roku je zveřejňovaná opravená verze, navazující na notifikace vládních účtů“; „Bazické období 2020 … K přepočtu dat na nové bazické období dochází zhruba jednou za 4 – 5 let.“                                                                                                                     |
| Licence     | viz kap. 2 (CC BY 4.0 dle podmínek ČSÚ)                                                                                                                                                                                                                                                                                                                             |

Vzorek HDP, běžné ceny, mil. Kč: 1990 675 424; 1995 1 607 591; 2000 2 399 700; 2010 4 032 952; 2015 4 651 813; 2020 5 828 318; 2023 7 659 655; 2024 8 069 326; **2025 8 573 124**.

**Stabilnější alternativa ČSÚ:** DataStat sada `NUC06R` „Hlavní souhrnné ukazatele HDP - roční údaje“ s **pevnou URL** <https://data.csu.gov.cz/opendata/sady/NUC06R/distribuce/csv> (staženo: 664 648 B, 4 812 řádků, roky 1990 až 2025, `Content-Type: text/csv;charset=utf-8;header=present`). Sloupce `Ukazatel`, `IndicatorType`, `Odvětví`, `NACEHDP`, `ČR, Reg. soudržnosti, Kraje`, `Uz012`, `Roky`, `CasR`, `Hodnota`; řádek „Hrubý domácí produkt (mil. Kč, běžné ceny)“ (`9988S03`), `Uz012=CZ`, `NACEHDP=0`. Hodnoty **shodné** s 050111-26 (2024: 8 069 326; 2025: 8 573 124). Pevná URL se hodí pro automatickou kontrolu změny (ETag/Last-Modified, **NEOVĚŘENO**, hlavičky jsem nezkoumal). Podmínky užití v DCAT: stejné čtyři odkazy jako u `MZDR` (kap. 2). Metadata sady: <https://data.csu.gov.cz/opendata/sady/NUC06R>, pokrytí 1990 až 2025, periodicita roční.

### 5.2 Eurostat `nama_10_gdp` (záloha)

- Dataset „Gross domestic product (GDP) and main components (output, expenditure and income) - annual data“, kód `nama_10_gdp`, DOI 10.2908/NAMA_10_GDP. Staženo přes API: `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nama_10_gdp?format=JSON&lang=EN&geo=CZ&na_item=B1GQ&unit=CP_MNAC` (`application/json`, JSON-stat 2.0, 4 627 B).
- Metadata odpovědi: aktualizováno **18. 12. 2026**, hodnoty 1995 až 2025 (časová osa sahá k 1975, ale pro CZ jsou hodnoty od 1995).
- Vzorek (CP_MNAC, mil. CZK): 1995 1 607 591; 2000 2 399 700; 2010 4 032 952; 2020 5 828 318; 2023 7 659 655; 2024 8 069 326; 2025 8 573 124. **Všechny porovnané roky shodné s ČSÚ** (1995, 2000, 2010, 2020, 2023, 2024, 2025).
- Licence: <https://ec.europa.eu/eurostat/web/main/help/copyright-notice>, bod 2: „Reuse of statistical data, metadata, publications, and other dissemination tools published on this website for commercial or non-commercial purposes is authorised provided the source is acknowledged. The reuse policy of the European Commission is implemented by the Decision of 12 December 2011.“ Při úpravách: „When reuse involves … modifications to the data or text, this must be stated clearly to the end user … A disclaimer regarding the non-responsibility of Eurostat shall be included.“ Citace datasetu: „Source: [DOI], [access date]“. Eurostat tedy **není formálně CC BY 4.0 pro data**, ale volné opakované použití se zdrojem (CC BY 4.0 platí jen pro editorial content webu). Praktický rozdíl je malý, ale doslovné „CC BY 4.0“ pro Eurostat data uvádět nelze.
- Revize: metadata ESMS <https://ec.europa.eu/eurostat/cache/metadata/en/nama_10_gdp_esms.htm> (staženo), „Data revision - policy“: harmonizovaná evropská revizní politika (HERP), roční účty se zpřesňují „up to three years or more“ podle zdrojových dat; nové roky obvykle při prvním vydání čtvrtletních účtů 4. čtvrtletí kolem 8. března.

### 5.3 Revize a bazický rok

- Revize jsou **ověřeny dokumentací**, ne vlastním porovnáním dvou vydání (starší vydání 050111 jsem nestáhl): ČSÚ každý rok v červnu publikuje, v lednu opravuje podle notifikace vládních účtů; navíc přepočet bazického roku (dnes 2020) 1x za 4 až 5 let. Absolutní běžné ceny se při rebase mění méně než stálé ceny, ale mohou se měnit i zpětně o mnoho let (metodické revize).
- Důsledek: každá revize = nová datová verze (OQ-12), `revisions: true`. Aktuální vydání 050111-26 bude **5. 1. 2027 nahrazeno opravenou verzí**, tedy hodnoty uvedené výše (např. 2025: 8 573 124) se mohou změnit.
- HDP se hodí jen jako `express` (podíl částky na HDP, %), ne pro přepočet (viz IKA-142 otázka 2); u podílu se chyby z revizí částečně vykrátí mezi čitatelem a jmenovatelem jen v případě, že se oba berou ze stejné verze.

### 5.4 Závěr

Levné a bezpečné: **částečně.** Zdroj i licence jsou v pořádku a strojově čitelné s pevnou URL (`NUC06R`), ale revize (leden, červen, rebase) znamenají nejméně dvě nové verze ročně, pokud se řada drží aktuální. Doporučení z kap. 1: druhá vlna.

## 6. Co zůstává NEOVĚŘENO

- Licenční doložka na webu MPSV pro tabulku minimální mzdy (kap. 4.1) a platnost tvrzení o 1. lednu 1991.
- Strojově čitelný zdroj mediánu pro 2025 a pro roky před 2011 (ISPV).
- Obsah sad `ZAMG08` a `WGEN02B` (jen metadata).
- Znění katalogizačního záznamu NKOD pro HDP (jen z výsledku vyhledávání).
- Skutečné chování hlaviček (ETag, Last-Modified) pro pevné URL `data.csu.gov.cz/opendata/sady/*` při automatické kontrole.
- Rozsah dřívějších revizí HDP (nebylo porovnáno dvou vydání).
