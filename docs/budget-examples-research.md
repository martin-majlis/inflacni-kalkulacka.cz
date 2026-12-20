# Průzkum: příklady z veřejných rozpočtů pro tabulku po letech (IKA-126)

Stav k 19. 12. 2026. Průzkum bez kódu, navazuje na `docs/examples-research.md` (IKA-112, IKA-118). Výsledek posoudí vlastník.

## 1. Shrnutí

- Zkoumáno je **7 skupin** výdajů (obrana, vysoké školy, zdravotnictví, věda, policie, kultura, MŠMT jako celek) z oficiálních zdrojů: MF ČR (Státní závěrečný účet, Sešit G, Tabulka č. 7 a č. 3) a Eurostat (COFOG, `gov_10a_exp`; HDP `nama_10_gdp`). Všechna čísla v kap. 4 jsem 19. 12. 2026 skutečně stáhl a přečetl z těchto souborů, žádné není z paměti ani z médií.
- **Důležité zjištění k formátu odkazu:** `mode=growth` přijímá **právě dvě** hodnoty. Odkaz se třemi a více páry `ROK:ČÁSTKA` aplikace odmítne chybou `VALUES_COUNT` (zkoušeno nad `public/data/2026-12-15`). Tabulku po letech (několik párů) umí jen **`mode=multi`**, který ale neukazuje „změnu“, nýbrž **součet** částek po letech v cenách cílového roku. Proto má každý kandidát v kap. 4 dva druhy odkazů: `growth` (dva krajní roky, titulková změna) a u nejlepších i `multi` (celá tabulka). Příklady na `/priklady/` (`ExampleLink.values` je dvojice) umějí zatím jen `growth`; `multi` odkaz by vyžadoval úpravu kódu (mimo tento průzkum).
- Odkazy jsou **ověřené proti kódu aplikace** (kap. 6): každý prošel skutečným `modelOf` nad `public/data` verze `2026-12-15` bez chyby a varování. Procenta a částky v cenách 2025 spočítal kód aplikace, ne já.
- Tabulky v kap. 4 jsou v mld. Kč, ale **hodnoty v odkazech jsou v celých korunách** (např. `155950000000` je 155,95 mld. Kč; IKA-130), protože kalkulačka všude píše Kč. Výsledky (procenta, přepočet na ceny 2025) se tím nemění, jen se mezisoučty zobrazují v korunách.
- Pořadí podle mediální hodnoty (kap. 3): 1. obrana, 2. vysoké školy, 3. zdravotnictví, 4. věda (AV ČR, GA ČR), 5. policie, 6. kultura, 7. MŠMT jako celek (s výhradou). V kap. 5 jsou **NEDOPORUČENO** položky, které jsem neověřil nebo které by zavádějily.
- **Rok 2025 je z vládního návrhu** Státního závěrečného účtu (30. 4. 2026), ne ze schváleného. Stránka MF ČR (`.../plneni-statniho-rozpoctu/2025/vladni-navrh-statniho-zaverecneho-uctu-ceske-repub-63848`) jej k 19. 12. 2026 stále označuje jako „Vládní návrh“, schválený SZÚ za 2025 tedy není k dispozici. Eurostat COFOG má k 19. 12. 2026 data jen do 2024. U odkazů končících 2025 je to v titulku nutné uvést, u COFOG končí řada v 2024 (cílový rok přepočtu zůstává 2025, aby šlo porovnávat s ostatními příklady; reálná změna nezávisí na cílovém roku).
- **Pozor na výběr krajních let.** Výsledek se mezi koncem 2024 a 2025 u vysokých škol mění z +2,7 % na +18,3 % reálně (kap. 4.2). Titulek musí vždy uvést konkrétní roky.

## 2. Metoda a zdroje

- Státní závěrečný účet (SZÚ): stránka roku `https://www.mfcr.cz/cs/rozpoctova-politika/statni-rozpocet/plneni-statniho-rozpoctu/<ROK>`, odtud „Sešit G – Tabulková část“. Z něj **Tabulka č. 7** (Celkové výdaje státního rozpočtu podle kapitol, tis. Kč; v SZÚ za roky 2010–2022 má tato tabulka číslo 8, od 2023 číslo 7) a **Tabulka č. 3** (Výdaje státního rozpočtu v odvětvovém třídění rozpočtové skladby, řádek `321 Vysokoškolské vzdělávání`). Jednotka v PDF je **tis. Kč**, v tabulkách níže je přepočteno na **mld. Kč** (dělení 1 000 000, zaokrouhleno na 10 mil. Kč, tj. 2 desetinná místa). Použit sloupec **Skutečnost** (ne rozpočet) v části **Výdaje celkem** (běžné + kapitálové). Soubory (stažené 19. 12. 2026, `pdftotext -layout`):
  - 2010: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2010_G-Tabulkova-cast-k-navrhu-statniho-zaverecneho-uctu-CR.pdf>
  - 2011: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2011_G-Tabulkova-cast-k-navrhu-statniho-zaverecneho-uctu-Ceske-republiky.pdf>
  - 2012: <https://www.mfcr.cz/assets/attachments/Vyhodnoceni-Pr-007_2012_SZU2012G-Tabulkova-cast-k-navrhu-statniho-zaverecneho-uctu-Ceske-republiky.pdf>
  - 2013: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2013_Priloha-G.pdf>
  - 2014: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2014_Priloha-G.pdf>
  - 2015: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2015_Priloha-G.pdf>
  - 2016: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2016_Priloha-G.pdf>
  - 2017: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2017_Priloha-G.pdf>
  - 2018: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2018_Priloha-G.pdf>
  - 2019: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2019_Priloha-G_verze-23082021.pdf>
  - 2020: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2020_Priloha-G.pdf>
  - 2021: <https://www.mfcr.cz/assets/attachments/Statni-zaverecny-ucet_2021_Priloha-G.pdf>
  - 2022: <https://www.mfcr.cz/assets/attachments/2023-05-02_G-Tabulkova-cast.pdf>
  - 2023: <https://www.mfcr.cz/assets/attachments/2024-04-29_G-Tabulkova-cast.pdf>
  - 2024: <https://www.mfcr.cz/assets/attachments/2025-04-28_G-Tabulkova-cast.pdf>
  - 2025: <https://www.mfcr.cz/assets/attachments/2026-04-30_G-Tabulkova-cast.pdf>
