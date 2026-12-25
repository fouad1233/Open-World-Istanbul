import type { Vec2, Vec3 } from '@contracts';
import { departureBoard } from '../props/street/stops.ts';
import { footbridge } from './footbridge.ts';
import { catenaryPortal, overheadLine } from './lines.ts';
import { type B, PLATFORM, bar, copies, fit, glassPane, lampLine, plate, platformBench, spread } from './parts.ts';
import { TRANSIT, nameBoard } from './symbol.ts';

export interface TrackOptions {
  length?: number;
  /** `ballast` sleepers in gravel, `slab` concrete of tunnels, `street` grooved rails in paving, `none` rails only. */
  bed?: 'ballast' | 'slab' | 'street' | 'none';
  /** Depth of the bed under the rail head. */
  depth?: number;
}

/** Straight track along z, standard gauge, head of the rail at y = 0; the bed lies below. */
export function railTrack(b: B, o: TrackOptions = {}): void {
  const { length = 60, bed = 'ballast', depth = 0.55 } = o;
  if (bed === 'ballast') { b.mat('gravel', '#85807a'); bar(b, [[-2.1, -depth], [2.1, -depth], [1.55, -0.2], [-1.55, -0.2]], length); }
  if (bed === 'slab') b.mat('concrete-dark', '#6b6964').box(2.9, 0.3, length, { y: -0.45 });
  if (bed === 'street') b.mat('plaza-stone', '#a39c90').box(2.8, 0.2, length, { y: -0.215 });
  if (b.lod === 2) return;
  if (b.detail && (bed === 'ballast' || bed === 'slab')) copies(b, fit(length, 0.65, 0.3).map((z) => ({ x: 0, y: -0.24, z })), (c) => {
    c.mat('concrete', '#a5a199').box(bed === 'slab' ? 2.2 : 2.6, 0.1, 0.26, { skip: 'b' });
  });
  const h = bed === 'street' ? 0.03 : 0.17;
  for (const x of [-0.7525, 0.7525]) {
    b.mat('steel', '#a9a7a3').box(0.07, 0.04, length, { x, y: -0.04 });
    if (b.detail && bed !== 'street') b.mat('rust', '#6d4a38').box(0.03, h - 0.04, length, { x, y: -h }).box(0.14, 0.02, length, { x, y: -h });
    if (b.detail && bed === 'street') b.mat('black').box(0.045, 0.006, length, { x: x - Math.sign(x) * 0.06, y: -0.016 });
  }
}

/** Buffer stop at the end of a track: red and white beam on two rail frames with a lamp; trains arrive from -Z. */
export function bufferStop(b: B): void {
  if (b.lod === 2) return;
  b.mat('metal-painted', '#3b3f43').mirrorX((c) => c.at({ x: 0.7525, z: 0.9, rx: 0.62 }, (d) => d.box(0.12, 1.25, 0.12)).at(0.7525, 0, 0, (d) => d.box(0.14, 1.25, 0.14)));
  for (let i = 0; i < 6; i++) b.mat('metal-painted', i % 2 ? '#c8202a' : '#f1efe8').box(0.42, 0.34, 0.2, { x: (i - 2.5) * 0.42, y: 0.86, z: -0.1 });
  for (const x of [-0.875, 0.875]) b.mat('rubber').at({ x, y: 1.03, z: -0.2, rx: -Math.PI / 2 }, (c) => c.cylinder(0.2, 0.12, { segments: 12 }));
  b.mat('led-red').box(0.14, 0.14, 0.06, { y: 1.25, z: -0.05 });
  b.collideBox(2.6, 1.3, 1.2, { z: 0.4 });
}

export interface PlatformOptions {
  length?: number;
  width?: number;
  /** Top over the rail head. */
  h?: number;
  /** Sides with a track: tactile strip, warning line and overhanging coping there. */
  edges?: 'both' | 'left' | 'right' | 'none';
  mat?: string;
  color?: string;
  /** Ramps at the ends, any of `n` (-Z) and `s`. */
  ramps?: string;
  /** Underside of the body below the rail head. */
  foot?: number;
}

