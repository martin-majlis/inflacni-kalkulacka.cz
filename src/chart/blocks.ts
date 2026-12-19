/** Text of a picture in blocks: their lines found by the measure of the font, and their drawing. */
import { wrapText } from './wrap';
import type { Measure } from './wrap';

const PADDING = 32;
/** Space between the parts of the picture. */
const GAP = 20;
const CHART_WIDTH = 800 - 2 * PADDING;

type Context = CanvasRenderingContext2D;

interface Style {
  /** Space left and right of the text; the lines are that much narrower. */
  readonly inset?: number;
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
      (style.wrap ?? wrapText)(paragraph, CHART_WIDTH - 2 * (style.inset ?? 0), measure),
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
    ctx.fillText(line, PADDING + (block.inset ?? 0), y + index * block.lineHeight);
  });
  return y + heightOf(block);
}

export { CHART_WIDTH, GAP, PADDING, blockOf, drawBlock, heightOf };
export type { Block, Context, Style };