- Eurostat COFOG: `gov_10a_exp`, sektor `S13` (vládní instituce), `na_item=TE` (celkové výdaje), jednotka `MIO_NAC` (mil. Kč), Česko, data aktualizována Eurostatem 21. 10. 2026. Dotaz: `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_exp?format=JSON&lang=EN&geo=CZ&unit=MIO_NAC&sector=S13&na_item=TE&sinceTimePeriod=2010&cofog99=GF02&cofog99=GF07&cofog99=GF0301&cofog99=GF0802&cofog99=GF0904` (přehled: <https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table>). HDP: `nama_10_gdp`, `B1GQ`, `CP_MNAC`, aktualizováno 18. 12. 2026.
- Výpočet změn: dočasný test (`modelOf` ze `tests/unit/examples-helpers.ts`, **není součástí PR**) pro každý odkaz vrátil `result` aplikace (`nominalPct`, `realPct`, `aInTargetPrices`, `bInTargetPrices`, případně `nominalSum`, `realSum`). Cílový rok vždy 2025, řada inflace `cpi`, není-li uvedena `series=wage`.
- Kontrola souvislosti řady: u vysokých škol (§ 321) jsem ověřil, že sloupec „skutečnost předchozího roku“ v SZÚ roku T se rovná „skutečnosti“ v SZÚ roku T−1 pro všechny dvojice 2010/2011 až 2024/2025 (žádná zpětná revize). U kapitol 307 a 333 jsem takto ověřil jen 2023 (Sešit H za 2024: 100 696 139,90 tis. Kč = Sešit G za 2023). U ostatních kapitol křížová kontrola **neproběhla**.

## 3. Pořadí podle mediální hodnoty

| #   | Příklad                                    | Zdroj                      | Roky      | Titulková změna (cpi)                                                                                                                                                                              | Hlavní výhrada                                                                                 |
| --- | ------------------------------------------ | -------------------------- | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1   | Kapitola 307 Ministerstvo obrany (mld. Kč) | MF ČR, SZÚ, tab. 7         | 2014–2025 | nominálně +279,7 %, reálně +143,9 %; 41,07 mld. Kč z roku 2014 je v cenách 2025 63,93 mld. Kč                                                                                                      | Rok 2014 je minimum řady; skok 2023 → 2024; 2025 jen vládní návrh                              |
| 2   | Vysokoškolské vzdělávání, § 321 (mld. Kč)  | MF ČR, SZÚ, tab. 3         | 2010–2025 | nominálně +97,3 %, reálně +18,3 %; 32,30 mld. Kč z roku 2010 je v cenách 2025 53,88 mld. Kč                                                                                                        | Skok 2017 → 2018 a 2024 → 2025; zahrnuje i výzkum na VŠ a projekty z fondů EU                  |
| 3   | Veřejné výdaje na zdravotnictví (mld. Kč)  | Eurostat COFOG GF07        | 2010–2024 | nominálně +135,0 %, reálně +44,4 %; 309,68 mld. Kč z roku 2010 je v cenách 2025 516,60 mld. Kč                                                                                                     | Sektor vládních institucí (patrně včetně zdravotních pojišťoven, neověřeno), skok 2020 (covid) |
| 4   | Akademie věd ČR a GA ČR (mld. Kč)          | MF ČR, SZÚ, tab. 7         | 2010–2025 | AV: nominálně +56,3 %, reálně −6,3 %; 5,03 mld. Kč z roku 2010 je v cenách 2025 8,39 mld. Kč; GA: nominálně +133,7 %, reálně +40,1 %; 1,99 mld. Kč z roku 2010 je v cenách 2025 3,32 mld. Kč       | Jen kapitoly 361 a 321, ne celý výzkum (kap. 5)                                                |
| 5   | Policie (mld. Kč)                          | Eurostat COFOG GF0301      | 2010–2024 | nominálně +63,8 %, reálně +0,6 %; 40,32 mld. Kč z roku 2010 je v cenách 2025 67,26 mld. Kč                                                                                                         | Sektor vládních institucí; kapitola 314 (MV) není jen policie                                  |
| 6   | Kultura (mld. Kč)                          | MF ČR, SZÚ, tab. 7 / COFOG | 2010–2025 | MK: nominálně +158,8 %, reálně +55,1 %; 7,71 mld. Kč z roku 2010 je v cenách 2025 12,86 mld. Kč; COFOG: nominálně +71,1 %, reálně +5,1 %; 26,57 mld. Kč z roku 2010 je v cenách 2025 44,32 mld. Kč | Dvě definice dávají velmi různé výsledky; MK 2025 jen vládní návrh                             |
| 7   | Kapitola 333 MŠMT jako celek (mld. Kč)     | MF ČR, SZÚ, tab. 7         | 2010–2025 | nominálně +148,2 %, reálně +48,8 %; 124,27 mld. Kč z roku 2010 je v cenách 2025 207,30 mld. Kč                                                                                                     | Většinu tvoří regionální školství, ne vysoké školy; neověřený zlom 2010 → 2011                 |

Pořadí zohledňuje, jak je téma „v titulcích“ (obrana, školství, zdraví), jak jednoznačný je příběh a jak málo je výhrad. Vysoké školy jsou na 2. místě, protože jde o přímo státní výdaj a příběh „nominálně roste, reálně stagnuje“ platí pro většinu zvolených koncových let (kap. 4.2).

## 4. Kandidáti podrobně

### 4.0 Společná tabulka kapitol a vysokých škol (mld. Kč, skutečnost, výdaje celkem)

Zdroj a definice viz kap. 2. Zkratky: MO = kapitola 307 Ministerstvo obrany, VŠ = odvětvové třídění § 321 Vysokoškolské vzdělávání (celý státní rozpočet, ne jen MŠMT), MŠMT = kapitola 333, AV ČR = kapitola 361, GA ČR = kapitola 321 (Grantová agentura), MK = kapitola 334 Ministerstvo kultury, MV = kapitola 314 Ministerstvo vnitra. Rok 2025 pochází z **vládního návrhu** SZÚ.

