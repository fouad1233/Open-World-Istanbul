import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { leadDome, minaret, Parts } from '@kit/ottoman/index.ts';
import { classicColumn, entablature, horseshoeStairs, reliefPanel, stoneBalustrade, sunburst, urn } from '@kit/palace/index.ts';
import { archLine, BAY, giantColumns, hallBay, LEVEL, lift, LODGE_BAY, LODGE_H, lodgeBay, TRIM, WALL } from './parts/mosque-bays.ts';

/**
 * Büyük Mecidiye Camii, Garabet and Nikogos Balyan, 1853-55. The origin is the middle of the footprint of the map, -Z looks to the square
 * (north-west), the prayer hall stands at +Z on the point of the quay. The plan follows the outline of the map (35.4 x 40.4 m); the inner dome
 * of 12.25 m is known, all heights are estimates from its proportions.
 */
const HALL = { z: 10.25, half: 9.3 }, FLOOR = 1.1, DOME = { r: 6.9, drum: 20.1, spring: 21.9, rise: 6.2 };
const WING = { x: 12.52, w: 10.25, front: -19.65, back: -6.2 }, CORE = { half: 7.4, front: -9.7 };

export default {
  build(b) {
    const parts = new Parts();
    // Terrace that carries everything; it reaches down to the lowest side of the quay.
    b.mat('marble-grey');
    for (const [w, d, x, z] of [[11.6, 15.4, 12.6, -13], [11.6, 15.4, -12.6, -13], [32, 9.8, 0, -4], [23.4, 21.6, 0, HALL.z + 0.3], [9, 4, 0, -10.6]] as const) b.box(w, FLOOR + 1.4, d, { x, y: -1.4, z, skip: 'b' });
    b.collideBox(32, FLOOR + 1.4, 9.8, { y: -1.4, z: -4 }).collideBox(9, FLOOR + 1.4, 4, { y: -1.4, z: -10.6 }).collideBox(23.4, FLOOR + 1.4, 24, { y: -1.4, z: HALL.z - 1 });
    parts.at(b, { x: 0, y: FLOOR, z: HALL.z }, () => hall(b, parts));
    parts.at(b, { x: 0, y: FLOOR, z: 0 }, () => lodge(b, parts));
    // The slender minarets rise from the joint between lodge and hall.
    for (const s of [1, -1]) b.at(s * 12.7, 0, -3.2, () => {
      minaret(b, { height: 39.5, radius: 0.74, base: FLOOR + LODGE_H + 1.4, balconies: 1, floors: [0.71], style: 'empire', cap: 'limestone-pale', stone: 'limestone-pale' });
      b.mat(WALL.mat, WALL.tint).box(4.5, LODGE_H + 0.7, 5.9, { y: FLOOR, skip: 'b' });
      if (b.lod < 2) b.at(0, FLOOR + LODGE_H, 0, () => entablature(b, { plan: rect(4.5, 5.9), h: 0.75, out: 0.35, dentils: false, stone: TRIM }));
    });
    parts.flush(b);
    floodlights(b);
    b.anchor('door.main', [0, 0, CORE.front - 4.4]);
    for (const [i, x] of [-13, -10.5, 10.5, 13].entries()) b.anchor(`lean.${i + 1}`, [x, 0, -21], 0);
    b.anchor('photo.1', [-4, 0, -34], Math.PI).anchor('photo.2', [-22, 0, 2], -Math.PI / 2).anchor('photo.3', [15, 0, 23], 0.6);
  },
} satisfies LandmarkBuilder;

const rect = (w: number, d: number, z = 0): Vec2[] => [[w / 2, z + d / 2], [w / 2, z - d / 2], [-w / 2, z - d / 2], [-w / 2, z + d / 2]];

