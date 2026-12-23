import type { ModelBuilderApi, Vec3 } from '@contracts';
import { tyreFender } from '../boat/fittings.ts';
import { mooringBollard } from './quay.ts';
import { FREEBOARD, grid, many, spread } from './shore.ts';

export interface PierDeckOptions {
  w: number;
  d: number;
  sea?: number;
  depth?: number;
  style?: 'concrete' | 'timber';
  /** Distance of the piles. */
  step?: number;
  /** Fenders on the sides where boats lie: any of `n` (-Z), `e`, `s`, `w`. */
  fenders?: string;
  bollards?: boolean;
}

/** Deck of a pier on piles, centred, top at y = 0: concrete slab with rubber fenders or timber boards on wooden piles. */
export function pierDeck(b: ModelBuilderApi, o: PierDeckOptions): void {
  const { w, d, sea = FREEBOARD, depth = 4, style = 'concrete', step = style === 'timber' ? 3 : 5, fenders = 'n', bollards = true } = o, wood = style === 'timber', t = wood ? 0.3 : 0.6;
  b.collideBox(w, t, d, { y: -t });
  if (b.lod === 2) { b.mat('concrete', '#a8a59c').box(w, t + 0.4, d, { y: -t - 0.4 }); return; }
  if (wood) { b.mat('wood-deck', '#9a8468').box(w, 0.06, d, { y: -0.06 }).mat('wood-weathered', '#6b5a48').box(w - 0.05, t - 0.06, d - 0.05, { y: -t }); }
  else { b.mat('paving-slab', '#b3aea3').box(w - 0.7, 0.01, d - 0.7, { skip: 'b' }).mat('concrete', '#a8a59c').box(w, t, d, { y: -t, bevel: b.detail ? 0.03 : 0 }); }
  const r = wood ? 0.16 : 0.3, len = sea + depth - t;
  many(b, grid(w - 2 * r - 0.5, d - 2 * r - 0.5, step).map((p) => ({ ...p, y: -sea - depth })), (p) => {
    p.mat(wood ? 'wood-weathered' : 'concrete', wood ? '#4f4335' : '#8d8a82').cylinder(r, len, { segments: p.detail ? 10 : 5, caps: false });
    if (p.detail) p.mat('dirt', '#47522f').cylinder(r + 0.015, 0.8, { y: depth - 0.5, segments: 10, caps: false });
  });
  const edges: Record<string, [Vec3, number, number]> = { n: [[0, 0, -d / 2], 0, w], s: [[0, 0, d / 2], Math.PI, w], w: [[-w / 2, 0, 0], Math.PI / 2, d], e: [[w / 2, 0, 0], -Math.PI / 2, d] };
  for (const key of fenders) {
    const e = edges[key];
    if (!e) continue;
    const [at, ry, l] = e, n = Math.max(2, Math.round(l / 3.2));
    b.at({ x: at[0], z: at[2], ry }, (c) => {
      many(c, spread(n, (l - 1) / (n - 1)).map((x) => ({ x, z: 0 })), (p) => {
        if (wood) p.mat('wood-weathered', '#5c4b3a').box(0.24, sea + 0.75, 0.22, { y: -sea - 0.6, z: -0.11 });
        else p.mat('rubber', '#1e1f21').box(0.32, sea + 0.2, 0.24, { y: -sea - 0.1, z: -0.12, bevel: p.detail ? 0.05 : 0 });
      }, 5);
      if (wood && b.detail) for (const x of spread(Math.max(1, Math.round(l / 5)), 5)) c.at(x + 0.9, -0.55, 0, (p) => tyreFender(p, { rope: 0.3 }));
      if (bollards) for (const x of [-l / 2 + 0.9, l / 2 - 0.9]) c.at(x, 0, 0.5, (p) => mooringBollard(p, { rope: x > 0 }));
      if (b.detail) c.mat('line-yellow').box(l - 0.6, 0.004, 0.12, { z: 0.95, y: 0.012, skip: 'blrfk' });
    });
  }
}

