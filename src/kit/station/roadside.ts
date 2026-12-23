import type { Vec2, Vec3 } from '@contracts';
import { boomBarrier } from '../props/street/barriers.ts';
import { gatehouse } from './airfield.ts';
import { type B, circle, copies, fit, spread } from './parts.ts';

const PRICES: ReadonlyArray<readonly [string, string]> = [['BENZİN', '43,18'], ['MOTORİN', '44,02'], ['OTOGAZ', '22,75']];

/** Fuel pump with two hoses, displays on both sides, long side along x. */
export function fuelPump(b: B, o: { color?: string; number?: number } = {}): void {
  const { color = '#d8521f', number = 1 } = o;
  b.mat('metal-painted', '#eceeec').box(1, 1.75, 0.5, { bevel: b.detail ? 0.03 : 0 }).mat('metal-painted', color).box(1.02, 0.3, 0.54, { y: 1.75 }).collideBox(1, 2, 0.55);
  if (b.lod === 2) return;
  for (const ry of [0, Math.PI]) b.at({ ry }, (c) => {
    c.mat('black').box(0.62, 0.46, 0.02, { x: 0.1, y: 1.15, z: -0.255 }).sign('43,18', 0.52, 0.16, { x: 0.1, y: 1.38, z: -0.27, background: '#101214', color: '#9fe7a8', glow: 1 });
    if (!c.detail) return;
    c.sign(String(number), 0.34, 0.24, { y: 1.78, z: -0.275, background: color, color: '#ffffff', glow: 1 });
    for (const [i, x] of [-0.4, -0.26].entries()) { c.mat('plastic', i ? '#1f1f22' : '#2f8f4e').box(0.08, 0.3, 0.12, { x, y: 0.95, z: -0.3 }).mat('rubber').tube([[x, 0.98, -0.32], [x - 0.06, 0.45, -0.42], [x, 0.25, -0.36], [x + 0.05, 0.6, -0.28]], 0.018, { segments: 5 }); }
  });
}

/** Price totem of a petrol station with three fuels. */
export function priceTotem(b: B, o: { name?: string; h?: number; color?: string } = {}): void {
  const { name = 'AYÇİÇEK', h = 7, color = '#d8521f' } = o;
  b.mat('metal-painted', '#f0f1ee').box(2, h, 0.4, { bevel: b.detail ? 0.04 : 0 }).mat('metal-painted', color).box(2.04, 1.7, 0.44, { y: h - 1.75 }).collideBox(2, h, 0.45);
  if (b.lod < 2) for (const ry of [0, Math.PI]) b.at({ ry, z: 0 }, (c) => {
    c.sign(name, 1.9, 0.5, { y: h - 1.6, z: -0.23, background: color, color: '#fff6dd', glow: 1 });
    if (c.detail) { c.mat('led-amber', '#ffd34a').ring(1, 0, () => c.at({ y: h - 0.62, z: -0.24, rx: -Math.PI / 2 }, (d) => { for (let i = 0; i < 10; i++) d.at({ ry: (i * Math.PI) / 5 }, (e) => e.box(0.09, 0.03, 0.18, { z: -0.33 })); d.mat('wood-dark').cylinder(0.2, 0.04, { segments: 14 }); })); }
    PRICES.forEach(([f, p], i) => c.sign(f, 0.9, 0.3, { x: 0.45, y: h - 2.5 - i * 0.62, z: -0.21, background: '#f0f1ee', color: '#22272b', glow: 0.7 }).sign(p, 0.85, 0.36, { x: -0.48, y: h - 2.53 - i * 0.62, z: -0.21, background: '#101214', color: '#ffb02e', glow: 1 }));
  });
}

export interface PetrolStationOptions { name?: string; islands?: number; w?: number; d?: number; h?: number; color?: string; shop?: boolean; totem?: boolean }

