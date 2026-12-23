import type { Vec2, Vec3 } from '@contracts';
import { type B, arc, bar, copies, fit, glassPane, spread, thick } from './parts.ts';

/** Aircraft hangar with a barrel roof, hollow, doors on the -Z side slid open by `open` (0..1). */
export function hangar(b: B, o: { w?: number; d?: number; h?: number; open?: number; name?: string; color?: string } = {}): void {
  const { w = 46, d = 40, h = 11, open = 0.6, name = 'HANGAR 3', color = '#c6ccce' } = o, rise = w * 0.13, n = [16, 8, 4][b.lod]!, r = (w * w) / (8 * rise) + rise / 2, a = Math.asin(w / 2 / r);
  const curve = arc(r, Math.PI / 2 - a, Math.PI / 2 + a, n, 0, h + rise - r), blue = '#2c4f6b';
  const gable: Vec2[] = [[-w / 2, h - 0.1], [w / 2, h - 0.1], ...curve.slice(1, -1)];
  b.mat('corrugated', '#aeb7ba');
  bar(b, thick(curve, 0.35), d + 1.6);
  b.mat('corrugated', color).box(0.4, h, d, { x: -w / 2 + 0.2 }).box(0.4, h, d, { x: w / 2 - 0.2 }).box(w, h, 0.4, { z: d / 2 - 0.2 });
  bar(b, gable, 0.4, { z: d / 2 - 0.2 });
  bar(b, gable, 0.5, { z: -d / 2 + 0.25 });
  b.collideBox(0.4, h, d, { x: -w / 2 + 0.2 }).collideBox(0.4, h, d, { x: w / 2 - 0.2 }).collideBox(w, h, 0.4, { z: d / 2 - 0.2 });
  // Six leaves on three rails; opened ones park behind the outer ones.
  const leaf = (w - 1) / 6, slide = Math.max(0, Math.min(1, open)) * leaf * 2;
  for (const s of [-1, 1]) for (const i of [0, 1, 2]) {
    const x = s * (leaf * (i + 0.5) + Math.min(slide, leaf * (2 - i)));
    b.mat('corrugated', blue).box(leaf + 0.1, h - 0.3, 0.16, { x, z: -d / 2 - 0.15 - i * 0.22 }).collideBox(leaf, h, 0.3, { x, z: -d / 2 - 0.3 });
    if (b.lod < 2) b.mat('window').box(leaf * 0.8, 1, 0.2, { x, y: h * 0.62, z: -d / 2 - 0.15 - i * 0.22, skip: 'tb' });
  }
  if (b.lod === 2) return;
  b.mat('concrete', '#a8a69f').box(w - 0.6, 0.03, d + 3, { z: -1.5, skip: 'b' }).mat('metal-painted', '#8f999d').box(w, 0.6, 1, { y: h - 0.3, z: -d / 2 - 0.4 });
  if (!b.detail) return;
  copies(b, fit(d, 6.5, 0.8).map((z) => ({ x: 0, z })), (c) => c.mat('metal-painted', '#7f8a8f').tube(curve.filter((_, i) => i % 2 === 0).map(([x, y]): Vec3 => [x * 0.98, y - 0.25, 0]), 0.13, { segments: 4 }).box(0.3, h, 0.3, { x: -w / 2 + 0.55 }).box(0.3, h, 0.3, { x: w / 2 - 0.55 }));
  b.sign(name, name.length * 1.15, 1.7, { y: h + rise * 0.22, z: -d / 2 - 0.04, background: color, color: blue, glow: 0.3 });
  for (const x of [-w * 0.22, w * 0.22]) for (const z of [-d * 0.2, d * 0.22]) { const under = h + rise - r + Math.sqrt(r * r - x * x); b.mat('lamp').cylinder(0.4, 0.25, { x, y: under - 1.6, z, segments: 10 }).mat('steel').box(0.03, 1.45, 0.03, { x, y: under - 1.4, z }); b.light([x, h, z], { color: '#fff4e0', intensity: 420, range: 26, when: 'night' }); }
  b.anchor('door.main', [0, 0, -d / 2 - 4]).anchor('stand', [0, 0, 0]);
}

