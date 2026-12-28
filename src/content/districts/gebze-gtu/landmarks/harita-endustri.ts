import type { LandmarkBuilder } from '@contracts';
import { brickBlock } from './parts/brick-block.ts';

/** Geomatics and Industrial Engineering, 2021. Origin: middle of the footprint; -Z looks east, the glass end with the door is the south one. */
export default { build: (b) => brickBlock(b, 58.2, 25.2, 'HARİTA VE ENDÜSTRİ MÜHENDİSLİĞİ') } satisfies LandmarkBuilder;