/** Row of ticket gates across x, people walk along z; `count` gates with validators. Anchors `turnstile.N` in the lanes. */
export function turnstiles(b: ModelBuilderApi, o: { count?: number; color?: string; anchors?: boolean } = {}): void {
  const { count = 4, color = '#e8b91f' } = o, lane = 0.92;
  for (const [i, x] of spread(count + 1, lane).entries()) {
    if (b.lod < 2) b.at(x, 0, 0, (c) => {
      c.mat('steel').box(0.26, 0.98, 1.15, { bevel: c.detail ? 0.03 : 0 });
      if (!c.detail) return;
      c.mat('metal-painted', color).at({ y: 0.98, z: 0.36, rx: 0.5 }, (d) => d.box(0.2, 0.24, 0.05)).mat('led-green').box(0.09, 0.05, 0.012, { y: 1.06, z: 0.42 });
      if (i === count) return;
      c.at({ x: 0.13, y: 0.82, rz: -0.6 }, (d) => { d.mat('steel').at({ rz: -Math.PI / 2 }, (e) => e.cylinder(0.07, 0.07, { segments: 10 })); for (let k = 0; k < 3; k++) d.at({ x: 0.06, rx: (k * Math.PI * 2) / 3 }, (e) => e.at({ rz: -Math.PI / 2 + 0.62 }, (f) => f.cylinder(0.018, 0.52, { segments: 6 }))); });
    });
    b.collideBox(0.26, 1, 1.15, { x });
    if (i < count && o.anchors !== false) b.anchor(`turnstile.${i + 1}`, [x + lane / 2, 0, 0.9], 0);
  }
}

/** Boarding plank with rope rails on wheels: hinge on the deck edge (z = 0), out to -Z. Movable part `name`; rotate x to lower it. */
export function boardingRamp(b: ModelBuilderApi, o: { w?: number; length?: number; name?: string; color?: string; tilt?: number } = {}): void {
  const { w = 1.3, length = 2.8, name = 'gangway', color = '#c9502b', tilt = 0.5 } = o;
  if (b.lod === 2) return;
  b.node(name, [0, 0.06, 0], (n) => n.at({ rx: tilt }, (c) => {
    c.mat('wood-deck', '#97815f').box(w, 0.06, length, { z: -length / 2 });
    if (c.detail) { c.mat('wood-dark'); for (let i = 1; i < length / 0.35; i++) c.box(w - 0.1, 0.03, 0.04, { y: 0.06, z: -i * 0.35 }); }
    c.mat('metal-painted', color);
    for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) c.tube([[x, 0.05, -0.1], [x, 1, -0.2], [x, 1, -length + 0.2], [x, 0.05, -length + 0.1]], 0.022, { segments: c.detail ? 7 : 3 }).tube([[x, 0.55, -0.15], [x, 0.55, -length + 0.15]], 0.014, { segments: c.detail ? 5 : 3 });
  }));
}

/** Round station clock with a lit face, looks to -Z (and back when `double`); centre at the origin. `time` = hours. */
export function pierClock(b: ModelBuilderApi, o: { r?: number; time?: number; double?: boolean; rim?: string } = {}): void {
  const { r = 0.42, time = 10.17, rim = '#20303a' } = o;
  if (b.lod === 2) return;
  const face = (c: ModelBuilderApi): void => {
    c.at({ rx: -Math.PI / 2 }, (d) => d.mat('metal-painted', rim).cylinder(r, 0.1, { segments: c.detail ? 28 : 10 }).mat('lamp', '#fff6e2').cylinder(r * 0.88, 0.012, { y: 0.1, segments: c.detail ? 28 : 10 }));
    if (!c.detail) return;
    const hand = (a: number, l: number, t: number, z: number): void => void c.at({ z, rz: a }, (d) => d.mat('black').box(t, l, 0.006, { y: -l * 0.15 }));
    for (let i = 0; i < 12; i++) c.at({ z: -0.115, rz: (i * Math.PI) / 6 }, (d) => d.mat('black').box(i % 3 ? r * 0.03 : r * 0.06, r * 0.14, 0.004, { y: r * 0.7 }));
    hand((time / 12) * Math.PI * 2, r * 0.55, r * 0.07, -0.119); hand((time % 1) * Math.PI * 2, r * 0.8, r * 0.045, -0.124);
  };
  face(b);
  if (o.double) b.at({ ry: Math.PI, z: 0.02 }, face);
}