/** Fire station with red roller doors to -Z, drill tower and watch room: airport or district. */
export function fireStation(b: B, o: { bays?: number; bay?: number; d?: number; name?: string; tower?: number; open?: readonly number[] } = {}): void {
  const { bays = 4, bay = 5.6, d = 15, name = 'İTFAİYE', tower = 16, open = [1] } = o, w = bays * bay + 0.8, h = 5.8, white = '#e8e4da', red = '#b3231c';
  // Open bays are hollow: side walls between them, one back wall.
  b.mat('plaster', white).box(w, h, 0.35, { z: d / 2 - 0.17 }).box(w, 1.5, 0.4, { y: h - 1.5, z: -d / 2 + 0.2 });
  copies(b, spread(bays + 1, bay).map((x) => ({ x, z: 0 })), (c) => c.mat('plaster', white).box(0.8, h, d));
  for (const x of spread(bays + 1, bay)) b.collideBox(0.8, h, d, { x });
  b.collideBox(w, h, 0.35, { z: d / 2 - 0.17 }).mat('roof-felt').box(w + 0.8, 0.45, d + 0.8, { y: h }).mat('metal-painted', red).box(w + 0.9, 0.3, 0.12, { y: h + 0.1, z: -d / 2 - 0.45 });
  spread(bays, bay).forEach((x, i) => b.at(x, 0, -d / 2 + 0.25, (c) => {
    const up = open.includes(i), dw = bay - 0.8, dh = h - 1.5;
    c.mat('metal-painted', red);
    if (up) c.box(dw, 0.5, 0.3, { y: dh - 0.5 }); else { c.box(dw, dh, 0.1).collideBox(dw, dh, 0.2); if (c.lod < 2) c.mat('window').box(dw * 0.8, 0.55, 0.14, { y: dh * 0.6, skip: 'tb' }); if (c.detail) { c.mat('metal-painted', '#8f1a15'); for (let y = 0.5; y < dh; y += 0.5) c.box(dw, 0.04, 0.13, { y }); } }
    if (c.lod === 2) return;
    c.sign(String(i + 1), 0.8, 0.8, { y: dh + 0.35, z: -0.28, background: red, color: '#ffffff', glow: 0.6 }).mat('line-yellow').box(0.14, 0.012, 7, { x: -dw / 2, z: -4, skip: 'b' }).box(0.14, 0.012, 7, { x: dw / 2, z: -4, skip: 'b' });
    c.anchor(`bay.${i + 1}`, [0, 0, 6]);
    if (up && c.detail) c.light([0, 4, 5], { color: '#fff2dc', intensity: 130, range: 14, when: 'night' });
  }));
  b.at(-w / 2 - 2.4, 0, d / 2 - 2.6, (c) => {
    c.mat('plaster', white).box(4.6, tower, 4.6).mat('metal-painted', red).box(5, 0.5, 5, { y: tower }).collideBox(4.6, tower, 4.6);
    if (c.lod < 2) for (let y = 3.4; y < tower - 1; y += 3.2) c.mat('window').box(1.4, 1.5, 4.66, { y, skip: 'tb' });
    if (c.detail) c.mat('steel').cylinder(0.05, 4, { y: tower + 0.5, segments: 6 }).mat('metal-painted', red).at({ z: -2.45 }, (e) => e.sign(name, 4, 0.9, { y: tower - 1.5, background: red, color: '#ffffff', glow: 1 }));
  });
  b.at(w * 0.16, h + 0.45, 1, (c) => { c.mat('plaster', white).box(w * 0.55, 3.1, d * 0.6).mat('roof-felt').box(w * 0.55 + 0.6, 0.3, d * 0.6 + 0.6, { y: 3.1 }); if (c.lod < 2) for (const x of spread(4, w * 0.13)) c.mat('window').box(1.7, 1.5, 0.1, { x, y: 0.9, z: -d * 0.3, skip: 'tb' }); });
}

