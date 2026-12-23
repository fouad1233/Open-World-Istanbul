import type { InteriorDef, ModelData, Vec3 } from '@contracts';
import { ModelBuilder } from '@kit/model/index.ts';
import { furnish } from './furniture/index.ts';
import { drawFixture, parseFixture } from './shapes/index.ts';
import { drawPlan } from './shapes/shell.ts';
import '@contracts/ext/interiors.ts';

/** The modelling language plus working devices: `b.anchor('fixture.cooker', at, yaw)` also draws the cooker. */
export class RoomBuilder extends ModelBuilder {
  /** Colour of the kitchen cupboards. */
  cabinet: string | undefined;

  override anchor(name: string, at: Vec3, yaw = 0): this {
    super.anchor(name, at, yaw);
    const f = parseFixture(name);
    if (f) this.at({ x: at[0], y: at[1], z: at[2], ry: yaw }, (b) => drawFixture(b, f, this.cabinet));
    return this;
  }
}

export function buildRoom(def: InteriorDef, seed: number): ModelData {
  const b = new RoomBuilder({ seed: `${def.id}/${seed}` });
  b.cabinet = def.cabinet;
  if (def.plan) drawPlan(b, def.plan);
  if (def.furniture) furnish(b, def.furniture);
  def.build(b, { seed });
  return b.finish();
}

/** Buffers of a model, for moving it out of a worker without a copy. */
export function buffersOf(data: ModelData): ArrayBuffer[] {
  const out = new Set<ArrayBuffer>();
  const add = (o: unknown): void => {
    if (ArrayBuffer.isView(o)) out.add(o.buffer as ArrayBuffer);
    else if (o && typeof o === 'object') for (const v of Object.values(o)) add(v);
  };
  add([data.nodes, data.instances, data.colliders]);
  return [...out];
}
