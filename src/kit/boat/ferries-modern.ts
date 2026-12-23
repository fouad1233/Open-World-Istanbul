import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { deckLamp, helmDesk, helmSeat, house, housePlan } from './cabins.ts';
import { propeller } from './drives.ts';
import { companionway, deckBench, ensign, lifeRaft, lifeRing, railing, tyreFender } from './fittings.ts';
import { hullForm } from './hull.ts';
import { funnel, mast, navigationLights, radar, satDome } from './masts.ts';
import { dip, PALETTE, type Paint } from './paint.ts';
import { hull, hullColliders, strake } from './skin.ts';
import { shell } from './sleek.ts';

/** Fast catamaran ferry of the modern fleet, 36 m: two slim hulls, a glazed saloon and a raked bridge on top. */
export function catamaranFerry(b: ModelBuilderApi, o: { length?: number; side?: Paint; accent?: Paint; name?: string } = {}): void {
  const L = o.length ?? 36, k = L / 36, half = 5.1 * k, D = 1.9 * k, side = o.side ?? PALETTE.white, accent = o.accent ?? '#1f7f93';
  const form = hullForm({ length: L, beam: 2.7 * k, draft: 1.4 * k, freeboard: D, bowRise: 0.75 * k, sheerBow: 0.3, entry: 0.42, bowShape: 0.9, rake: 1.9 * k, stem: 0.7, transom: 0.95, transomFoot: -0.8 * k, fullness: 3.4, flare: 0.1 });
  for (const s of [1, -1]) b.at({ x: s * (half - 1.35 * k) }, (m) => {
    hull(m, form, { side, bottom: '#20303c', boot: { paint: accent, height: 0.3 }, stripe: { paint: accent, height: 0.3, below: 0.5 } });
    hullColliders(m, form, D - 0.05, 2);
    propeller(m, s > 0 ? 'propeller.1' : 'propeller.2', [0, -0.75 * k, L / 2 + 0.05], { r: 0.45 * k, blades: 4 });
  });
  const plan: Vec2[] = [[-half * 0.78, -L * 0.36], [half * 0.78, -L * 0.36], [half, -L * 0.28], [half, L * 0.495], [-half, L * 0.495], [-half, -L * 0.28]];
  // Bridging deck between the hulls.
  dip(b, side).extrude(plan, 0.75 * k, { y: D - 0.75 * k }).collideBox(half * 2, 0.75 * k, L * 0.8, { y: D - 0.75 * k, z: L * 0.09 });
  dip(b, '#5f7680').extrude(plan.map(([x, z]) => [x * 0.985, z * 0.99] as Vec2), 0.02, { y: D, caps: 'top' });
  const y1 = D + 2.5 * k, w = half - 0.12;
  shell(b, [[-L * 0.35, w * 0.7, w * 0.6, D, D + 0.5 * k], [-L * 0.27, w, w * 0.93, D, y1], [0, w, w * 0.96, D, y1], [L * 0.37, w, w * 0.96, D, y1]], { paint: side, band: [0.36, 0.84], from: -L * 0.285, to: L * 0.35, posts: 11, door: true, collide: true });
  shell(b, [[-L * 0.2, w * 0.55, w * 0.48, y1, y1 + 0.25], [-L * 0.13, w * 0.8, w * 0.7, y1, y1 + 2.2 * k], [L * 0.16, w * 0.8, w * 0.74, y1, y1 + 2.2 * k]], { paint: side, band: [0.38, 0.86], from: -L * 0.15, to: L * 0.13, posts: 5, door: true, collide: true });
  const y2 = y1 + 2.2 * k;
  // Sweeping colour from the bridge down to the stern.
  if (b.lod < 2) dip(b, accent).mirrorX((m) => m.quad([w * 1.0 + 0.02, D + 0.1, L * 0.36], [w * 1.0 + 0.02, D + 0.1, L * 0.2], [w * 0.97 + 0.03, y1 - 0.15, L * 0.27], [w * 0.97 + 0.03, y1 - 0.15, L * 0.36]));
  railing(b, [[w * 0.95, y1, L * 0.17], [w * 0.95, y1, L * 0.36], [-w * 0.95, y1, L * 0.36], [-w * 0.95, y1, L * 0.17]], { collide: true, paint: PALETTE.steel });
  const outside = [L * 0.21, L * 0.26, L * 0.31].flatMap((z) => [-2.2, 0, 2.2].map((x) => ({ x: x * k, y: y1 + 0.05, z })));
  b.instances(outside, (m) => deckBench(m, { w: 1.7, wood: 'plastic#2b7f93', frame: PALETTE.steel }));
  outside.forEach((p, i) => b.anchor(`sit.${i + 1}`, [p.x, p.y + 0.42, p.z]));
  railing(b, [[half - 0.1, D, L * 0.38], [half - 0.1, D, L * 0.485], [-half + 0.1, D, L * 0.485], [-half + 0.1, D, L * 0.38]], { collide: true, paint: PALETTE.steel });
  b.at({ x: -w * 0.6, y: D, z: L * 0.485, ry: Math.PI }, (m) => companionway(m, { w: 0.9, h: y1 - D, run: 0.24, paint: PALETTE.steel }));
  b.mirrorX((m) => { if (m.lod < 2) for (const z of [L * 0.1, L * 0.02]) m.at({ x: w * 0.55, y: y2 + 0.05, z }, (r) => lifeRaft(r)); });
  b.at({ y: y2, z: -L * 0.02 }, (m) => { mast(m, { h: 3.4 * k, rake: 0.3, lamps: 1 }); m.at({ x: 1.2, z: 1 }, (d) => satDome(d, { r: 0.35 })); });
  navigationLights(b, { side: [w * 0.82, y2 - 0.3, -L * 0.12], mast: [0, y2 + 0.2, -L * 0.1], stern: [0, D + 1.2, L * 0.49], r: 0.07 });
  b.light([0, y1 + 1.8, L * 0.26], { intensity: 40, range: 10 }).light([0, D + 2, L * 0.42], { intensity: 30, range: 8 });
  b.at({ y: D + 1, z: L * 0.488 }, (m) => ensign(m, { w: 1.4, staff: 2 }));
  if (o.name) for (const s of [1, -1]) b.sign(o.name, o.name.length * 0.42, 0.5, { x: s * (w * 0.99 + 0.03), y: D + 0.18, z: -L * 0.2, ry: (-s * Math.PI) / 2, background: '#f1efe8', color: '#1f5f70', font: 'sans', glow: 0.1 });
  b.anchor('seat.driver', [0, y1 + 0.4, -L * 0.13]).anchor('exhaust', [0, 0.6, L / 2]);
}