/** Prayer hall: a cube of glass and carved stone, great arches, corner towers, dome. Origin in its middle on the floor. */
function hall(b: ModelBuilderApi, parts: Parts): void {
  const H = HALL.half, { roof, cornice } = LEVEL, corner = H - BAY * 1.5 + 0.25;
  b.collideBox(H * 2 + 0.8, roof, H * 2 + 0.8);
  for (let k = 0; k < 4; k++) parts.at(b, { x: -H * Math.sin((k * Math.PI) / 2), z: -H * Math.cos((k * Math.PI) / 2), ry: (k * Math.PI) / 2 }, () => side(b, parts, k > 0));
  if (b.lod === 2) b.mat(WALL.mat, WALL.tint).box(H * 2 + 0.6, roof, H * 2 + 0.6, { skip: 'b' });
  // Corner piers, which carry on above the cornice as little domed towers.
  for (const x of [1, -1]) for (const z of [1, -1]) {
    const c = H - corner / 2 + 0.35;
    if (b.lod < 2) b.mat(WALL.mat, WALL.tint).box(corner, cornice, corner, { x: x * c, z: z * c, skip: 'bt' });
    parts.at(b, { x: x * (H - 0.9), y: roof, z: z * (H - 0.9), ry: Math.atan2(x, z) }, () => cornerTower(b, parts));
  }
  b.at(0, cornice, 0, () => entablature(b, { plan: rect(H * 2 + 0.75, H * 2 + 0.75), h: roof - cornice, out: 0.95, dentils: b.detail, stone: TRIM }));
  b.mat('lead').box(H * 2 + 0.9, 0.12, H * 2 + 0.9, { y: roof - 0.03, skip: 'b' });

  // Core under the dome: a square with cut corners that turns into the ring of the drum.
  const e = H - 0.5, cut = 2.6;
  const oct: Vec2[] = [[e, -e + cut], [e - cut, -e], [-e + cut, -e], [-e, -e + cut], [-e, e - cut], [-e + cut, e], [e - cut, e], [e, e - cut]];
  b.mat(WALL.mat, WALL.tint).extrude(oct.slice().reverse(), 3.1, { y: roof });
  b.mat('lead').lathe([[H * 1.02, roof + 3], [DOME.r * 1.12, DOME.drum]], { segments: b.lod === 2 ? 12 : 32, caps: false });
  drumAndDome(b, parts);
}

/** One side of the hall, wall plane on z = 0: three bays, columns, great arch with its fan of windows. */
function side(b: ModelBuilderApi, parts: Parts, open: boolean): void {
  const { roof, cornice } = LEVEL, W = 6.7, rise = 4.35, arch = archLine(W, rise, b.lod === 0 ? 28 : b.lod === 1 ? 12 : 8);
  if (open) for (const x of [-BAY, 0, BAY]) parts.add('hall-bay', { x, z: -0.62 }, hallBay);
  else if (b.lod < 2) b.mat(WALL.mat, WALL.tint).box(BAY * 3, cornice, 0.3, { z: 0.1, skip: 'bk' });
  if (open) for (const x of [-1.5, -0.5, 0.5, 1.5]) parts.add('giant', { x: x * BAY, z: -0.1 }, giantColumns);
  if (open) for (const s of [1, -1]) parts.add('giant', { x: s * (HALL.half - 0.35), z: -0.1 }, giantColumns);

  // Great arch above the cornice: stone face, moulded rim, lead back that runs to the drum.
  const z = -0.35, back = 5.2;
  b.mat(WALL.mat, WALL.tint).polygon(lift(arch, roof, z).concat([[-W, roof - 0.1, z], [W, roof - 0.1, z]]).reverse());
  b.mat('lead');
  const outer = archLine(W + 0.55, rise + 0.55, arch.length - 1);
  outer.slice(0, -1).forEach(([x, y], i) => { const [x1, y1] = outer[i + 1]!; b.quad([x, y + roof, z - 0.3], [x1, y1 + roof, z - 0.3], [x1, y1 + roof, back], [x, y + roof, back]); });
  if (b.lod === 2) return;
  for (const [r, w, o] of [[0, 0.55, 0.3], [-0.75, 0.22, 0.14]] as const) {
    const inner = archLine(W + r, rise + r, arch.length - 1), wide = archLine(W + r + w, rise + r + w, arch.length - 1);
    b.mat(TRIM.mat, TRIM.tint);
    inner.slice(0, -1).forEach(([x, y], i) => {
      const [x1, y1] = inner[i + 1]!, [X, Y] = wide[i]!, [X1, Y1] = wide[i + 1]!, f = z - o;
      b.quad([X1, Y1 + roof, f], [X, Y + roof, f], [x, y + roof, f], [x1, y1 + roof, f]).quad([x1, y1 + roof, f], [x, y + roof, f], [x, y + roof, z], [x1, y1 + roof, z]);
    });
  }
  for (const [x, h] of [[0, 2.9], [-2.35, 2.45], [2.35, 2.45], [-4.4, 1.5], [4.4, 1.5]] as const) b.at(x, roof + 0.3, z - 0.02, () => {
    b.window(1.25, h, { shape: 'round', panes: [2, 3], surround: 0.16, frame: 'wood-dark', trim: TRIM.mat, sill: true });
  });
  if (!b.detail) return;
  b.at(0, roof + rise + 0.2, z - 0.34, () => sunburst(b, { r: 0.6, stone: TRIM }));
  for (const s of [1, -1]) b.at(s * 1.18, roof + 0.7, z, () => reliefPanel(b, { w: 0.42, h: 2, stone: TRIM }));
}