/** Lamps of a runway along z on both edges: white sides, green threshold, red end, approach angle lamps. They glow only; the game adds real light where it needs it. */
export function runwayLights(b: B, o: { length?: number; w?: number; step?: number; papi?: boolean } = {}): void {
  const { length = 600, w = 45, step = 50, papi = true } = o, x0 = w / 2 + 1.5;
  if (b.lod === 2) return;
  const lamp = (m: string) => (c: B): void => { c.mat('metal-painted', '#d9a21b').cylinder(0.09, 0.22, { segments: 6 }).mat(m).sphere(0.11, { y: 0.3, segments: 6 }); };
  copies(b, fit(length, step).flatMap((z) => [{ x: -x0, z }, { x: x0, z }]), lamp('led-white'));
  const row = spread(14, w / 14);
  copies(b, row.map((x) => ({ x, z: length / 2 + 1 })), lamp('led-green'), 10);
  copies(b, row.map((x) => ({ x, z: -length / 2 - 1 })), lamp('led-red'), 10);
  if (papi) spread(4, 6).forEach((x, i) => b.at(x0 + 18 + x, 0, length / 2 - 90, (c) => { c.mat('metal-painted', '#d9762b').box(1.5, 0.35, 0.8, { y: 0.35 }).mat(i < 2 ? 'led-red' : 'led-white').box(1.2, 0.18, 0.05, { y: 0.44, z: 0.41 }).mat('steel').box(0.08, 0.35, 0.08, { x: -0.6 }).box(0.08, 0.35, 0.08, { x: 0.6 }); }));
}

/** Row of approach lamps on masts in front of a threshold, along +Z from z = 0. */
export function approachLights(b: B, o: { length?: number; step?: number; h?: number } = {}): void {
  const { length = 300, step = 30, h = 1.2 } = o;
  if (b.lod === 2) return;
  const n = Math.round(length / step);
  copies(b, Array.from({ length: n }, (_, i) => ({ x: 0, z: (i + 1) * step })), (c) => { c.mat('metal-painted', '#d9762b').box(0.1, h, 0.1, { x: -1.6 }).box(0.1, h, 0.1, { x: 1.6 }).box(4.4, 0.08, 0.08, { y: h }).mat('led-white'); for (const x of spread(5, 1)) c.sphere(0.12, { x, y: h + 0.16, segments: 6 }); }, 8);
  b.at(0, 0, Math.round(n / 2) * step + 2, (c) => { c.mat('metal-painted', '#d9762b').box(26, 0.1, 0.1, { y: h }).mat('led-white'); for (const x of spread(20, 1.3)) c.sphere(0.12, { x, y: h + 0.16, segments: 6 }); });
}

/** Lit sign of a taxiway: `A3 →`, yellow on black for the place, black on yellow for directions. */
export function taxiwaySign(b: B, text = 'A3 →', o: { place?: boolean; w?: number } = {}): void {
  const { place = false, w = Math.max(1.2, text.length * 0.42) } = o, [bg, ink] = place ? ['#17191b', '#f3c226'] : ['#f3c226', '#17191b'];
  b.mat('metal-painted', '#2b2f33').box(w + 0.1, 0.8, 0.24, { y: 0.25 }).box(0.1, 0.25, 0.1, { x: -w * 0.35 }).box(0.1, 0.25, 0.1, { x: w * 0.35 }).collideBox(w, 1.05, 0.3);
  if (b.lod < 2) for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.sign(text, w, 0.7, { y: 0.3, z: -0.125, background: bg, color: ink, glow: 1 }));
}

/** Windsock on a mast; the node `windsock` turns about y with the wind, `wind` 0..1 lifts it. */
export function windsock(b: B, o: { h?: number; wind?: number } = {}): void {
  const { h = 6, wind = 0.75 } = o, droop = (1 - Math.max(0, Math.min(1, wind))) * 1.35;
  b.mat('metal-painted', '#e8e8e4').cylinder(0.09, h, { top: 0.05, segments: 8 }).collideCylinder(0.12, h);
  b.node('windsock', [0, h - 0.35, 0], (c) => {
    c.mat('steel').torus(0.45, 0.025, { y: 0, segments: 12 });
    c.at({ rx: droop }, (d) => { for (let i = 0; i < 5; i++) d.at({ z: 0.1 + i * 0.62, rx: Math.PI / 2 }, (e) => e.mat('fabric', i % 2 ? '#f2f0ea' : '#d8521f').cylinder(0.45 - i * 0.055, 0.63, { top: 0.45 - (i + 1) * 0.055, segments: 12, caps: false })); });
  });
  if (b.detail) b.mat('led-red').sphere(0.08, { y: h + 0.05, segments: 6 });
  if (b.detail) b.light([0, h + 0.4, 0.8], { color: '#ffe9c9', intensity: 25, range: 6, when: 'night' });
}