/** Platform along z, rail head at y = 0: paving, coping, white line and yellow tactile strip. `left` is the side at +X, seen in the direction of -Z it lies on the right. */
export function railPlatform(b: B, o: PlatformOptions = {}): void {
  const { length = 60, width = 6, h = PLATFORM.suburban.h, edges = 'both', mat = 'paving-slab', color, ramps = '', foot = 0.55 } = o;
  const lip = 0.12, sides = edges === 'both' ? [-1, 1] : edges === 'left' ? [1] : edges === 'right' ? [-1] : [];
  b.mat('concrete', '#a7a399').box(width - 2 * lip, h + foot - 0.12, length, { y: -foot, skip: 'b' });
  b.mat(mat, color).box(width, 0.12, length, { y: h - 0.12 });
  b.collideBox(width, h + foot, length, { y: -foot });
  if (b.lod < 2) for (const s of sides) {
    const x = (s * width) / 2;
    b.mat('kerb', '#c9c6be').box(0.35, 0.012, length, { x: x - s * 0.175, y: h, skip: 'b' });
    b.mat('line-yellow', '#dcae35').box(0.4, 0.016, length, { x: x - s * 0.75, y: h, skip: 'b' });
    if (b.detail) for (const k of [-0.12, 0, 0.12]) b.box(0.05, 0.022, length, { x: x - s * 0.75 + k, y: h, skip: 'b' });
  }
  for (const end of ramps) {
    const s = end === 'n' ? -1 : 1, run = h * 9;
    b.mat(mat, color);
    b.at({ z: (s * length) / 2, ry: s < 0 ? 0 : Math.PI }, (c) => c.solid((d) => {
      const w = width / 2 - lip, q: Vec3[] = [[w, h, 0], [w, 0, -run], [-w, 0, -run], [-w, h, 0]];
      d.quad(q[0]!, q[1]!, q[2]!, q[3]!).mat('concrete', '#a7a399').polygon([[w, h, 0], [w, -foot, 0], [w, -foot, -run], [w, 0, -run]]).polygon([[-w, h, 0], [-w, 0, -run], [-w, -foot, -run], [-w, -foot, 0]]);
    }));
  }
}

export type CanopyStyle = 'butterfly' | 'gable' | 'cast-iron' | 'arch' | 'flat';

export interface CanopyOptions {
  length?: number;
  width?: number;
  /** Clear height under the edges. */
  h?: number;
  style?: CanopyStyle;
  /** Distance of the posts. */
  step?: number;
  color?: string;
  roof?: string;
  lights?: boolean;
}

/** Outline (x, y) of the roof of a canopy, underside at 0. */
function canopyOutline(style: CanopyStyle, w: number): Vec2[] {
  const t = 0.14, e = w / 2;
  if (style === 'butterfly') return [[-e, 0.55], [0, 0], [e, 0.55], [e, 0.55 + t], [0, t], [-e, 0.55 + t]];
  if (style === 'flat') return [[-e, 0.05], [e, 0.05], [e, 0.32], [-e, 0.32]];
  if (style === 'arch') { const c = Array.from({ length: 9 }, (_, i): Vec2 => { const x = -e + (w * i) / 8; return [x, w * 0.16 * (1 - (x / e) ** 2)]; }); return [...c, ...c.map(([x, y]): Vec2 => [x, y + t]).reverse()]; }
  const rise = style === 'gable' ? w * 0.14 : w * 0.2;
  return [[-e, 0], [0, rise], [e, 0], [e, t], [0, rise + t], [-e, t]];
}

