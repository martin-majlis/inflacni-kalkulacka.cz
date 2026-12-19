/** The headline and the sentence of the result on screen, whichever scenario it is. */
import type { ForecastNote } from '../texts/sentences';
import { raiseView } from './raise-model';
import { growthView } from './growth-model';
import { multiView } from './multi-model';
import { singleView } from './single-model';
import type { ViewModel } from './store';

interface Words {
  readonly headline: string;
  readonly sentence: string;
  /** Null when no forecast or assumption year influences the result. */
  readonly forecastNote: ForecastNote | null;
  /** What the result is about, where the headline alone does not say it (the period). */
  readonly label: string | null;
  /** Source of a second series the sentence relies on (the wage of IKA-97); null without one. */
  readonly extraSource: string | null;
}

function resultTexts(model: ViewModel): Words | undefined {
  const mode = model.parsed.state?.mode;
  if (mode === 'growth') {
    const view = growthView(model);
    const raised = raiseView(model);
    const { wage } = raised ?? {};
    return (
      view && {
        ...view.texts,
        sentence: raised ? `${view.texts.sentence} ${raised.texts.summary}` : view.texts.sentence,
        label: view.label,
        extraSource: wage ? `${wage.name}: ${wage.source.institution}` : null,
      }
    );
  }
  const view = mode === 'single' ? singleView(model) : multiView(model);
  return view && { ...view.texts, label: null, extraSource: null };
}

export { resultTexts };
