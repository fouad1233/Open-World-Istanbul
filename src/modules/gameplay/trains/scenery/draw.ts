import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { TrackScene } from '@contracts/ext/trains.ts';

/** Half width of a tube with one track, and the heights of its floor and its crown over the rail head. */
export const TUBE = { half: 2.5, floor: -0.42, top: 5.7 } as const;
/** From the middle of the track to the edge of the platform. */
export const EDGE = { hall: 1.62, tram: 1.42 } as const;

interface Frame { at: Vec3; /** Unit vector to the right. */ r: readonly [number, number]; yaw: number; s: number }

function framesOf(p: Float32Array): Frame[] {
  const n = p.length / 3, out: Frame[] = [];
  let s = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, dx = p[b]! - p[a]!, dz = p[b + 2]! - p[a + 2]!, l = Math.hypot(dx, dz) || 1;
    if (i) s += Math.hypot(p[i * 3]! - p[i * 3 - 3]!, p[i * 3 + 2]! - p[i * 3 - 1]!);
    out.push({ at: [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!], r: [-dz / l, dx / l], yaw: Math.atan2(-dx, -dz), s });
  }
  return out;
}

const on = (f: Frame, x: number, y: number): Vec3 => [f.at[0] + f.r[0] * x, f.at[1] + y, f.at[2] + f.r[1] * x];

/** Bands along the track between the points of a section; seen from the left of the way from the first point to the next. */
function band(b: ModelBuilderApi, frames: readonly Frame[], section: readonly Vec2[]): void {
  for (let i = 1; i < frames.length; i++) for (let k = 1; k < section.length; k++) {
    const [p, q] = [section[k - 1]!, section[k]!], f = frames[i - 1]!, g = frames[i]!;
    b.quad(on(f, ...p), on(g, ...p), on(g, ...q), on(f, ...q));
  }
}

/** Something every `step` metres, in a frame that looks along the track. */
function every(b: ModelBuilderApi, frames: readonly Frame[], step: number, first: number, fn: (b: ModelBuilderApi, i: number) => void): void {
  const end = frames.at(-1)!.s;
  for (let s = first, i = 0, n = 0; s <= end - 0.3; s += step, n++) {
    while (frames[i + 1]!.s < s) i++;
    const f = frames[i]!, g = frames[i + 1]!, t = (s - f.s) / (g.s - f.s || 1);
    b.at({ x: f.at[0] + (g.at[0] - f.at[0]) * t, y: f.at[1] + (g.at[1] - f.at[1]) * t, z: f.at[2] + (g.at[2] - f.at[2]) * t, ry: f.yaw }, (c) => fn(c as ModelBuilderApi, n));
  }
}

/** Floors and walls to stand on and to bump into, a box per piece. */
function solid(b: ModelBuilderApi, frames: readonly Frame[], x0: number, x1: number, y0: number, y1: number): void {
  for (let i = 1; i < frames.length; i++) {
    const f = frames[i - 1]!, g = frames[i]!, l = g.s - f.s;
    b.at({ x: (f.at[0] + g.at[0]) / 2, y: (f.at[1] + g.at[1]) / 2, z: (f.at[2] + g.at[2]) / 2, ry: Math.atan2(f.at[0] - g.at[0], f.at[2] - g.at[2]), rx: Math.atan2(g.at[1] - f.at[1], l) }, (c) => c.collideBox(x1 - x0, y1 - y0, l + 0.25, { x: (x0 + x1) / 2, y: y0 }));
  }
}

/** Draws what a train and its passengers see beside the track. All sections are mirrored by `side`. */
export function drawScene(b: ModelBuilderApi, o: TrackScene): void {
  const f = framesOf(o.points);
  if (o.kind === 'platform') platform(b, f, o);
  else underground(b, f, o);
}

/** `x` counts towards the platform, so a section drawn for the right side works for the left one when it runs the other way. */
const sided = (side: number, section: readonly Vec2[]): Vec2[] => {
  const s = section.map(([x, y]): Vec2 => [x * side, y]);
  return side > 0 ? s : s.reverse();
};