/** Petrol station, road at -Z: lit canopy on columns over pump islands along z, glazed shop at the back, price totem. Anchors `pump.N` where a car stops. */
export function petrolStation(b: B, o: PetrolStationOptions = {}): void {
  const { name = 'AYÇİÇEK', islands = 3, w = islands * 7.6, d = 13, h = 5.1, color = '#d8521f', shop = true, totem = true } = o;
  b.mat('metal-painted', '#f0f1ee').box(w, 0.9, d, { y: h }).mat('metal-painted', color).box(w + 0.06, 0.34, d + 0.06, { y: h + 0.5 });
  if (b.lod < 2) {
    b.mat('concrete', '#a7a59e').box(w + 3, 0.03, d + 3, { skip: 'b' });
    for (const ry of [0, Math.PI]) b.at({ ry }, (c) => c.sign(name, name.length * 0.62, 0.8, { x: -w * 0.24, y: h + 0.05, z: -d / 2 - 0.05, background: '#f0f1ee', color, glow: 1 }));
  }
  spread(islands, 7.6).forEach((x, i) => b.at(x, 0, 0, (c) => {
    c.mat('kerb', '#c9c6bd').box(1.3, 0.18, d * 0.62, { bevel: c.detail ? 0.04 : 0 }).collideBox(1.3, 0.18, d * 0.62);
    c.mat('metal-painted', '#e3e5e3').box(0.42, h, 0.42).collideBox(0.45, h, 0.45);
    [-2.3, 2.3].forEach((z, k) => c.at({ y: 0.18, z, ry: Math.PI / 2 }, (e) => fuelPump(e, { color, number: i * 2 + k + 1 })));
    if (c.lod === 2) return;
    c.mat('metal-painted', color).box(0.46, 0.9, 0.46, { y: 0.18 });
    if (c.detail) { for (const z of [-d * 0.29, d * 0.29]) c.mat('metal-painted', '#e2b32c').tube([[-0.5, 0.18, z], [-0.5, 0.95, z], [0.5, 0.95, z], [0.5, 0.18, z]], 0.05, { segments: 6, elbow: 0.15 }); c.at(0.35, 0.18, 0.7, (e) => e.mat('plastic', '#2f6f4e').box(0.4, 0.8, 0.4)); }
    c.mat('lamp', '#f4f8ff');
    for (const s of [-1, 1]) for (const z of [-d * 0.28, d * 0.28]) c.box(1, 0.05, 1, { x: s * 2.2, y: h - 0.05, z });
    if (c.detail) c.light([0, h - 0.5, 0], { color: '#f0f5ff', intensity: 420, range: 17, when: 'night' });
    [-1, 1].forEach((s) => c.anchor(`pump.${i * 2 + (s < 0 ? 1 : 2)}`, [s * 2.4, 0, 0]));
  }));
  if (shop) b.at(0, 0, d / 2 + 9, (c) => {
    const sw = Math.min(w, 16), sd = 8, sh = 3.8;
    c.collideBox(sw, sh, sd).mat('plaster', '#e6e3da').box(sw, sh, sd - 0.4, { z: 0.2 }).mat('metal-painted', '#f0f1ee').box(sw + 0.6, 0.9, sd + 1.4, { y: sh - 0.3, z: -0.4 }).mat('metal-painted', color).box(sw + 0.66, 0.2, sd + 1.46, { y: sh - 0.3, z: -0.4 });
    c.mat('glass-lit', '#ffe9c6').box(sw - 1, 2.8, 0.1, { y: 0.35, z: -sd / 2 + 0.38 });
    if (c.lod === 2) return;
    c.mat('metal-painted', '#39424a');
    for (const x of fit(sw - 1, 1.9)) c.box(0.08, 3.1, 0.16, { x, y: 0.05, z: -sd / 2 + 0.35 });
    c.box(sw - 1, 0.35, 0.2, { z: -sd / 2 + 0.35 }).sign('MARKET · KAFE', 5.2, 0.55, { y: sh - 0.02, z: -sd / 2 - 1.12, background: '#f0f1ee', color, glow: 1 });
    if (!c.detail) return;
    c.at({ x: 0, z: -sd / 2 + 0.3 }, (e) => e.door(2, 2.5, { style: 'glass', leaves: 2 }));
    c.light([0, 2.8, -sd / 2 - 1.5], { color: '#ffeccb', intensity: 120, range: 12, when: 'night' });
    // Gas bottles in a cage, water bottles, air hose.
    c.at(sw * 0.34, 0, -sd / 2 - 0.1, (e) => { for (let i = 0; i < 6; i++) e.mat('metal-painted', '#2f6fa8').cylinder(0.15, 0.55, { x: (i % 3) * 0.36 - 0.36, y: i < 3 ? 0.05 : 0.72, segments: 10 }); e.mat('steel').box(1.2, 0.04, 0.4, { y: 0.66 }).box(1.2, 0.04, 0.4, { y: 1.36 }).box(0.04, 1.4, 0.4, { x: -0.6 }).box(0.04, 1.4, 0.4, { x: 0.6 }); });
    c.at(0, sh + 0.6, 0.5, (e) => e.clutter(sw * 0.7, sd * 0.6, { kinds: ['ac', 'vent'], count: 3 }));
    c.anchor('door.main', [0, 0, -sd / 2 - 1]);
  });
  if (totem) b.at(-w / 2 - 3, 0, -d / 2 - 2, (c) => priceTotem(c, { name, color }));
}

