import type { Vec2, Vec3 } from '@contracts';
import { escalator } from '../towers/escalator.ts';
import { stairFlight, liftTower } from './footbridge.ts';
import { type B, copies, fit, glassPane, plate, spread, thick } from './parts.ts';
import { TRANSIT, metroSymbol, metroTotem } from './symbol.ts';

export interface MetroEntranceOptions {
  name?: string;
  lines?: ReadonlyArray<readonly [id: string, color: string]>;
  /** `arched` glass vault, `flat` floating slab over glass walls, `open` railings only, as on narrow pavements. */
  style?: 'arched' | 'flat' | 'open';
  /** Depth of the lower landing under the pavement. */
  depth?: number;
  /** One escalator up and one down beside the stairs. */
  escalators?: boolean;
  stairs?: number;
  totem?: boolean;
  lift?: boolean;
  color?: string;
}

/** Size of the opening in the ground under a `metroEntrance`: it starts at z = 0 and runs to +Z. The terrain has to be open there. */
export function metroPit(o: MetroEntranceOptions = {}): { w: number; l: number; depth: number } {
  const { depth = 5, escalators = true, stairs = 2.6 } = o, half = Math.round(depth / 2 / 0.165);
  const flight = 2 * half * 0.3 + 1.5, moving = depth / Math.tan(Math.PI / 6) + 2.4;
  return { w: stairs + (escalators ? 3.4 : 0.4), l: Math.max(flight, escalators ? moving : 0) + 3.4, depth };
}

/** Entrance of a metro station: stairs and two escalators into a lit granite pit under a glass canopy, totem with the invented M, glass lift tower; people come from -Z. */
export function metroEntrance(b: B, o: MetroEntranceOptions = {}): void {
  const { name = 'ÇINARALTI', style = 'arched', depth = 5, escalators = true, stairs = 2.6, totem = true, lift = true, color = TRANSIT.metro } = o, { w, l } = metroPit(o), hw = w / 2, steel = '#5a646a';
  const lines = o.lines ?? [['M2', '#0b8a4a']];
  // Kerb wall round the pit with glass on it; the front stays open.
  b.mat('granite', '#8f8b86').box(0.3, 0.45, l, { x: -hw - 0.15, z: l / 2 }).box(0.3, 0.45, l, { x: hw + 0.15, z: l / 2 }).box(w + 0.6, 0.45, 0.3, { z: l + 0.15 });
  b.collideBox(0.3, 1.5, l, { x: -hw - 0.15, z: l / 2 }).collideBox(0.3, 1.5, l, { x: hw + 0.15, z: l / 2 }).collideBox(w + 0.6, 1.5, 0.3, { z: l + 0.15 });
  if (b.lod === 2) {
    if (style !== 'open') b.mat('window').box(w + 0.6, 2.8, l + 1.5, { z: l / 2 - 0.4 });
    return;
  }
  pit(b, w, l, depth, name, lines);
  const xs = hw - stairs / 2 - 0.15;
  b.at(xs, 0, 0, (c) => {
    // `stairFlight` climbs to +Z; seen from the pavement it goes down.
    const half = Math.round(depth / 2 / 0.165);
    c.at({ y: -depth, z: 2 * half * 0.3 + 1.5, ry: Math.PI }, (d) => { stairFlight(d, { rise: depth, w: stairs - 0.3, color: '#6c767b' }); });
  });
  if (escalators) for (const x of [-hw + 0.8, -hw + 2.25]) b.at({ x, y: -depth, z: depth / Math.tan(Math.PI / 6) + 2.4, ry: Math.PI }, (c) => { escalator(c, { rise: depth, w: 0.9 }); });
  b.mat('line-yellow', '#dcae35').box(w, 0.015, 0.6, { z: -0.6, skip: 'b' });
  if (style === 'open') {
    b.mat('metal-painted', steel).balustrade([[-hw - 0.15, 0.45, 0], [-hw - 0.15, 0.45, l + 0.15], [hw + 0.15, 0.45, l + 0.15], [hw + 0.15, 0.45, 0]], { h: 0.8, post: 1.6, style: 'glass' });
    for (const s of [-1, 1]) b.at(s * (hw + 0.15), 0.45, 0.1, (c) => { c.mat('metal-painted', steel).cylinder(0.05, 2.4, { segments: 8 }).mat('lamp').sphere(0.2, { y: 2.35, segments: 10 }); });
  } else canopy(b, w + 0.6, l + 1.8, style, steel, color, name);
  if (totem) b.at({ x: hw + 1.5, z: -0.9 }, (c) => metroTotem(c, { name, lines, color }));
  if (lift) b.at({ x: -hw - 2.6, z: 2 }, (c) => liftTower(c, { rise: 0.02 }));
  b.anchor('door.main', [0, 0, -1.5]).anchor('hall', [0, -depth, l - 1], Math.PI);
}

