/** Types of the memory of the scenario switch (see scenario-memory). */
import type { RentPair } from './scenario-rent';
import type { ParamPatch, ViewModel } from './store';

type Mode = 'single' | 'multi' | 'growth' | 'rent';

/** A list of the multi scenario that the single one cannot stand for. */
interface Kept {
  readonly values?: string;
  /** `values` are the lines of an old link, which has no `mode`. */
  readonly legacy?: boolean;
}

/** Parameters of the "real change" scenario, as in the URL. */
interface Pair {
  readonly values: string;
  readonly target: string | undefined;
}

/** What concerns the "real change" scenario. */
interface GrowthMemory {
  /** Its two values once the user has changed them. */
  readonly growth?: Pair | undefined;
  /** What was made up when it was entered; unchanged, there is nothing to remember. */
  readonly growthSent?: string | undefined;
  /** The scenario it was entered from. */
  readonly origin?: ViewModel | undefined;
}

/** Inputs of the scenarios that were left, so that switching there and back loses nothing. */
interface Memory extends Kept, GrowthMemory {
  /** The texts of the form, valid or not. */
  readonly single?: { readonly value: string; readonly year: string };
  /** `values` written when the single scenario was left; unchanged, `single` is still true. */
  readonly sent?: string;
  /** The rent scenario (IKA-98) as the user left it. */
  readonly rent?: RentPair | undefined;
}

interface Switched {
  readonly patch: ParamPatch;
  readonly memory: Memory;
}

/** Inputs of one amount. */
interface Amount {
  readonly value: string;
  readonly year: string;
  readonly target: string;
}

export type { Amount, GrowthMemory, Kept, Memory, Mode, Pair, Switched };