/** Roof over a platform along z, floor at y = 0: modern `butterfly`, `arch` and `flat`, plain `gable`, or `cast-iron` columns with scrolls and a wooden valance. */
export function platformCanopy(b: B, o: CanopyOptions = {}): void {
  const { length = 60, width = 6, h = 3.6, style = 'butterfly', step = style === 'cast-iron' ? 6 : 9, lights = true } = o, old = style === 'cast-iron';
  const color = o.color ?? (old ? '#2f4a3d' : '#5b666d'), roof = o.roof ?? (old ? 'lead' : 'metal-painted');
  b.mat(roof, old ? undefined : '#d5d9da').at(0, h, 0, (c) => bar(c, canopyOutline(style, width), length));
  const zs = fit(length, step, Math.min(3, step / 2)), two = style === 'arch' || (style === 'flat' && width > 5), xs = two ? [-width * 0.3, width * 0.3] : [0];
  const top = h + (style === 'arch' ? width * 0.1 : old ? width * 0.2 : style === 'gable' ? width * 0.14 : 0.05);
  if (b.lod === 2) return;
  copies(b, zs.map((z) => ({ x: 0, z })), (c) => {
    c.mat(old ? 'iron-black' : 'metal-painted', color);
    for (const x of xs) {
      if (old) {
        c.cylinder(0.1, top, { x, segments: c.detail ? 10 : 5 });
        if (!c.detail) continue;
        c.cylinder(0.2, 0.5, { x, top: 0.13, segments: 10 }).cylinder(0.13, 0.3, { x, y: h - 0.75, top: 0.2, segments: 10 });
        for (const s of [-1, 1]) {
          c.tube([[s * 0.1, h - 0.9, 0], [s * width * 0.13, h - 0.62, 0], [s * width * 0.25, h - 0.05 + width * 0.05, 0]], 0.035, { segments: 5, elbow: 0.3 });
          c.at({ x: s * width * 0.11, y: h - 0.22, rx: Math.PI / 2 }, (d) => d.torus(0.19, 0.025, { segments: 12 }));
        }
      } else c.box(0.2, top, 0.28, { x, skip: 'b' });
    }
    if (old) c.box(width - 0.2, 0.09, 0.07, { y: h - 0.06 });
    else if (style === 'butterfly') c.mirrorX((d) => d.at({ x: 0, y: h - 0.12, rz: Math.atan2(0.55, width / 2) }, (e) => e.box(width / 2 - 0.3, 0.14, 0.12, { x: width / 4 - 0.1 })));
    else c.box(width - 0.3, 0.14, 0.12, { y: h - 0.08 });
  });
  for (const z of zs) for (const x of xs) b.collideBox(0.28, h, 0.3, { x, z });
  if (old && b.detail) {
    // Saw-tooth valance on both edges.
    for (const s of [-1, 1]) copies(b, fit(length, 0.5, 0.25).map((z) => ({ x: (s * width) / 2, y: h - 0.28, z, ry: (s * Math.PI) / 2 })), (c) => {
      c.mat('wood-painted', '#e6dcc4');
      plate(c, [[-0.24, 0.45], [-0.24, 0.12], [0, -0.05], [0.24, 0.12], [0.24, 0.45]], 0.03);
    });
  }
  if (lights) lampLine(b, length - 2, { y: h + (style === 'butterfly' || style === 'flat' ? 0.02 : 0.02), x: xs.length > 1 ? 0 : 0.35, gap: 14, w: 0.12 });
}

export interface SuburbanStationOptions {
  name?: string;
  length?: number;
  /** One platform between the tracks or two outside. */
  layout?: 'island' | 'side';
  style?: CanopyStyle;
  /** Covered bridge with stairs and lifts over the tracks. */
  bridge?: boolean;
  electric?: boolean;
}

