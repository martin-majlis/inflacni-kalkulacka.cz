/** The citation (UC-05) of the result on screen, derived from the view model. No DOM here. */
import { buildCitation } from '../texts/citation';
import type { AuthorText, Citation, CitationSubject } from '../texts/citation';
import { formatDate } from './footer';
import { seriesFile } from './single-model';
import type { ViewModel } from './store';

function subjectOf({ parsed: { state }, result }: ViewModel): CitationSubject | undefined {
  if (state === undefined || result === undefined) {
    return undefined;
  }
  if (state.mode === 'single' && 'k' in result) {
    const request = { amount: state.value, from: state.year, to: state.target };
    return { mode: 'single', request, result };
  }
  if (state.mode === 'multi' && 'rows' in result) {
    return result.rows.length === 0 ? undefined : { mode: 'multi', target: state.target, result };
  }
  if (state.mode === 'growth' && 'realPct' in result) {
    return { mode: 'growth', target: state.target, result };
  }
  return undefined;
}

/** Title and description of the link of the result on screen; undefined when it has none. */
function authorOf({ parsed: { state }, result }: ViewModel): AuthorText | undefined {
  if (state === undefined || result === undefined) {
    return undefined;
  }
  const { title, desc } = state;
  return title === undefined && desc === undefined ? undefined : { title, desc };
}

/** `url` is the address of the result, the same one "copy link" hands over. */
function citationOf(model: ViewModel, url: string): Citation | undefined {
  const subject = subjectOf(model);
  const series = seriesFile(model);
  if (subject === undefined || series === undefined) {
    return undefined;
  }
  return buildCitation(subject, {
    series,
    url,
    published: formatDate(model.version.published),
    author: authorOf(model) ?? {},
  });
}

export { authorOf, citationOf };