| Rok  | MO (307) | VŠ (§ 321) | MŠMT (333) | AV ČR (361) | GA ČR (321) | MK (334) | MV (314) |
| ---- | -------- | ---------- | ---------- | ----------- | ----------- | -------- | -------- |
| 2010 | 50,84    | 32,30      | 124,27     | 5,03        | 1,99        | 7,71     | 59,46    |
| 2011 | 45,71    | 34,19      | 138,96     | 4,88        | 2,43        | 7,86     | 53,78    |
| 2012 | 42,94    | 34,28      | 138,18     | 4,67        | 2,96        | 8,50     | 53,51    |
| 2013 | 41,46    | 34,26      | 138,44     | 4,47        | 3,23        | 10,48    | 54,62    |
| 2014 | 41,07    | 32,82      | 140,05     | 4,45        | 3,42        | 10,93    | 55,79    |
| 2015 | 47,34    | 33,72      | 143,67     | 4,69        | 3,64        | 11,52    | 62,89    |
| 2016 | 45,67    | 31,94      | 140,56     | 4,78        | 3,93        | 11,77    | 60,62    |
| 2017 | 52,91    | 33,80      | 157,51     | 5,23        | 4,11        | 12,11    | 66,36    |
| 2018 | 59,80    | 47,49      | 187,42     | 5,62        | 4,05        | 14,06    | 74,35    |
| 2019 | 68,32    | 46,39      | 210,53     | 6,09        | 4,34        | 15,14    | 80,47    |
| 2020 | 74,31    | 45,64      | 227,42     | 6,67        | 4,49        | 15,80    | 93,00    |
| 2021 | 84,94    | 47,71      | 241,65     | 6,95        | 4,53        | 16,60    | 90,88    |
| 2022 | 90,81    | 45,93      | 250,48     | 7,10        | 4,46        | 15,23    | 93,41    |
| 2023 | 100,70   | 47,81      | 270,61     | 6,99        | 4,74        | 16,88    | 103,78   |
| 2024 | 158,96   | 53,97      | 275,37     | 7,68        | 4,66        | 16,23    | 100,48   |
| 2025 | 155,95   | 63,73      | 308,43     | 7,86        | 4,65        | 19,95    | 110,18   |

Eurostat COFOG, sektor vládních institucí (mld. Kč, `MIO_NAC` / 1 000; rok 2025 Eurostat zatím nemá):

| Rok  | Obrana GF02 | Zdravotnictví GF07 | Policie GF0301 | Kulturní služby GF0802 | Terciární vzdělávání GF0904 |
| ---- | ----------- | ------------------ | -------------- | ---------------------- | --------------------------- |
| 2010 | 38,89       | 309,68             | 40,32          | 26,57                  | 32,34                       |
| 2011 | 35,82       | 311,12             | 36,63          | 25,68                  | 33,84                       |
| 2012 | 32,75       | 315,41             | 34,66          | 24,92                  | 35,89                       |
| 2013 | 31,39       | 314,26             | 35,76          | 24,84                  | 35,62                       |
| 2014 | 30,12       | 328,62             | 36,70          | 25,02                  | 37,00                       |
| 2015 | 42,23       | 348,95             | 41,50          | 26,93                  | 36,59                       |
| 2016 | 34,52       | 356,24             | 41,53          | 27,14                  | 32,02                       |
| 2017 | 40,93       | 377,95             | 44,75          | 28,70                  | 32,69                       |
| 2018 | 46,73       | 405,41             | 51,00          | 35,38                  | 43,15                       |
| 2019 | 50,76       | 437,82             | 56,55          | 36,91                  | 43,98                       |
| 2020 | 58,16       | 533,63             | 58,52          | 37,11                  | 42,78                       |
| 2021 | 60,17       | 601,12             | 61,57          | 37,46                  | 44,46                       |
| 2022 | 68,95       | 618,72             | 60,65          | 41,74                  | 49,53                       |
| 2023 | 93,48       | 677,87             | 67,70          | 45,35                  | 50,62                       |
| 2024 | 105,07      | 727,67             | 66,04          | 45,45                  | 59,66                       |

Podíl na HDP (výdaj / HDP v běžných cenách, Eurostat `nama_10_gdp`; spočteno mnou, odvozená hodnota):

| Rok  | MO kapitola / HDP | Obrana COFOG / HDP | Zdravotnictví COFOG / HDP |
| ---- | ----------------- | ------------------ | ------------------------- |
| 2010 | 1,26 %            | 0,96 %             | 7,68 %                    |
| 2011 | 1,12 %            | 0,87 %             | 7,60 %                    |
| 2012 | 1,04 %            | 0,80 %             | 7,66 %                    |
| 2013 | 0,99 %            | 0,75 %             | 7,54 %                    |
| 2014 | 0,94 %            | 0,69 %             | 7,51 %                    |
| 2015 | 1,02 %            | 0,91 %             | 7,50 %                    |
| 2016 | 0,94 %            | 0,71 %             | 7,36 %                    |
| 2017 | 1,02 %            | 0,79 %             | 7,30 %                    |
| 2018 | 1,09 %            | 0,85 %             | 7,40 %                    |
| 2019 | 1,16 %            | 0,86 %             | 7,43 %                    |
| 2020 | 1,27 %            | 1,00 %             | 9,16 %                    |
| 2021 | 1,35 %            | 0,95 %             | 9,53 %                    |
| 2022 | 1,29 %            | 0,98 %             | 8,78 %                    |
| 2023 | 1,31 %            | 1,22 %             | 8,85 %                    |
| 2024 | 1,97 %            | 1,30 %             | 9,02 %                    |
| 2025 | 1,82 %            | –                  | –                         |

### 4.1 Obrana: kapitola 307 Ministerstvo obrany (pořadí 1)

