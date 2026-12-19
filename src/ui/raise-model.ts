/** "Was the raise enough?" (IKA-97) of the result on screen, derived from the view model. No DOM. */
import type { GrowthResult } from '../calc/growth';
import { raise } from '../calc/raise';
import type { RaiseResult } from '../calc/raise';
import { buildSeries } from '../calc/series';
import type { SeriesFile } from '../data/types';
import { raiseTexts } from '../texts/raise';
import type { RaiseTexts } from '../texts/raise';
import { seriesFile } from './single-model';
import type { ViewModel } from './store';

const isGrowth = (result: ViewModel['result']): result is GrowthResult =>
  result !== undefined && 'realPct' in result;

/** The comparison of a raise with prices and with the average wage. */
interface RaiseView {
  readonly raised: RaiseResult;
  readonly texts: RaiseTexts;
  /** The wage series of the same data version; undefined when it is not used. */
  readonly wage: SeriesFile | undefined;
}

/** Only for consumer prices; the wage is compared where its series covers both years. */
function raiseView(model: ViewModel): RaiseView | null {
  const { result } = model;
  const file = seriesFile(model);
  if (file?.id !== 'cpi' || model.parsed.state?.mode !== 'growth' || !isGrowth(result)) {
    return null;
  }
  const wageFile = model.series.find((item) => item.id === 'wage');
  const raised = raise(result, buildSeries(file), wageFile && buildSeries(wageFile));
  if (raised === null) {
    return null;
  }
  const estimate = result.percentForecastYears.length > 0;
  const wage = raised.wage === null ? undefined : wageFile;
  const texts = raiseTexts(result, raised, { estimate, wageName: wageFile?.name ?? '' });
  return { raised, texts, wage };
}

export { raiseView };
export type { RaiseView };