/** Eight-sided little tower with columns and a ribbed cap; -Z looks away from the dome. */
function cornerTower(b: ModelBuilderApi, parts: Parts): void {
  const r = 1.28, h = 4.1;
  if (b.lod === 2) return void b.mat(TRIM.mat, TRIM.tint).cylinder(r, h + 0.2, { segments: 6, caps: false }).mat('lead').cone(r * 1.1, 2, { y: h + 0.2, segments: 6 });
  const ring = Array.from({ length: 8 }, (_, i): Vec2 => { const a = -((i + 0.5) * Math.PI) / 4; return [Math.cos(a) * (r + 0.05), Math.sin(a) * (r + 0.05)]; });
  b.mat(TRIM.mat, TRIM.tint).box(3, 0.55, 3, { skip: 'b' });
  b.mat(WALL.mat, WALL.tint).cylinder(r, h - 0.5, { y: 0.5, segments: 8, flat: true, caps: false });
  b.at(0, h, 0, () => entablature(b, { plan: ring, h: 0.6, out: 0.32, dentils: false, stone: TRIM }));
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, R = r * Math.cos(Math.PI / 8);
    parts.add('tower-niche', { x: -Math.sin(a) * (R + 0.02), y: 1.05, z: -Math.cos(a) * (R + 0.02), ry: a }, (p) => p.mat('window').window(0.55, 2.2, { shape: 'round', panes: [1, 3], surround: 0.09, frame: 'wood-dark', trim: TRIM.mat }));
    const c = a + Math.PI / 8;
    if (b.detail) parts.add('tower-column', { x: -Math.sin(c) * r * 1.05, y: 0.55, z: -Math.cos(c) * r * 1.05, ry: c }, (p) => p.mat(TRIM.mat, TRIM.tint).lathe([[0.17, 0], [0.17, 0.14], [0.11, 0.22], [0.1, 3], [0.18, 3.3], [0.2, h - 0.55]], { segments: 8, caps: false }));
  }
  b.at(0, h + 0.6, 0, () => leadDome(b, { r: r * 1.12, rise: 1.55, lobes: 8, alem: 1.25 }));
}