- Zdroj: MF ČR, Státní závěrečný účet, Sešit G, Tabulka č. 7 (č. 8 v SZÚ za 2010–2022), řádek `307 Ministerstvo obrany`, sloupec Výdaje celkem – Skutečnost. Odkazy na soubory v kap. 2. Jednotka: tis. Kč v PDF, v příkladu mld. Kč. Alternativa: Eurostat COFOG GF02 (Defence), tabulka v kap. 4.0.
- Definice a zlomy: jde o **výdaje kapitoly MO** (rozpočet MO včetně jeho kapitálových výdajů, příspěvků na důchody a výsluhy ve vlastním rozpočtu, viz Sešit H za 2024: řádky „Zajištění dávek důchodového pojištění“ a „výsluhových náležitostí“), ne o definici NATO. Porovnání s COFOG: v 2024 kapitola 158,96 mld. Kč vs. COFOG 105,07 mld. Kč, rozdíl je 54 mld. Kč a **nelze ho z těchto zdrojů vysvětlit**, proto se tyto dvě řady nesmějí míchat (u COFOG je navíc i rok 2025 nedostupný). Skok 2023 → 2024 (100,70 → 158,96 mld. Kč, nominálně +54,9 %, reálně +47,5 %; 100,70 mld. Kč z roku 2023 je v cenách 2025 105,69 mld. Kč): běžné výdaje 73,60 → 95,24 mld. Kč, kapitálové 27,10 → 63,72 mld. Kč (Tabulka č. 7 v SZÚ 2023 a 2024). V roce 2023 kapitola vyčerpala jen 92,5 % rozpočtu po změnách (Tabulka č. 7 v SZÚ 2023; kapitálové výdaje 27,10 z plánovaných 35,68 mld. Kč), takže růst 2023 → 2024 může být zčásti dán nízkým čerpáním v 2023. Příčinu kapitálového skoku (nákupy techniky) ze zdroje neuvádím, **neověřeno**. Řada je „skutečnost“, tj. ne rozpočet; Sešit H uvádí u MO i „mimorozpočtové zdroje“ (2024: 8,77 mld. Kč), v součtu Výdaje celkem jsou započteny.
- Rok 2010: použita je **skutečnost** 50 844 962,07 tis. Kč (SZÚ 2010, tab. 8, Výdaje celkem – Skutečnost), tedy 50,84 mld. Kč; schválený rozpočet (48,87 mld. Kč) se nepoužívá.
- Podíl na HDP (tabulka 4.0): kapitola 307 tvořila 1,97 % HDP v 2024 a 1,82 % v 2025, COFOG GF02 1,30 % (2024). Údaj „2 % HDP podle NATO“ jsem **neověřoval** (kap. 5).
- Odkazy:
  - Titulek (2014 jako minimum, **cherry-picking**, doporučuji uvést i variantu 2010): nominálně +279,7 %, reálně +143,9 %; 41,07 mld. Kč z roku 2014 je v cenách 2025 63,93 mld. Kč

    ```text
    /?mode=growth&values=2014:41070000000,2025:155950000000&target=2025&title=V%C3%BDdaje%20kapitoly%20Ministerstvo%20obrany%202014%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20307%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29%20vzrostly%20z%2041,07%20na%20155,95%20mld.%20K%C4%8D.%20Rok%202014%20je%20nejni%C5%BE%C5%A1%C3%AD%20bod%20%C5%99ady.&data=2026-12-15
    ```

  - Od 2010: nominálně +206,7 %, reálně +83,9 %; 50,84 mld. Kč z roku 2010 je v cenách 2025 84,81 mld. Kč

    ```text
    /?mode=growth&values=2010:50840000000,2025:155950000000&target=2025&title=V%C3%BDdaje%20kapitoly%20Ministerstvo%20obrany%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20307%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29%20vzrostly%20z%2050,84%20na%20155,95%20mld.%20K%C4%8D.&data=2026-12-15
    ```

  - Poslední rok, skok 2023 → 2025: nominálně +54,9 %, reálně +47,5 %; 100,70 mld. Kč z roku 2023 je v cenách 2025 105,69 mld. Kč

    ```text
    /?mode=growth&values=2023:100700000000,2025:155950000000&target=2025&title=V%C3%BDdaje%20kapitoly%20Ministerstvo%20obrany%202023%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20307%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29%20vzrostly%20z%20100,70%20na%20155,95%20mld.%20K%C4%8D.&data=2026-12-15
    ```

  - Tabulka po letech 2010–2025 (`multi`, roční součet výdajů): nominální součet 1 161,7 mld. Kč, v cenách 2025 1 512,6 mld. Kč (+30,2 %)

    ```text
    /?mode=multi&values=2010:50840000000,2011:45710000000,2012:42940000000,2013:41460000000,2014:41070000000,2015:47340000000,2016:45670000000,2017:52910000000,2018:59800000000,2019:68320000000,2020:74310000000,2021:84940000000,2022:90810000000,2023:100700000000,2024:158960000000,2025:155950000000&target=2025&title=V%C3%BDdaje%20kapitoly%20Ministerstvo%20obrany%20po%20letech%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20307%20po%20jednotliv%C3%BDch%20letech%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29,%20mld.%20K%C4%8D,%20p%C5%99epo%C4%8Dten%C3%A9%20do%20cen%20roku%202025.&data=2026-12-15
    ```

- Příběh: „Výdaje na obranu se od roku 2014 zvýšily 3,8×, reálně 2,4×; po roce 2024 klesly jen mírně.“ 2024 → 2025 kapitola klesla z 158,96 na 155,95 mld. Kč (kapitálové výdaje 63,72 → 54,13 mld. Kč), takže titulek „stále roste“ by byl nepravdivý.
- Verdikt: **doporučeno** s výhradou k výběru krajních let.

### 4.2 Vysoké školy: státní výdaje na vysokoškolské vzdělávání, § 321 (pořadí 2)

