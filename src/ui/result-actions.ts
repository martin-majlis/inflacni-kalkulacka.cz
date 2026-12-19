/**
 * What the page offers with the result on screen: the text of the link's author, the share bar and
 * the picture of the chart.
 */
import { createAuthorNotes } from './author-note';
import { showExportOf } from './chart-export';
import { createSharing as createShareBar } from './share';
import type { ViewModel } from './store';

function createSharing(): (model: ViewModel, scenario: HTMLElement) => void {
  const share = createShareBar();
  const note = createAuthorNotes();
  return (model, scenario) => {
    note(model, scenario);
    share(model, scenario);
    showExportOf(model);
  };
}

export { createSharing };