function slab(b: ModelBuilderApi, f: readonly Frame[], o: TrackScene, edge: number, foot: number): void {
  const { side: s, height: h, width: w } = o, far = edge + w;
  b.mat('concrete', '#a7a399');
  band(b, f, sided(s, [[edge, h], [edge, foot]]));
  b.mat(o.kind === 'hall' ? 'terrazzo' : 'paving-slab', o.kind === 'hall' ? '#cfcac0' : '#b9b5ac');
  band(b, f, sided(s, [[far, h], [edge, h]]));
  b.mat('line-yellow', '#dcae35');
  band(b, f, sided(s, [[edge + 0.85, h + 0.012], [edge + 0.5, h + 0.012]]));
  b.mat('white');
  band(b, f, sided(s, [[edge + 0.14, h + 0.01], [edge + 0.02, h + 0.01]]));
  solid(b, f, Math.min(edge * s, far * s), Math.max(edge * s, far * s), foot, h);
  for (const [i, k] of [[0, -1], [f.length - 1, 1]] as const) {
    const e = f[i]!, q: Vec3[] = [on(e, edge * s, foot), on(e, far * s, foot), on(e, far * s, h), on(e, edge * s, h)];
    b.mat('concrete', '#a7a399');
    if (k * s > 0) b.quad(q[3]!, q[2]!, q[1]!, q[0]!);
    else b.quad(q[0]!, q[1]!, q[2]!, q[3]!);
  }
}

/** Stop above ground: platform, shelters, name, benches; a ramp at both ends of the low ones. */
function platform(b: ModelBuilderApi, f: readonly Frame[], o: TrackScene): void {
  const edge = o.height < 0.5 ? EDGE.tram : EDGE.hall, { side: s, height: h, width: w } = o, far = edge + w, back = o.height < 0.5 ? -0.25 : -0.6;
  slab(b, f, o, edge, back);
  b.mat('concrete', '#a7a399');
  band(b, f, sided(s, [[far, back], [far, h]]));
  for (const [i, k] of [[0, -1], [f.length - 1, 1]] as const) {
    // The ramp climbs from the street; heavy rail gets steps of the same length.
    const e = f[i]!, run = Math.max(2.4, h * 5), dx = -Math.sin(e.yaw) * k * run, dz = -Math.cos(e.yaw) * k * run, low = (x: number): Vec3 => { const p = on(e, x * s, back + 0.25); return [p[0] + dx, p[1], p[2] + dz]; };
    b.mat('paving-slab', '#aba79f').solid((c) => {
      const q: Vec3[] = [on(e, edge * s, h), on(e, far * s, h), low(far), low(edge)];
      if (k * s < 0) c.quad(q[3]!, q[2]!, q[1]!, q[0]!); else c.quad(q[0]!, q[1]!, q[2]!, q[3]!);
    });
  }
  const end = f.at(-1)!.s, low = h < 0.5, roofs = low ? [end * 0.3, end * 0.7] : [end * 0.2, end * 0.4, end * 0.6, end * 0.8];
  for (const r of roofs) every(b, f, 1e6, r, (c) => c.at({ x: s * (far - 0.2), y: h, ry: (s * Math.PI) / 2 }, (d) => shelter(d, low ? 7.2 : 11, o)));
  every(b, f, Math.max(12, end / 2 - 1), Math.min(3, end / 4), (c, i) => {
    c.at({ x: s * (far - 0.3), y: h }, (d) => {
      d.mat('metal-painted', '#5b666d').cylinder(0.05, 3, { segments: 8 });
      if (i % 2) return;
      for (const ry of [0, Math.PI]) d.at({ ry, y: 2.45 }, (e) => e.sign(o.name, 2.1, 0.42, { x: 0, y: 0, z: -0.06, background: o.color, color: '#ffffff', glow: 0.7 }));
      d.mat('metal-painted', o.color).box(2.16, 0.48, 0.1, { y: 2.42 });
      d.light([0, 3.1, 0], { color: '#fff1d6', intensity: 60, range: 14, when: 'night' });
    });
  });
  b.mat('steel', '#c3c8ca').balustrade(f.map((e) => on(e, (far - 0.08) * s, h)), { h: 1.05, post: 2.4, style: 'bars', step: 0.6 });
  solid(b, f, Math.min((far - 0.15) * s, far * s), Math.max((far - 0.15) * s, far * s), h, h + 1.1);
}