- Zdroj: MF ČR, Státní závěrečný účet, Sešit G, **Tabulka č. 3** (od 2013 Výdaje státního rozpočtu v odvětvovém třídění rozpočtové skladby, v 2012 a dříve „Souhrn výdajů podle funkčního členění“; řádek je spojitý), řádek `321 Vysokoškolské vzdělávání` (do 2015 pod názvem `Zařízení vysokoškolského vzdělávání`, hodnota 2015 je stejná: 33 720 725,96 tis. Kč v SZÚ 2015 i v SZÚ 2016). Jednotka tis. Kč, sloupec Skutečnost. Doplňkově řádky 5332 a 6352 (transfery veřejným vysokým školám) v Tabulce č. 2b od 2021: neinvestiční 2024 50 451 701,71 tis. Kč, investiční 9 137 003,15 tis. Kč (z SZÚ 2024); do příkladu je nepoužívám, protože starší roky mají jiné členění (neověřeno, zda je řada souvislá).
- Definice a zlomy: odvětvové třídění zahrnuje **celý státní rozpočet** (nejen kapitolu MŠMT) a **i výzkum na vysokých školách** (řádek „z toho Výzkum a vývoj na vysokých školách“) a výdaje hrazené z rozpočtu EU. **Skok 2017 → 2018 o 40,5 % (nominálně +88,6 %, reálně +25,4 %; 33,80 mld. Kč z roku 2017 je v cenách 2025 50,82 mld. Kč pro 2017–2025)**: v tomtéž řádku „z toho Výzkum a vývoj na vysokých školách“ vzrostlo 9,96 → 14,99 mld. Kč, tedy asi 5 z 13,7 mld. Kč skoku; zbytek (asi 8,7 mld. Kč) a příčinu jsem v dokumentech **neověřil**. Další skok 2024 → 2025 (53,97 → 63,73 mld. Kč, +18,1 %) je jen ve vládním návrhu SZÚ 2025, příčinu **neověřeno**. Řada je „skutečnost“.
- Odkazy:
  - Titulek 2010–2025: nominálně +97,3 %, reálně +18,3 %; 32,30 mld. Kč z roku 2010 je v cenách 2025 53,88 mld. Kč

    ```text
    /?mode=growth&values=2010:32300000000,2025:63730000000&target=2025&title=St%C3%A1tn%C3%AD%20v%C3%BDdaje%20na%20vysoko%C5%A1kolsk%C3%A9%20vzd%C4%9Bl%C3%A1v%C3%A1n%C3%AD%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20st%C3%A1tn%C3%ADho%20rozpo%C4%8Dtu%20%28%C2%A7%20321,%20vysoko%C5%A1kolsk%C3%A9%20vzd%C4%9Bl%C3%A1v%C3%A1n%C3%AD%29%20vzrostly%20z%2032,30%20na%2063,73%20mld.%20K%C4%8D.&data=2026-12-15
    ```

  - Vůči průměrné mzdě (`series=wage`): nominálně +97,3 %, reálně −3,3 %; 32,30 mld. Kč z roku 2010 je v cenách 2025 65,87 mld. Kč

    ```text
    /?mode=growth&series=wage&values=2010:32300000000,2025:63730000000&target=2025&title=St%C3%A1tn%C3%AD%20v%C3%BDdaje%20na%20vysok%C3%A9%20%C5%A1koly%20v%C5%AF%C4%8Di%20mzd%C3%A1m%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20st%C3%A1tn%C3%ADho%20rozpo%C4%8Dtu%20%28%C2%A7%20321,%20vysoko%C5%A1kolsk%C3%A9%20vzd%C4%9Bl%C3%A1v%C3%A1n%C3%AD%29%20vzrostly%20z%2032,30%20na%2063,73%20mld.%20K%C4%8D.%20Srovn%C3%A1n%C3%AD%20s%20pr%C5%AFm%C4%9Brnou%20mzdou.&data=2026-12-15
    ```

  - Od 2017 (po skoku, protože 2010–2017 byla řada téměř plochá): nominálně +88,6 %, reálně +25,4 %; 33,80 mld. Kč z roku 2017 je v cenách 2025 50,82 mld. Kč

    ```text
    /?mode=growth&values=2017:33800000000,2025:63730000000&target=2025&title=St%C3%A1tn%C3%AD%20v%C3%BDdaje%20na%20vysoko%C5%A1kolsk%C3%A9%20vzd%C4%9Bl%C3%A1v%C3%A1n%C3%AD%202017%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20st%C3%A1tn%C3%ADho%20rozpo%C4%8Dtu%20%28%C2%A7%20321,%20vysoko%C5%A1kolsk%C3%A9%20vzd%C4%9Bl%C3%A1v%C3%A1n%C3%AD%29%20vzrostly%20z%2033,80%20na%2063,73%20mld.%20K%C4%8D.%20Mezi%202017%20a%202018%20je%20skok.&data=2026-12-15
    ```

  - Tabulka po letech 2010–2025 (`multi`): nominální součet 666,0 mld. Kč, v cenách 2025 907,4 mld. Kč (+36,2 %)

    ```text
    /?mode=multi&values=2010:32300000000,2011:34190000000,2012:34280000000,2013:34260000000,2014:32820000000,2015:33720000000,2016:31940000000,2017:33800000000,2018:47490000000,2019:46390000000,2020:45640000000,2021:47710000000,2022:45930000000,2023:47810000000,2024:53970000000,2025:63730000000&target=2025&title=St%C3%A1tn%C3%AD%20v%C3%BDdaje%20na%20vysok%C3%A9%20%C5%A1koly%20po%20letech%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20st%C3%A1tn%C3%ADho%20rozpo%C4%8Dtu%20na%20vysoko%C5%A1kolsk%C3%A9%20vzd%C4%9Bl%C3%A1v%C3%A1n%C3%AD%20%28%C2%A7%20321%29%20po%20letech,%20mld.%20K%C4%8D,%20p%C5%99epo%C4%8Dten%C3%A9%20do%20cen%20roku%202025.&data=2026-12-15
    ```

- Citlivost na koncový rok: 2010–2024 (53,97 mld. Kč) vychází reálně **+2,7 %** a vůči mzdám −12,6 % (spočteno aplikací nad odkazem 2010:32,3 → 2024:53,97); 2010–2025 vychází +18,3 % a vůči mzdám −3,3 %. Příběh „reálně skoro stagnace“ platí do 2024, příběh „reálně +18 %“ je závislý na neschváleném číslu za 2025. Doporučuji uvést oba koncové roky nebo zvolit 2024.
- Verdikt: **doporučeno** s výhradou ke skoku 2018 a ke koncovému roku.
- Alternativa: COFOG GF0904 (Tertiary education, sektor vládních institucí, tab. 4.0): 32,34 → 59,66 mld. Kč (2010–2024), +84,5 % nominálně, reálně +13,4 %, vůči mzdám −3,5 %; sektor vládních institucí (včetně obcí, krajů a veřejných vysokých škol jako jednotek sektoru, podle definice sektoru S13), neověřeno, jak přesně Eurostat veřejné vysoké školy zařazuje.

### 4.3 Zdravotnictví: COFOG GF07 (pořadí 3)

