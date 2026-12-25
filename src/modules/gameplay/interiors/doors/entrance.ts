import type { GameContext, InteriorDef, ModelBuilderApi, Unsubscribe, WorldService } from '@contracts';
import '@contracts/ext/interiors.ts';
import { ModelBuilder } from '@kit/model/index.ts';
import { createModel } from '@kit/render/index.ts';
import type { Doorstep } from './doorstep.ts';

type Ground = Pick<WorldService, 'isInsideBuilding'>;

/** Metres in front of the wall: more than window bars and mouldings stand out. */
const PROUD = 0.1;
/** Streets climb: the threshold goes down this far below the feet. */
const DEEP = 0.7;

/** Point of the wall behind the doorstep and the way it looks; null when there is no wall. */
export function wallBehind(world: Ground, { position: [x, , z], yaw }: Doorstep): { x: number; z: number; yaw: number } | null {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const reach = (side: number): number | null => {
    for (let d = 0.3; d < 2.2; d += 0.05) if (world.isInsideBuilding(x + c * side + s * d, z - s * side + c * d)) return d;
    return null;
  };
  const middle = reach(0), left = reach(-0.5), right = reach(0.5);
  if (middle === null) return null;
  // Beside a corner only the middle counts.
  const turn = left === null || right === null || Math.abs(right - left) > 0.6 ? 0 : Math.atan2(right - left, 1);
  return { x: x + s * middle, z: z + c * middle, yaw: yaw - turn };
}

/** The entrance one sees from the street, front to -Z, the wall at z = 0. */
export function entrance(b: ModelBuilderApi, def: InteriorDef): void {
  const lamp = (y: number): void => {
    b.mat('iron-black').box(0.05, 0.05, 0.22, { y, z: -0.17 }).box(0.16, 0.03, 0.16, { y: y - 0.03, z: -0.26 }).mat('lamp', '#ffe2b0').box(0.11, 0.17, 0.11, { y: y - 0.2, z: -0.26 });
    b.light([0, y - 0.25, -0.45], { color: '#ffd9a0', intensity: 9, range: 7 });
  };
  const steps = (w: number): void => void b.mat('marble', '#cfc8ba').box(w, DEEP + 0.06, 0.42, { y: -DEEP, z: -0.21, bevel: 0.01 });
  if (def.bays) {
    b.mat('concrete', '#8f8b84').box(3.5, 3 + DEEP, 0.14, { y: -DEEP, z: -0.07 }).mat('metal-plate', '#5d6f78').box(2.9, 2.6, 0.05, { y: 0.02, z: -0.16 });
    for (let y = 0.2; y < 2.6; y += 0.2) b.box(2.9, 0.03, 0.02, { y, z: -0.19 });
    b.sign('GARAJ', 1.6, 0.34, { y: 2.8, z: -0.16, background: '#22313a', color: '#f5efe2' });
    return lamp(3.35);
  }
  const plate = def.blip === 'police' ? ['#17458f', '#ffffff'] : def.blip === 'hospital' ? ['#c1272d', '#ffffff'] : def.blip ? ['#5b4632', '#f3e6c4'] : null;
  const w = plate ? 1.5 : 1.05, h = plate ? 2.35 : 2.2;
  b.mat(def.blip === 'hospital' ? 'plaster' : 'limestone', '#d8cdb8').box(w + 0.5, h + 0.32 + DEEP, PROUD, { y: -DEEP, z: -PROUD / 2, bevel: 0.012 }).box(w + 0.66, 0.1, PROUD + 0.1, { y: h + 0.32, z: -PROUD / 2 - 0.05, bevel: 0.015 });
  b.at({ z: -PROUD }, (d) => d.door(w, h, { y: 0.06, leaves: plate ? 2 : 1, surround: 0.1, leaf: def.blip === 'police' ? 'metal-painted' : 'wood-dark', style: def.blip === 'hospital' ? 'glass' : 'panel', fanlight: plate ? 0 : 0.35 }));
  steps(w + 0.5);
  if (plate) {
    b.sign(def.name.tr.toLocaleUpperCase('tr'), Math.max(2.2, w + 0.6), 0.36, { y: h + 0.68, z: -PROUD - 0.04, background: plate[0]!, color: plate[1]!, glow: 0.7 });
    b.mat('steel').box(Math.max(2.2, w + 0.6) + 0.06, 0.42, 0.05, { y: h + 0.47, z: -PROUD + 0.01 });
  } else {
    // Number plate and bell of an apartment house.
    b.mat('white', '#1f4f9a').box(0.2, 0.15, 0.012, { x: w / 2 + 0.13, y: 1.85, z: -PROUD - 0.006 }).sign('14', 0.15, 0.1, { x: w / 2 + 0.13, y: 1.925, z: -PROUD - 0.014, background: '#1f4f9a', color: '#ffffff' });
    b.mat('brass').box(0.09, 0.2, 0.015, { x: w / 2 + 0.13, y: 1.3, z: -PROUD - 0.007 });
  }
  lamp(h + (plate ? 1.42 : 0.75));
}

/** Puts it on the wall, so that the prompt belongs to a door one can see from the other side of the street. */
export function placeEntrance(ctx: GameContext, world: Ground, step: Doorstep, def: InteriorDef): Unsubscribe {
  const wall = wallBehind(world, step), scene = ctx.services.tryGet('render')?.scene;
  if (!wall || !scene) return () => {};
  const b = new ModelBuilder({ seed: `entrance ${def.id}` });
  entrance(b, def);
  const data = b.finish(), model = createModel(data), y = step.position[1], s = Math.sin(wall.yaw), c = Math.cos(wall.yaw);
  model.root.position.set(wall.x, y, wall.z);
  model.root.rotation.y = wall.yaw;
  scene.add(model.root);
  const lamps = data.lights.map((l) => ctx.services.tryGet('lights')?.add({
    position: [wall.x + l.position[0] * c + l.position[2] * s, y + l.position[1], wall.z - l.position[0] * s + l.position[2] * c], color: l.color, intensity: l.intensity, range: l.range, when: 'night',
  }));
  return () => {
    for (const lamp of lamps) lamp?.remove();
    model.root.removeFromParent();
    model.dispose();
  };
}
