# Design systém

Stav: IKA-45. Ručně psané CSS bez frameworku, žádné externí fonty ani CDN. Zdroj je `src/styles/`, živý přehled je `styleguide.html` (`npm run build:styleguide`, výstup `dist-styleguide/`, do produkčního `dist/` nejde).

## Podpora prohlížečů

`light-dark()` vyžaduje Baseline 2024 (Chrome 123+, Firefox 120+, Safari 17.5+). Je to vědomé rozhodnutí vzhledem k NF-29 (poslední dvě verze prohlížečů); záložní hodnoty nejsou potřeba.

## Struktura

`src/styles/index.css` řadí vrstvy `reset, tokens, base, components, utilities`. Komponenty jsou v `src/styles/components/*.css`, pojmenování BEM (`blok__prvek--modifikátor`).

## Tokeny (`tokens.css`)

- Světlé a tmavé hodnoty jsou vedle sebe přes `light-dark()`; `color-scheme: light dark` řídí `prefers-color-scheme`. Ruční přepnutí: `data-theme="light|dark"` na libovolném prvku (zatím jen styleguide).
- Barvy: `--color-bg/surface/sunken/border`, `--color-text(-muted)`, jediný akcent `--color-accent`, stavy `--color-ok/warning/error/info`.
- Datové barvy: `--color-nominal` (jantarová) vs `--color-real` (modrá, shodná s akcentem), `--color-forecast`, `--chart-1..6`, `--chart-grid`, `--chart-axis`. Graf (`src/chart/theme.ts`, IKA-17) je čte přes `getComputedStyle(document.documentElement)`. Prognóza se nikdy nerozlišuje jen barvou: přerušovaná čára, štítek `.tag`, kurzíva v tabulce.
- Písmo: systémový stack, fluidní stupnice `--text-xs..display` přes `clamp()`, čísla `tabular-nums`.
- Mezery `--space-1..8` (4 px základ), `--radius-*`, `--shadow-*`, `--z-*`, `--duration-*`, `--ease-out`. `prefers-reduced-motion` zkracuje přechody na ~0.

## Komponenty

`.btn` (`--primary`, `--secondary`, `--text`, `--icon`), `.field`, `.input`, `.select`, `.input-group`, `.segmented` (nativní radia, klávesnice bez JS), `.result` (velké číslo, věta, doplňková věta), `.notice` (`--info/warning/error/ok`, s rolí), `.table` (`--dense`, `--stack` pro mobil, `.is-highlight`, `.is-forecast`), `.chart`, `.tag`, `.swatch`, `.site-header`, `.page`, `.calc` (container query), `.footer`, `.no-js`, `.skip-link`.

## Kontrast (WCAG AA)

Text na povrchu: světlý 16,1:1, tmavý 13,9:1; tlumený text 6,8:1 / 7,5:1; akcent 7,7:1 / 6,9:1; nominální 6,0:1 / 7,5:1; stavové barvy min. 5,9:1; ohraničení polí 3,3:1 / 4,4:1 (min. 3:1). Ověřeno axe a Lighthouse na styleguide.

## Screenshoty

`docs/design/{mobile,desktop}-{light,dark}.png`.