/** Glass shelter with a bench. Looks to -Z, its back is at z = 0. */
function shelter(b: ModelBuilderApi, w: number, o: TrackScene): void {
  b.mat('metal-painted', '#3f4a52').box(w, 0.1, 1.6, { y: 2.55, z: -0.7 }).box(w + 0.1, 0.16, 0.06, { y: 2.5, z: -1.5 });
  b.repeat(Math.round(w / 2.4) + 1, [w / Math.round(w / 2.4), 0, 0], (c) => c.box(0.08, 2.55, 0.08, { x: -w / 2 }));
  b.mat('glass', '#cfe0e4').box(w - 0.1, 1.9, 0.03, { y: 0.45 });
  b.mat('wood-painted', '#a9814f').box(w * 0.55, 0.05, 0.42, { y: 0.44, z: -0.4 });
  b.mat('steel').box(0.06, 0.44, 0.36, { x: -w * 0.24, z: -0.4 }).box(0.06, 0.44, 0.36, { x: w * 0.24, z: -0.4 });
  b.collideBox(w, 2.4, 0.1).collideBox(w * 0.55, 0.46, 0.42, { z: -0.4 });
  b.mat('led-white').box(w * 0.8, 0.03, 0.1, { y: 2.52, z: -0.9 });
  b.sign(`${o.line}  ${o.name}`, Math.min(4.4, w * 0.6), 0.34, { x: 0, y: 2.62, z: -1.54, background: o.color, color: '#ffffff', glow: 0.8 });
  for (let i = -1; i <= 1; i++) b.anchor(`seat.${i + 2}`, [i * w * 0.16, 0.49, -0.42]);
  b.light([0, 2.4, -0.9], { color: '#f4f8ff', intensity: 45, range: 9, when: 'night' });
}

/** Tunnel or station hall: closed all round, so that no sky comes in. */
function underground(b: ModelBuilderApi, f: readonly Frame[], o: TrackScene): void {
  const { side: s, height: h, width: w } = o, { half, floor, top } = TUBE, hall = o.kind === 'hall';
  const twin = o.twin * s, near = twin && twin < 0 ? -twin / 2 : half, beyond = twin > 0 ? twin / 2 : half, far = hall ? EDGE.hall + w : beyond;
  // Track bed with two rails.
  b.mat('concrete-dark', '#5b5955');
  band(b, f, sided(s, [[hall ? EDGE.hall : beyond, floor], [-near, floor]]));
  b.mat('steel', '#8c8f92');
  for (const x of [-0.7525, 0.7525]) band(b, f, [[x + 0.036, floor + 0.2], [x + 0.036, 0], [x - 0.036, 0], [x - 0.036, floor + 0.2]]);
  every(b, f, 1.5, 0.5, (c) => c.mat('concrete', '#8b8881').box(2.3, 0.2, 0.26, { y: floor }));
  solid(b, f, Math.min(-near * s, beyond * s), Math.max(-near * s, beyond * s), floor - 0.4, floor);

  const lining = (section: Vec2[], m: string, tint: string): void => {
    b.mat(m, tint);
    band(b, f, sided(s, section));
  };
  // The wall behind the track, seen from the platform.
  if (!(twin < 0)) {
    if (hall) {
      lining([[-near, floor], [-near, h - 0.1]], 'concrete-dark', '#4a4845');
      lining([[-near, h - 0.1], [-near, h + 1.75]], 'tile-white', '#eceae2');
      lining([[-near, h + 1.75], [-near, h + 2.25]], 'metal-painted', o.color);
      lining([[-near, h + 2.25], [-near, top]], 'tile-white', '#eceae2');
      every(b, f, 16, 6, (c, i) => {
        c.at({ x: -s * (near - 0.03), y: h, ry: (-s * Math.PI) / 2 }, (d) => {
          d.sign(o.name, 3.4, 0.4, { y: 1.8, z: -0.02, background: o.color, color: '#ffffff', glow: 0.9 });
          if (i % 2) d.sign(POSTERS[(i >> 1) % POSTERS.length]!, 2.6, 1.3, { y: 0.3, z: -0.02, background: ['#1f3a5c', '#7d2430', '#2c5a42'][i % 3]!, color: '#f4ead2', font: 'display', glow: 0.35 });
        });
      });
    } else lining([[-near, floor], [-near, 3.9], [-near + 1.3, top]], 'concrete', '#8d8a83');
    solid(b, f, Math.min(-near * s, (-near - 0.3) * s), Math.max(-near * s, (-near - 0.3) * s), floor, top);
  }
  const crown = '#d8d6cf';
  if (hall) {
    lining([[-near, top], [far, top]], 'stucco-white', crown);
    slab(b, f, o, EDGE.hall, floor);
    if (!o.open) {
      lining([[far, top], [far, h + 2.6], [far, h]], 'tile-white', '#eceae2');
      solid(b, f, Math.min(far * s, (far + 0.3) * s), Math.max(far * s, (far + 0.3) * s), h, top);
    }
    hallFurniture(b, f, o, far);
    for (const [i, k] of [[0, -1], [f.length - 1, 1]] as const) {
      // End wall beside the tunnel, and the corners between the square hall and the bevelled tube.
      const e = f[i]!, face = (q: Vec3[]): void => void (k * s < 0 ? b.polygon(q.reverse()) : b.polygon(q));
      b.mat('tile-white', '#dedbd2');
      face([on(e, EDGE.hall * s, floor), on(e, far * s, floor), on(e, far * s, top), on(e, EDGE.hall * s, top)]);
      if (!twin) face([on(e, -near * s, 3.9), on(e, (-near + 1.3) * s, top), on(e, -near * s, top)]);
      b.at({ x: e.at[0], y: e.at[1], z: e.at[2], ry: e.yaw }, (c) => {
        c.collideBox(w, top, 0.3, { x: s * (EDGE.hall + w / 2) });
        c.sign('ÇIKIŞ ↑', 1.9, 0.44, { x: s * (EDGE.hall + w / 2), y: h + 2.5, z: k * 0.1, ry: k > 0 ? Math.PI : 0, background: '#1d4a33', color: '#c8ffd8', glow: 1 });
        c.mat('metal-painted', '#2b3034').box(1.7, 2.3, 0.08, { x: s * (EDGE.hall + w / 2), y: h, z: k * 0.04 });
      });
    }
    return;
  }
  if (twin > 0) lining([[twin < 0 ? -near : -near + 1.3, top], [beyond, top]], 'concrete', '#8d8a83');
  else {
    lining([[twin < 0 ? -near : -near + 1.3, top], [beyond - 1.3, top], [beyond, 3.9], [beyond, floor]], 'concrete', '#8d8a83');
    solid(b, f, Math.min(beyond * s, (beyond + 0.3) * s), Math.max(beyond * s, (beyond + 0.3) * s), floor, top);
    // Walkway with a handrail, cables, and a lamp every 12 m.
    b.mat('concrete', '#7b7871');
    band(b, f, sided(s, [[beyond, 0.35], [beyond - 0.55, 0.35], [beyond - 0.55, floor]]));
    b.mat('rubber', '#1d1e20');
    for (const y of [2.1, 2.28, 2.46]) band(b, f, sided(s, [[beyond - 0.05, y + 0.09], [beyond - 0.05, y]]));
    every(b, f, 12, 3, (c) => c.mat('led-white').box(0.06, 0.12, 0.9, { x: s * (beyond - 0.07), y: 3.1 }));
  }
}