export interface TollPlazaOptions { lanes?: number; lane?: number; name?: string; color?: string; /** Lanes from +X on where nobody stops. */ fast?: number }

/** Toll plaza across a motorway along z: concrete islands with booths and crash cushions, long roof, lane signs with arrows and crosses, barriers (nodes `boom`, `boom.2` ...). Anchors `lane.N`. */
export function tollPlaza(b: B, o: TollPlazaOptions = {}): void {
  const { lanes = 8, lane = 3.4, name = 'BOĞAZ GEÇİŞİ', color = '#2c4f6b', fast = 3 } = o, pitch = lane + 1.9, w = lanes * pitch + 1.9, h = 5.6;
  b.mat('metal-painted', '#e6e9e8').box(w + 2, 0.7, 11, { y: h }).mat('metal-painted', color).box(w + 2.06, 0.28, 11.06, { y: h + 0.2 });
  const islands = spread(lanes + 1, pitch);
  copies(b, islands.map((x) => ({ x, z: 0 })), (c) => {
    c.mat('concrete', '#b4b1a8').box(1.7, 0.26, 17).mat('metal-painted', '#d8dcdb').box(0.36, h, 0.36, { z: 3.6 });
    if (c.lod === 2) return;
    for (const z of [-8.6, 8.6]) c.mat('metal-painted', '#e2b32c').box(1.3, 1, 0.9, { y: 0.1, z, taper: 0.8 }).mat('metal-painted', '#22272b').box(1.32, 0.18, 0.92, { y: 0.45, z });
  });
  islands.forEach((x, i) => {
    b.collideBox(1.7, 0.26, 17, { x }).collideBox(1.3, 1.1, 0.9, { x, z: -8.6 }).collideBox(1.3, 1.1, 0.9, { x, z: 8.6 });
    if (i < lanes - fast) b.at(x, 0.26, 0, (c) => gatehouse(c, { w: 1.6, color }));
  });
  if (b.lod === 2) return;
  spread(lanes, pitch).reverse().forEach((x, i) => b.at(x, 0, 0, (c) => {
    const quick = i < fast, shut = !quick && i % 4 === 3;
    c.at(0, h - 0.95, -5.4, (d) => {
      d.mat('metal-painted', '#2b2f33').box(lane, 0.95, 0.18);
      d.sign(quick ? 'HIZLI GEÇİŞ' : 'NAKİT · KART', lane * 0.66, 0.6, { x: 0.5, y: 0.17, z: -0.1, background: quick ? '#1d6b45' : color, color: '#ffffff', glow: 1 });
      const cross = shut ? 'led-red' : 'led-green';
      d.mat(cross).at({ x: -lane * 0.38, y: 0.48, z: -0.12 }, (e) => { if (shut) for (const s of [-1, 1]) e.at({ rz: (s * Math.PI) / 4 }, (f) => f.box(0.09, 0.6, 0.03, { y: -0.3 })); else { e.box(0.09, 0.55, 0.03, { y: -0.2 }); for (const s of [-1, 1]) e.at({ y: -0.26, rz: s * 0.75 }, (f) => f.box(0.09, 0.32, 0.03)); } });
    });
    if (!quick) c.at({ x: -lane / 2 - 0.35, y: 0.26, z: 2.4 }, (d) => boomBarrier(d, { reach: lane + 0.1, raised: i % 4 === 1 ? 1.35 : 0 }));
    else if (c.detail) c.mat('metal-painted', '#eceeec').box(0.35, 0.25, 0.5, { y: h - 0.3, z: 1 }).mat('black').cylinder(0.07, 0.02, { y: h - 0.32, z: 0.9, segments: 8 });
    c.mat('lamp').box(lane * 0.6, 0.05, 0.4, { y: h - 0.05, z: 1 });
    if (c.detail && i % 2 === 0) c.light([0, h - 0.6, 0], { color: '#f2f4ff', intensity: 260, range: 15, when: 'night' });
    c.anchor(`lane.${i + 1}`, [0, 0, -4]);
  }));
  if (name && b.detail) b.mat('metal-painted', color).text(name, 1.1, { y: h + 0.7, z: -5.2, depth: 0.15 });
}

