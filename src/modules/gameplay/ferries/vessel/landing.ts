import type { GameContext, ModelBuilderApi, Unsubscribe, Vec3 } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import type { Vessel } from './vessel.ts';

/** Metres of gangway at most; a berth is found so that less is enough. */
const LONGEST = 9;

export interface Landing {
  undo: Unsubscribe;
  /** Where one walks on and off, in the frame of the ship. */
  outer: Vec3;
  inner: Vec3;
  /** Where one stands once aboard: clear of the gangway, which is taken in. */
  inside: Vec3 | null;
}

/** Gangway and mooring ropes between a ship at its berth and the quay. Everything here stands still while the ship lies there. */
export function land(ctx: GameContext, vessel: Vessel): Landing {
  const { services } = ctx, world = services.tryGet('world'), { line, voyage: v, beam, length } = vessel.sailor, offs: Unsubscribe[] = [];
  if (!line) return { undo: () => {}, outer: [0, 0, 0], inner: [0, 0, 0], inside: null };
  const berth = line.berthOf(v.leg), { gate } = line.size, { x, z, yaw } = v.at, cos = Math.cos(yaw), sin = Math.sin(yaw);
  const at = (u: number, w: number): { x: number; z: number } => ({ x: x + cos * u + sin * w, z: z - sin * u + cos * w });
  const dry = (u: number, w: number): number | null => {
    const p = at(u, w);
    return !world ? 1.2 : world.isWater(p.x, p.z) && world.surfaceHeight(p.x, p.z, 4) < 0.2 ? null : Math.max(0.4, world.surfaceHeight(p.x, p.z, 4));
  };
  const side = berth.side || 1, bow = berth.side === 0, half = bow ? length * 0.485 : beam / 2;
  // From the edge of the deck outwards until there is ground.
  const along = v.course === line.courses[v.leg] && bow && line.berthOf(v.leg) === line.berthOf(0) ? -1 : 1;
  let reach = 1.2, ground: number | null = null;
  for (; reach < LONGEST && ground === null; reach += 0.4) ground = bow ? dry(0, along * (half + reach)) : dry(side * (half + reach), gate);
  if (ground === null) ground = 1.2;
  const inner = bow ? 1.6 : 0.7, run = reach + 0.9 + inner, rise = ground - vessel.deck, width = bow ? 7 : line.data.ship === 'motor' ? 1.4 : 2.2;
  const pitch = Math.atan2(rise, run), plank = Math.hypot(run, rise);
  const ropes: Array<[Vec3, Vec3]> = [];
  if (!bow) for (const w of [-0.44, -0.3, 0.3, 0.44]) {
    const from = w * length, to = from + Math.sign(w) * 5;
    for (let r = 1; r < LONGEST; r += 0.6) {
      const h = dry(side * (half + r), to);
      if (h === null) continue;
      ropes.push([[side * half * (Math.abs(w) > 0.4 ? 0.72 : 0.96), vessel.deck + 0.55, from], [side * (half + r + 0.6), h + 0.35, to]]);
      break;
    }
  }
  const data = buildModel((b) => drawLanding(b as ModelBuilderApi, { side, bow, along, edge: half - inner, gate, deck: vessel.deck, plank, pitch, width, ropes }), { lod: 0 });
  const models = services.tryGet('models'), render = services.tryGet('render');
  if (models && render) {
    const m = models.instantiate(`ferries/landing/${v.name}/${v.leg}`, data);
    m.root.position.set(x, 0, z);
    m.root.rotation.y = yaw;
    render.scene.add(m.root);
    offs.push(() => {
      m.root.removeFromParent();
      m.dispose();
    });
  }
  offs.push(services.get('physics').addStatic(data.colliders, { position: [x, 0, z], yaw }));
  // A car ferry lays its own ramp far onto the quay.
  const far = half + reach + (bow ? 5 : 1.5), near = half - inner - 0.4;
  return { undo: () => offs.forEach((off) => off()), outer: bow ? [0, ground, along * far] : [side * far, ground, gate], inner: bow ? [0, vessel.deck, along * near] : [side * near, vessel.deck, gate], inside: null };
}

/** Free deck near the gangway, where nobody ends up in a bench or on the roof of a car. Asked when the ship lies still. */
export function roomAboard(ctx: GameContext, vessel: Vessel, l: Landing): Vec3 {
  if (l.inside) return l.inside;
  const physics = ctx.services.get('physics'), [ix, iy, iz] = l.inner, dx = Math.sign(ix - l.outer[0]) * (Math.abs(ix - l.outer[0]) > 0.1 ? 1 : 0), dz = dx ? 0 : Math.sign(iz - l.outer[2]);
  for (const deep of [0.9, 1.3, 1.7, 2.2, 2.8, 0.5]) for (const aside of [0, 0.7, -0.7, 1.4, -1.4]) {
    const x = ix + dx * deep + (dx ? 0 : aside), z = iz + dz * deep + (dx ? aside : 0), at = vessel.toWorld(x, iy, z, { x: 0, y: 0, z: 0 }), hit = physics.raycast({ x: at.x, y: at.y + 1.2, z: at.z }, { x: 0, y: -1, z: 0 }, 2, { layers: ['vehicle'] });
    if (!hit || Math.abs(hit.point[1] - at.y) > 0.35) continue;
    const free = [0.55, 1, 1.5].every((up) => !physics.overlapSphere({ x: at.x, y: hit.point[1] + up, z: at.z }, 0.38, ['vehicle', 'static']).length);
    if (free) return (l.inside = [x, iy + hit.point[1] - at.y + 0.02, z]);
  }
  return (l.inside = l.inner);
}

interface Plan { side: number; bow: boolean; along: number; edge: number; gate: number; deck: number; plank: number; pitch: number; width: number; ropes: Array<[Vec3, Vec3]> }

export function drawLanding(b: ModelBuilderApi, o: Plan): void {
  const place = o.bow ? { x: 0, y: o.deck + 0.05, z: o.along * o.edge, ry: o.along > 0 ? Math.PI : 0 } : { x: o.side * o.edge, y: o.deck + 0.05, z: o.gate, ry: (-o.side * Math.PI) / 2 };
  b.at(place, (g) => g.at({ rx: o.pitch }, (p) => {
    const l = o.plank;
    p.mat('wood-deck', '#9a8460').box(o.width, 0.07, l, { y: -0.07, z: -l / 2 });
    p.collideBox(o.width, 0.12, l, { y: -0.12, z: -l / 2 });
    p.mat('steel', '#5a5f64');
    for (let s = 0.4; s < l; s += 0.42) p.box(o.width, 0.022, 0.035, { z: -s });
    if (o.bow) return;
    p.mirrorX((c) => {
      const x = o.width / 2 - 0.03;
      c.mat('metal-painted', '#e9e6dc').tube([[x, 0, -0.7], [x, 0.95, -0.7], [x, 0.95, -l + 0.1], [x, 0, -l + 0.1]], 0.024, { segments: 6 }).tube([[x, 0.5, -0.7], [x, 0.5, -l + 0.1]], 0.016, { segments: 5 });
      c.collideBox(0.06, 1, l - 0.9, { x, z: -l / 2 - 0.35 });
    });
  }));
  for (const [from, to] of o.ropes) {
    b.mat('fabric', '#c9b48a').rope([from, to], 0.035, { sag: 0.35 });
    b.mat('metal-painted', '#1d1f22').cylinder(0.17, 0.42, { x: to[0], y: to[1] - 0.35, z: to[2], segments: 10 }).cylinder(0.24, 0.08, { x: to[0], y: to[1] + 0.05, z: to[2], segments: 10 });
  }
}