/** Helicopter pad on the ground: concrete octagon, painted ring and H, green rim lamps. On a roof use `helipad` of `@kit/towers`. */
export function groundHelipad(b: B, o: { r?: number; letter?: 'H' | 'hospital' } = {}): void {
  const { r = 10, letter = 'H' } = o, y = 0.12, ring: Vec2[] = arc(r, Math.PI / 8, Math.PI / 8 + (Math.PI * 7) / 4, 7);
  b.mat('concrete', '#8f918d').extrude(ring, y).collideCylinder(r * 0.95, y);
  b.anchor('helipad', [0, y, 0]);
  if (b.lod === 2) return;
  const n = b.detail ? 40 : 16, at = (i: number, k: number): Vec3 => [Math.cos((i / n) * Math.PI * 2) * k, y + 0.015, -Math.sin((i / n) * Math.PI * 2) * k];
  b.mat('line-yellow');
  for (let i = 0; i < n; i++) b.quad(at(i, r * 0.74), at(i, r * 0.8), at(i + 1, r * 0.8), at(i + 1, r * 0.74));
  if (letter === 'hospital') b.mat('line-white').box(r * 0.9, 0.014, r * 0.3, { y, skip: 'b' }).box(r * 0.3, 0.015, r * 0.9, { y, skip: 'b' }).mat('metal-painted', '#b3231c');
  else b.mat('line-white');
  const k = letter === 'hospital' ? 0.4 : 1;
  for (const x of [-1, 1]) b.box(r * 0.09 * k, 0.018, r * 0.6 * k, { x: x * r * 0.2 * k, y, skip: 'b' });
  b.box(r * 0.4 * k, 0.018, r * 0.09 * k, { y, skip: 'b' });
  b.mat('led-green').ring(12, r * 0.92, (c) => c.box(0.2, 0.12, 0.2, { y }));
}

const wheels = (b: B, at: ReadonlyArray<readonly [x: number, z: number]>, r = 0.3, t = 0.2): void => { if (b.lod < 2) for (const [x, z] of at) b.at({ x, y: r, z, rz: Math.PI / 2 }, (c) => c.mat('rubber').cylinder(r, t, { y: -t / 2, segments: 12 }).mat('metal-painted', '#c9cdcd').cylinder(r * 0.5, t + 0.02, { y: -t / 2 - 0.01, segments: 8 })); };

/** Baggage tractor with open carts behind it, along z, front to -Z. */
export function baggageTrain(b: B, o: { carts?: number; color?: string } = {}): void {
  const { carts = 3, color = '#e2a526' } = o;
  b.mat('metal-painted', color).box(1.4, 0.75, 1.3, { y: 0.32, z: -0.75, bevel: b.detail ? 0.06 : 0 }).box(1.4, 0.45, 1.5, { y: 0.32, z: 0.6 }).collideBox(1.5, 1.9, 2.9);
  if (b.lod < 2) { b.mat('leather', '#26282b').box(1.1, 0.16, 0.5, { y: 0.77, z: 0.5 }).box(1.1, 0.5, 0.12, { y: 0.9, z: 0.78 }).mat('metal-painted', '#2b2f33'); for (const x of [-0.62, 0.62]) for (const z of [-0.1, 1.2]) b.box(0.05, 1.2, 0.05, { x, y: 0.75, z }); b.box(1.4, 0.06, 1.6, { y: 1.93, z: 0.55 }).mat('led-amber').cylinder(0.09, 0.12, { y: 1.99, z: 0.5, segments: 8 }).mat('headlight').box(0.2, 0.12, 0.03, { x: -0.45, y: 0.75, z: -1.41 }).box(0.2, 0.12, 0.03, { x: 0.45, y: 0.75, z: -1.41 }); }
  wheels(b, [[-0.6, -0.8], [0.6, -0.8], [-0.6, 0.85], [0.6, 0.85]]);
  for (let i = 0; i < carts; i++) b.at(0, 0, 3.1 + i * 3.2, (c) => {
    c.mat('metal-painted', '#8a9296').box(1.5, 0.12, 2.5, { y: 0.42 }).box(0.08, 0.08, 0.8, { y: 0.4, z: -1.6 }).collideBox(1.5, 1.6, 2.5);
    for (const z of [-1.2, 1.2]) c.box(1.5, 1.3, 0.05, { y: 0.54, z });
    c.mat('fabric', '#2f5f86').box(1.6, 0.06, 2.6, { y: 1.84 });
    wheels(c, [[-0.6, -0.8], [0.6, -0.8], [-0.6, 0.8], [0.6, 0.8]], 0.22, 0.14);
    if (c.detail) for (let k = 0; k < 9; k++) c.mat('plastic', ['#8c2f2b', '#26384a', '#4c5a3a', '#1f1f22', '#b08a3e', '#5d3f63'][Math.floor(c.random(0, 5.99))]!).box(c.random(0.4, 0.62), c.random(0.25, 0.4), c.random(0.55, 0.75), { x: k % 2 ? 0.34 : -0.34, y: k < 6 ? 0.54 : 0.77, z: -0.8 + (k % 3) * 0.8, round: 0.05 });
  });
}