/** Free-flow gantry over a motorway along z: truss on two legs with cameras, flashes and lane panels. */
export function tollGantry(b: B, o: { span?: number; h?: number; text?: string } = {}): void {
  const { span = 22, h = 6.2, text = 'HIZLI GEÇİŞ' } = o, half = span / 2;
  b.mat('metal-painted', '#8d989d');
  for (const s of [-1, 1]) b.box(0.45, h + 1.4, 1.34, { x: s * half }).collideBox(0.5, h, 0.7, { x: s * half });
  if (b.lod === 2) return void b.box(span, 1.2, 0.6, { y: h });
  for (const y of [h, h + 1.2]) for (const z of [-0.6, 0.6]) b.box(span, 0.14, 0.14, { y, z });
  const xs = fit(span, 1.8);
  for (let i = 1; i < xs.length; i++) for (const z of [-0.6, 0.6]) b.tube([[xs[i - 1]!, h + (i % 2 ? 0.07 : 1.27), z], [xs[i]!, h + (i % 2 ? 1.27 : 0.07), z]], 0.045, { segments: 4 });
  for (const x of fit(span, 3.6, 2.4)) b.at(x, h - 0.45, 0, (c) => { c.mat('metal-painted', '#eceeec').box(0.4, 0.4, 0.7, { z: 0.5 }).box(0.7, 0.16, 0.5, { y: 0.3, z: -0.4 }).mat('black').box(0.26, 0.22, 0.03, { y: 0.09, z: 0.13 }).mat('led-green').box(0.08, 0.08, 0.02, { x: 0.3, y: 0.34, z: -0.66 }); });
  b.mat('metal-painted', '#1d6b45').box(6.4, 1.1, 0.12, { y: h + 0.1, z: -0.76 }).sign(text, 6.1, 0.85, { y: h + 0.22, z: -0.83, background: '#1d6b45', color: '#ffffff', glow: 1 });
}

export interface ParkingGarageOptions { w?: number; d?: number; levels?: number; level?: number; name?: string; color?: string }

