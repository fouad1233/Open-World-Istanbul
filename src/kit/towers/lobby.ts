import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { extent, grow } from './plans.ts';
import { belt, patch, Sheet, Shell, upright, type Face } from './shell.ts';

export interface LobbySpec {
  /** Clear height of the hall. */
  h?: number;
  /** Material and colour of the walls inside. */
  wall?: string;
  wallTint?: string;
  /** Colour of ceiling edge and columns outside. */
  trim?: string;
  /** Share of the plan that is closed core. */
  core?: number;
  canopy?: boolean;
  /** Raised letters over the door. */
  name?: string;
  desk?: boolean;
  /** Point in front of the door. */
  anchor?: string;
}

/** The side of a shell that looks most to the front; the longest one of several. */
export const frontOf = (shell: Shell): Face => shell.faces.reduce((a, f) => (Math.cos(f.heading) * 100 + f.length > Math.cos(a.heading) * 100 + a.length ? f : a));

/** Glazed entrance hall that can be walked into: columns, stone core with lifts, desk, lit ceiling, revolving door and canopy. Fills a plan from y = 0. */
export function groundHall(b: ModelBuilderApi, plan: readonly Vec2[], o: LobbySpec = {}): void {
  const { h = 8, wall = 'travertine', wallTint = '#cdb892', trim = '#c3c9cd', core = 0.5, canopy = true, desk = true, anchor = 'door.main' } = o;
  const shell = new Shell(() => plan, 0), front = frontOf(shell), size = extent(plan), door = front.length / 2, head = h - 1.1;
  const flat = (y: number, out = 0): Vec3[] => shell.ring(y, out).map(([x, z]): Vec3 => [x, y, z]);
  const rim = new Sheet();
  for (const f of shell.faces) belt(rim, shell, f, head, 1.1, 0.15);
  b.mat('metal-painted', trim);
  rim.draw(b);

  const cw = size.w * core, cd = size.d * core;
  if (b.lod > 0) {
    const pane = new Sheet();
    for (const f of shell.faces) patch(pane, shell, f, 0, f.length, 0, head, 0, [0, 0, f.length, head]);
    b.mat('glass-lit', '#ffdca6');
    pane.draw(b);
  } else {
    const glass = new Sheet(), bars = new Sheet(), dark = new Sheet();
    for (const f of shell.faces) {
      const free = f === front ? [[0, door - 2.6], [door + 2.6, f.length]] as const : [[0, f.length]] as const;
      for (const [s0, s1] of free) patch(glass, shell, f, s0, s1, 0.12, head, -0.05, [s0, 0, s1, head]);
      if (f === front) patch(glass, shell, f, door - 2.6, door + 2.6, 3.1, head, -0.05, [0, 0, 5, head]);
      const n = Math.max(1, Math.round(f.length / 3));
      for (let i = f.closed ? 1 : 0; i <= n; i++) {
        const s = (i / n) * f.length;
        if (f !== front || Math.abs(s - door) > 2.7) upright(bars, shell, f, s, 0.08, 0, head, 0.05, -0.12);
      }
      if (f === front) for (const s of [door - 2.6, door + 2.6]) upright(bars, shell, f, s, 0.14, 0, head, 0.08, -0.15);
      belt(bars, shell, f, 3.05, 0.1, 0.03, { inner: -0.1 });
      if (f !== front) belt(dark, shell, f, 0, 0.14, 0.06);
    }
    b.mat('glass', '#a9bfc6');
    glass.draw(b);
    b.mat('metal-painted', '#4a5257');
    bars.draw(b);
    b.mat('basalt');
    dark.draw(b);
    b.mat('granite', '#c2bdb3').polygon(flat(0.03));
    b.mat('stucco-white').polygon(flat(head).reverse());
    ceiling(b, size, head, core);
    b.at(size.x, 0, size.z, () => {
      b.mat(wall, wallTint).box(cw, head, cd, { skip: 'tb' });
      lifts(b, cw, cd);
      onyx(b, cw, cd, head);
    });
    columns(b, shell, head, trim);
  }

  // Walls with a gap for the door.
  for (const f of shell.faces) for (let i = 0; i + 1 < f.reach.length; i++) {
    const [s0, s1] = [f.reach[i]!, f.reach[i + 1]!];
    for (const [a, c] of f === front && s0 < door && s1 > door ? [[s0, door - 2.4], [door + 2.4, s1]] : [[s0, s1]]) {
      const [p, q] = [shell.point(f, a!, 0), shell.point(f, c!, 0)], l = Math.hypot(q[0] - p[0], q[2] - p[2]);
      if (l > 0.2) b.collideBox(l, h, 0.3, { x: (p[0] + q[0]) / 2, z: (p[2] + q[2]) / 2, ry: Math.atan2(q[2] - p[2], p[0] - q[0]) });
    }
  }
  b.collideBox(cw, h, cd, { x: size.x, z: size.z });

  const at = shell.point(front, door, 0);
  b.at({ x: at[0], z: at[2], ry: front.heading }, () => {
    if (b.lod < 2 && canopy) glassCanopy(b, { w: Math.min(14, front.length * 0.5), d: 5.5, y: Math.min(4.4, head - 0.6) });
    if (b.detail) {
      revolvingDoor(b);
      for (const x of [-2, 2]) b.mat('glass', '#a9bfc6').box(0.95, 2.6, 0.04, { x, y: 0.05 }).mat('steel').box(0.05, 1, 0.12, { x: x * 0.86, y: 0.7 });
      b.mat('steel').box(5.2, 0.35, 0.3, { y: 2.8 });
      if (desk) b.at(0, 0, Math.min((size.d * (1 - core)) / 2 - 2.4, 9), () => receptionDesk(b));
    }
    if (o.name && b.lod < 2) b.mat('lamp', '#fff4dc').text(o.name, 0.75, { y: head + 0.2, z: -0.15, depth: 0.12 });
    b.anchor(anchor, [0, 0, -3]);
    b.light([0, 3.9, -2.5], { color: '#ffe3b8', intensity: 160, range: 16, when: 'night' }).light([0, head - 1, 4], { color: '#ffdcab', intensity: 260, range: 24, when: 'night' });
  });
}

