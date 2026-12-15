/** What the page offers with the result on screen: the share bar and the picture of the chart. */
import { showExportOf } from './chart-export';
import { createSharing as createShareBar } from './share';
import type { ViewModel } from './store';

function createSharing(): (model: ViewModel, scenario: HTMLElement) => void {
  const share = createShareBar();
  return (model, scenario) => {
    share(model, scenario);
    showExportOf(model);
  };
}

export { createSharing };
