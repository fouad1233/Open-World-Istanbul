import type { ModelBuilderApi, Vec2 } from '@contracts';
import { archFrame, face, type Surface, SURF, use } from './shapes.ts';

/** `latin`; `orthodox` with three bars; `armenian` with flared ends; `trefoil` with knobs. */
export type CrossStyle = 'latin' | 'orthodox' | 'armenian' | 'trefoil';

/** Cross of height `h` standing on y = 0. */
export function cross(b: ModelBuilderApi, h: number, opts: { style?: CrossStyle; material?: Surface } = {}): void {
  const style = opts.style ?? 'latin', t = Math.max(0.06, h * 0.08);
  use(b, opts.material ?? SURF.gold);
  if (b.lod === 2) return void b.box(t * 1.5, h, t * 1.5, { skip: 'b' });
  b.box(t, h, t * 0.7);
  b.box(h * 0.6, t, t * 0.7, { y: h * 0.64 });
  if (b.lod) return;
  if (style === 'orthodox') {
    b.box(h * 0.28, t * 0.8, t * 0.7, { y: h * 0.83 });
    b.at({ y: h * 0.28, rz: 0.4 }, (c) => c.box(h * 0.3, t * 0.8, t * 0.7));
  }
  const ends: Vec2[] = [[0, h], [-h * 0.3, h * 0.64 + t / 2], [h * 0.3, h * 0.64 + t / 2]];
  for (const [x, y] of ends) {
    if (style === 'trefoil') b.sphere(t * 0.9, { x, y: y - t * 0.9, segments: 6 });
    else if (style === 'armenian') b.box(x ? t : t * 2.2, x ? t * 2.2 : t, t * 0.72, { x, y: x ? y - t * 1.1 : y - t });
  }
}

/** Bronze bell hung at y = 0 (its crown), `r` = radius of the mouth. */
export function bell(b: ModelBuilderApi, r: number): void {
  if (b.lod) return;
  b.mat('brass', '#8a6a36');
  b.lathe([[r, -r * 1.5], [r * 0.82, -r * 1.3], [r * 0.6, -r * 0.6], [r * 0.5, -r * 0.15], [0, 0]], { segments: 10, caps: false });
  b.cylinder(r * 0.06, r * 1.72, { y: -r * 1.75, segments: 5 });
}

/** Two iron leaves of pickets with spear heads in a w x h opening, centred, on z = 0. */
export function ironGate(b: ModelBuilderApi, w: number, h: number, opts: { open?: boolean; gilded?: boolean } = {}): void {
  use(b, SURF.iron);
  if (b.lod === 2) return void (opts.open ? undefined : b.box(w, h, 0.06, { skip: 'b' }));
  const n = Math.max(2, Math.round(w / (b.lod ? 0.5 : 0.18)));
  for (const side of [-1, 1]) {
    const hinge = (side * w) / 2;
    b.at({ x: hinge, ry: opts.open ? side * 1.35 : 0 }, (c) => {
      for (let i = 0; i < n / 2; i++) {
        const x = -side * ((i + 0.5) * w) / n;
        const ph = h * (0.86 + 0.14 * Math.sin((Math.PI / 2) * ((i + 0.5) / (n / 2))));
        c.box(0.035, ph, 0.035, { x, skip: 'b' });
        if (c.lod === 0) use(c, opts.gilded ? SURF.gold : SURF.iron).cone(0.05, 0.16, { x, y: ph, segments: 4 });
        use(c, SURF.iron);
      }
      for (const y of [0.18, h * 0.55, h * 0.8]) c.box(w / 2, 0.06, 0.05, { x: (-side * w) / 4, y });
    });
  }
  if (!opts.open) b.collideBox(w, h, 0.2);
}

/** Precinct wall with coping and a gate. */
export interface PrecinctOptions {
  length: number;
  h?: number;
  /** Gate width; 0 = none. */
  gate?: number;
  /** Centre of the gate from the middle of the wall. */
  gateX?: number;
  surface?: Surface;
  /** Arch with a cross over the gate. */
  arch?: boolean;
  open?: boolean;
}