/** Long lamps under the ceiling between glass and core. */
function ceiling(b: ModelBuilderApi, s: ReturnType<typeof extent>, y: number, core: number): void {
  const places: Array<{ x: number; y: number; z: number; ry: number }> = [], [gx, gz] = [(s.w * (1 + core)) / 4, (s.d * (1 + core)) / 4];
  for (const side of [-1, 1]) {
    for (let x = -s.w / 2 + 4; x < s.w / 2 - 3; x += 3) places.push({ x: s.x + x, y, z: s.z + side * gz, ry: 0 });
    for (let z = -s.d / 2 + 6; z < s.d / 2 - 5; z += 3) places.push({ x: s.x + side * gx, y, z: s.z + z, ry: Math.PI / 2 });
  }
  b.mat('lamp', '#ffe9c8').instances(places, () => b.box(0.5, 0.06, 3.4, { y: -0.08, skip: 't' }));
}

function columns(b: ModelBuilderApi, shell: Shell, h: number, tint: string): void {
  const inside = new Shell(() => grow(shell.plan, -1.6), 0), places: Array<{ x: number; z: number }> = [];
  for (const f of inside.faces) {
    const n = Math.max(1, Math.round(f.length / 9));
    for (let i = 0; i < n; i++) {
      const p = inside.point(f, (i / n) * f.length, 0);
      places.push({ x: p[0], z: p[2] });
      b.collideCylinder(0.45, h, { x: p[0], z: p[2] });
    }
  }
  b.mat('metal-painted', tint).instances(places, () => b.cylinder(0.45, h, { segments: 14, caps: false }));
}

/** Back-lit stone panels high on the core: they make the hall glow at night without a real lamp. */
function onyx(b: ModelBuilderApi, w: number, d: number, h: number): void {
  if (h < 4) return;
  for (const [ry, len, out] of [[0, w, d], [Math.PI, w, d], [Math.PI / 2, d, w], [-Math.PI / 2, d, w]] as const) b.at({ ry }, () => {
    const n = Math.max(1, Math.floor(len / 2.6)), low = 3.1;
    b.mat('glass-lit', '#ffcf8f').repeat(n, [len / n, 0, 0], () => b.box(len / n - 0.35, h - low - 0.35, 0.06, { x: (len / n - len) / 2, y: low, z: -out / 2 - 0.03, skip: 'k' }));
    b.mat('lamp', '#ffdca8').box(len - 0.4, 0.05, 0.05, { y: 0.12, z: -out / 2 - 0.04, skip: 'k' });
  });
}