/** Double-ended car ferry of the Harem - Sirkeci type, 82 m: open car deck with ramps at both ends (nodes `ramp.front`, `ramp.back`), passenger deck and two bridges. */
export function carFerry(b: ModelBuilderApi, o: { length?: number; side?: Paint; accent?: Paint; name?: string; funnel?: Paint } = {}): void {
  const L = o.length ?? 82, B = L * 0.2, D = 2.3, side = o.side ?? PALETTE.white, accent = o.accent ?? '#1d4f7a';
  const form = hullForm({ length: L, beam: B, draft: 2.4, freeboard: D, entry: 0.2, bowShape: 0.36, rake: 5, stem: 0.8, stern: 'canoe', run: 0.2, sternShape: 0.36, sternRake: 5, fullness: 5, flare: 0.1 });
  hull(b, form, { side: accent, bottom: PALETTE.antifouling, boot: { paint: '#16181b', height: 0.35 } });
  strake(b, form, { below: 0.3, radius: 0.2, paint: '#16181b' });
  const end = L * 0.44, w = B / 2;
  const plan: Vec2[] = [[-w * 0.62, -L * 0.485], [w * 0.62, -L * 0.485], [w, -end], [w, end], [w * 0.62, L * 0.485], [-w * 0.62, L * 0.485], [-w, end], [-w, -end]];
  dip(b, '#4d5a57').extrude(plan, 0.35, { y: D - 0.3 });
  hullColliders(b, form, D, 3);
  b.collideBox(B, 0.35, L * 0.88, { y: D - 0.3 }).collideBox(B * 0.62, 0.35, L * 0.97, { y: D - 0.3 });
  const y0 = D + 0.05;
  if (b.lod < 2) {
    b.mat('line-yellow');
    for (const x of [-6.1, -3, 0.1, 3.2, 6.3]) if (Math.abs(x) < w - 1.5) b.box(0.12, 0.012, L * 0.86, { x, y: y0, skip: 'blrfk' });
  }
  // Side casings carry the passenger deck; the middle stays open for five lanes.
  const top = y0 + 4.7, house0 = L * 0.27;
  b.mirrorX((m) => {
    m.at({ x: w - 0.75, y: y0 }, (c) => {
      dip(c, side).box(1.5, 4.7, L * 0.62, { skip: 'b' }).collideBox(1.5, 4.7, L * 0.62);
      if (c.lod < 2) for (let z = -L * 0.28; z <= L * 0.28; z += 3.4) c.mat('window').box(0.02, 0.8, 1.5, { x: 0.76, y: 2.1, z, skip: 'lbk' });
    });
    for (const s of [1, -1]) {
      const path: Vec3[] = [[w - 0.1, y0, s * L * 0.31], [w - 0.1, y0, s * end], [w * 0.62, y0, s * L * 0.482]];
      railing(m, path, { panel: side, collide: true, height: 1.25 });
    }
  });
  b.at({ y: top }, (m) => {
    dip(m, side).box(B, 0.25, L * 0.66).collideBox(B, 0.25, L * 0.66);
    dip(m, '#6d7f7a').box(B - 0.1, 0.012, L * 0.655, { y: 0.25, skip: 'blrfk' });
    const z = L * 0.327, x = w - 0.1;
    railing(m, [[x, 0.25, -z], [x, 0.25, z], [-x, 0.25, z], [-x, 0.25, -z], [x, 0.25, -z]], { collide: true, spacing: 2.2 });
    m.at({ y: 0.25 }, (h) => house(h, { plan: housePlan(B - 3.4, house0 * 1.5, { front: 1.2, back: 1.2, facets: 7 }), h: 2.6, paint: side, frame: accent, windows: { w: 1.6, h: 1.05, sill: 0.95, gap: 0.3 }, doors: [{ x: 0, z: -house0 * 0.75, w: 1.6 }, { x: 0, z: house0 * 0.75, w: 1.6 }], roof: { overhang: 0.5, thickness: 0.2, paint: side, edge: accent }, collide: true }));
    const benches = [1, -1].flatMap((s) => [0.225, 0.255, 0.285, 0.31].flatMap((t) => [-4.4, -1.5, 1.5, 4.4].map((q) => ({ x: q, y: 0.25, z: s * L * t }))));
    m.instances(benches, (h) => deckBench(h, { double: true }));
    benches.forEach((p, i) => m.anchor(`sit.${i + 1}`, [p.x, 0.67, p.z - 0.3]));
    m.instances([1, -1].flatMap((s) => [-15, -5, 5, 15].map((q) => ({ x: s * (w - 0.06), y: 0.9, z: q, ry: (-s * Math.PI) / 2 }))), (h) => lifeRing(h));
    m.instances([-20, -10, 0, 10, 20].flatMap((q) => [-4, 4].map((p) => ({ x: p, y: 0, z: q }))), (h) => deckLamp(h, { w: 0.25, d: 1.6 }));
  });
  b.mirrorX((m, s) => m.at({ x: w - 2.1, y: y0, z: s * L * 0.2 }, (c) => companionway(c, { w: 1, h: top + 0.25 - y0, paint: PALETTE.grey })));
  const roof = top + 3.05;
  for (const s of [1, -1]) b.at({ y: roof, z: -s * L * 0.115, ry: s > 0 ? 0 : Math.PI }, (m) => {
    house(m, { plan: housePlan(6.4, 3.6, { front: 0.8, facets: 7 }), h: 2.5, paint: side, frame: '#23262a', glass: 'glass', interior: '#d9d6cc', windows: { w: 0.85, h: 1.05, sill: 1, gap: 0.1 }, doors: [{ x: 0, z: 1.8, w: 0.9 }], roof: { overhang: 0.5, thickness: 0.15, paint: side, edge: accent }, collide: true });
    m.at({ z: -0.8 }, (d) => helmDesk(d, { w: 2.6, paint: '#3b4046', screens: 4 })).at({ z: 0.3 }, (d) => helmSeat(d));
    m.anchor(s > 0 ? 'seat.driver' : 'seat.driver.back', [0, 0.05, 0.2]);
    m.light([0, 2, 0], { color: '#ffb873', intensity: 8, range: 5 });
  });
  b.mirrorX((m) => m.at({ x: 4.3, y: roof }, (f) => funnel(f, { h: 3.6, w: 1.3, d: 2.4, rake: 0, body: o.funnel ?? PALETTE.ochre, top: PALETTE.black, topShare: 0.3 })));
  b.at({ y: roof }, (m) => mast(m, { h: 7, rake: 0, lamps: 3 }));
  radar(b, [0, roof + 2.65, -L * 0.115], { name: 'radar.2', span: 1.5 });
  if (b.lod < 2) b.instances([-6, -3, 3, 6].flatMap((z) => [-2.1, 2.1].map((x) => ({ x, y: roof, z: z * 0.5 }))), lifeRaft);
  for (const [s, name] of [[-1, 'ramp.front'], [1, 'ramp.back']] as const) b.at({ z: s * L * 0.483, y: D - 0.05, ry: s < 0 ? 0 : Math.PI }, (m) => m.node(name, [0, 0, 0], (r) => {
    // Raised position; rotate about x by -1.1 to lower it on the quay.
    r.at({ rx: 0.95 }, (p) => {
      dip(p, '#5d6a68').box(w * 1.2, 0.22, 5.4, { z: -2.7, taper: [1, 1] });
      if (p.detail) { p.mat('line-yellow').box(w * 1.2, 0.012, 0.3, { y: 0.22, z: -5.2 }); dip(p, '#3f4a48'); for (let i = 1; i < 12; i++) p.box(w * 1.15, 0.03, 0.05, { y: 0.22, z: -i * 0.43 }); }
      dip(p, side).mirrorX((q) => q.box(0.15, 0.5, 5.4, { x: w * 0.6, z: -2.7 }));
    });
  }));
  if (b.detail) b.instances([-0.3, -0.15, 0, 0.15, 0.3].flatMap((t) => [1, -1].map((s) => ({ x: s * (w + 0.18), y: 1.6, z: t * L, ry: (-s * Math.PI) / 2 }))), (m) => tyreFender(m, { r: 0.55, rope: 0.5 }));
  propeller(b, 'propeller.1', [0, -1.5, L * 0.445], { r: 0.9, blades: 4 });
  b.at({ ry: Math.PI }, (m) => propeller(m, 'propeller.2', [0, -1.5, L * 0.445], { r: 0.9, blades: 4 }));
  navigationLights(b, { side: [4.1, roof + 2, -L * 0.13], mast: [0, roof + 3, -L * 0.13], stern: [0, top + 0.6, L * 0.33], r: 0.1 });
  for (const z of [-L * 0.35, 0, L * 0.35]) b.light([0, top - 0.5, z], { intensity: 90, range: 18 });
  b.light([0, top + 2.6, L * 0.27], { intensity: 40, range: 12 });
  b.at({ y: top + 0.25, z: L * 0.327 }, (m) => ensign(m, { w: 2, staff: 3 }));
  if (o.name) for (const s of [1, -1]) b.sign(o.name, o.name.length * 0.7, 0.85, { x: s * (w + 0.02), y: y0 + 3.3, z: 0, ry: (-s * Math.PI) / 2, background: '#f1efe8', color: '#1d4f7a', font: 'sans', glow: 0.2 });
}
