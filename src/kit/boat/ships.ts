import type { ModelBuilderApi, Vec3 } from '@contracts';
import { house, housePlan } from './cabins.ts';
import { netPile, propeller, rudder, winch } from './drives.ts';
import { anchor, bollards, ensign, lifeRing, railing, tyreFender } from './fittings.ts';
import { hullForm, type HullForm } from './hull.ts';
import { mirrored } from './layout.ts';
import { funnel, mast, navigationLights, radar, satDome, searchlight } from './masts.ts';
import { dip, PALETTE, type Paint } from './paint.ts';
import { bulwark, deck, hull, hullColliders, strake } from './skin.ts';

/** Block of cabins of a merchant ship with a bridge across the full beam; origin on the deck, centred, windows look to -Z. */
export function accommodation(b: ModelBuilderApi, o: { w: number; d: number; floors?: number; bridge?: number; paint?: Paint }): void {
  const floors = o.floors ?? 5, h = 2.9, paint = o.paint ?? PALETTE.white, wing = o.bridge ?? o.w * 1.25;
  for (let i = 0; i < floors; i++) {
    const k = 1 - i * 0.02;
    b.at({ y: i * h }, (m) => house(m, { plan: housePlan(o.w * k, o.d * k), h: h - 0.15, paint, windows: { w: 0.75, h: 0.8, sill: 1.1, gap: 1.5 }, frame: '#c9ccc8', roof: { overhang: i < floors - 1 ? 0.7 : 0.3, thickness: 0.15, paint } }));
    if (b.detail && i > 0) b.at({ y: i * h }, (m) => railing(m, [[o.w * 0.5 + 0.6, 0, -o.d / 2 - 0.6], [o.w * 0.5 + 0.6, 0, o.d / 2 + 0.6], [-o.w * 0.5 - 0.6, 0, o.d / 2 + 0.6], [-o.w * 0.5 - 0.6, 0, -o.d / 2 - 0.6], [o.w * 0.5 + 0.6, 0, -o.d / 2 - 0.6]], { bars: 1, spacing: 3 }));
  }
  b.collideBox(o.w, floors * h, o.d);
  b.at({ y: floors * h }, (m) => {
    dip(m, paint).box(wing, 0.25, o.d * 0.5, { y: -0.1, z: -o.d * 0.2 });
    house(m, { plan: housePlan(o.w * 0.86, o.d * 0.62, { front: 0.6, facets: 5 }), h: 2.7, paint, windows: { w: 1.25, h: 1.15, sill: 1.05, gap: 0.14 }, frame: '#33383d', roof: { overhang: 0.35, thickness: 0.2, paint } });
    railing(m, [[wing / 2, 0.15, -o.d * 0.42], [wing / 2, 0.15, 0], [o.w * 0.43, 0.15, 0]], { panel: paint });
    railing(m, [[-wing / 2, 0.15, -o.d * 0.42], [-wing / 2, 0.15, 0], [-o.w * 0.43, 0.15, 0]], { panel: paint });
    m.at({ y: 2.9 }, (t) => { mast(t, { h: 7.5, r: 0.2, rake: 0, lamps: 3 }); radar(t, [2.4, 0, -1.2], { name: 'radar.2', span: 2.6 }); t.at({ x: -2.6 }, (q) => satDome(q, { r: 0.8 })); });
    m.anchor('seat.driver', [0, 0.1, -o.d * 0.12]);
  });
}