/** Small multi-storey car park, entrance at -Z: open decks with parapets, columns and bay lines, ramps in a strip at +X that a car can really climb, stair tower, lit P. */
export function parkingGarage(b: B, o: ParkingGarageOptions = {}): void {
  const { w = 32, d = 42, levels = 4, level = 3.1, name = 'KATLI OTOPARK', color = '#1c4f8c' } = o, strip = 6.4, land = 7, run = d - 2 * land, x0 = w / 2, slab = '#b3b0a7', t = 0.3;
  const total = w + strip, mid = strip / 2, top = (levels - 1) * level;
  const deck = (dw: number, dd: number, x: number, y: number, z: number): void => void b.mat('concrete', slab).box(dw, t, dd, { x, y: y - t, z }).collideBox(dw, t, dd, { x, y: y - t, z });
  const guard = (l: number, x: number, y: number, z: number, ry: number): void => void b.at({ x, y, z, ry }, (c) => c.mat('concrete', '#cdcac1').box(l, 1.05, 0.16, { y: -t }).box(l, 0.35, 0.18, { y: 0.75 }).collideBox(l, 1.05, 0.2));
  for (let i = 0; i < levels; i++) {
    const y = i * level + (i ? 0 : 0.02);
    if (i) {
      deck(w, d, 0, y, 0);
      deck(strip, land, x0 + mid, y, -d / 2 + land / 2);
      deck(strip, land, x0 + mid, y, d / 2 - land / 2);
      guard(total, mid, y, -d / 2, 0); guard(total, mid, y, d / 2, Math.PI); guard(d, -w / 2, y, 0, Math.PI / 2); guard(d, x0 + strip, y, 0, -Math.PI / 2); guard(run, x0, y, 0, -Math.PI / 2);
    } else b.mat('concrete', slab).box(total, 0.03, d, { x: mid, skip: 'b' });
    // The ramp starts at the front landing and arrives at the back one.
    if (i < levels - 1) b.at({ x: x0 + mid, y: y + level / 2, rx: -Math.atan(level / run) }, (c) => c.mat('concrete', '#9d9a92').box(strip - 0.3, t, Math.hypot(run, level) + 0.2, { y: -t }).collideBox(strip - 0.3, t, Math.hypot(run, level) + 0.2, { y: -t }));
    if (b.lod === 2) continue;
    const bays = fit(d - 2 * land, 2.6);
    b.mat('line-white');
    for (const s of [-1, 1]) for (const z of bays) if (b.detail) b.box(5, 0.012, 0.1, { x: s * (w / 2 - 2.8), y: y + 0.012, z, skip: 'b' });
    if (i < levels - 1 && b.detail) for (const z of fit(d, 12, 5)) { b.mat('led-white', '#eaf6ff').box(1.4, 0.07, 0.14, { x: 0, y: y + level - t - 0.1, z }); if (z < 0 || i === 0) b.light([0, y + level - 0.7, z], { color: '#eef6ff', intensity: 60, range: 11, when: 'night' }); }
  }
  const pillars = fit(d, 8.4, 0.5).flatMap((z) => [-w / 2 + 0.4, -w / 6, w / 6, w / 2 - 0.3, x0 + strip - 0.3].map((x) => ({ x, z })));
  if (b.lod < 2) copies(b, pillars, (c) => { c.mat('concrete', '#c3c0b7').box(0.45, top, 0.45); if (c.detail) for (let i = 0; i < levels - 1; i++) c.mat('metal-painted', '#e2b32c').box(0.47, 0.9, 0.47, { y: i * level }); });
  for (const p of pillars) b.collideBox(0.45, top, 0.45, p);
  b.at(-w / 2 - 2, 0, -d / 2 + 4, (c) => {
    const h = top + 3.4;
    c.mat('concrete', '#cdcac1').box(4, h, 6).mat('metal-painted', color).box(4.3, 0.3, 6.3, { y: h }).collideBox(4, h, 6);
    if (c.lod === 2) return;
    c.mat('window').box(1.6, h - 3.2, 6.06, { y: 2.8, skip: 'tb' });
    c.at({ z: -3.05 }, (e) => { if (e.detail) e.door(1.2, 2.2, { style: 'glass' }); });
    for (const ry of [0, Math.PI / 2]) c.at({ ry, y: h - 2.9, z: ry ? 0 : -3.2, x: ry ? -2.2 : 0 }, (e) => { e.mat('metal-painted', color).box(2.3, 2.3, 0.2); e.sign('P', 2.1, 2.1, { y: 0.1, z: -0.11, background: color, color: '#ffffff', glow: 1 }); });
    c.anchor('stairs', [0, 0, -4]);
  });
  if (b.lod < 2) {
    b.sign(name, name.length * 0.62, 0.72, { x: -2, y: level - 0.22, z: -d / 2 - 0.12, background: '#cdcac1', color, glow: 0.8 });
    b.at(x0 + 0.6, 0, -d / 2 - 1.2, (c) => boomBarrier(c, { reach: 3.2 }));
  }
  b.anchor('entrance', [x0 + mid, 0, -d / 2 - 4], Math.PI).anchor('roof', [0, top, 0]);
}