/** Marmaray suburban station along z, rail head at y = 0: two tracks, platforms with canopies, footbridge with lifts, name boards, displays, catenary. */
export function suburbanStation(b: B, o: SuburbanStationOptions = {}): void {
  const { name = 'ÇINARALTI', length = 120, layout = 'side', style = 'butterfly', bridge = true, electric = true } = o, { h, edge } = PLATFORM.suburban;
  const island = layout === 'island', w = island ? 9 : 5, track = island ? w / 2 + edge : 2.1, px = island ? [0] : [-(track + edge + w / 2), track + edge + w / 2];
  for (const x of [-track, track]) b.at(x, 0, 0, (c) => railTrack(c, { length: length + 20 }));
  const covered = length * 0.6;
  for (const x of px) b.at(x, 0, 0, (c) => {
    const face = island ? 'both' : x < 0 ? 'left' : 'right';
    railPlatform(c, { length, width: w, h, edges: face, ramps: 'ns' });
    c.at(0, h, 0, (d) => {
      d.at(0, 0, -length * 0.08, (e) => platformCanopy(e, { length: covered, width: w - 0.6, style }));
      if (d.lod === 2) return;
      copies(d, fit(covered, 11, 8).map((z) => ({ x: island ? 0 : Math.sign(x) * 1.1, z: z - length * 0.08 + 2.5, ry: x < 0 ? -Math.PI / 2 : Math.PI / 2 })), (e) => platformBench(e, { w: 2.2 }));
      for (const z of spread(4, length / 4.6)) d.at({ y: 2.75, z, ry: island ? 0 : 0 }, (e) => {
        nameBoard(e, name, { color: TRANSIT.rail, double: true, w: 2.6 });
        e.mat('steel').box(0.04, 0.5, 0.04, { x: -1.1, y: 0.5, z: -0.035 }).box(0.04, 0.5, 0.04, { x: 1.1, y: 0.5, z: -0.035 });
      });
      if (!island) {
        // Fence along the back of the platform.
        const fx = Math.sign(x) * (w / 2 - 0.15);
        d.mat('metal-painted', '#7c878d').balustrade([[fx, 0, -length / 2], [fx, 0, length / 2]], { h: 1.2, post: 2.5, step: 0.16 });
        d.collideBox(0.1, 1.3, length, { x: fx });
        for (const z of fit(length, 20, 6)) d.at({ x: fx - Math.sign(x) * 0.12, y: 1.5, z, ry: x < 0 ? -Math.PI / 2 : Math.PI / 2 }, (e) => { nameBoard(e, name, { color: TRANSIT.rail, w: 3, h: 0.6 }); e.mat('steel').box(0.06, 1.6, 0.06, { x: -1.2, y: -1.5, z: 0.03 }).box(0.06, 1.6, 0.06, { x: 1.2, y: -1.5, z: 0.03 }); });
      }
      for (const z of [-length * 0.2, length * 0.12]) d.at({ y: 2.85, z, x: island ? 1.6 : 0 }, (e) => { departureBoard(e, [['1', 'HALKALI', '4'], ['2', 'GEBZE', '9']], { w: 1.5, h: 0.5 }); e.mat('steel').box(0.05, 0.6, 0.05, { y: 0.5, z: 0.03 }); });
      d.anchor(`platform.${x < 0 ? 1 : 2}`, [0, 0, 0], x < 0 ? -Math.PI / 2 : Math.PI / 2);
    });
  });
  const span = 2 * (island ? track + 3.2 : track + edge + w + 1.4);
  if (bridge) b.at(0, 0, length * 0.36, (c) => footbridge(c, { span, clear: 6.2, stairs: 'both', middle: island ? [{ x: 0, y: h }] : px.map((x) => ({ x: x - Math.sign(x) * 1.2, y: h })) }));
  if (!electric) return;
  for (const z of fit(length + 20, 45, 10)) if (Math.abs(z - length * 0.36) > 6) b.at(0, 0, z, (c) => catenaryPortal(c, { span: span + 1, tracks: [-track, track] }));
  for (const x of [-track, track]) b.at(x, 0, 0, (c) => overheadLine(c, { length: length + 20, step: 45 }));
}

export interface TerminusOptions {
  tracks?: number;
  length?: number;
  style?: CanopyStyle;
}

