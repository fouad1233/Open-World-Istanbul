import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { textWidth } from '../model/index.ts';
import { boardingRamp, nameBoard, pierClock, pierDeck, ticketMachine, turnstiles, waitingBench } from './pier-parts.ts';
import { FREEBOARD, many, sides, spread } from './shore.ts';

export interface GlassPierOptions {
  name?: string;
  /** Names on the timetable, sea side. */
  lines?: readonly string[];
  w?: number;
  d?: number;
  h?: number;
  /** `slab` flat white roof with a soft edge (Eminönü), `wave` rising to the sea (Beşiktaş), `vault` row of barrel vaults (Kadıköy). */
  roof?: 'slab' | 'wave' | 'vault';
  color?: string;
  accent?: string;
  /** Depth of the open berth in front of the hall. */
  berth?: number;
  sea?: number;
  deck?: boolean;
  gates?: number;
  /** Movable ramps are called `<gangway>.1`, `<gangway>.2`; change it when two piers stand in one model. */
  gangway?: string;
}

/** Modern ferry pier of steel and glass: open hall with turnstiles, benches, ticket machines and lit timetable, big name on the roof edge. The sea is at -Z. */
export function glassPier(b: ModelBuilderApi, o: GlassPierOptions = {}): void {
  const { name = 'EMİNÖNÜ', lines = ['KADIKÖY  14:20', 'ÜSKÜDAR  14:25'], w = 42, d = 14, h = 5.2, roof = 'slab', color = '#f1f3f2', accent = '#1d5f99', berth = 6, sea = FREEBOARD, deck = true, gates = 2, gangway = 'gangway' } = o;
  const full = d + berth, out = 1.6;
  if (deck) b.at(0, 0, -berth / 2, (c) => pierDeck(c, { w: w + 4, d: full, sea, fenders: 'n', step: 6 }));
  const rd = d + out + berth * 0.75, rz = (out - berth * 0.75) / 2, rw = w + 2 * out;
  // Roof section seen from the end: [towards the land, up].
  const curve = (t: number): number => (roof === 'wave' ? 0.35 + 1.7 * t ** 1.7 + 0.25 * Math.sin(t * Math.PI) : 0);
  if (b.lod === 2) { b.mat('metal-painted', color).box(rw, 0.7, rd, { y: h, z: rz }).mat('curtain-wall').box(w, h, d); return; }
  const n = b.detail ? 14 : 5;
  if (roof === 'vault') {
    const bays = Math.max(2, Math.round(rw / 7)), bay = rw / bays;
    for (const x of spread(bays, bay)) b.at({ x, y: h, z: rz + rd / 2 }, (c) => {
      const arc = (r: number, y: number): Vec2[] => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (i / n); return [-Math.cos(a) * r, y + Math.sin(a) * r * 0.42]; });
      c.at({ rx: -Math.PI / 2 }, (e) => e.mat('metal-painted', color).extrude([...arc(bay / 2, 0.12), ...arc(bay / 2 - 0.02, -0.02).reverse()], rd));
      c.mat('glass-dark').at({ z: -0.4, y: 0.05 }, (e) => e.polygon([...arc(bay / 2 - 0.2, 0)].map(([u, v]): Vec3 => [-u, v, 0]).reverse()));
    });
    b.mat('metal-painted', accent).box(rw, 0.35, 0.2, { y: h - 0.3, z: rz - rd / 2 + 0.1 }).box(rw, 0.35, 0.2, { y: h - 0.3, z: rz + rd / 2 - 0.1 });
    for (const x of spread(bays + 1, bay)) b.box(0.3, 0.3, rd, { x, y: h - 0.25, z: rz });
  } else {
    const t = 0.55, top: Vec2[] = Array.from({ length: n + 1 }, (_, i) => [rd / 2 - (i / n) * rd, curve(i / n)]);
    const lower = top.map(([z, y]): Vec2 => [z * 0.985, y - 0.02]), upper = top.map(([z, y], i): Vec2 => [z, y + t * (roof === 'wave' ? 1 - 0.6 * (i / n) : 1)]).reverse();
    b.at({ x: -rw / 2, y: h, z: rz, ry: Math.PI / 2 }, (c) => c.mat('metal-painted', color).loft([0, rw].map((x) => ({ z: x, outline: [...lower, ...upper].map(([z, y]): Vec2 => [-z, y]) })), { capStart: true, capEnd: true, smooth: false }));
  }
  b.mat('concrete', '#c9c6be').box(w, 0.02, d, { skip: 'b' });
  // Columns: slim steel, two rows, inside the glass.
  const cols = Math.max(3, Math.round(w / 7)), places = [-d / 2 + 1, d / 2 - 1, -d / 2 - berth * 0.55].flatMap((z) => spread(cols, (w - 1) / (cols - 1)).map((x) => ({ x, z })));
  const under = (z: number): number => h + curve((rz + rd / 2 - z) / rd);
  for (const p of places) b.collideCylinder(0.16, 3, p);
  if (roof === 'wave') for (const p of places) b.mat('metal-painted', color).cylinder(0.14, under(p.z) - 0.02, { ...p, segments: b.detail ? 14 : 6, caps: false });
  else many(b, places, (c) => c.mat('metal-painted', color).cylinder(0.14, h - 0.02, { segments: c.detail ? 14 : 6, caps: false }));
  // Glass skin: full-height panes with slim mullions, gaps at the gates.
  sides(b, w, d, (c, l, side) => {
    const top = side === 0 ? Math.min(under(-d / 2), h + 1.6) : h, count = Math.round(l / 1.75), step = l / count, gate = (x: number): boolean => side < 2 && spread(side ? 1 : gates, w / Math.max(1, gates)).some((g) => Math.abs(x - g) < (side ? 3.7 : 1.9));
    let run: number[] = [];
    const flush = (): void => {
      if (!run.length) return;
      const x = (run[0]! + run[run.length - 1]!) / 2, len = run.length * step;
      c.mat('glass').box(len, top - 0.45, 0.03, { x, y: 0.12, skip: 'tb' }).collideBox(len, 2.6, 0.1, { x });
      c.mat('metal-painted', accent).box(len, 0.12, 0.12, { x }).box(len, 0.34, 0.12, { x, y: top - 0.34 });
      if (b.detail) c.mat('white').box(len, 0.16, 0.002, { x, y: 1.35, z: -0.018, skip: 'tblrk' });
      run = [];
    };
    for (const x of spread(count, step)) {
      if (gate(x)) { flush(); c.mat('metal-painted', accent).box(step, 0.34, 0.12, { x, y: top - 0.34 }); if (top > 3.4) c.mat('glass').box(step, top - 2.9, 0.03, { x, y: 2.55 }); }
      else run.push(x);
    }
    flush();
    if (b.detail) many(c, spread(count + 1, step).filter((x) => !gate(x - step / 2) || !gate(x + step / 2)).map((x) => ({ x, z: 0 })), (e) => e.mat('metal-painted', '#dfe3e4').box(0.05, top - 0.3, 0.1, { y: 0.05, skip: 'tb' }));
  });
  b.mat('white').box(w - 0.6, 0.02, d - 0.6, { y: h - 0.32, skip: 'tlrfk' });
  if (b.lod === 0) many(b, [-d * 0.25, d * 0.25].flatMap((z) => spread(cols, (w - 4) / (cols - 1)).map((x) => ({ x, z, y: h - 0.38 }))), (c) => c.mat('lamp', '#f2f7ff').box(2.4, 0.05, 0.16));
  for (const x of spread(3, w / 3)) b.light([x, h - 0.8, 0], { color: '#eef4ff', intensity: 260, range: 18, when: 'night' });
  b.light([0, h - 0.6, -d / 2 - berth * 0.4], { color: '#eef4ff', intensity: 120, range: 14, when: 'night' });
  // Names in raised, lit letters on both roof edges.
  const big = Math.min(1.25, (w * 0.7) / name.length), edgeSea = rz - rd / 2, edgeLand = rz + rd / 2;
  const letters = (c: ModelBuilderApi): void => { c.mat('metal-painted', accent).box(textWidth(name, big) + 0.8, big + 0.5, 0.1, { y: -0.25, z: 0.06, bevel: b.detail ? 0.02 : 0 }).mat('led-white', '#f4f8ff').text(name, big, { depth: 0.12, align: 'center' }); };
  b.at(0, under(edgeSea) + (roof === 'vault' ? 1.5 : roof === 'wave' ? 0.24 : 0.5), edgeSea + 0.35, letters);
  b.at({ y: h + (roof === 'vault' ? 1.5 : 0.5), z: edgeLand - 0.35, ry: Math.PI }, letters);
  if (roof !== 'vault') b.mat('metal-painted', accent).box(rw + 0.02, 0.16, 0.03, { y: h + 0.2, z: edgeLand + 0.005 });
  // Hall.
  b.at(0, 0.02, d / 2 - 3, (c) => turnstiles(c, { count: 7 }));
  b.mat('steel').box(w / 2 - 3.7, 1.05, 0.05, { x: w / 4 + 1.7, z: d / 2 - 3 }).box(w / 2 - 3.7, 1.05, 0.05, { x: -w / 4 - 1.7, z: d / 2 - 3 }).collideBox(w / 2 - 3.7, 1.05, 0.1, { x: w / 4 + 1.7, z: d / 2 - 3 }).collideBox(w / 2 - 3.7, 1.05, 0.1, { x: -w / 4 - 1.7, z: d / 2 - 3 });
  const seats = Math.max(2, Math.floor(w / 9)) & ~1;
  for (const [i, x] of spread(seats, w / (seats + 0.5)).entries()) b.at(x, 0.02, -d * 0.18, (c) => waitingBench(c, { w: 3.6, double: true, color: accent, anchor: `wait.${i + 1}` }));
  for (const s of [-1, 1]) for (const i of [0, 1]) b.at({ x: s * (5.2 + i * 0.95), z: d / 2 - 0.55, ry: Math.PI }, (c) => ticketMachine(c));
  for (const [i, x] of spread(gates, w / Math.max(1, gates)).entries()) {
    b.at(x, 2.7, -d / 2 - 0.14, (c) => nameBoard(c, lines[i % lines.length]!, { w: 3.4, h: 0.42, style: 'led' })).at({ x, y: 2.7, z: -d / 2 + 0.14, ry: Math.PI }, (c) => nameBoard(c, lines[i % lines.length]!, { w: 3.4, h: 0.42, style: 'led' }));
    if (deck) b.at(x, 0, -d / 2 - berth, (c) => boardingRamp(c, { name: `${gangway}.${i + 1}`, w: 1.6, color: accent }));
  }
  b.at(0, 3.6, d / 2 - 3, (c) => { c.mat('steel').cylinder(0.02, h - 3.9, { y: 0.4, segments: 5 }); pierClock(c, { r: 0.4, double: true, rim: accent }); });
  b.anchor('door.street', [0, 0, d / 2 + 1], Math.PI).anchor('door.sea', [0, 0, -d / 2 - 1]).anchor('npc.guard', [4.4, 0, d / 2 - 2.2], Math.PI);
}
