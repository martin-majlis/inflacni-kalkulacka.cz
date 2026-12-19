/** The text of the link's author in the picture (UC-13): framed, labelled, wrapped. */
import { AUTHOR_LABEL } from '../texts/author';
import { CHART_WIDTH, GAP, PADDING, blockOf, drawBlock, heightOf } from './blocks';
import type { Block, Context } from './blocks';
import type { ChartTheme } from './theme';

/** The framed text of the link's author: its label, title and description. */
interface Note {
  readonly blocks: readonly Block[];
  readonly height: number;
}

const NOTE_PADDING = 12;

function noteOf(ctx: Context, author: AuthorText | undefined, theme: ChartTheme): Note {
  if (author === undefined || (author.title === undefined && author.desc === undefined)) {
    return { blocks: [], height: 0 };
  }
  const { font } = theme;
  const inset = NOTE_PADDING;
  const blocks = [
    blockOf(ctx, { inset, font: `700 12px ${font}`, lineHeight: 18, color: theme.axis }, [
      AUTHOR_LABEL.toUpperCase(),
    ]),
    blockOf(
      ctx,
      { inset, font: `700 20px ${font}`, lineHeight: 26, color: theme.text },
      author.title === undefined ? [] : [author.title],
    ),
    blockOf(
      ctx,
      { inset, font: `italic 15px ${font}`, lineHeight: 21, color: theme.text },
      author.desc === undefined ? [] : [author.desc],
    ),
  ];
  return { blocks, height: blocks.reduce((sum, block) => sum + heightOf(block), 2 * NOTE_PADDING) };
}

/** Draws the frame and the text in it; returns where the next block starts. */
function drawNote(
  ctx: Context,
  note: Note,
  { y, theme }: { y: number; theme: ChartTheme },
): number {
  if (note.height === 0) {
    return y;
  }
  ctx.save();
  ctx.strokeStyle = theme.axis;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(PADDING + 0.5, y + 0.5, CHART_WIDTH - 1, note.height - 1);
  ctx.restore();
  let top = y + NOTE_PADDING;
  for (const block of note.blocks) {
    top = drawBlock(ctx, block, top);
  }
  return y + note.height + GAP;
}

/** Title and description of the link. */
interface AuthorText {
  readonly title?: string | undefined;
  readonly desc?: string | undefined;
}

export { drawNote, noteOf };
export type { AuthorText, Note };