/** Dead-end tracks with buffer stops and covered platforms behind a railway terminal: the tracks leave towards +Z, the cross platform lies at z = 0. */
export function terminusPlatforms(b: B, o: TerminusOptions = {}): void {
  const { tracks = 6, length = 110, style = 'cast-iron' } = o, { h, edge } = PLATFORM.suburban, w = 6.4, unit = w + 4 * edge + 0.9, pairs = Math.ceil(tracks / 2);
  const total = pairs * unit + w;
  b.mat('paving-slab').box(total, h + 0.3, 9, { y: -0.3, z: 0 }).collideBox(total, h + 0.3, 9, { y: -0.3 });
  spread(pairs + 1, unit).forEach((x) => b.at(x, 0, 4.5 + length / 2, (c) => { railPlatform(c, { length, width: w, h, foot: 0.4 }); c.at(0, h, 0, (d) => { platformCanopy(d, { length: length - 14, width: w + 1.2, style }); if (d.lod < 2) for (const z of fit(length - 30, 16, 6)) d.at({ x: 1, z, ry: Math.PI / 2 }, (e) => platformBench(e, { mat: 'wood-dark', w: 2.4 })); }); }));
  spread(pairs, unit).forEach((x, i) => [-1, 1].forEach((s, k) => {
    if (i * 2 + k >= tracks) return;
    b.at(x + s * (edge + 0.225), 0, 4.5 + length / 2, (c) => railTrack(c, { length }));
    b.at({ x: x + s * (edge + 0.225), z: 6, ry: Math.PI }, bufferStop);
    b.anchor(`track.${i * 2 + k + 1}`, [x + s * (edge + 0.225), 0, 8], Math.PI);
  }));
}

/** Small ticket hall at street level: glazed front with canopy, blue band with the name of the station; front to -Z. */
export function ticketHall(b: B, o: { name?: string; w?: number; d?: number; h?: number; color?: string } = {}): void {
  const { name = 'ÇINARALTI', w = 16, d = 9, h = 4.6, color = TRANSIT.rail } = o;
  b.mat('concrete', '#cfccc3').box(w, h, 0.3, { z: d / 2 - 0.15 }).box(0.3, h, d, { x: -w / 2 + 0.15 }).box(0.3, h, d, { x: w / 2 - 0.15 });
  b.mat('metal-painted', '#eceded').box(w + 1.2, 0.35, d + 3, { y: h, z: -1.2 }).mat('metal-painted', color).box(w + 1.22, 0.5, 0.1, { y: h - 0.08, z: -d / 2 - 2.7 });
  b.collideBox(w, h, 0.3, { z: d / 2 - 0.15 }).collideBox(0.3, h, d, { x: -w / 2 + 0.15 }).collideBox(0.3, h, d, { x: w / 2 - 0.15 });
  if (b.lod === 2) return void b.mat('window').box(w - 0.6, h, 0.1, { z: -d / 2 + 0.1 });
  b.mat('terrazzo').box(w - 0.6, 0.03, d + 1.5, { z: -0.75, skip: 'b' });
  const bay = (w - 0.6 - 3.2) / 2;
  for (const s of [-1, 1]) b.at(s * (1.6 + bay / 2), 0, -d / 2 + 0.15, (c) => {
    for (const x of spread(4, bay / 4)) glassPane(c, bay / 4 - 0.06, h - 0.1, { x });
    c.mat('metal-painted', '#4d565c');
    for (const x of spread(5, bay / 4)) c.box(0.07, h, 0.12, { x });
    c.box(bay, 0.08, 0.12, { y: 2.5 }).collideBox(bay, h, 0.15);
  });
  for (const x of [-w / 2 + 0.6, w / 2 - 0.6]) b.mat('metal-painted', '#4d565c').cylinder(0.09, h, { x, z: -d / 2 - 2.3, segments: 10 });
  b.sign(name, Math.min(w * 0.5, name.length * 0.5), 0.42, { y: h - 0.04, z: -d / 2 - 2.76, background: color, color: '#ffffff', glow: 1 });
  if (b.detail) for (const x of spread(3, w / 3.4)) { b.mat('lamp').box(1.4, 0.05, 0.25, { x, y: h - 0.06 }); b.light([x, h - 0.4, 0], { color: '#fff0d6', intensity: 70, range: 12, when: 'night' }); }
  b.anchor('door.main', [0, 0, -d / 2 - 1.5]);
}
