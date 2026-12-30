/** All free-standing plants in one table: what the vegetation of the map draws from. */
import type { ModelBuilderApi, TreeKind } from '@contracts';
import { avenuePlane, judas, linden, olive, plane, shrub, streetTree, type PlantOptions } from './broadleaf.ts';
import { cedar, cypress, oldPine, palm, pine, stonePine } from './conifers.ts';
import { tulipBed } from './garden.ts';

export type PlantId = Exclude<TreeKind, 'generic'> | 'street-tree' | 'shrub' | 'tulips';

export interface PlantDef {
  id: PlantId;
  draw(b: ModelBuilderApi, o: PlantOptions): void;
  /** Metres to the tip and to the edge of the crown, one pair per variant. */
  sizes: ReadonlyArray<readonly [height: number, radius: number]>;
  /** Trunk that stops a car, metres at natural size; 0 = walk through. */
  trunk: number;
  /** 0..1, how much the crown gives way to the wind. */
  sway: number;
}

export const PLANTS: readonly PlantDef[] = [
  { id: 'street-tree', draw: streetTree, sizes: [[10, 3.5], [13, 3.7], [9, 4.1], [5.2, 1.55]], trunk: 0.18, sway: 1 },
  { id: 'plane', draw: plane, sizes: [[25, 10.2], [18, 6.2], [20, 8.2]], trunk: 0.6, sway: 0.7 },
  { id: 'cypress', draw: cypress, sizes: [[15, 1.35], [11, 0.95], [18, 1.75]], trunk: 0.25, sway: 0.8 },
  { id: 'pine', draw: pine, sizes: [[15, 3.9], [12, 3.4], [19, 4.6]], trunk: 0.25, sway: 0.7 },
  { id: 'stone-pine', draw: stonePine, sizes: [[14, 5.6], [11, 4.6], [17, 6.6]], trunk: 0.27, sway: 0.6 },
  { id: 'judas', draw: judas, sizes: [[6.6, 3.4], [5.2, 2.8], [8, 3.7]], trunk: 0.2, sway: 1 },
  { id: 'linden', draw: linden, sizes: [[14.5, 4.4], [11.5, 3.7], [17, 5.2]], trunk: 0.28, sway: 0.8 },
  { id: 'palm', draw: palm, sizes: [[9, 3.4], [12, 2.3], [6, 3.2]], trunk: 0.35, sway: 1 },
  { id: 'olive', draw: olive, sizes: [[5.4, 2.6], [4.4, 2.1], [6.6, 3.2]], trunk: 0.28, sway: 0.7 },
  { id: 'avenue-plane', draw: avenuePlane, sizes: [[19, 4.8], [16.5, 4.3]], trunk: 0.6, sway: 0.6 },
  { id: 'cedar', draw: cedar, sizes: [[16, 5.2], [11, 3.9]], trunk: 0.3, sway: 0.5 },
  { id: 'old-pine', draw: oldPine, sizes: [[17, 4.7], [15.5, 5], [19, 4.4]], trunk: 0.32, sway: 0.5 },
  { id: 'shrub', draw: shrub, sizes: [[1.7, 1.05], [2.3, 1.3], [0.85, 1.15]], trunk: 0, sway: 1 },
  { id: 'tulips', draw: (b) => tulipBed(b), sizes: [[0.5, 2.1]], trunk: 0, sway: 0.3 },
];

export interface PlantShape { plant: number; variant: number; height: number; radius: number }

/** Every shape of every plant in one list; the position is the number the map data and the shaders use. */
export const SHAPES: readonly PlantShape[] = PLANTS.flatMap((p, plant) => p.sizes.map(([height, radius], variant) => ({ plant, variant, height, radius })));

const FIRST = new Map(PLANTS.map((p, i) => [p.id, SHAPES.findIndex((s) => s.plant === i)]));
/** First entry of a plant in `SHAPES`; its variants follow. */
export const firstShape = (id: PlantId): number => FIRST.get(id)!;
export const variants = (id: PlantId): number => PLANTS.find((p) => p.id === id)!.sizes.length;
