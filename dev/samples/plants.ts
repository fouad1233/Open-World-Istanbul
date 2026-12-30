import type { ModelBuilderApi } from '@contracts';
import * as kit from '@kit/plants/index.ts';

/** Every shape of some plants side by side, tallest behind. */
function row(b: ModelBuilderApi, ids: readonly kit.PlantId[]): void {
  const list = kit.SHAPES.filter((s) => ids.includes(kit.PLANTS[s.plant]!.id));
  let x = list.reduce((a, s) => a + s.radius * 2 + 0.8, 0) / 2;
  for (const s of list) {
    x -= s.radius + 0.4;
    b.at(x, 0, 0, () => kit.PLANTS[s.plant]!.draw(b, { variant: s.variant }));
    x -= s.radius + 0.4;
  }
}
export const planes = (b: ModelBuilderApi): void => row(b, ['plane']);
export const campus = (b: ModelBuilderApi): void => row(b, ['avenue-plane', 'cedar', 'old-pine']);
export const streets = (b: ModelBuilderApi): void => row(b, ['street-tree', 'linden']);
export const small = (b: ModelBuilderApi): void => row(b, ['judas', 'olive', 'shrub']);
export const conifers = (b: ModelBuilderApi): void => row(b, ['cypress', 'stone-pine', 'pine']);
export const palms = (b: ModelBuilderApi): void => row(b, ['palm']);
export function garden(b: ModelBuilderApi): void {
  b.at(4.6, 0, 1, () => kit.wisteria(b));
  b.at(0.6, 0, -1.6, () => kit.tulipBed(b));
  b.at(-0.2, 0, 1.6, () => {
    b.mat('brick').box(4.6, 3.6, 0.3, { z: 0.15 });
    kit.ivy(b, { w: 4.4, h: 4 });
  });
  (['geranium', 'laurel', 'olive', 'basil', 'oil-tin'] as const).forEach((k, i) => b.at(-3.2 - i * 0.75, 0, -0.6, () => kit.potPlant(b, k)));
}