- Zdroj: Eurostat `gov_10a_exp`, `cofog99=GF07` (Health), sektor `S13`, `TE`, `MIO_NAC` (mil. Kč). Řada 2010–2024 (tabulka 4.0). Jednotka v příkladu mld. Kč (mil. Kč / 1 000).
- Definice: **sektor vládních institucí** (stát, obce, kraje, fondy sociálního zabezpečení). Podle definice sektoru S13 je to nejširší ověřená řada veřejných výdajů na zdraví (že do něj patří fondy veřejného zdravotního pojištění, jsem v dokumentaci Eurostatu **neověřoval**). Podíl na HDP: 7,68 % (2010), 9,16 % (2020), 9,02 % (2024) podle HDP z `nama_10_gdp`.
- Zlomy: skok 2019 → 2020 (437,8 → 533,6 mld. Kč, +21,9 %) je v řadě vidět; příčinu (covid) uvádím jen jako domněnku, **neověřeno** z těchto zdrojů. Eurostat hodnoty může revidovat.
- Odkazy:
  - 2010–2024: nominálně +135,0 %, reálně +44,4 %; 309,68 mld. Kč z roku 2010 je v cenách 2025 516,60 mld. Kč

    ```text
    /?mode=growth&values=2010:309680000000,2024:727670000000&target=2025&title=Ve%C5%99ejn%C3%A9%20v%C3%BDdaje%20na%20zdravotnictv%C3%AD%202010%E2%80%932024&desc=V%C3%BDdaje%20sektoru%20vl%C3%A1dn%C3%ADch%20instituc%C3%AD%20na%20zdravotnictv%C3%AD%20%28COFOG%20GF07,%20Eurostat%29%20vzrostly%20z%20309,68%20na%20727,67%20mld.%20K%C4%8D.&data=2026-12-15
    ```

  - Vůči průměrné mzdě: nominálně +135,0 %, reálně +22,9 %; 309,68 mld. Kč z roku 2010 je v cenách 2025 631,58 mld. Kč

    ```text
    /?mode=growth&series=wage&values=2010:309680000000,2024:727670000000&target=2025&title=Ve%C5%99ejn%C3%A9%20v%C3%BDdaje%20na%20zdravotnictv%C3%AD%20v%C5%AF%C4%8Di%20mzd%C3%A1m%202010%E2%80%932024&desc=V%C3%BDdaje%20sektoru%20vl%C3%A1dn%C3%ADch%20instituc%C3%AD%20na%20zdravotnictv%C3%AD%20%28COFOG%20GF07,%20Eurostat%29%20vzrostly%20z%20309,68%20na%20727,67%20mld.%20K%C4%8D.%20Srovn%C3%A1n%C3%AD%20s%20pr%C5%AFm%C4%9Brnou%20mzdou.&data=2026-12-15
    ```

  - Tabulka po letech (`multi`): nominální součet 6 664,5 mld. Kč, v cenách 2025 9 132,6 mld. Kč (+37,0 %)

    ```text
    /?mode=multi&values=2010:309680000000,2011:311120000000,2012:315410000000,2013:314260000000,2014:328620000000,2015:348950000000,2016:356240000000,2017:377950000000,2018:405410000000,2019:437820000000,2020:533630000000,2021:601120000000,2022:618720000000,2023:677870000000,2024:727670000000&target=2025&title=Ve%C5%99ejn%C3%A9%20v%C3%BDdaje%20na%20zdravotnictv%C3%AD%20po%20letech%202010%E2%80%932024&desc=V%C3%BDdaje%20sektoru%20vl%C3%A1dn%C3%ADch%20instituc%C3%AD%20na%20zdravotnictv%C3%AD%20%28COFOG%20GF07,%20Eurostat%29%20po%20letech,%20mld.%20K%C4%8D,%20p%C5%99epo%C4%8Dten%C3%A9%20do%20cen%20roku%202025.&data=2026-12-15
    ```

- Příběh: „Výdaje na zdraví se od 2010 zvýšily 2,4×, reálně o 44 %, i vůči mzdám o 23 %.“
- Verdikt: **doporučeno**; končí 2024 (v titulku uvést).

### 4.4 Věda: Akademie věd ČR a Grantová agentura ČR (pořadí 4)

- Zdroj: MF ČR, SZÚ, Sešit G, Tabulka č. 7, řádky `361 Akademie věd České republiky` a `321 Grantová agentura České republiky` (starší roky pod názvem `AV ČR`, `GA ČR`), Výdaje celkem – Skutečnost, mld. Kč (tabulka 4.0). Roky 2017 a 2018 u AV ČR jsou z řádku `361 AVČR` téhož souboru (5 231 660 a 5 619 720,17 tis. Kč).
- Definice a zlomy: kapitoly jsou samostatné rozpočtové kapitoly, jde o **institucionální a účelové** výdaje, ne o celý výzkum státu (ten je i v MŠMT, TA ČR a dalších kapitolách). U AV ČR je 2010–2014 pokles (5,03 → 4,45 mld. Kč), potom růst; skok 2018 → 2019 (5,62 → 6,09 mld. Kč). Příčiny **neověřeno**.
- Odkazy:
  - AV ČR 2010–2025: nominálně +56,3 %, reálně −6,3 %; 5,03 mld. Kč z roku 2010 je v cenách 2025 8,39 mld. Kč

    ```text
    /?mode=growth&values=2010:5030000000,2025:7860000000&target=2025&title=V%C3%BDdaje%20kapitoly%20Akademie%20v%C4%9Bd%20%C4%8CR%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20361%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29%20vzrostly%20z%205,03%20na%207,86%20mld.%20K%C4%8D.&data=2026-12-15
    ```

  - GA ČR 2010–2025: nominálně +133,7 %, reálně +40,1 %; 1,99 mld. Kč z roku 2010 je v cenách 2025 3,32 mld. Kč

    ```text
    /?mode=growth&values=2010:1990000000,2025:4650000000&target=2025&title=V%C3%BDdaje%20kapitoly%20Grantov%C3%A1%20agentura%20%C4%8CR%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20321%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29%20vzrostly%20z%201,99%20na%204,65%20mld.%20K%C4%8D.&data=2026-12-15
    ```

  - AV ČR, tabulka po letech (`multi`): nominální součet 93,2 mld. Kč, v cenách 2025 127,1 mld. Kč (+36,4 %)

    ```text
    /?mode=multi&values=2010:5030000000,2011:4880000000,2012:4670000000,2013:4470000000,2014:4450000000,2015:4690000000,2016:4780000000,2017:5230000000,2018:5620000000,2019:6090000000,2020:6670000000,2021:6950000000,2022:7100000000,2023:6990000000,2024:7680000000,2025:7860000000&target=2025&title=V%C3%BDdaje%20kapitoly%20Akademie%20v%C4%9Bd%20%C4%8CR%20po%20letech%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20361%20po%20jednotliv%C3%BDch%20letech%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29,%20mld.%20K%C4%8D,%20p%C5%99epo%C4%8Dten%C3%A9%20do%20cen%20roku%202025.&data=2026-12-15
    ```

