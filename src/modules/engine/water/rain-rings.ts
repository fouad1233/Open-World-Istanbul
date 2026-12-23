import type { Node } from 'three/webgpu';
import { cos, exp, floor, fract, length, step, vec3 } from 'three/tsl';
import { ORIGIN_STEP } from './water-shared.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;

/** Seconds a drop's ring lives. */
const LIFE = 0.9;

function layer(p: V2, cell: number, time: F, rain: F, salt: number): V2 {
  const g = p.div(cell).add(salt * 17.3), id = floor(g).toConst(), local = fract(g).sub(0.5);
  // Every cell gets its own place and moment; both change with each drop.
  const seed = fract(vec3(id.xyx).mul(vec3(0.1031, 0.103, 0.0973)).add(salt)).toConst();
  const mixed = seed.add(seed.dot(seed.yzx.add(33.33))).toConst();
  const start = fract(mixed.x.add(mixed.y).mul(mixed.z)), turn = time.div(LIFE).add(start).toConst(), age = fract(turn).toConst();
  const roll = fract(vec3(floor(turn)).mul(vec3(0.37, 0.73, 0.19)).add(mixed)).toConst();
  const centre = roll.xy.sub(0.5).mul(0.5);
  const d = local.sub(centre).toConst(), r = length(d).max(0.001).toConst();
  const front = r.sub(age.mul(0.24)).mul(42).toConst();
  const ring = cos(front).mul(exp(front.mul(front).mul(-0.12))).mul(age.oneMinus()).mul(step(roll.z, rain));
  return d.div(r).mul(ring).mul(0.32) as unknown as V2;
}

/** Slope of the rings that rain drops leave on water. `rain` 0..1 decides how many cells are hit. */
export function rainRings(p: V2, time: F, rain: F): V2 {
  return layer(p, ORIGIN_STEP / 2438, time, rain, 0).add(layer(p, ORIGIN_STEP / 3303, time, rain, 1)) as unknown as V2;
}
