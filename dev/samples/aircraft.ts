/** Catalogue of `@kit/aircraft`: every type in rows, every part on a stand. `--export <name>` shows one of them. */
import type { ModelBuilderApi } from '@contracts';
import * as kit from '../../src/kit/aircraft/index.ts';

type Draw = (b: ModelBuilderApi) => void;

export const highWingTrainer: Draw = (b) => kit.highWingTrainer(b);
export const seaplane: Draw = (b) => kit.seaplane(b);
