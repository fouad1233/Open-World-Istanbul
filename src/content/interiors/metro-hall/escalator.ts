import type { GameContext, InteriorRoom, ModelBuilderApi } from '@contracts';
import '@contracts/ext/interiors.ts';
import { worldYaw } from '@kit/rooms/index.ts';

type B = ModelBuilderApi;
const STEP = 0.4, RISE = 0.23, COUNT = 19;
/** Metres the flight runs along +z and falls. */
export const RUN = STEP * COUNT, DROP = RISE * COUNT;
export const SLOPE = Math.atan2(DROP, RUN);
const LENGTH = Math.hypot(RUN, DROP), HOP = Math.hypot(STEP, RISE), SPEED = 0.5;

/** One lane with its top edge at the origin, going down along +z. The steps are the node `name`. */
export function escalator(b: B, name: string): void {
  b.node(name, [0, 0, 0], (c) => {
    for (let k = 0; k < COUNT; k++) c.at(0, -RISE * (k + 0.5), STEP * (k + 0.5), (q) => {
      q.mat('metal-plate', '#565b60').box(1.0, 0.03, STEP, { y: -0.03 }).mat('iron-black', '#30343a').box(1.0, RISE + 0.03, 0.02, { y: -RISE - 0.03, z: STEP / 2 - 0.01, skip: 'tb' });
      for (let i = 0; i < 13; i++) q.mat('steel', '#8d9398').box(0.022, 0.012, STEP - 0.03, { x: -0.44 + i * 0.0733, z: -0.01, skip: 'bk' });
      q.mat('line-yellow').box(1.0, 0.014, 0.025, { z: STEP / 2 - 0.013, skip: 'b' });
      for (const s of [-1, 1]) q.box(0.025, 0.014, STEP, { x: s * 0.487, skip: 'b' });
    });
  });
  // Comb plates: the steps come out below the upper one and go in below the lower one.
  b.mat('steel').quad([0.52, 0.004, -0.02], [-0.52, 0.004, -0.02], [-0.52, -RISE + 0.01, STEP + 0.02], [0.52, -RISE + 0.01, STEP + 0.02]);
  b.box(1.04, 0.012, 1.0, { z: -0.52, skip: 'b' }).box(1.04, 0.014, 1.0, { y: -DROP, z: RUN + 0.42, skip: 'b' }).mat('line-yellow').box(1.04, 0.014, 0.05, { z: -0.03 }).box(1.04, 0.017, 0.05, { y: -DROP, z: RUN - 0.06 });
  for (const x of [-0.63, 0.63]) {
    b.at({ x, rx: SLOPE }, (c) => {
      c.mat('steel').box(0.2, 0.42, LENGTH, { y: -0.22, z: LENGTH / 2, bevel: 0.01 }).mat('glass', '#dfeaec').box(0.014, 0.66, LENGTH, { y: 0.2, z: LENGTH / 2 });
      c.mat('led-white', '#cfeeff').box(0.012, 0.02, LENGTH - 0.4, { x: -Math.sign(x) * 0.104, y: 0.12, z: LENGTH / 2 }).collideBox(0.24, 1.15, LENGTH, { y: -0.2, z: LENGTH / 2 });
    });
    for (const [y, z] of [[0, -0.5], [-DROP, RUN + 0.5]] as const) b.mat('steel').box(0.2, 0.24, 1.0, { x, y, z, bevel: 0.01 }).mat('glass', '#dfeaec').box(0.014, 0.66, 0.86, { x, y: y + 0.24, z: z + (z < 0 ? 0.05 : -0.05) }).collideBox(0.24, 1.0, 1.05, { x, y, z });
    b.mat('rubber', '#1c1e20').tube([[x, 0.2, -0.94], [x, 0.93, -1.02], [x, 0.93, 0.08], [x, 0.93 - DROP, RUN + 0.08], [x, 0.93 - DROP, RUN + 1.02], [x, 0.2 - DROP, RUN + 0.94]], 0.042, { elbow: 0.32, segments: 8 });
  }
}

/**
 * Moves the steps and carries the player. Two slabs lie under every lane and travel with it, one step apart: the upper one carries,
 * the other is a finger lower and may jump back unseen. So the belt never ends although no body travels further than a step.
 * `lanes`: name of the node, x, z of the top edge, direction (1 = down).
 */
export function runEscalators(ctx: GameContext, room: InteriorRoom, lanes: ReadonlyArray<readonly [name: string, x: number, z: number, way: 1 | -1]>): (dt: number) => void {
  const physics = ctx.services.tryGet('physics'), yaw = worldYaw(room, 0), sy = Math.sin(yaw / 2), cy = Math.cos(yaw / 2), sx = Math.sin(SLOPE / 2), cx = Math.cos(SLOPE / 2);
  const turn = { x: cy * sx, y: sy * cx, z: -sy * sx, w: cy * cx }, long = LENGTH - HOP * 2, ny = Math.cos(SLOPE), nz = Math.sin(SLOPE);
  const belts = lanes.map(([name, x, z, way]) => ({
    x, z, way, steps: room.model.node(name), at: [9, 9],
    slabs: physics ? [0, 1].map(() => physics.createBody(physics.rapier.RigidBodyDesc.kinematicPositionBased().setRotation(turn), [{ shape: 'box', center: [0, -0.04, 0], halfExtents: [0.5, 0.04, long / 2] }], { layer: 'static', friction: 1 })) : [],
  }));
  for (const { slabs } of belts) for (const s of slabs) room.own(() => physics!.removeBody(s));
  let way = 0;
  return (dt) => {
    way = (way + (dt * SPEED) / HOP) % 2;
    for (const belt of belts) {
      const p = belt.way > 0 ? way % 1 : 1 - (way % 1);
      belt.steps?.position.set(belt.x, -RISE * p, belt.z + STEP * p);
      belt.slabs.forEach((slab, i) => {
        const u = ((way + i) % 2) - 1, s = LENGTH / 2 + u * belt.way * HOP, lift = Math.abs(u) <= 0.5 ? 0.012 : 0.004, jump = u < belt.at[i]!;
        const [x, y, z] = room.toWorld([belt.x, -Math.sin(SLOPE) * s + lift * ny, belt.z + Math.cos(SLOPE) * s + lift * nz]);
        belt.at[i] = u;
        if (jump) slab.setTranslation({ x, y, z }, true);
        slab.setNextKinematicTranslation({ x, y, z });
      });
    }
  };
}