function merchantHull(b: ModelBuilderApi, form: HullForm, o: { side: Paint; bottom: Paint; deck: Paint; name?: string }): void {
  const L = form.lines.length;
  hull(b, form, { side: o.side, bottom: o.bottom, boot: { paint: o.bottom, height: form.lines.freeboard * 0.16 } });
  deck(b, form, { y: (z) => form.sheer(z) - 0.9, paint: o.deck });
  bulwark(b, form, { deck: (z) => form.sheer(z) - 0.9, paint: o.side, cap: o.side, capWidth: 0.35, thickness: 0.15 });
  hullColliders(b, form, (z) => form.sheer(z) - 0.9, 4);
  propeller(b, 'propeller', [0, -form.lines.draft * 0.62, L * 0.455], { r: form.lines.draft * 0.34, blades: 5 });
  rudder(b, 'rudder', [0, -form.lines.draft * 0.12, L * 0.47], { h: form.lines.draft * 0.8, chord: form.lines.draft * 0.5, paint: o.bottom });
  // Bulbous bow under the water.
  if (b.lod < 2) dip(b, o.bottom).at({ y: -form.lines.draft * 0.62, z: form.bow + L * 0.05 }, (m) => m.at({ rx: -Math.PI / 2, y: 0 }, (t) => t.lathe([[form.lines.draft * 0.3, -L * 0.03], [form.lines.draft * 0.3, L * 0.02], [form.lines.draft * 0.2, L * 0.032], [0, L * 0.038]], { segments: 12, caps: false })));
  const za = form.bow + L * 0.05, ya = form.sheer(za) - form.lines.freeboard * 0.45;
  b.mirrorX((m) => m.at({ x: form.half(za, ya) + 0.1, y: ya, z: za, ry: -Math.PI / 2 - 0.5 }, (t) => t.at({ rx: 0.3 }, (r) => anchor(r, { size: 3 }))));
  b.at({ y: form.sheer(form.bow + L * 0.05) - 0.9, z: form.bow + L * 0.05 }, (m) => { winch(m, { size: 2.2 }); m.at({ z: -2.5 }, (t) => dip(t, PALETTE.white).cylinder(0.25, 9, { top: 0.12, segments: 7 })); });
  if (o.name) for (const s of [1, -1]) {
    const z = form.bow + L * 0.1, y = form.sheer(z) - form.lines.freeboard * 0.4, x = form.half(z, y), t = Math.atan2(form.half(z + 2, y) - form.half(z - 2, y), 4);
    b.sign(o.name, o.name.length * 1.1, 1.4, { x: s * (x + 0.25), y, z, ry: s * (-Math.PI / 2 + t), background: o.side.startsWith('#') ? o.side : '#20303c', color: '#f4f2ea', font: 'sans', glow: 0 });
  }
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.6 }, (m) => ensign(m, { w: 3, staff: 5 }));
}

const BOXES = ['#a3352b', '#2b5b8c', '#d98a29', '#3f7a55', '#8d9398', '#5b3a2c', '#e0dcd0', '#1f7f93'];

