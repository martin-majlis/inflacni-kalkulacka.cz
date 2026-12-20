/** Why the embed (UC-10) has no result: the messages of the calculator, as notices. */
import { describeError } from '../texts/errors';
import type { ErrorMessage } from '../texts/errors';
import { growthMessages } from '../ui/growth-model';
import { multiMessages } from '../ui/multi-model';
import { modeOf } from '../ui/scenario-memory';
import { seriesNames } from '../ui/series-names';
import type { ViewModel } from '../ui/store';

/** Without a message of its own (a series that does not exist in the version, say). */
const NO_RESULT: ErrorMessage = {
  field: 'mode',
  text: 'Pro toto zadání nejde výsledek spočítat. Otevřete ho v kalkulačce.',
};

/** There is no form, so the messages of the fields are notices like the others. */
function messagesOf(model: ViewModel): readonly ErrorMessage[] {
  const names = seriesNames(model);
  const mode = modeOf(model);
  let messages: readonly ErrorMessage[];
  if (mode === 'growth') {
    const { form, page } = growthMessages(model, names);
    messages = [...form, ...page];
  } else if (mode === 'multi') {
    const { form, page } = multiMessages(model, names, 'range');
    messages = [...form, ...page];
  } else {
    messages = model.parsed.errors.map((error) => describeError(error, names));
  }
  return messages.length === 0 ? [NO_RESULT] : messages;
}

export { messagesOf };