/** Ventilation tower of a road tunnel: `oval` = white fins round a flared shaft, `block` = concrete slab tower with louvres. */
export function ventTower(b: B, o: { h?: number; r?: number; style?: 'oval' | 'block'; color?: string } = {}): void {
  const { h = 26, r = 4.6, style = 'oval', color = '#e9e8e2' } = o;
  if (style === 'block') {
    b.mat('concrete', '#bdb8ad').box(r * 2.2, h, r * 1.3).mat('concrete-dark').box(r * 2.4, 0.6, r * 1.5, { y: h }).collideBox(r * 2.2, h, r * 1.3);
    if (b.lod === 2) return;
    for (const ry of [0, Math.PI]) b.at({ ry }, (c) => { for (const x of [-r * 0.55, r * 0.55]) { c.mat('black').box(r * 0.8, h * 0.3, 0.06, { x, y: h * 0.64, z: -r * 0.65 }).mat('metal-painted', '#8f999d'); for (let i = 0; i < (c.detail ? 12 : 5); i++) c.at({ x, y: h * 0.65 + (i * h * 0.28) / (c.detail ? 12 : 5), z: -r * 0.68, rx: 0.6 }, (d) => d.box(r * 0.8, 0.03, 0.4)); } });
    b.at({ z: -r * 0.65 }, (c) => c.door(1.6, 2.4, { leaf: 'metal-painted' }));
    return;
  }
  const n = [36, 18, 8][b.lod]!, profile: Vec2[] = [[1.12, 0], [0.98, 0.12], [0.86, 0.35], [0.84, 0.6], [0.95, 0.82], [1.2, 1]];
  b.collideCylinder(r * 1.05, h);
  b.at({ s: [1, 1, 0.72] }, (c) => {
    c.mat(c.lod === 2 ? 'metal-painted' : 'metal-painted', c.lod === 2 ? color : '#59646a').lathe(profile.map(([x, y]): Vec2 => [x * r * 0.9, y * h * (c.lod === 2 ? 1 : 0.97)]), { segments: n }).mat('black').cylinder(r * 1.02, 0.1, { y: h * 0.965, segments: n });
    if (c.lod === 2) return;
    c.mat('metal-painted', color).ring(n, 0, (d) => { for (let i = 0; i < profile.length - 1; i++) { const p = profile[i]!, q = profile[i + 1]!; const at = (k: readonly number[], x: number, out: number): Vec3 => [x, k[1]! * h, -k[0]! * r * out]; const t = 0.13; d.quad(at(p, t, 1), at(p, -t, 1), at(q, -t, 1), at(q, t, 1)).quad(at(p, -t, 1), at(p, -t, 0.88), at(q, -t, 0.88), at(q, -t, 1)).quad(at(p, t, 0.88), at(p, t, 1), at(q, t, 1), at(q, t, 0.88)); } });
    for (const [y, k] of [[0.33, 0.87], [0.62, 0.86], [0.985, 1.19]] as const) c.torus(r * k, 0.16, { y: h * y, segments: n });
    c.mat('concrete', '#b5b1a7').cylinder(r * 1.3, 0.7, { segments: n });
  });
  if (b.detail) { b.mat('led-red').sphere(0.18, { x: r * 1.18, y: h + 0.02, segments: 8 }); for (const x of [-r * 1.5, r * 1.5]) b.light([x, 0.6, -r], { color: '#bfe3ff', intensity: 120, range: 14, when: 'night' }); }
}

/** Air shaft of the metro on a pavement: low stone box with louvres and a grating on top. */
export function ventShaft(b: B, o: { w?: number; d?: number; h?: number } = {}): void {
  const { w = 4.6, d = 2.6, h = 1.7 } = o;
  b.mat('granite', '#9a968d').box(w, 0.5, d).collideBox(w, h, d).mat('metal-plate', '#5d676c').box(w - 0.1, 0.1, d - 0.1, { y: h });
  if (b.lod === 2) return void b.box(w - 0.2, h - 0.5, d - 0.2, { y: 0.5 });
  b.mat('black').box(w - 0.4, h - 0.5, d - 0.4, { y: 0.5, skip: 'tb' });
  const n = b.detail ? 8 : 4;
  for (const [ry, l, z] of [[0, w, d / 2], [Math.PI / 2, d, w / 2], [Math.PI, w, d / 2], [-Math.PI / 2, d, w / 2]] as const) b.at({ ry }, (c) => { c.mat('metal-painted', '#7f8b90'); for (let i = 0; i < n; i++) c.at({ y: 0.55 + (i * (h - 0.6)) / n, z: -z + 0.12, rx: 0.65 }, (e) => e.box(l - 0.15, 0.025, 0.2)); for (const x of fit(l, 1.2, 0.06)) c.box(0.08, h - 0.5, 0.12, { x, y: 0.5, z: -z + 0.06 }); });
}

/** Round pictogram plate on a post: car park, petrol, toll. `text` = one or two letters. */
export function roundPlate(b: B, text = 'P', o: { h?: number; color?: string } = {}): void {
  const { h = 2.6, color = '#1c4f8c' } = o;
  b.mat('metal-painted', '#8a9296').cylinder(0.04, h, { segments: 6 });
  if (b.lod === 2) return;
  for (const ry of [0, Math.PI]) b.at({ ry, y: h + 0.3, z: ry ? 0.02 : -0.02 }, (c) => { c.mat('metal-painted', color).polygon(circle(0.36, 20).reverse().map(([x, y]): Vec3 => [x, y, 0])); c.sign(text, 0.4, 0.4, { y: -0.2, z: -0.012, background: color, color: '#ffffff', glow: 0.4 }); });
}
