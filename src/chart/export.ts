/**
 * The picture of a chart for an article (UC-09): white background, the result, the chart, its
 * legend, the source with the version of the data and the address of the page. Sizes are in layout
 * px; the canvas has `SCALE` pixels for each of them, so the text stays sharp when the picture is
 * shown at half of its size.
 */
import { hatch } from './common';
import { readTheme } from './theme';
import { wrapText, wrapUrl } from './wrap';
import type { Measure } from './wrap';
import type { ChartTheme } from './theme';

/** Pixels per layout px: the picture of 800 px is 2400 px wide, sharp at 1200 px on a 2x screen. */
const SCALE = 3;
const WIDTH = 800;
const PADDING = 32;
const CHART_WIDTH = WIDTH - 2 * PADDING;
const CHART_HEIGHT = 380;
const GAP = 20;
const LEGEND_GAP = 24;
const LEGEND_ROW = 22;
/** Width reserved for the swatch of a legend item, with the space after it. */
const SWATCH_ROOM = 30;
const SWATCH = 14;
const LINE = 24;
const WHITE = '#ffffff';

/** The size of the chart in the picture, for `renderer.snapshot`. */
const CHART_SIZE = { width: CHART_WIDTH, height: CHART_HEIGHT, scale: SCALE } as const;

/** An item of the legend; `kinds` are the classes of its swatch on the page. */
interface LegendItem {
  readonly text: string;
  readonly kinds: readonly string[];
}

/** What the picture says besides the chart. */
interface ExportContent {
  readonly headline: string;
  readonly sentence: string;
  readonly legend: readonly LegendItem[];
  /** One paragraph each: the source, the data version. */
  readonly source: readonly string[];
  readonly url: string;
}

type Context = CanvasRenderingContext2D;

interface Style {
  /** Breaks a paragraph into lines; the default is by words. */
  readonly wrap?: typeof wrapText;
  readonly font: string;
  readonly lineHeight: number;
  readonly color: string;
}

/** Text with its lines found by the measure of its font. */
interface Block extends Style {
  readonly lines: readonly string[];
}

function blockOf(ctx: Context, style: Style, paragraphs: readonly string[]): Block {
  ctx.font = style.font;
  const measure: Measure = (text) => ctx.measureText(text).width;
  return {
    ...style,
    lines: paragraphs.flatMap((paragraph) =>
      (style.wrap ?? wrapText)(paragraph, CHART_WIDTH, measure),
    ),
  };
}

const heightOf = ({ lines, lineHeight }: Block): number => lines.length * lineHeight;

/** Draws the block from `y`; returns where the next one starts. */
function drawBlock(ctx: Context, block: Block, y: number): number {
  ctx.font = block.font;
  ctx.fillStyle = block.color;
  ctx.textBaseline = 'top';
  block.lines.forEach((line, index) => {
    ctx.fillText(line, PADDING, y + index * block.lineHeight);
  });
  return y + heightOf(block);
}

/** The colour of a swatch from its classes, as the page has it. */
function swatchColor(kinds: readonly string[], theme: ChartTheme): string {
  const by: readonly (readonly [string, string])[] = [
    ['swatch--compare', theme.compare],
    ['swatch--nominal', theme.nominal],
    ['swatch--forecast', theme.forecast],
    ['swatch--hatched', theme.forecast],
    ['swatch--target', theme.text],
  ];
  return by.find(([kind]) => kinds.includes(kind))?.[1] ?? theme.line;
}