/** Container ship that crosses the strait, 180 to 300 m, with stacks of boxes in invented liveries. */
export function containerShip(b: ModelBuilderApi, o: { length?: number; side?: Paint; name?: string; load?: number } = {}): void {
  const L = o.length ?? 220, B = L * 0.145, F = L * 0.042;
  const form = hullForm({ length: L, beam: B, draft: L * 0.045, freeboard: F, bowRise: L * 0.022, sheerBow: 0.14, entry: 0.27, bowShape: 0.72, rake: L * 0.055, stem: 0.85, transom: 0.86, transomFoot: L * 0.006, run: 0.24, fullness: 6, flare: 0.6 });
  merchantHull(b, form, { side: o.side ?? '#1f3b57', bottom: '#7a2a22', deck: '#8a4b3a', name: o.name ?? 'MARTI STAR' });
  const floor = F - 0.9, zh = L * 0.3, [bw, bh, bl] = [2.5, 2.6, 12.2];
  b.at({ y: floor, z: zh }, (m) => {
    accommodation(m, { w: B * 0.72, d: L * 0.055, floors: 7, bridge: B * 0.98 });
    m.at({ z: L * 0.05 }, (f) => { dip(f, PALETTE.white).box(B * 0.4, 12, L * 0.035); f.at({ y: 12 }, (q) => funnel(q, { h: 7, w: 4.6, d: 6.5, rake: 0.05, body: '#1f3b57', band: '#e0a52c', top: PALETTE.black, topShare: 0.25 })); });
  });
  const load = o.load ?? 6, across = Math.floor((B - 1.2) / (bw + 0.08));
  for (let z = -L * 0.37; z < L * 0.44; z += bl + 1.6) {
    if (Math.abs(z - zh - L * 0.015) < L * 0.05 + bl / 2) continue;
    const n = Math.min(across, Math.floor((2 * Math.min(form.half(z - bl / 2, F), form.half(z + bl / 2, F)) - 1) / (bw + 0.08)));
    const high = Array.from({ length: n }, () => Math.max(2, load - Math.floor(b.random(0, 2.4)) - (z < -L * 0.3 ? 2 : 0)));
    for (let i = 0; i < n; i++) {
      // From afar an inner stack is one block, an outer one two; the colours are drawn alike for every LOD.
      const colours = Array.from({ length: high[i]! }, () => BOXES[Math.floor(b.random(0, BOXES.length))]!);
      const step = b.lod < 2 ? 1 : i === 0 || i === n - 1 ? 2 : high[i]!;
      for (let j = 0; j < high[i]!; j += step) {
        const top = Math.min(high[i]!, j + step);
        // Faces between neighbours are never seen.
        const skip = `b${top < high[i]! ? 't' : ''}${(high[i + 1] ?? 0) >= top ? 'r' : ''}${(high[i - 1] ?? 0) >= top ? 'l' : ''}`;
        b.mat('corrugated', colours[top - 1]).box(bw, (top - j) * bh - 0.04, bl, { x: (i - (n - 1) / 2) * (bw + 0.08), y: floor + 1.4 + j * bh, z, skip });
      }
    }
    if (b.lod < 2) dip(b, '#6e4035').box(B * 0.94, 1.4, 0.5, { y: floor, z: z + bl / 2 + 0.8 }).box(n * (bw + 0.08), 1.3, bl, { y: floor, z, skip: 'b' });
  }
  navigationLights(b, { side: [B * 0.49, floor + 7 * 2.9 + 1.6, zh - L * 0.02], mast: [0, form.sheer(form.bow) + 9, form.bow + L * 0.04], stern: [0, form.sheer(form.stern) + 1, form.stern - 1], second: [0, floor + 30, zh], r: 0.35 });
  b.light([0, floor + 20, zh - 8], { intensity: 300, range: 40 }).light([0, floor + 8, form.bow + 14], { intensity: 200, range: 30 });
}