/** High wall that hides a parish church from the street, with an arched gate and iron leaves. Front on z = 0. */
export function precinctWall(b: ModelBuilderApi, o: PrecinctOptions): void {
  const h = o.h ?? 3.6, gate = o.gate ?? 2.4, gx = o.gateX ?? 0, t = 0.5, L = o.length;
  const surface = o.surface ?? SURF.stone;
  const runs: Array<[number, number]> = gate > 0 ? [[-L / 2, gx - gate / 2 - 0.5], [gx + gate / 2 + 0.5, L / 2]] : [[-L / 2, L / 2]];
  for (const [a, c] of runs) {
    if (c - a <= 0.05) continue;
    use(b, surface).box(c - a, h, t, { x: (a + c) / 2, z: t / 2, skip: 'b' });
    if (b.lod < 2) use(b, SURF.pale).box(c - a + 0.1, 0.18, t + 0.2, { x: (a + c) / 2, y: h, z: t / 2 });
    b.collideBox(c - a, h, t, { x: (a + c) / 2, z: t / 2 });
  }
  if (gate <= 0) return;
  const gh = Math.max(2.8, h * 0.85);
  use(b, SURF.pale);
  for (const s of [-1, 1]) b.box(0.55, gh + 0.6, t + 0.25, { x: gx + s * (gate / 2 + 0.27), z: t / 2, skip: 'b' }).collideBox(0.55, gh, t, { x: gx + s * (gate / 2 + 0.27), z: t / 2 });
  b.at({ x: gx, z: t / 2 }, (c) => ironGate(c, gate, gh - (o.arch === false ? 0 : gate * 0.4), { open: o.open ?? false }));
  if (o.arch === false) return;
  use(b, SURF.pale);
  b.box(gate + 1.1, 0.5, t + 0.25, { x: gx, y: gh + 0.6, z: t / 2 });
  archFrame(b, gate, gh + 0.6, 'round', 0.3, 0.2, gx, 0, -0.02);
  b.at(gx, gh + 1.1, t / 2, (c) => cross(c, 0.9, { material: SURF.pale }));
}

/** Marble grave: a slab with a headstone or cross; `kind` 0..3. */
export function marbleGrave(b: ModelBuilderApi, kind = 0): void {
  if (b.lod === 2) return;
  use(b, SURF.marble);
  b.box(0.9, 0.22, 1.9, { z: 0.95, skip: 'b', bevel: 0.03 });
  if (kind === 0) b.at(0, 0, 0, (c) => cross(c, 1.4, { material: SURF.marble }));
  else if (kind === 3) b.cylinder(0.2, 1.5, { segments: 8 }).sphere(0.22, { y: 1.45, segments: 8 });
  else {
    b.box(0.75, 0.9, 0.14, { skip: 'b' });
    b.box(0.5, 0.25, 0.14, { y: 0.9, skip: 'b' });
    if (kind === 2 && b.detail) b.at(0, 1.15, 0, (c) => cross(c, 0.45, { material: SURF.marble }));
  }
}

/** Rows of marble graves of an old community on a w x d plot, centred. */
export function cemetery(b: ModelBuilderApi, o: { width: number; depth: number }): void {
  if (b.lod === 2) return;
  const places: Array<Array<{ x: number; z: number; ry: number }>> = [[], [], [], []];
  for (let z = -o.depth / 2 + 0.4; z < o.depth / 2 - 1.8; z += 2.6) for (let x = -o.width / 2 + 0.7; x < o.width / 2 - 0.6; x += 1.5) {
    if (b.random() < 0.18) continue;
    places[Math.floor(b.random() * 4)]!.push({ x: x + b.random(-0.15, 0.15), z, ry: b.random(-0.06, 0.06) });
  }
  places.forEach((p, kind) => b.instances(p, (c) => marbleGrave(c, kind)));
}

/** Six-pointed star of two triangles, radius `r`, centred at (x, y) on a wall face. */
export function starOfDavid(b: ModelBuilderApi, r: number, x = 0, y = 0, z = 0, material: Surface = SURF.gold): void {
  if (b.lod === 2) return;
  use(b, material);
  const t = r * 0.14;
  for (let i = 0; i < 6; i++) {
    b.at({ x, y, z: z - 0.05, rz: (i * Math.PI) / 3 }, (c) => c.box(r * 1.73, t, 0.06, { y: r * 0.5 - t / 2 }));
  }
}

/** The two tablets of the Law with their lines, foot at (x, y). */
export function tablets(b: ModelBuilderApi, h: number, x = 0, y = 0, z = 0): void {
  if (b.lod === 2) return;
  const w = h * 0.42;
  for (const s of [-1, 1]) {
    use(b, SURF.marble);
    const cx = x + s * (w / 2 + 0.02), k = h - w / 2;
    face(b, [[-w / 2, 0], [-w / 2, k], [-w * 0.35, k + w * 0.36], [0, h], [w * 0.35, k + w * 0.36], [w / 2, k], [w / 2, 0]], cx, y, z - 0.08);
    b.box(w, k, 0.07, { x: cx, y, z: z - 0.035, skip: 'bfk' });
    if (b.lod) continue;
    use(b, SURF.gold);
    for (let i = 0; i < 5; i++) b.box(w * 0.6, h * 0.035, 0.03, { x: cx, y: y + h * (0.14 + i * 0.13), z: z - 0.09 });
  }
}
