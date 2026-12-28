import type { LandmarkBuilder } from '@contracts';
import { brickBlock } from './parts/brick-block.ts';

/** Bioengineering and the Institute of Biotechnology, 2021. Origin: middle of the footprint; -Z looks south, the glass end with the door is the west one. */
export default { build: (b) => brickBlock(b, 59, 25.2, 'BİYOMÜHENDİSLİK') } satisfies LandmarkBuilder;