/** Tanker with a red deck, pipes, hose cranes and the house aft, 120 to 250 m. */
export function tanker(b: ModelBuilderApi, o: { length?: number; side?: Paint; name?: string } = {}): void {
  const L = o.length ?? 180, B = L * 0.17, F = L * 0.034;
  const form = hullForm({ length: L, beam: B, draft: L * 0.058, freeboard: F, bowRise: L * 0.016, sheerBow: 0.12, entry: 0.17, bowShape: 0.52, rake: L * 0.03, stem: 0.9, transom: 0.72, transomFoot: 0.4, run: 0.26, fullness: 7, flare: 0.3 });
  merchantHull(b, form, { side: o.side ?? '#23262b', bottom: '#8a3024', deck: '#9a4434', name: o.name ?? 'YAKAMOZ' });
  const y = F - 0.9;
  b.at({ y, z: L * 0.385 }, (m) => { accommodation(m, { w: B * 0.66, d: L * 0.07, floors: 5, bridge: B }); m.at({ z: L * 0.062 }, (f) => { dip(f, PALETTE.white).box(B * 0.36, 9, L * 0.035); f.at({ y: 9 }, (q) => funnel(q, { h: 6, w: 4, d: 5, rake: 0.05, body: '#23262b', band: '#c9452e', top: PALETTE.black, topShare: 0.25 })); }); });
  if (b.lod < 2) {
    for (const [x, r] of [[-1.8, 0.28], [-0.9, 0.35], [0.1, 0.35], [1.2, 0.28], [2, 0.2]] as const) dip(b, x > 0 ? '#c9ccc8' : '#b8503c').tube([[x, y + 1.3, -L * 0.42], [x, y + 1.3, L * 0.33]], r, { segments: 6 });
    dip(b, '#b8503c');
    for (let z = -L * 0.4; z < L * 0.32; z += 9) b.box(5.2, 1, 0.3, { y, z }).tube([[-B * 0.4, y + 0.5, z + 4], [B * 0.4, y + 0.5, z + 4]], 0.16, { segments: 5 });
    for (let i = -2; i <= 2; i++) dip(b, '#c9ccc8').tube([[-B * 0.44, y + 2, i * 2.2], [B * 0.44, y + 2, i * 2.2]], 0.3, { segments: 7 });
    if (b.detail) for (let z = -L * 0.38; z < L * 0.3; z += 13) for (const x of [-B * 0.3, B * 0.3]) dip(b, '#b8503c').cylinder(0.8, 0.9, { x, y, z, segments: 10 }).cylinder(0.12, 2.4, { x: x + 1.6, y, z, segments: 6 });
    for (const s of [1, -1]) b.at({ x: s * 3.8, y }, (m) => { dip(m, PALETTE.white).cylinder(0.6, 9, { top: 0.45, segments: 8 }).at({ y: 8.6, rx: -0.5 }, (t) => t.box(0.7, 0.8, 15, { z: -7.5, taper: 0.8 })); });
    railing(b, form.edge({ y: form.sheer, inset: 0.2, from: -L * 0.36, to: L * 0.46 }), { spacing: 6, height: 0.9 });
    railing(b, mirrored(form.edge({ y: form.sheer, inset: 0.2, from: -L * 0.36, to: L * 0.46 })), { spacing: 6, height: 0.9 });
  }
  dip(b, PALETTE.white).cylinder(0.35, 14, { top: 0.15, y: form.sheer(-L * 0.42), z: -L * 0.42, segments: 8 });
  navigationLights(b, { side: [B * 0.5, y + 16.2, L * 0.36], mast: [0, form.sheer(-L * 0.42) + 13.8, -L * 0.42], stern: [0, form.sheer(form.stern) + 1, form.stern - 1], second: [0, y + 24, L * 0.385], r: 0.3 });
  b.light([0, y + 8, 0], { intensity: 200, range: 35 }).light([0, y + 14, L * 0.33], { intensity: 250, range: 35 });
}

