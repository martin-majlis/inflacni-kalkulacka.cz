/** The embed code of the result on screen (UC-10), derived from the view model. No DOM here. */
import { embedSnippet } from '../embed/snippet';
import { resultTexts } from './result-texts';
import { shareQuery } from './share';
import type { ViewModel } from './store';

/** Undefined without a result on screen. `href` is the address of the page. */
function embedCodeOf(model: ViewModel, href: string): string | undefined {
  const query = shareQuery(model, href);
  const texts = resultTexts(model);
  return query === undefined || texts === undefined
    ? undefined
    : embedSnippet({ href, query, headline: texts.headline });
}

export { embedCodeOf };