- Příběh: „Akademie věd dostává reálně o 6 % méně než v 2010, grantová agentura o 40 % víc.“ Pro AV ČR je to skutečně reálný propad (krajní roky), ale v letech 2013–2014 bylo dno řady (4,45–4,47), takže výsledek závisí na začátku.
- Verdikt: **doporučeno** jako dvojice (kontrast), s popisem, že nejde o celý výzkum.

### 4.5 Policie: COFOG GF0301 (pořadí 5)

- Zdroj: Eurostat `gov_10a_exp`, `cofog99=GF0301` (Police services), sektor `S13`. Řada 2010–2024 (tabulka 4.0).
- Definice: policejní služby sektoru vládních institucí (v praxi hlavně Policie ČR, ale i obecní policie; **rozdělení neověřeno**). Širší `GF03` (Public order and safety) je v tabulce Eurostatu: 77,47 → 132,71 mld. Kč (2010–2024).
- Odkaz: nominálně +63,8 %, reálně +0,6 %; 40,32 mld. Kč z roku 2010 je v cenách 2025 67,26 mld. Kč

  ```text
  /?mode=growth&values=2010:40320000000,2024:66040000000&target=2025&title=Ve%C5%99ejn%C3%A9%20v%C3%BDdaje%20na%20policii%202010%E2%80%932024&desc=V%C3%BDdaje%20sektoru%20vl%C3%A1dn%C3%ADch%20instituc%C3%AD%20na%20policejn%C3%AD%20slu%C5%BEby%20%28COFOG%20GF0301,%20Eurostat%29%20vzrostly%20z%2040,32%20na%2066,04%20mld.%20K%C4%8D.&data=2026-12-15
  ```

- Příběh: „Výdaje na policii reálně prakticky stojí (+0,6 %), vůči mzdám klesly o 14 %.“ Vůči mzdám −14,4 % (spočteno aplikací nad stejnými hodnotami s `series=wage`, samostatný odkaz jsem do dokumentu nedával).
- Alternativa z rozpočtu: Tabulka č. 3 řádek `531 Bezpečnost a veřejný pořádek` (2024: 63 493 835,59 tis. Kč, 2023: 65 849 970,07 tis. Kč), ale starší roky mají jiné řádky a **řadu jsem nesestavil**, proto nedoporučeno.
- Verdikt: **doporučeno s výhradou** (nižší mediální hodnota, definice policie neověřena).

### 4.6 Kultura: kapitola 334 a COFOG GF0802 (pořadí 6)

- Zdroj: MF ČR, SZÚ, Tabulka č. 7, řádek `334 Ministerstvo kultury` (mld. Kč, tabulka 4.0), a Eurostat COFOG GF0802 (Cultural services).
- Definice a zlomy: **dvě definice dávají odlišné výsledky**: kapitola MK 2010–2025: nominálně +158,8 %, reálně +55,1 %; 7,71 mld. Kč z roku 2010 je v cenách 2025 12,86 mld. Kč, ale COFOG kulturní služby 2010–2024: nominálně +71,1 %, reálně +5,1 %; 26,57 mld. Kč z roku 2010 je v cenách 2025 44,32 mld. Kč (zahrnují i obce a kraje, nejen stát). Kapitola MK má skok 2012 → 2013 (8,50 → 10,48 mld. Kč), pokles 2021 → 2022 (16,60 → 15,23 mld. Kč) a skok 2025 (16,23 → 19,95 mld. Kč, jen vládní návrh); příčiny **neověřeno**. Kapitola MK 2025 vyčerpala jen 94,2 % rozpočtu po změnách (Tabulka č. 7).
- Odkazy:
  - Kapitola MK 2010–2025: nominálně +158,8 %, reálně +55,1 %; 7,71 mld. Kč z roku 2010 je v cenách 2025 12,86 mld. Kč

    ```text
    /?mode=growth&values=2010:7710000000,2025:19950000000&target=2025&title=V%C3%BDdaje%20kapitoly%20Ministerstvo%20kultury%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20334%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29%20vzrostly%20z%207,71%20na%2019,95%20mld.%20K%C4%8D.&data=2026-12-15
    ```

  - COFOG kultura 2010–2024: nominálně +71,1 %, reálně +5,1 %; 26,57 mld. Kč z roku 2010 je v cenách 2025 44,32 mld. Kč

    ```text
    /?mode=growth&values=2010:26570000000,2024:45450000000&target=2025&title=Ve%C5%99ejn%C3%A9%20v%C3%BDdaje%20na%20kulturn%C3%AD%20slu%C5%BEby%202010%E2%80%932024&desc=V%C3%BDdaje%20sektoru%20vl%C3%A1dn%C3%ADch%20instituc%C3%AD%20na%20kulturn%C3%AD%20slu%C5%BEby%20%28COFOG%20GF0802,%20Eurostat%29%20vzrostly%20z%2026,57%20na%2045,45%20mld.%20K%C4%8D.&data=2026-12-15
    ```

- Verdikt: **doporučeno s výhradou** (dvě definice, vyšší riziko zavádějícího titulku). Pro titulek raději COFOG (stabilnější).

### 4.7 Kapitola 333 MŠMT jako celek (pořadí 7)