const POSTERS = ['BOĞAZ’DA AKŞAM', 'ÇAYIN YANINDA SİMİT', 'BU KIŞ TİYATRO', 'KİTAP FUARI'];

function hallFurniture(b: ModelBuilderApi, f: readonly Frame[], o: TrackScene, far: number): void {
  const { side: s, height: h } = o, { top } = TUBE, end = f.at(-1)!.s;
  b.mat('led-white');
  band(b, f, sided(s, [[2.3, top - 0.05], [2.55, top - 0.05]]));
  every(b, f, Math.max(16, end / 6), 8, (c) => c.light([s * 2.4, top - 0.3, 0], { color: '#f6faff', intensity: 110, range: 17, when: 'always' }));
  every(b, f, 12, 7, (c, i) => {
    const x = o.open ? far : far - 0.4;
    if (o.open) c.at({ x: s * far, y: h }, (d) => {
      d.mat('facade-mosaic', '#e2ddd0').cylinder(0.42, top - h, { segments: 16, caps: false }).mat('metal-painted', o.color).cylinder(0.435, 0.24, { y: 2.2, segments: 16 });
      d.collideCylinder(0.42, 3);
    });
    if (i % 2 === 0) c.at({ x: s * (x - (o.open ? 1.1 : 0.2)), y: h, z: -3, ry: (s * Math.PI) / 2 }, (d) => {
      d.mat('metal-painted', o.color).box(2.4, 0.06, 0.45, { y: 0.44 }).mat('steel').box(0.06, 0.44, 0.4, { x: -0.9 }).box(0.06, 0.44, 0.4, { x: 0.9 });
      d.collideBox(2.4, 0.5, 0.45);
      for (const k of [-1, 0, 1]) d.anchor(`seat.${i}.${k + 2}`, [k * 0.75, 0.5, 0]);
    });
  });
  every(b, f, Math.max(20, end / 3), end / 6, (c) => c.at({ x: s * (EDGE.hall + 1.6), y: h + 2.55 }, (d) => {
    d.mat('metal-painted', '#2b3034').box(2.8, 0.56, 0.14).mat('steel').box(0.05, top - h - 3.1, 0.05, { y: 0.56 });
    for (const ry of [0, Math.PI]) d.at({ ry }, (e) => e.sign(`${o.line} → ${o.towards}`, 2.6, 0.4, { y: 0.08, z: -0.075, background: '#2b3034', color: '#ffc860', glow: 1 }));
  }));
}
