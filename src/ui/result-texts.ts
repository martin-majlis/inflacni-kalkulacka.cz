/** The headline and the sentence of the result on screen, whichever scenario it is. */
import { growthView } from './growth-model';
import { multiView } from './multi-model';
import { singleView } from './single-model';
import type { ViewModel } from './store';

interface Words {
  readonly headline: string;
  readonly sentence: string;
}

function resultTexts(model: ViewModel): Words | undefined {
  const mode = model.parsed.state?.mode;
  if (mode === 'single') {
    return singleView(model)?.texts;
  }
  return mode === 'multi' ? multiView(model)?.texts : growthView(model)?.texts;
}

export { resultTexts };