/** A swatch the way the page draws it: a line, a dashed line, a bar, a hatched bar or a rule. */
function drawSwatch(
  ctx: Context,
  { item, x, y }: { readonly item: LegendItem; readonly x: number; readonly y: number },
  theme: ChartTheme,
): void {
  const color = swatchColor(item.kinds, theme);
  ctx.save();
  ctx.translate(x, y);
  if (item.kinds.includes('swatch--hatched')) {
    ctx.fillStyle = hatch(color, WHITE);
    ctx.fillRect(0, 0, SWATCH, SWATCH);
    ctx.strokeStyle = color;
    ctx.strokeRect(0.5, 0.5, SWATCH - 1, SWATCH - 1);
  } else if (item.kinds.includes('swatch--bar')) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, SWATCH, SWATCH);
  } else if (item.kinds.includes('swatch--target')) {
    ctx.fillStyle = color;
    ctx.fillRect(SWATCH / 2 - 1, -1, 2, SWATCH + 2);
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.setLineDash(item.kinds.includes('swatch--forecast') ? [6, 4] : []);
    ctx.beginPath();
    ctx.moveTo(0, SWATCH / 2);
    ctx.lineTo(LINE, SWATCH / 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Places the items of the legend in rows; `x` and `y` are the corners of the swatches. */
function placeLegend(ctx: Context, items: readonly LegendItem[], family: string) {
  ctx.font = `15px ${family}`;
  let x = PADDING;
  let row = 0;
  const placed = items.map((item) => {
    const width = SWATCH_ROOM + ctx.measureText(item.text).width;
    if (x > PADDING && x + width > PADDING + CHART_WIDTH) {
      x = PADDING;
      row += 1;
    }
    const at = { item, x, row };
    x += width + LEGEND_GAP;
    return at;
  });
  return { placed, height: items.length === 0 ? 0 : (row + 1) * LEGEND_ROW };
}

type Legend = ReturnType<typeof placeLegend>;

/** What goes into the picture, with the sizes found; nothing is drawn yet. */
interface Layout {
  readonly headline: Block;
  readonly sentence: Block;
  readonly legend: Legend;
  readonly source: Block;
  readonly url: Block;
  readonly height: number;
}

function layoutOf(ctx: Context, content: ExportContent, theme: ChartTheme): Layout {
  const { font } = theme;
  const headline = blockOf(ctx, { font: `700 44px ${font}`, lineHeight: 52, color: theme.text }, [
    content.headline,
  ]);
  const sentence = blockOf(ctx, { font: `18px ${font}`, lineHeight: 26, color: theme.text }, [
    content.sentence,
  ]);
  const small = { font: `14px ${font}`, lineHeight: 20 };
  const source = blockOf(ctx, { ...small, color: theme.axis }, content.source);
  const url = blockOf(ctx, { ...small, color: theme.text, wrap: wrapUrl }, [content.url]);
  const legend = placeLegend(ctx, content.legend, font);
  const height =
    PADDING +
    heightOf(headline) +
    8 +
    heightOf(sentence) +
    GAP +
    CHART_HEIGHT +
    12 +
    legend.height +
    2 * GAP +
    heightOf(source) +
    6 +
    heightOf(url) +
    PADDING;
  return { headline, sentence, legend, source, url, height };
}

function drawLegend(
  ctx: Context,
  {
    legend: { placed },
    top,
    theme,
  }: { readonly legend: Legend; readonly top: number; readonly theme: ChartTheme },
): void {
  ctx.textBaseline = 'top';
  ctx.font = `15px ${theme.font}`;
  for (const { item, x, row } of placed) {
    const y = top + row * LEGEND_ROW;
    drawSwatch(ctx, { item, x, y: y + 2 }, theme);
    ctx.fillStyle = theme.text;
    ctx.fillText(item.text, x + SWATCH_ROOM, y);
  }
}

function paint(
  ctx: Context,
  layout: Layout,
  { chart, theme }: { readonly chart: HTMLCanvasElement; readonly theme: ChartTheme },
): void {
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = WHITE;
  ctx.fillRect(0, 0, WIDTH, layout.height);
  let y = drawBlock(ctx, layout.headline, PADDING);
  y = drawBlock(ctx, layout.sentence, y + 8) + GAP;
  ctx.drawImage(chart, PADDING, y, CHART_WIDTH, CHART_HEIGHT);
  y += CHART_HEIGHT + 12;
  drawLegend(ctx, { legend: layout.legend, top: y, theme });
  y += layout.legend.height + GAP;
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PADDING, y - GAP / 2);
  ctx.lineTo(WIDTH - PADDING, y - GAP / 2);
  ctx.stroke();
  y = drawBlock(ctx, layout.source, y) + 6;
  drawBlock(ctx, layout.url, y);
}

/**
 * The picture: `chart` is a snapshot of the chart made with `CHART_SIZE`. The canvas is
 * `WIDTH * SCALE` px wide; undefined where there is no canvas to draw on.
 */
function composeImage(
  content: ExportContent,
  chart: HTMLCanvasElement,
): HTMLCanvasElement | undefined {
  const theme = readTheme(document.documentElement, 'light');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (ctx === null) {
    return undefined;
  }
  const layout = layoutOf(ctx, content, theme);
  // Resizing resets the context: the layout was measured, the drawing starts afresh.
  canvas.width = WIDTH * SCALE;
  canvas.height = Math.ceil(layout.height * SCALE);
  paint(ctx, layout, { chart, theme });
  return canvas;
}

export { CHART_SIZE, composeImage };
export type { ExportContent, LegendItem };
