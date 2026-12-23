import type { Vec2, Vec3 } from '@contracts';
import { type B, copies, fit, plate, thick } from './parts.ts';

export interface FootbridgeOptions {
  /** Distance of the stair heads, along x. */
  span?: number;
  /** Free height under the deck. */
  clear?: number;
  width?: number;
  /** Stairs down at the ends: they run along z towards `dir`. */
  stairs?: 'both' | 'left' | 'right' | 'none';
  dir?: 1 | -1;
  lifts?: boolean;
  covered?: boolean;
  color?: string;
  /** Extra stairs down to platforms: `x` of the platform and height of its floor. */
  middle?: ReadonlyArray<{ x: number; y: number }>;
}

/** Glass lift tower for `rise` metres, door to -Z at the foot, 2.3 m square. */
export function liftTower(b: B, o: { rise?: number; color?: string; door?: 1 | -1 } = {}): void {
  const { rise = 6.5, color = '#4d565c' } = o, w = 2.3, h = rise + 3.4;
  b.collideBox(w, h, w);
  if (b.lod === 2) return void b.mat('window').box(w, h, w);
  b.mat('concrete', '#a9a59c').box(w + 0.1, 0.3, w + 0.1);
  b.mat('metal-painted', color);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.14, h, 0.14, { x: x * (w / 2 - 0.07), z: z * (w / 2 - 0.07) });
  b.box(w + 0.3, 0.2, w + 0.3, { y: h });
  if (b.detail) for (let y = 2.4; y < h - 0.5; y += 2.4) b.box(w, 0.1, w, { y, skip: 'tb' });
  b.mat('glass', '#9fbcc2').box(w - 0.12, h - 0.3, w - 0.12, { y: 0.3, skip: 'tb' });
  if (!b.detail) return;
  b.mat('metal-painted', '#c3c8ca').box(1.5, 2.3, 1.5, { y: 0.32 });
  for (const y of [0.3, rise]) b.mat('steel').box(1.1, 2.15, 0.06, { y, z: -w / 2 }).mat('black').box(0.012, 2.1, 0.07, { y, z: -w / 2 });
  b.mat('led-green').box(0.05, 0.12, 0.03, { x: 0.72, y: 1.1, z: -w / 2 }).mat('lamp').box(1.2, 0.04, 1.2, { y: h - 0.06 });
}

/** Straight flight along +Z that climbs `rise` metres with a landing half way, steel strings and glass or bar railings. Returns its length on the plan. */
export function stairFlight(b: B, o: { rise: number; w?: number; color?: string; roof?: boolean; landing?: number }): number {
  const { rise, w = 2.4, color = '#5b666d', landing = 1.5, roof = false } = o, half = Math.round(rise / 2 / 0.165), step = rise / half / 2, run = 0.3, len = half * run, full = 2 * len + landing;
  const line = (up: number): Vec3[] => [[0, up, 0], [0, rise / 2 + up, len], [0, rise / 2 + up, len + landing], [0, rise + up, full]];
  if (b.lod === 2) { b.mat('concrete', '#98948b').at({ ry: Math.PI / 2 }, (c) => plate(c, [[0, 0], [0, -0.05], [-full, rise - 0.4], [-full, rise]], w, { z: w / 2 })); return full; }
  b.mat('concrete', '#b4b0a7').stairs(w, step, run, half, { solid: false }).stairs(w, step, run, half, { y: rise / 2, z: len + landing, solid: false }).box(w, 0.2, landing, { y: rise / 2 - 0.2, z: len + landing / 2 });
  b.solid((c) => { for (const [p, q] of [[0, 1], [1, 2], [2, 3]] as const) { const l = line(0), a = l[p]!, e = l[q]!; c.mat('metal-painted', color).quad([w / 2, a[1] - 0.22, a[2]], [-w / 2, a[1] - 0.22, a[2]], [-w / 2, e[1] - 0.22, e[2]], [w / 2, e[1] - 0.22, e[2]]).quad([w / 2, a[1] + 0.004, a[2] + 0.01], [w / 2, e[1] + 0.004, e[2] + 0.01], [-w / 2, e[1] + 0.004, e[2] + 0.01], [-w / 2, a[1] + 0.004, a[2] + 0.01]); } });
  for (const x of [-w / 2 - 0.05, w / 2 + 0.05]) b.at(x, 0, 0, (c) => {
    c.mat('metal-painted', color).sweep([[-0.05, -0.35], [0.05, -0.35], [0.05, 0.12], [-0.05, 0.12], [-0.05, -0.35]], line(0));
    if (c.detail) c.balustrade(line(0.1), { h: 1.0, post: 1.8, step: 0.16 });
    else c.tube(line(1.1), 0.04, { segments: 4 });
  });
  b.mat('metal-painted', color).box(0.25, rise / 2 - 0.2, 0.25, { z: len + landing / 2 });
  if (roof) flightRoof(b, w + 0.5, line(2.6), color);
  return full;
}