- Zdroj: MF ČR, SZÚ, Tabulka č. 7, řádek `333 Ministerstvo školství, mládeže a tělovýchovy`.
- Definice a zlomy: kapitola obsahuje **regionální školství** (v odvětvovém třídění má řádek `329 Ostatní činnost a nespecifikované výdaje` ve vzdělávání 206,8 mld. Kč za 2024; že jde o regionální školství, je moje interpretace názvu, **neověřeno**), vysoké školy, výzkum, sport a prostředky z fondů EU. Skoky 2010 → 2011 (124,27 → 138,96 mld. Kč, +11,8 %) a 2017 → 2018 (157,51 → 187,42 mld. Kč, +19,0 %) jsem v dokumentech **nevysvětlil**; jedna z možností jsou změny struktury kapitoly nebo rozpočtových pravidel, **neověřeno**. Z těchto důvodů se hodí jen jako doplněk, ne jako titulek o „školství“.
- Odkaz 2010–2025: nominálně +148,2 %, reálně +48,8 %; 124,27 mld. Kč z roku 2010 je v cenách 2025 207,30 mld. Kč

  ```text
  /?mode=growth&values=2010:124270000000,2025:308430000000&target=2025&title=V%C3%BDdaje%20kapitoly%20M%C5%A0MT%202010%E2%80%932025&desc=Skute%C4%8Dn%C3%A9%20v%C3%BDdaje%20kapitoly%20333%20%28st%C3%A1tn%C3%AD%20z%C3%A1v%C4%9Bre%C4%8Dn%C3%BD%20%C3%BA%C4%8Det%29%20vzrostly%20z%20124,27%20na%20308,43%20mld.%20K%C4%8D.%20Kapitola%20zahrnuje%20i%20region%C3%A1ln%C3%AD%20%C5%A1kolstv%C3%AD,%20sport%20a%20v%C3%BDzkum.&data=2026-12-15
  ```

- Verdikt: **doporučeno jen s výhradou**; pro příběh o školství dává přednost kap. 4.2.

## 5. NEDOPORUČENO nebo neověřeno

- **Kapitola 335 Ministerstvo zdravotnictví jako „výdaje na zdraví“**: kapitola 12,5 mld. Kč (2024) a 18,2 mld. Kč (2025) je zlomek skutečných výdajů (COFOG 727,7 mld. Kč), hlavní tok jde přes zdravotní pojišťovny. V řadě je skok 2019 → 2020 (9,09 → 32,06 mld. Kč). Titulek by byl zavádějící. **NEDOPORUČENO**, použít COFOG (kap. 4.3).
- **Kapitola 314 Ministerstvo vnitra jako „policie“**: zahrnuje i hasiče, správu a další činnosti (2024: 100,48 mld. Kč, 2025: 110,18 mld. Kč), podíl policie jsem ze zdrojů nerozlišil. **NEDOPORUČENO**, použít COFOG (kap. 4.5).
- **Obrana v % HDP podle NATO**: oficiální čísla NATO jsem nestahoval a nemám je ověřená. **NEDOPORUČENO**; v kap. 4.0 je vlastní podíl kapitoly MO a COFOG, obojí odvozené.
- **Výdaje na VaVaI celkem** (Tabulka č. 9, „Výdaje na podporu VaVaI celkem“): řada obsahuje prostředky z fondů EU (zahraniční zdroje) a poznámky o revizích; hodnoty z 2016 a 2017 (30,7 a 35,1 mld. Kč oproti 42,0 mld. Kč v 2015) jsou výrazně nižší, příčinu jsem **neověřil**, rok 2018 jsem nesestavil (hodnota 42,3 mld. Kč vychází jen ze sloupce předchozího roku v SZÚ 2019). **NEDOPORUČENO**.
- **Technologická agentura ČR (kapitola 377)**: v tabulkách se objevuje od 2011 (0,8 mld. Kč), řada je krátká a prudce rostoucí (2011: 0,8, 2013: 2,6 mld. Kč); důvod jsem neověřoval. **NEDOPORUČENO**.
- **Národní sportovní agentura (kapitola 362)**: první výdaje v tabulkách 2019 (8,07 mil. Kč), 2020 jen 216 mil. Kč, řada je krátká. **NEDOPORUČENO**.
- **Platy učitelů, počty studentů** a další nefinanční údaje: neřešeno (mimo zadání).

## 6. Jak jsem ověřil odkazy

1. Pro každý odkaz jsem sestavil dotaz (`mode`, `series`, `values`, `target=2025`, `data=2026-12-15`, `title`, `desc` s `encodeURIComponent`) a spustil ho dočasným testem v `vitest` přes `modelOf` (stejná cesta jako stránka příkladů, `tests/unit/examples-helpers.ts`) nad `public/data`.
2. U všech 18 odkazů `errors` i `warnings` prázdné. Kanonický zápis aplikace (`toCanonicalQuery`) **se liší od mého dotazu** pořadím parametrů (`data` je poslední) a kódováním mezer (`%20`), proto jsou v tomto dokumentu uvedeny **kanonické** podoby. Čísla v odkazech jsou bez koncových nul (např. `100.7`, ne `100.70`).
3. Další spočtené varianty bez titulků (VŠ 2010–2024, mzdová varianta u policie, COFOG terciární vzdělávání) jsem aplikací spustil stejným testem; jejich čísla jsou v kap. 4.2 a 4.5.
4. Délky `title` ≤ 80 a `desc` ≤ 300 znaků (limity `src/examples/link.ts`) jsem zkontroloval skriptem.
5. Pokus o odkaz s třemi a více hodnotami v `mode=growth` skončil chybou `VALUES_COUNT` (`count: 3, expected: 2`), viz kap. 1.
6. Dočasný test jsem po ověření smazal; PR obsahuje jen tento dokument.

## 7. Doporučení

1. Pro stránku `/priklady/` (dvojice hodnot) vzít **obranu** (4.1), **vysoké školy** (4.2) a **zdravotnictví** (4.3), případně AV ČR a GA ČR jako kontrast (4.4). Vždy uvést konkrétní roky v titulku a u 2025 označit „vládní návrh závěrečného účtu“.
2. Tabulku po letech (`multi`) nabídnout jako druhý odkaz u příkladů 4.1–4.3, popsanou jako „součet výdajů za 2010–2025 v cenách 2025“, ne jako změnu. Pokud má příklad pracovat s `multi`, je potřeba rozšířit typ `ExampleLink` (dnes dvojice hodnot) a stránku příkladů.
3. Před zveřejněním zkontrolovat Sněmovnou schválenou verzi SZÚ 2025 (bude-li se lišit od vládního návrhu) a Eurostat COFOG za 2025 (bude-li dostupný), čísla se mohou změnit.
4. Rozhodnutí o zveřejnění a licenci: data MF ČR jsou veřejné rozpočtové údaje (licenci stránky jsem nehledal), Eurostat uvádí podmínky opakovaného použití na <https://ec.europa.eu/eurostat/web/main/help/copyright-notice>. **Neověřeno**, právní posouzení ať potvrdí vlastník.
