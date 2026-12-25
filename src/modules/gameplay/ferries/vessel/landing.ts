import type { GameContext, ModelBuilderApi, Unsubscribe, Vec3 } from '@contracts';
import { buildModel } from '@kit/model/index.ts';
import type { Vessel } from './vessel.ts';

/** Metres of gangway at most; a berth is found so that less is enough. */
const LONGEST = 9;

/** Gangway and mooring ropes between a ship at its berth and the quay. Everything here stands still while the ship lies there. */
export function land(ctx: GameContext, vessel: Vessel): Unsubscribe {
  const { services } = ctx, world = services.tryGet('world'), { line, voyage: v, beam, length } = vessel.sailor, offs: Unsubscribe[] = [];
  if (!line) return () => {};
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
  return () => offs.forEach((off) => off());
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
