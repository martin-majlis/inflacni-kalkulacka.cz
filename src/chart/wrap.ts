/** Breaking of the text of a picture into lines of a given width. */
/** Width of a text on the canvas. */
type Measure = (text: string) => number;

/** Cuts the word where it has to be: an address has no spaces. */
function cutWord(word: string, width: number, measure: Measure): readonly string[] {
  const lines: string[] = [];
  let line = '';
  for (const char of word) {
    if (line !== '' && measure(line + char) > width) {
      lines.push(line);
      line = '';
    }
    line += char;
  }
  return [...lines, line];
}

/** Lines of at most `width`; a word wider than that is cut. A no-break space joins words (`48 971 Kč`). */
function wrapText(text: string, width: number, measure: Measure): readonly string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/[^\S\u00A0]+/u).filter((part) => part !== '')) {
    const joined = line === '' ? word : `${line} ${word}`;
    if (measure(joined) <= width) {
      line = joined;
    } else {
      if (line !== '') {
        lines.push(line);
      }
      const parts = cutWord(word, width, measure);
      lines.push(...parts.slice(0, -1));
      line = parts.at(-1) ?? '';
    }
  }
  return line === '' ? lines : [...lines, line];
}

/** The address in lines that break after an `&` or a `?`, the way it can be read; cut where it has to be. */
function wrapUrl(url: string, width: number, measure: Measure): readonly string[] {
  const lines: string[] = [];
  let line = '';
  for (const part of url.split(/(?<=[&?])/u)) {
    if (measure(line + part) <= width) {
      line += part;
    } else {
      lines.push(...(line === '' ? [] : [line]));
      const pieces = cutWord(part, width, measure);
      lines.push(...pieces.slice(0, -1));
      line = pieces.at(-1) ?? '';
    }
  }
  return line === '' ? lines : [...lines, line];
}

export { wrapText, wrapUrl };
export type { Measure };