/** Lift doors in the front and back of the core. */
function lifts(b: ModelBuilderApi, w: number, d: number): void {
  const n = Math.max(2, Math.min(6, Math.floor((w - 4) / 2.6)));
  for (const ry of [0, Math.PI]) b.at({ ry }, () => {
    for (let i = 0; i < n; i++) if (n < 4 || Math.abs(i - (n - 1) / 2) > 0.6) b.at((i - (n - 1) / 2) * 2.6, 0, -d / 2, () => {
      b.mat('basalt').box(1.7, 2.7, 0.08, { z: -0.04, skip: 'kb' }).mat('steel').box(0.62, 2.3, 0.05, { x: -0.33, z: -0.09, skip: 'kb' }).box(0.62, 2.3, 0.05, { x: 0.33, z: -0.09, skip: 'kb' });
      b.mat('led-white').box(0.3, 0.12, 0.03, { y: 2.45, z: -0.09, skip: 'k' });
    });
  });
}

/** Reception desk with a lit front; the guests stand at -Z. */
export function receptionDesk(b: ModelBuilderApi, o: { w?: number } = {}): void {
  const { w = 5 } = o;
  b.mat('marble').box(w, 1.05, 0.5, { y: 0.03, bevel: 0.02 }).mat('wood-dark').box(w - 0.3, 0.05, 1, { y: 1.08, z: 0.2 }).mat('lamp', '#ffd9a0').box(w - 0.2, 0.06, 0.02, { y: 0.14, z: -0.26 });
  for (const x of [-w * 0.25, w * 0.25]) b.mat('black').box(0.55, 0.35, 0.04, { x, y: 1.2, z: 0.3 });
  b.collideBox(w, 1.1, 0.9, { z: 0.2 }).anchor('npc.reception', [0, 0, 1.1], 0);
}

/** Revolving door in a glass drum; its middle stands in the wall at z = 0. The wings are the node `door.revolving`. */
export function revolvingDoor(b: ModelBuilderApi, o: { r?: number; h?: number; node?: boolean } = {}): void {
  const { r = 1.35, h = 2.5, node = false } = o;
  b.mat('steel').cylinder(r + 0.08, 0.3, { y: h, segments: 24 }).mat('granite', '#77736c').cylinder(r, 0.04, { segments: 24 });
  b.mat('glass', '#a9bfc6');
  for (const start of [-0.75, Math.PI - 0.75]) b.cylinder(r, h, { start, sweep: 1.5, caps: false, segments: 24 });
  const wings = (): void => {
    for (let i = 0; i < 4; i++) b.at({ ry: (i * Math.PI) / 2 + 0.5 }, () => b.mat('glass', '#a9bfc6').box(0.03, h - 0.1, r - 0.1, { y: 0.05, z: -r / 2 }).mat('steel').box(0.06, 0.08, r - 0.1, { y: 1, z: -r / 2 }));
    b.mat('steel').cylinder(0.05, h, { segments: 8 });
  };
  if (node) b.node('door.revolving', [0, 0, 0], wings);
  else wings();
}

/** Flat canopy of glass and steel that hangs from rods; the wall is at z = 0. `y` = underside. */
export function glassCanopy(b: ModelBuilderApi, o: { w?: number; d?: number; y?: number } = {}): void {
  const { w = 8, d = 3.5, y = 3.6 } = o;
  b.mat('metal-painted', '#4a5257').box(w, 0.28, 0.12, { y, z: -d }).box(0.12, 0.28, d, { x: -w / 2, y, z: -d / 2 }).box(0.12, 0.28, d, { x: w / 2, y, z: -d / 2 });
  b.mat('glass', '#8fb0b8').box(w, 0.04, d, { y: y + 0.2, z: -d / 2 });
  if (!b.detail) return;
  const n = Math.max(2, Math.round(w / 2.4));
  b.mat('metal-painted', '#4a5257').repeat(n - 1, [w / n, 0, 0], () => b.box(0.1, 0.22, d, { x: w / n - w / 2, y, z: -d / 2 }));
  b.mat('lamp', '#fff0d2').repeat(n, [w / n, 0, 0], () => b.box(0.22, 0.03, 0.22, { x: w / n / 2 - w / 2, y: y + 0.12, z: -d * 0.6 }));
  b.mat('steel');
  for (const x of [-w * 0.36, w * 0.36]) b.tube([[x, y + 0.28, -d * 0.8], [x, y + 2.4, 0]], 0.05, { segments: 5 });
}