function pit(b: B, w: number, l: number, depth: number, name: string, lines: ReadonlyArray<readonly [string, string]>): void {
  const hw = w / 2;
  b.mat('granite', '#b7b2aa').quad([hw, -depth, 0], [hw, 0.2, 0], [hw, 0.2, l], [hw, -depth, l]).quad([-hw, -depth, l], [-hw, 0.2, l], [-hw, 0.2, 0], [-hw, -depth, 0]);
  b.mat('granite', '#9d9992').quad([hw, -depth, l], [hw, 0.2, l], [-hw, 0.2, l], [-hw, -depth, l]);
  b.mat('terrazzo', '#c9c5bb').box(w, 0.1, l, { y: -depth - 0.1, z: l / 2 }).collideBox(w, 0.2, l, { y: -depth - 0.2, z: l / 2 });
  // Doorway of the concourse in the end wall.
  b.mat('steel').box(w - 0.6, 2.9, 0.08, { y: -depth, z: l - 0.04 }).mat('led-white', '#dfeeee').box(w - 0.9, 2.6, 0.06, { y: -depth, z: l - 0.1 }).mat('black').box(w - 1.4, 2.35, 0.06, { y: -depth, z: l - 0.14 });
  if (!b.detail) return;
  b.sign(`${name}  ·  ${lines.map((p) => p[0]).join('  ')}`, Math.min(w - 1, 4.6), 0.4, { y: -depth + 3.05, z: l - 0.05, background: TRANSIT.metro, color: '#ffffff', glow: 1 });
  for (const s of [-1, 1]) for (const z of [l * 0.35, l * 0.7]) b.mat('lamp', '#fff4df').box(0.04, 0.14, l * 0.26, { x: s * (hw - 0.03), y: -depth * (z / l) + 2, z });
  b.light([0, -depth + 2.6, l - 2], { color: '#f2f6ff', intensity: 160, range: 12, when: 'always' });
}

function canopy(b: B, w: number, l: number, style: 'arched' | 'flat', steel: string, color: string, name: string): void {
  const hw = w / 2, z0 = -1.6, eave = 2.45, ribs = fit(l, 2.2, 0.08).map((z) => z + z0 + l / 2);
  // Side glass between the ribs, from the kerb to the eaves.
  for (const s of [-1, 1]) for (let i = 1; i < ribs.length; i++) {
    const a = ribs[i - 1]!, e = ribs[i]!;
    if (e < 0.4) continue;
    glassPane(b, e - a - 0.08, eave - 0.5, { x: s * (hw - 0.15), y: 0.45, z: (a + e) / 2, ry: Math.PI / 2, cap: false });
  }
  glassPane(b, w - 0.3, eave - 0.5, { y: 0.45, z: z0 + l - 0.1, cap: false });
  if (style === 'arched') {
    const n = b.lod ? 6 : 12, a0 = 0.32, R = hw / Math.cos(a0), cy = eave - R * Math.sin(a0) * 0.62;
    const curve = Array.from({ length: n + 1 }, (_, i): Vec2 => { const a = a0 + ((Math.PI - 2 * a0) * i) / n; return [R * Math.cos(a), cy + R * Math.sin(a) * 0.62]; });
    b.mat('glass', '#a3c3c6');
    plate(b, thick(curve, 0.03), l, { z: z0 + l });
    copies(b, ribs.map((z) => ({ x: 0, z })), (c) => {
      c.mat('metal-painted', steel);
      plate(c, thick(curve.map(([x, y]): Vec2 => [x * 0.99, y - 0.17]), 0.16), 0.1, { z: 0.05 });
      c.mirrorX((d) => d.box(0.12, eave, 0.12, { x: hw - 0.1 }));
    });
    b.mat('metal-painted', steel);
    for (const k of [0, 3, 6, 9, 12]) { const p = curve[Math.round((k / 12) * n)]!; b.box(0.08, 0.08, l, { x: p[0], y: p[1] - 0.08, z: z0 + l / 2 }); }
    // Header with the name over the open front.
    b.mat('metal-painted', color).box(w * 0.86, 0.5, 0.12, { y: eave + 0.05, z: z0 });
    b.at({ y: eave + 0.62, z: z0 }, (c) => metroSymbol(c, 1.0, { color }));
  } else {
    b.mat('metal-painted', '#e4e7e7').box(w + 1, 0.32, l + 1, { y: eave + 0.1, z: z0 + l / 2 - 0.3, bevel: b.detail ? 0.04 : 0 });
    b.mat('metal-painted', color).box(w + 1.04, 0.5, 0.1, { y: eave + 0.02, z: z0 - 0.82 });
    copies(b, ribs.map((z) => ({ x: 0, z })), (c) => c.mat('metal-painted', steel).mirrorX((d) => d.box(0.12, eave + 0.1, 0.12, { x: hw - 0.1 })));
    b.at({ y: eave + 0.42, z: z0 - 0.5 }, (c) => metroSymbol(c, 1.1, { color }));
  }
  b.sign(name, Math.min(w * 0.7, name.length * 0.34), 0.34, { y: eave + (style === 'arched' ? 0.13 : 0.1), z: style === 'arched' ? z0 - 0.07 : z0 - 0.89, background: color, color: '#ffffff', glow: 1 });
  if (b.detail) for (const z of fit(l, 5, 2.4)) { b.mat('lamp').box(0.14, 0.06, 1.3, { y: eave + (style === 'arched' ? 0.68 : 0.04), z: z + z0 + l / 2 }); b.light([0, eave, z + z0 + l / 2], { color: '#fff3df', intensity: 90, range: 11, when: 'night' }); }
}