/** Harbour tug, 28 m: high house forward, low working deck aft, tyres all round and twin funnels. */
export function tug(b: ModelBuilderApi, o: { side?: Paint; house?: Paint; accent?: Paint; name?: string } = {}): void {
  const L = 28, form = hullForm({ length: L, beam: 9.6, draft: 3.4, freeboard: 1.7, bowRise: 1.5, sternRise: 0.1, sheerBow: 0.55, entry: 0.34, bowShape: 0.5, rake: 3, stem: 0.8, stern: 'cruiser', sternShape: 0.34, sternRake: 1.4, run: 0.26, transomFoot: 0.1, fullness: 4, flare: 0.2 });
  const accent = o.accent ?? '#c8421f', paint = o.house ?? PALETTE.cream, D = (z: number): number => form.sheer(z) - 0.65;
  hull(b, form, { side: o.side ?? '#1b1d21', bottom: PALETTE.antifouling, boot: { paint: '#e9e6dc', height: 0.1 }, stripe: { paint: accent, height: 0.2, below: 0.5 } });
  strake(b, form, { below: 0.15, radius: 0.2, paint: 'rubber' });
  bulwark(b, form, { deck: D, paint: accent, cap: '#1b1d21', capWidth: 0.25, thickness: 0.1 });
  deck(b, form, { y: D, paint: '#5d6d66' });
  hullColliders(b, form, D, 4);
  const y = D(-3) - 0.1;
  b.at({ y, z: -3 }, (m) => {
    house(m, { plan: housePlan(6, 11, { front: 1.3, facets: 5 }), h: 2.6, paint, frame: accent, windows: { w: 0.6, h: 0.6, sill: 1.3, gap: 0.9, shape: 'circle' }, doors: [{ x: 0, z: 5.5 }], collide: true, roof: { overhang: 0.4, thickness: 0.12, paint, edge: accent } });
    m.at({ y: 2.72, z: -1.4 }, (n) => house(n, { plan: housePlan(5, 6.4, { front: 1.1, facets: 5 }), h: 2.3, paint, frame: accent, windows: { w: 0.7, h: 0.7, sill: 1, gap: 0.6 }, roof: { overhang: 0.6, thickness: 0.12, paint, edge: accent }, collide: true }));
    m.at({ y: 5.14, z: -1.8 }, (n) => {
      house(n, { plan: housePlan(4, 3.6, { front: 0.9, back: 0.6, facets: 5 }), h: 2.6, paint, interior: '#d9d6cc', glass: 'glass', frame: '#1b1d21', windows: { w: 0.72, h: 1.45, sill: 0.8, gap: 0.08 }, doors: [{ x: 0, z: 1.8, w: 0.8 }], roof: { overhang: 0.35, thickness: 0.14, paint, edge: accent }, collide: true });
      n.anchor('seat.driver', [0, 0.02, 0]);
      n.at({ y: 2.75, z: 0.3 }, (t) => mast(t, { h: 5, lamps: 3, rake: 0 })).at({ x: 1.2, y: 2.75, z: -1.2 }, (t) => searchlight(t, { r: 0.25, real: true }));
    });
    m.mirrorX((n) => n.at({ x: 1.9, y: 2.72, z: 3.9 }, (f) => funnel(f, { h: 3.6, w: 0.9, d: 1.7, rake: 0.05, body: accent, top: PALETTE.black, topShare: 0.3 })));
    m.at({ x: 3.02, y: 1.5, z: 0.5, ry: -Math.PI / 2 }, (t) => lifeRing(t));
  });
  b.at({ y: D(6), z: 5.2 }, (m) => { winch(m, { size: 1.9, paint: accent }); m.collideBox(2, 1.4, 1.4); });
  b.at({ y: D(8.4), z: 9 }, (m) => { dip(m, '#2a2c30').tube([[-2.6, 0, 0], [-2.4, 1.5, 0], [2.4, 1.5, 0], [2.6, 0, 0]], 0.12, { segments: 7 }); m.at({ x: 2.9, z: 2 }, (t) => bollards(t)).at({ x: -2.9, z: 2 }, (t) => bollards(t)); });
  const hung: Array<{ x: number; y: number; z: number; ry: number }> = [];
  for (const p of form.edge({ y: (z) => form.sheer(z) - 0.75, count: 14 })) if (p[2] > form.bow + 0.8 && p[2] < form.stern - 0.8) {
    const t = Math.atan2(form.half(p[2] + 0.3, p[1]) - form.half(p[2] - 0.3, p[1]), 0.6);
    for (const s of [1, -1]) hung.push({ x: s * (p[0] + 0.12), y: p[1], z: p[2], ry: s * (-Math.PI / 2 + t) });
  }
  b.instances(hung, (m) => tyreFender(m, { r: 0.55, rope: 0.35 }));
  if (b.lod < 2) b.mat('rubber').tube(noseFender(form), 0.42, { segments: 10 });
  propeller(b, 'propeller', [0, -2, 11.5], { r: 1.1, blades: 4 });
  rudder(b, 'rudder', [0, -0.6, 12.3], { h: 2.2, chord: 1.3 });
  navigationLights(b, { side: [2.6, y + 6.6, -5.4], mast: [0, y + 8.1, -6], stern: [0, y + 4, 3.5], r: 0.1 });
  b.light([0, y + 5, 6], { intensity: 160, range: 20 });
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.4 }, (m) => ensign(m, { w: 1.3 }));
  if (o.name) for (const s of [1, -1]) b.sign(o.name, o.name.length * 0.38, 0.5, { x: s * 3.03, y: y + 0.35, z: -1, ry: (-s * Math.PI) / 2, background: '#efe4c6', color: '#1b1d21', font: 'sans', glow: 0 });
}