/** Mobile passenger stairs, along z; the top at -Z reaches `h`. */
export function airStairs(b: B, o: { h?: number; color?: string } = {}): void {
  const { h = 3.4, color = '#e8eae8' } = o, run = h * 1.35, n = Math.round(h / 0.2), z0 = run / 2 + 0.6;
  b.mat('metal-painted', '#8a9296').box(2, 0.3, run + 2.4, { y: 0.4 });
  b.at({ z: z0, ry: Math.PI }, (c) => { c.mat('metal-plate', '#9aa3a6'); if (c.lod === 0) c.solid((d) => d.stairs(1.5, h / n, run / n, n)); else c.stairs(1.5, h / 6, run / 6, 6); });
  b.mat('metal-plate', '#9aa3a6').box(1.9, 0.12, 1.4, { y: h - 0.12, z: z0 - run - 0.7 }).collideBox(1.9, 0.12, 1.4, { y: h - 0.12, z: z0 - run - 0.7 });
  if (b.lod < 2) for (const x of [-0.85, 0.85]) { b.mat('metal-painted', color).quad([x, 0.5, z0], [x, h, z0 - run], [x, h + 1.05, z0 - run], [x, 1.4, z0]).quad([x, 0.5, z0], [x, 1.4, z0], [x, h + 1.05, z0 - run], [x, h, z0 - run]).box(0.05, 1.05, 1.4, { x, y: h, z: z0 - run - 0.7 }).mat('steel').box(0.12, h - 0.4, 0.12, { x, y: 0.4, z: z0 - run - 0.3 }); }
  wheels(b, [[-0.85, -run * 0.42], [0.85, -run * 0.42], [-0.85, run * 0.42], [0.85, run * 0.42]], 0.34, 0.24);
  b.anchor('top', [0, h, z0 - run - 1]);
}

/** Belt loader for hold luggage, along z, belt rising to -Z. */
export function beltLoader(b: B, o: { rise?: number; color?: string } = {}): void {
  const { rise = 2.4, color = '#e2a526' } = o, l = 7.4;
  b.mat('metal-painted', color).box(1.9, 0.6, 4.4, { y: 0.35, bevel: b.detail ? 0.05 : 0 }).collideBox(1.9, 1.4, 6);
  b.at({ y: 1.1 + rise * 0.25, rx: Math.atan((rise - 0.8) / l) }, (c) => { c.mat('metal-painted', color).box(0.95, 0.2, l).mat('rubber').box(0.75, 0.05, l - 0.1, { y: 0.19 }); if (c.lod < 2) c.mat('steel').box(0.05, 0.05, l * 0.8, { x: 0.52, y: 0.75 }).box(0.05, 0.7, 0.05, { x: 0.52, y: 0.1, z: -l * 0.4 }).box(0.05, 0.7, 0.05, { x: 0.52, y: 0.1, z: l * 0.4 }); });
  if (b.lod < 2) b.mat('metal-painted', '#8a9296').box(0.12, 1.2, 0.12, { x: 0.3, y: 0.9, z: -1.4 }).box(0.12, 1.2, 0.12, { x: -0.3, y: 0.9, z: -1.4 }).mat('leather', '#26282b').box(0.5, 0.45, 0.5, { x: -0.68, y: 0.95, z: 0.4 });
  wheels(b, [[-0.85, -1.5], [0.85, -1.5], [-0.85, 1.5], [0.85, 1.5]], 0.32, 0.24);
}