function drumAndDome(b: ModelBuilderApi, parts: Parts): void {
  const { r, drum, spring, rise } = DOME, n = 16, h = spring - drum, w = 1.35;
  b.mat(WALL.mat, WALL.tint).cylinder(r, h, { y: drum - 0.1, segments: b.lod === 2 ? 12 : 48, caps: false });
  if (b.lod < 2) {
    const ring = Array.from({ length: b.lod ? 16 : 48 }, (_, i): Vec2 => { const a = (-i * 2 * Math.PI) / (b.lod ? 16 : 48); return [Math.cos(a) * r, Math.sin(a) * r]; });
    b.at(0, spring - 0.42, 0, () => entablature(b, { plan: ring, h: 0.45, out: 0.4, kind: 'course', dentils: false, stone: TRIM }));
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n, c = a + Math.PI / n;
      parts.add('drum-window', { x: -Math.sin(a) * (r + 0.02), y: drum + 0.12, z: -Math.cos(a) * (r + 0.02), ry: a }, (p) => p.window(w * 0.75, 1.15, { shape: 'segmental', panes: [2, 2], surround: 0.12, frame: 'wood-dark', trim: TRIM.mat }));
      parts.add('drum-pier', { x: -Math.sin(c) * r, y: drum - 0.05, z: -Math.cos(c) * r, ry: c }, (p) => p.mat(TRIM.mat, TRIM.tint).box(0.42, h - 0.3, 0.36, { skip: 'bk' }));
    }
  }
  b.at(0, spring, 0, () => leadDome(b, { r: r + 0.12, rise, ribs: 32, alem: 2.7 }));
}

