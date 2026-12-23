import type { ModelBuilderApi } from '@contracts';
import { SHAPES } from '../shapes/index.ts';

const row = (kinds: readonly string[], step: number) => (b: ModelBuilderApi): void => kinds.forEach((k, i) => b.at({ x: (i - (kinds.length - 1) / 2) * -step, y: k === 'lamp-ceiling' ? 1.2 : k === 'lamp-wall' ? 0.9 : 0 }, (c) => SHAPES[k]!(c, k)));

/** `npm run -s shot -- model src/modules/gameplay/interiors/dev/sheet.ts --export kitchen --views front-right` */
export const kitchen = row(['sink', 'cooker', 'fridge', 'bin'], 1);
export const bath = row(['shower', 'basin', 'toilet'], 1.1);
export const living = row(['wardrobe', 'television', 'door', 'balcony-door'], 1.8);
export const small = row(['radio', 'cat', 'lamp-table', 'lamp-ceiling', 'lamp-wall'], 0.6);