/** Name board of a pier, looks to -Z, foot at y = 0: `enamel` blue plate with white rim, `wood` carved board, `led` dark timetable. */
export function nameBoard(b: ModelBuilderApi, text: string, o: { w?: number; h?: number; style?: 'enamel' | 'wood' | 'led' } = {}): void {
  const { style = 'enamel', h = 0.55, w = Math.max(1.6, text.length * h * 0.62) } = o, [back, color] = { enamel: ['#123f7a', '#ffffff'], wood: ['#4a2f1c', '#f0dcae'], led: ['#0b0d10', '#ffb32e'] }[style] as [string, string];
  if (b.lod < 2) b.mat(style === 'wood' ? 'wood-dark' : 'metal-painted', style === 'enamel' ? '#eef1f2' : back).box(w + 0.1, h + 0.1, 0.05, { y: -0.05, z: 0.03, bevel: b.detail ? 0.01 : 0 });
  b.sign(text, w, h, { z: -0.002, background: back, color, glow: style === 'led' ? 1 : 0.35, font: style === 'wood' ? 'serif' : 'sans' });
}

/** Long wooden bench of a waiting hall, back to back when `double`; sits towards -Z. Anchors `<anchor>.N`. */
export function waitingBench(b: ModelBuilderApi, o: { w?: number; double?: boolean; color?: string; anchor?: string } = {}): void {
  const { w = 2.4, color = '#8d6136' } = o;
  b.collideBox(w, 0.45, o.double ? 1 : 0.5);
  const half = (c: ModelBuilderApi): void => {
    c.mat('wood-light', color);
    if (!c.detail) { c.box(w, 0.06, 0.46, { y: 0.4 }).box(w, 0.42, 0.04, { y: 0.46, z: 0.24 }); return; }
    for (let i = 0; i < 4; i++) c.box(w, 0.03, 0.1, { y: 0.42 - i * 0.006, z: -0.2 + i * 0.115 });
    for (let i = 0; i < 3; i++) c.at({ y: 0.55 + i * 0.13, z: 0.225 + i * 0.012, rx: 0.1 }, (d) => d.box(w, 0.1, 0.025));
    c.mat('iron-black'); for (const x of spread(Math.max(2, Math.round(w / 1.2)), (w - 0.3) / (Math.max(2, Math.round(w / 1.2)) - 1))) c.box(0.05, 0.42, 0.4, { x, skip: 'b' });
  };
  if (b.lod < 2) { if (o.double) b.at({ z: -0.26 }, half).at({ z: 0.26, ry: Math.PI }, half); else half(b); }
  if (o.anchor) for (const [i, x] of spread(Math.floor(w / 0.6), 0.6).entries()) b.anchor(`${o.anchor}.${i + 1}`, [x, 0.45, o.double ? -0.3 : -0.05]);
}

/** Card and ticket machine, 1.75 m, looks to -Z. */
export function ticketMachine(b: ModelBuilderApi, o: { color?: string } = {}): void {
  b.collideBox(0.75, 1.75, 0.5);
  b.mat('metal-painted', o.color ?? '#e3b01c').box(0.75, 1.75, 0.5, { bevel: b.detail ? 0.03 : 0 });
  if (!b.detail) return;
  b.mat('metal-painted', '#22455e').box(0.63, 0.5, 0.02, { y: 1.1, z: -0.255 }).mat('led-blue').box(0.44, 0.32, 0.01, { y: 1.19, z: -0.268 }).mat('steel').box(0.3, 0.1, 0.03, { y: 0.55, z: -0.255 }).box(0.1, 0.16, 0.03, { x: 0.2, y: 0.85, z: -0.255 });
}