/** Free-standing metro entrance building without a pit: glazed pavilion with a floating roof, gates and escalator hoods visible behind the glass; needs no hole in the terrain. */
export function metroPavilion(b: B, o: { name?: string; w?: number; d?: number; h?: number; color?: string; lines?: ReadonlyArray<readonly [id: string, color: string]> } = {}): void {
  const { name = 'ÇINARALTI', w = 18, d = 12, h = 5.2, color = TRANSIT.metro, lines = [['M2', '#0b8a4a'], ['M7', '#d8628f']] } = o;
  b.mat('metal-painted', '#e6e9e9').box(w + 3.4, 0.45, d + 3.4, { y: h, z: -0.7, bevel: b.detail ? 0.06 : 0 });
  b.mat('concrete', '#bdb9b0').box(w, h, 0.35, { z: d / 2 - 0.18 }).collideBox(w, h, 0.4, { z: d / 2 - 0.18 });
  if (b.lod === 2) return void b.mat('window').box(w, h, d - 0.4, { z: -0.2 });
  b.mat('terrazzo', '#cfcbc1').box(w, 0.04, d, { skip: 'b' });
  const pane = (len: number, at: Vec3, ry: number, open = 0): void => void b.at({ x: at[0], z: at[2], ry }, (c) => {
    const n = Math.round(len / 1.9), step = len / n;
    for (const x of spread(n, step)) { if (Math.abs(x) > open / 2) { glassPane(c, step - 0.08, h - 0.05, { x, cap: false }); c.collideBox(step, h, 0.1, { x }); } else glassPane(c, step - 0.08, h - 2.75, { x, y: 2.7, cap: false }); }
    c.mat('metal-painted', '#4b545a');
    for (const x of spread(n + 1, step)) if (Math.abs(x) >= open / 2 - 0.1) c.box(0.08, h, 0.16, { x });
    c.box(len, 0.1, 0.16, { y: 2.62 });
  });
  pane(w, [0, 0, -d / 2 + 0.1], 0, 5.8);
  pane(d - 0.4, [-w / 2 + 0.08, 0, 0], Math.PI / 2);
  pane(d - 0.4, [w / 2 - 0.08, 0, 0], -Math.PI / 2);
  b.mat('metal-painted', '#4b545a');
  for (const x of [-w / 2 - 0.9, w / 2 + 0.9]) b.cylinder(0.14, h, { x, z: -d / 2 - 1.4, segments: 12 }).collideCylinder(0.16, h, { x, z: -d / 2 - 1.4 });
  // Hood of the way down in the back half.
  b.mat('granite', '#aaa59c').box(w * 0.5, 2.7, 0.3, { z: d * 0.18 }).mat('black').box(w * 0.5 - 0.8, 2.3, 0.05, { z: d * 0.18 - 0.16 }).mat('metal-painted', color).box(w * 0.5, 0.5, 0.12, { y: 2.7, z: d * 0.18 });
  b.mat('metal-painted', color).box(w + 3.42, 0.62, 0.1, { y: h - 0.08, z: -d / 2 - 2.42 });
  b.sign(name, Math.min(w * 0.45, name.length * 0.52), 0.48, { y: h - 0.01, z: -d / 2 - 2.48, background: color, color: '#ffffff', glow: 1 });
  b.at(-w * 0.32, h + 0.45, -d / 2 - 1.9, (c) => metroSymbol(c, 1.7, { color }));
  b.sign(lines.map((p) => p[0]).join('   '), 2.4, 0.4, { y: 2.75, z: d * 0.18 - 0.07, background: color, color: '#ffffff', glow: 1 });
  if (b.detail) for (const x of spread(3, w / 3.2)) { b.mat('lamp').box(0.2, 0.05, d * 0.7, { x, y: h - 0.06 }); b.light([x, h - 0.4, 0], { color: '#fff4e2', intensity: 110, range: 13, when: 'night' }); }
  b.anchor('door.main', [0, 0, -d / 2 - 1.5]).anchor('hall', [0, 0, d * 0.05], Math.PI);
}