/** Refuelling lorry as a standing prop, front to -Z. */
export function fuelBowser(b: B, o: { name?: string; color?: string } = {}): void {
  const { name = 'JET A-1', color = '#2f6f4e' } = o;
  b.mat('metal-painted', '#f0f0ec').box(2.4, 2.1, 1.9, { y: 0.7, z: -4, bevel: b.detail ? 0.12 : 0 }).mat('metal-painted', '#4b5257').box(2.2, 0.3, 9.6, { y: 0.6 }).collideBox(2.5, 3.2, 10);
  b.at({ y: 2, z: 1.1, rx: Math.PI / 2 }, (c) => c.mat('metal-painted', '#e6e8e6').cylinder(1.15, 7, { y: -3.5, segments: 18 }));
  if (b.lod < 2) {
    b.mat('glass-dark').box(2.1, 0.8, 0.06, { y: 1.75, z: -4.97 }).box(2.44, 0.7, 0.8, { y: 1.8, z: -4.3, skip: 'tb' }).mat('metal-painted', color).box(2.36, 0.3, 7.02, { y: 1.85, z: 1.1 }).mat('metal-painted', '#8a9296').box(2.4, 0.9, 1, { y: 0.6, z: 0.4 }).mat('led-amber').box(0.7, 0.12, 0.2, { y: 2.8, z: -4 });
    for (const s of [-1, 1]) b.at({ x: s * 1.17, y: 1.15, z: 2.6, ry: (-s * Math.PI) / 2 }, (c) => c.sign(name, 2.6, 0.5, { z: -0.06, background: '#e6e8e6', color, glow: 0 }));
  }
  wheels(b, [[-1, -3.6], [1, -3.6], [-1, 2.2], [1, 2.2], [-1, 3.5], [1, 3.5]], 0.5, 0.32);
}

/** Aluminium air cargo container with a slanted corner. */
export function cargoContainer(b: B, o: { color?: string } = {}): void {
  b.mat('metal-painted', o.color ?? '#c3c8ca');
  bar(b, [[-0.78, 0.12], [0.78, 0.12], [1.2, 0.6], [1.2, 1.74], [-0.78, 1.74]], 1.5);
  b.collideBox(1.9, 1.74, 1.5, { x: 0.2 });
  if (b.detail) { b.mat('steel').box(1.6, 0.12, 1.56).box(1.7, 0.05, 1.54, { x: 0.05, y: 1.73 }).mat('fabric', '#31566e').box(1.2, 1.3, 0.03, { x: -0.05, y: 0.25, z: -0.76 }); }
}

/** Everything that stands round a parked airliner whose nose is at z = 0 looking to -Z: stairs, belt loader, baggage train, fuel lorry, containers, ground lines. Door side = -X, holds = +X. */
export function apronSet(b: B, o: { door?: number; span?: number } = {}): void {
  const { door = 3.4, span = 34 } = o;
  if (b.lod < 2) b.mat('line-yellow').box(0.2, 0.012, 46, { z: 18, skip: 'b' }).box(5, 0.012, 0.3, { z: 4, skip: 'b' }).mat('line-white').box(span + 6, 0.012, 0.15, { z: -5, skip: 'b' });
  b.at({ x: -5.2, z: 5.5, ry: -Math.PI / 2 }, (c) => airStairs(c, { h: door })).at({ x: 5.6, z: 9.5, ry: Math.PI / 2 }, (c) => beltLoader(c));
  b.at({ x: 9.6, z: 4, ry: 0.35 }, (c) => baggageTrain(c)).at({ x: -span * 0.36, z: 22, ry: 0.15 }, (c) => fuelBowser(c));
  for (const [i, x] of [0, 2.8, 5.6].entries()) b.at({ x: span * 0.4 + x, z: 20 + (i % 2) * 0.3 }, (c) => cargoContainer(c, i === 1 ? { color: '#9fb4bf' } : {}));
}

/** Glazed gatehouse with a barrier for the apron or a car park, road along z at +X. */
export function gatehouse(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 2.6, color = '#2c4f6b' } = o;
  b.mat('metal-painted', color).box(w, 0.95, w).box(w + 0.9, 0.28, w + 0.9, { y: 2.65 }).collideBox(w, 2.7, w);
  if (b.lod === 2) return void b.mat('window').box(w - 0.1, 1.7, w - 0.1, { y: 0.95 });
  for (const ry of [0, 1, 2, 3]) b.at({ ry: (ry * Math.PI) / 2 }, (c) => { glassPane(c, w - 0.2, 1.68, { y: 0.95, z: -w / 2 + 0.06, tint: '#8fb0b8' }); c.mat('metal-painted', '#2b2f33').box(0.12, 1.7, 0.12, { x: w / 2 - 0.06, y: 0.95, z: -w / 2 + 0.06 }); });
  b.mat('lamp').box(0.9, 0.05, 0.2, { y: 2.6 }).light([0, 2.3, 0], { color: '#fff0d2', intensity: 35, range: 7, when: 'night' });
}