/** The sultan's lodge: two wings round an entrance court with a double flight of stairs. Origin of the model, on the floor. */
function lodge(b: ModelBuilderApi, parts: Parts): void {
  const { x, w, front, back } = WING, depth = back - front, hf = CORE.half, far = b.lod === 2;
  const roof = (rw: number, d: number, cx: number, cz: number): void => {
    b.at(cx, LODGE_H, cz, () => {
      entablature(b, { plan: rect(rw, d), h: 0.95, out: 0.5, dentils: b.detail, stone: TRIM });
      b.mat('lead').roof('hip', rw + 0.3, d + 0.3, 1.5, { y: 0.93 });
      if (far) b.mat(TRIM.mat, TRIM.tint).box(rw + 0.6, 0.95, d + 0.6, { skip: 'b' });
    });
  };
  const row = (cx: number, z: number, count: number, ry: number): void => {
    for (let i = 0; i < count; i++) { const t = (i - (count - 1) / 2) * LODGE_BAY; parts.add('lodge-bay', { x: cx + t * Math.cos(ry), z: z - t * Math.sin(ry), ry }, lodgeBay); }
  };
  const pier = (px: number, pz: number, pw = 0.6): void => void b.mat(TRIM.mat, TRIM.tint).box(pw, LODGE_H, pw, { x: px, z: pz, skip: 'bt' });
  for (const s of [1, -1]) {
    const cx = s * x, out = s * (x + w / 2), inn = s * (x - w / 2);
    b.collideBox(w, LODGE_H + 1, depth, { x: cx, z: front + depth / 2 });
    if (far) b.mat(WALL.mat, WALL.tint).box(w, LODGE_H, depth, { x: cx, z: front + depth / 2, skip: 'b' });
    else {
      row(cx, front, 3, 0);
      row(out, front + depth / 2, 4, s > 0 ? -Math.PI / 2 : Math.PI / 2);
      row(inn, (front + CORE.front) / 2, 3, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      b.mat(WALL.mat, WALL.tint).box(w - 0.4, LODGE_H, 0.3, { x: cx, z: back - 0.16, skip: 'b' });
      for (const px of [out - s * 0.24, inn + s * 0.24]) for (const pz of [front + 0.24, back - 0.24]) pier(px, pz);
      b.at(cx, 4.3, front + depth / 2, () => entablature(b, { plan: rect(w, depth), h: 0.45, out: 0.28, kind: 'course', dentils: false, stone: TRIM }));
    }
    roof(w, depth, cx, front + depth / 2);
  }
  // Middle block behind the court, with the state door and a loggia above it.
  const cd = -0.3 - CORE.front;
  b.collideBox(hf * 2, LODGE_H + 1, cd, { z: CORE.front + cd / 2 });
  b.mat(WALL.mat, WALL.tint).box(hf * 2 + 5, LODGE_H, cd - 3.4, { z: CORE.front + cd / 2 + 1.6, skip: 'b' });
  b.at(0, LODGE_H, CORE.front + cd / 2, () => { entablature(b, { plan: rect(hf * 2, cd), h: 0.95, out: 0.45, dentils: b.detail, stone: TRIM }); b.mat('lead').roof('hip', hf * 2 + 0.6, cd + 0.4, 1.3, { y: 0.93 }); });
  if (far) return void b.mat(WALL.mat, WALL.tint).box(hf * 2, LODGE_H, 3, { z: CORE.front + 1.5, skip: 'b' });
  row(-5.5, CORE.front, 1, 0); row(5.5, CORE.front, 1, 0);
  b.mat(WALL.mat, WALL.tint).wall(7.8, LODGE_H, 0.5, [
    { x: 3.9, y: 0, w: 2.2, h: 3.7, shape: 'round', door: { style: 'panel', leaf: 'wood-dark', surround: 0.25, fanlight: 0.9 } },
    ...[1.2, 6.6].map((wx) => ({ x: wx, y: 1.1, w: 1.2, h: 2.5, window: { panes: [2, 4] as Vec2, surround: 0.16, frame: 'wood-dark', hood: 'flat' as const } })),
    ...[1.5, 3.9, 6.3].map((wx) => ({ x: wx, y: 5.3, w: 1.45, h: 3, shape: 'round' as const, window: { panes: [2, 4] as Vec2, surround: 0.18, frame: 'wood-dark' } })),
  ], { z: CORE.front, reveal: 0.3 });
  b.at(0, 0, CORE.front, () => {
    for (const cx of [-3.3, -1.55, 1.55, 3.3]) parts.add('porch', { x: cx, z: CORE.front - 2.1 }, (p) => classicColumn(p, { h: 4.4, order: 'ionic', shaft: TRIM, trim: TRIM, slight: true }));
    b.mat(TRIM.mat, TRIM.tint).box(7.6, 0.22, 2.6, { y: 4.4, z: -1.3 });
    b.at(0, 4.4, -1.3, () => entablature(b, { plan: rect(7.4, 2.4), h: 0.6, out: 0.25, dentils: false, stone: TRIM }));
    b.at(0, 9.95, 0, () => { if (b.detail) { sunburst(b, { r: 0.6, gilded: true }); b.mat(TRIM.mat, TRIM.tint).box(4.6, 0.6, 0.4, { y: -0.4, z: 0.3 }); } });
  });
  parts.at(b, { x: 0, y: 5, z: CORE.front }, () => stoneBalustrade(b, { path: [[3.6, 0], [3.6, -2.4], [-3.6, -2.4], [-3.6, 0]], h: 0.9, stone: TRIM }, parts));
  if (b.detail) for (const s of [1, -1]) b.at(s * 7, 0, front - 0.7, () => urn(b, { h: 1.2, stone: TRIM }));
  parts.at(b, { x: 0, y: -FLOOR, z: CORE.front - 2.7 }, () => horseshoeStairs(b, { h: FLOOR, r: 3, w: 1.9, landing: 2.6, stone: TRIM }, parts));
  b.mat('iron-black').light([0, 3.9, CORE.front - 1.3], { intensity: 160, range: 14, when: 'night' });
}

function floodlights(b: ModelBuilderApi): void {
  const warm = '#ffd49c';
  for (const s of [1, -1]) {
    b.light([s * 17, 0.6, 16], { color: warm, intensity: 1500, range: 38, direction: [-s * 0.55, 0.83, -0.1], angle: 0.9, when: 'night' });
    b.light([s * 17, 0.6, 5], { color: warm, intensity: 1500, range: 38, direction: [-s * 0.55, 0.83, 0.1], angle: 0.9, when: 'night' });
    b.light([s * 12.5, 0.6, -26], { color: warm, intensity: 1100, range: 28, direction: [0, 0.7, 0.7], angle: 0.9, when: 'night' });
    b.light([s * 7.5, FLOOR + LEVEL.roof + 0.6, HALL.z + 7.5], { color: '#ffe2b4', intensity: 700, range: 22, direction: [-s * 0.5, 0.75, -0.5], angle: 0.8, when: 'night' });
  }
  b.light([0, 0.6, 27], { color: warm, intensity: 1500, range: 38, direction: [0, 0.83, -0.55], angle: 0.9, when: 'night' });
}