const noseFender = (form: HullForm): Vec3[] => {
  const right = form.edge({ y: (z) => form.sheer(z) - 0.35, to: form.bow + 3.4, count: 8 }).map((p): Vec3 => [p[0], p[1], p[2] - 0.15]);
  return [...right.slice(1).reverse(), ...mirrored(right)];
};

/** Steel purse seiner, 28 m, as they lie by the dozen at the Bosphorus villages: high bow, house forward, a mountain of net, power block and skiff. */
export function trawler(b: ModelBuilderApi, o: { side?: Paint; accent?: Paint; net?: Paint; name?: string } = {}): void {
  const L = 28, side = o.side ?? '#f1efe8', accent = o.accent ?? '#1f6aa5';
  const form = hullForm({ length: L, beam: 8.4, draft: 2.6, freeboard: 1.5, bowRise: 2.7, sternRise: 0.3, sheerBow: 0.62, entry: 0.42, bowShape: 0.72, rake: 4.6, stem: 0.7, stern: 'cruiser', sternShape: 0.3, sternRake: 1.2, run: 0.26, transomFoot: 0.1, fullness: 3.4, flare: 0.55 });
  const D = (z: number): number => form.sheer(z) - 0.75;
  hull(b, form, { side, bottom: PALETTE.antifouling, boot: { paint: '#16181b', height: 0.16 }, stripe: { paint: accent, height: 0.34, below: 0.22 } });
  strake(b, form, { below: 0.1, radius: 0.12, paint: accent });
  strake(b, form, { below: 0.95, radius: 0.08, paint: accent });
  bulwark(b, form, { deck: D, paint: accent, cap: '#e9e6dc', capWidth: 0.22, thickness: 0.09 });
  deck(b, form, { y: D, paint: '#7b8a86' });
  hullColliders(b, form, D, 4);
  const y = D(-1.5) - 0.1;
  b.at({ y, z: -2.6 }, (m) => {
    house(m, { plan: housePlan(5.4, 8, { front: 1, facets: 5 }), h: 2.5, paint: side, frame: accent, windows: { w: 0.55, h: 0.55, sill: 1.35, gap: 0.8 }, doors: [{ x: 2.7, z: 2.5 }], roof: { overhang: 0.55, thickness: 0.12, paint: side, edge: accent }, collide: true });
    m.at({ y: 2.62, z: -0.9 }, (n) => {
      house(n, { plan: housePlan(4.8, 4.8, { front: 1, facets: 7 }), h: 2.4, paint: side, frame: accent, interior: 'wood-dark#9a6a42', glass: 'glass', windows: { w: 0.75, h: 0.85, sill: 1.1, gap: 0.1 }, doors: [{ x: 0, z: 2.4, w: 0.9 }], roof: { overhang: 0.6, thickness: 0.14, paint: side, edge: accent }, collide: true });
      n.anchor('seat.driver', [0, 0.02, -0.6]).light([0, 1.9, 0], { color: '#ffc98a', intensity: 14, range: 6 });
      railing(n, [[2.8, 0, 3], [-2.8, 0, 3]], { bars: 2 });
      n.at({ y: 2.54, z: 0.8 }, (t) => { mast(t, { h: 7, r: 0.15, lamps: 3, stays: [[2.4, 0, 1.4], [-2.4, 0, 1.4]] }); radar(t, [1.3, 0, -1.6], { name: 'radar.2', span: 1.6 }); });
      n.at({ x: -1.3, y: 2.54, z: -1.6 }, (t) => satDome(t, { r: 0.45 })).at({ x: -0.2, y: 2.54, z: -2 }, (t) => searchlight(t, { r: 0.28, real: true }));
      // Row of deck lamps that turn night into day at sea.
      if (n.lod < 2) for (let i = 0; i < 5; i++) n.mat('lamp').box(0.34, 0.24, 0.12, { x: (i - 2) * 0.95, y: 2.62, z: 2.85 });
      n.light([0, 2.8, 4], { color: '#fff3d6', intensity: 260, range: 24 });
    });
  });
  // Knuckle-boom crane with the power block, the net and the skiff on the stern.
  const yd = D(4);
  b.at({ x: 2.4, y: yd, z: 3.6 }, (m) => { dip(m, accent).cylinder(0.4, 2.2, { segments: 10 }).tube([[0, 2.2, 0], [-0.4, 6, 1.4], [-2, 6.6, 5]], 0.22, { segments: 7 }); dip(m, '#16181b').at({ x: -2, y: 5.4, z: 5, rz: Math.PI / 2 }, (t) => t.lathe([[0.6, -0.4], [0.25, -0.1], [0.25, 0.1], [0.6, 0.4]], { segments: 12 })).box(0.1, 1.1, 0.1, { x: -2, y: 5.5, z: 5 }).box(0.06, 1.3, 0.3, { x: -2.44, y: 4.8, z: 5 }).box(0.06, 1.3, 0.3, { x: -1.56, y: 4.8, z: 5 }).box(1, 0.08, 0.3, { x: -2, y: 6.05, z: 5 }); });
  b.at({ x: 0.2, y: D(8.5), z: 7.6 }, (m) => { netPile(m, { w: 5.6, d: 5.2, h: 1.7, paint: o.net ?? 'fabric#27424a' }); m.collideBox(4.8, 1.2, 4.4); });
  b.at({ y: D(11.5) + 0.25, z: 11.9, ry: Math.PI / 2, x: 0 }, (m) => {
    const skiff = hullForm({ length: 5, beam: 2, draft: 0.2, freeboard: 0.7, bowRise: 0.2, transom: 0.9, rake: 0.9, fullness: 3 });
    hull(m, skiff, { side: accent, bottom: accent });
    bulwark(m, skiff, { deck: 0.1, paint: '#c9ccc8', cap: '#16181b' });
    deck(m, skiff, { y: 0.1, paint: '#8d9397' });
  });
  b.at({ y: D(-9.5), z: -9.6 }, (m) => winch(m, { size: 1.5, paint: accent }));
  b.instances([-0.22, -0.05, 0.12, 0.28].flatMap((t) => [1, -1].map((s) => ({ x: s * (form.half(t * L, 1.1) + 0.1), y: 1.05, z: t * L, ry: (-s * Math.PI) / 2 }))), (m) => tyreFender(m, { r: 0.5, rope: 0.4 }));
  propeller(b, 'propeller', [0, -1.5, 11.6], { r: 0.9, blades: 4 });
  rudder(b, 'rudder', [0, 0, 12.4], { h: 2, chord: 1.1 });
  navigationLights(b, { side: [2.6, y + 4.7, -4.6], mast: [0, y + 6, -5.4], stern: [0, form.sheer(form.stern) + 0.3, form.stern - 0.2], r: 0.09 });
  b.at({ y: form.sheer(form.stern), z: form.stern - 0.25 }, (m) => ensign(m, { w: 1.4, staff: 2.4 }));
  const name = o.name ?? 'KAPTAN HIZIR', z = -9, h = form.sheer(z) - 1.35, x = form.half(z, h), t = Math.atan2(form.half(z + 0.8, h) - form.half(z - 0.8, h), 1.6);
  for (const s of [1, -1]) b.sign(name, name.length * 0.27, 0.36, { x: s * (x + 0.1), y: h, z, ry: s * (-Math.PI / 2 + t), background: '#f1efe8', color: '#1f4d7a', font: 'serif', glow: 0 });
}