/** Polycarbonate roof that follows a flight of stairs on thin frames. */
function flightRoof(b: B, w: number, line: readonly Vec3[], color: string): void {
  b.mat('metal-painted', '#d9dddd').sweep([[-w / 2, 0], [w / 2, 0], [w / 2, 0.1], [-w / 2, 0.1], [-w / 2, 0]], line, { capEnds: true });
  b.mat('metal-painted', color);
  for (const [x, y, z] of line) for (const s of [-1, 1]) b.box(0.08, 2.6, 0.08, { x: x + s * (w / 2 - 0.15), y: y - 2.6, z });
}

/** Covered pedestrian bridge along x over a motorway or tracks, ground at y = 0: truss sides, barrel roof, stairs and lift towers at the ends, stairs to platforms in the middle. */
export function footbridge(b: B, o: FootbridgeOptions = {}): void {
  const { span = 40, clear = 5.4, width = 3.4, stairs = 'both', dir = 1, lifts = true, covered = true, color = '#4f6f86', middle = [] } = o;
  const y = clear + 0.55, long = span + 2.6, hw = width / 2;
  b.mat('concrete', '#a8a49a').box(long, 0.3, width, { y: clear + 0.25 }).collideBox(long, 0.55, width, { y: clear });
  b.mat('metal-painted', color).box(long, 0.5, 0.18, { y: clear + 0.05, z: -hw }).box(long, 0.5, 0.18, { y: clear + 0.05, z: hw });
  for (const x of [-span / 2 - 0.4, span / 2 + 0.4]) b.mat('concrete', '#b6b2a8').box(0.8, clear, width * 0.6, { x }).collideBox(0.8, clear, width * 0.6, { x });
  const top = 2.75;
  if (covered) {
    const n = [10, 5, 2][b.lod]!, curve = Array.from({ length: n + 1 }, (_, i): Vec2 => { const t = Math.PI * (1 - i / n); return [Math.cos(t) * (hw + 0.25), Math.sin(t) * 0.85]; });
    b.mat('metal-painted', '#dfe3e3').at({ y: y + top, ry: Math.PI / 2 }, (c) => plate(c, thick(curve, 0.09), long + 0.6, { z: long / 2 + 0.3 }));
  }
  if (b.lod === 2) b.mat('window').box(long, covered ? top : 1.1, width, { y, skip: 'tb' });
  else {
    b.mat('paving-slab', '#9b978e').box(long, 0.02, width - 0.2, { y: y, skip: 'b' });
    for (const s of [-1, 1]) {
      // Openings of the railing where a flight leaves the deck.
      const gaps = [...middle.map((m) => m.x), ...(stairs === 'none' ? [] : stairs === 'both' ? [-span / 2, span / 2] : stairs === 'left' ? [span / 2] : [-span / 2])].sort((p, q) => p - q);
      let from = -long / 2;
      const rail = (to: number): void => {
        const l = to - from;
        if (l < 0.3) return;
        b.mat('glass', '#a9c4c9').box(l, 1, 0.02, { x: from + l / 2, y: y + 0.12, z: s * hw });
        b.mat('metal-painted', color).box(l, 0.07, 0.09, { x: from + l / 2, y: y + 1.15, z: s * hw }).collideBox(l, 1.2, 0.12, { x: from + l / 2, y, z: s * hw });
      };
      if (s === dir) for (const g of gaps) { rail(g - 1.25); from = g + 1.25; }
      rail(long / 2);
    }
    b.mat('metal-painted', color);
    copies(b, fit(long, 3, 0.1).map((x) => ({ x, z: 0 })), (c) => {
      c.mat('metal-painted', color);
      if (covered) for (const z of [-hw, hw]) c.box(0.12, top, 0.12, { y, z });
      if (covered && c.detail) c.tube(Array.from({ length: 7 }, (_, i): Vec3 => { const t = (Math.PI * i) / 6; return [0, y + top + Math.sin(t) * 0.8, Math.cos(t) * hw]; }), 0.05, { segments: 4 });
    }, 30);
    if (covered && b.detail) for (const x of fit(long, 9, 4)) { b.mat('lamp').box(1.2, 0.05, 0.16, { x, y: y + top + 0.62 }); b.light([x, y + top + 0.2, 0], { color: '#fff0d8', intensity: 50, range: 9, when: 'night' }); }
  }
  const flight = (x: number, floor: number, w: number): void => {
    const rise = y - floor, half = Math.round(rise / 2 / 0.165), len = 2 * half * 0.3 + 1.5;
    b.at({ x, y: floor, z: dir * (hw + len), ry: dir > 0 ? Math.PI : 0 }, (c) => { stairFlight(c, { rise, w, color, roof: covered }); });
  };
  for (const s of [-1, 1] as const) {
    if (!(stairs === 'both' || (stairs === 'left' ? s > 0 : stairs === 'right' && s < 0))) continue;
    flight((s * span) / 2, 0, 2.3);
    if (lifts) b.at({ x: (s * span) / 2, z: -dir * (hw + 1.2), ry: dir > 0 ? 0 : Math.PI }, (c) => liftTower(c, { rise: y, color: '#4d565c' }));
    b.anchor(s < 0 ? 'stairs.right' : 'stairs.left', [(s * span) / 2, 0, dir * (hw + 13)], dir > 0 ? 0 : Math.PI);
  }
  for (const m of middle) flight(m.x, m.y, 1.9);
}
