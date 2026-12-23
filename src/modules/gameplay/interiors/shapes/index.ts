import type { ModelBuilderApi } from '@contracts';
import { basin, shower, toilet } from './bath.ts';
import { bin, cooker, fridge, sink } from './kitchen.ts';
import { ceilingLamp, floorLamp, switchPlate, tableLamp, wallLamp } from './lamps.ts';
import { balconyDoor, cat, door, radio, television, wardrobe } from './living.ts';

export interface FixtureName {
  kind: string;
  /** `cooker`, `lamp-floor.salon.2`: unique in the room, prefix of its node names. */
  id: string;
  /** Lamps and switches of one group belong together. */
  group: string;
}

/** `fixture.<kind>[.<group>[.<number>]]`; null for every other anchor. */
export function parseFixture(name: string): FixtureName | null {
  const [head, kind, group = ''] = name.split('.');
  return head === 'fixture' && kind ? { kind, id: name.slice(8), group } : null;
}

type Draw = (b: ModelBuilderApi, id: string, cabinet?: string) => void;
const nothing: Draw = () => {};

/**
 * What stands at an anchor. Frame: back against the wall at z = 0, front to -Z, on y = 0. Kinds that draw nothing give a
 * function to something the room has drawn itself.
 */
export const SHAPES: Readonly<Record<string, Draw>> = {
  door, cooker, fridge, sink, bin, shower, basin, toilet, wardrobe, television, radio, cat, 'balcony-door': balconyDoor,
  'lamp-ceiling': ceilingLamp, 'lamp-floor': floorLamp, 'lamp-table': tableLamp, 'lamp-wall': wallLamp, switch: switchPlate,
  /** Workbench of a garage. */
  garage: nothing,
  /** Light only: fire in a stove, a strip under a shelf. */
  'lamp-bare': nothing, 'lamp-tube': nothing, daylight: nothing, table: nothing, bed: nothing, seat: nothing, lean: nothing, tub: nothing, mirror: nothing,
};

export function drawFixture(b: ModelBuilderApi, f: FixtureName, cabinet?: string): void {
  const draw = SHAPES[f.kind];
  if (!draw) throw new Error(`Unknown fixture "${f.kind}"; known: ${Object.keys(SHAPES).join(', ')}`);
  draw(b, f.id, cabinet);
}
