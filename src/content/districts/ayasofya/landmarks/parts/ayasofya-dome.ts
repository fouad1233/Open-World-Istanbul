import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { archRing, leadDome, moulding, type Parts, ringPlaces, semiDome } from '@kit/ottoman/index.ts';
import { NAVE, NAVE_H } from './ayasofya-body.ts';
import { arched, pane, PALE, ROSE, row, wall } from './walls.ts';

const PI = Math.PI, PIERS = 40, TOP = 41.2, HALF = 20;

/** Block under the drum: north and south a great arch with its window wall, west and east the shoulders behind the half domes. */
export function core(b: ModelBuilderApi, parts: Parts): void {
  const r = 13.9, spring = 24.2, recess = 2.2, shoulder = 38.4, n = b.lod === 2 ? 8 : b.lod ? 14 : 36;
  for (const s of [-1, 1]) parts.at(b, { x: s * (NAVE + 0.4), z: 0, ry: (-s * PI) / 2 }, () => {
    const arc = Array.from({ length: n + 1 }, (_, i): Vec2 => [r * Math.cos((PI * i) / n), spring + r * Math.sin((PI * i) / n)]);
    b.mat('plaster', ROSE).polygon([[HALF, spring], ...arc, [-HALF, spring], [-HALF, shoulder], [HALF, shoulder]].map(([x, y]): Vec3 => [x!, y!, 0]));
    arc.slice(0, -1).forEach(([x0, y0], i) => { const [x1, y1] = arc[i + 1]!; b.quad([x0, y0, recess], [x1, y1, recess], [x1, y1, 0], [x0, y0, 0]); });
    if (b.detail) { b.mat('plaster', '#dbb39d'); archRing(b, r * 2, r, spring, 0.9, -0.14, 45); }
    parts.at(b, { x: 0, y: spring, z: recess }, () => wall(b, parts, { len: 2 * r + 1, h: r + 0.6, tint: '#d6ab94', windows: [...row(7, 3, 3.2, 1.7, 3), ...row(5, 3.3, 7.6, 1.9, 3.4), { x: 0, y: 11.9, w: 1.7, h: 1.9 }] }));
  });
  const w = NAVE + 0.4;
  for (const z of [-1, 1]) b.at({ z: z * HALF, ry: z > 0 ? PI : 0 }, () => b.mat('plaster', ROSE).quad([w, NAVE_H, 0], [-w, NAVE_H, 0], [-w, shoulder, 0], [w, shoulder, 0]));
  b.mat('lead').quad([w, shoulder, -HALF], [-w, shoulder, -HALF], [-w, shoulder, HALF], [w, shoulder, HALF]);
  // Two steps up to the drum, higher in the middle of each side than at the corners.
  for (const [x, z, y0, y1] of [[w, 16.6, shoulder - 0.2, 39.9], [19, HALF, shoulder - 0.2, 39.9], [w - 0.02, 13.2, 39.8, TOP], [15.2, HALF - 0.02, 39.8, TOP]] as const) {
    b.mat('plaster', ROSE).box(2 * x, y1 - y0, 2 * z, { y: y0, skip: 'bt' }).mat('lead').box(2 * x + 0.4, 0.2, 2 * z + 0.4, { y: y1 - 0.12 });
  }
  // Lead from the steps to the foot of the drum.
  b.mat('lead').lathe([[20.4, 38.3], [20.2, 39.4], [19.6, TOP + 0.05]], { segments: b.lod === 2 ? 12 : 40, caps: false });
  b.collideBox(2 * NAVE, TOP - NAVE_H, 2 * HALF, { y: NAVE_H });
}

/** Forty windows between forty piers whose lead caps run into the dome: the crown that makes this silhouette. */
export function crown(b: ModelBuilderApi): void {
  const r = 16.7, h = 4.6, out = 19.1, facet = 2 * r * Math.tan(PI / PIERS);
  b.at(0, TOP, 0, () => {
    b.mat('plaster', PALE).cylinder(r, h, { segments: b.lod === 2 ? 16 : 40, caps: false });
    if (b.lod === 2) return void b.cylinder(18.4, h * 0.75, { segments: 20, caps: false }).mat('lead').lathe([[18.6, h * 0.74], [17.4, h + 0.3]], { segments: 20, caps: false });
    b.instances(ringPlaces(PIERS, r), (c) => {
      if (!c.lod) c.at(0, 0.75, -0.06, () => pane(c, 1.35, 2.75, 0.02));
      else c.mat('window').quad([0.7, 0.8, -0.08], [-0.7, 0.8, -0.08], [-0.7, 3.5, -0.08], [0.7, 3.5, -0.08]);
    });
    b.instances(ringPlaces(PIERS, r, { start: PI / 2 + PI / PIERS }), (c) => {
      const w = 0.95, d = out - r, low = 3.3;
      c.mat('plaster', PALE).box(w, low, d + 0.2, { z: -d / 2 + 0.1, skip: 'btk' });
      const s: Vec2[] = [[-d, low], [-d * 0.72, low + 0.75], [-d * 0.3, h - 0.05], [0.15, h + 0.25]];
      for (const x of c.lod ? [] : [-1, 1]) { const p: Vec3[] = [[(x * w) / 2, low, 0.15], ...s.map(([z, y]): Vec3 => [(x * w) / 2, y, z])]; c.polygon(x > 0 ? p : p.reverse()); }
      c.mat('lead');
      s.slice(0, -1).forEach(([z, y], i) => { const [z1, y1] = s[i + 1]!, e = w / 2 + 0.08; c.quad([e, y, z], [-e, y, z], [-e, y1, z1], [e, y1, z1]); });
    });
    // Little arches from pier to pier under the eave.
    if (b.detail) b.instances(ringPlaces(PIERS, r + 0.9), (c) => {
      const w = facet * 1.05, a = arched(1.6, 1.0, 8);
      c.mat('plaster', '#d3b79b').polygon([...a.map(([x, y]): Vec3 => [x, y + 2.9, 0]), [w / 2, 2.9, 0], [w / 2, 4.25, 0], [-w / 2, 4.25, 0], [-w / 2, 2.9, 0]]);
      c.mat('lead').quad([w / 2 + 0.05, 4.2, -0.15], [-w / 2 - 0.05, 4.2, -0.15], [-w / 2, h + 0.1, 0.95], [w / 2, h + 0.1, 0.95]);
    });
    if (b.detail) moulding(b, ringPlaces(PIERS, r).map((p): Vec2 => [p.x, p.z]).reverse(), 0.05, 0.9);
  });
  b.at(0, TOP + h - 0.15, 0, () => leadDome(b, { r: 17.3, rise: 10, ribs: 40, alem: 4.2, segments: 80 }));
  b.collideCylinder(18, 9, { y: TOP });
}

/** Half domes to the west and to the east, two small ones on each, and the apse. */
export function vaults(b: ModelBuilderApi, parts: Parts): void {
  for (const s of [-1, 1]) parts.at(b, { x: 0, z: s * 18.6, ry: s > 0 ? PI : 0 }, () => {
    parts.at(b, { x: 0, y: NAVE_H - 0.1, z: 0 }, () => semiDome(b, { r: 16, rise: 7, drum: 2.9, windows: 5, stone: 'plaster' }, parts));
    if (b.lod < 2) for (const x of [-15.2, 15.2]) parts.at(b, { x, y: NAVE_H - 0.6, z: -9.2, ry: x < 0 ? 0.75 : -0.75 }, () => semiDome(b, { r: 6, rise: 4, drum: 0.9, windows: 3, stone: 'plaster' }, parts));
  });
  // Apse: three sides outside, two storeys of windows, a half dome of lead.
  const r = 7, base = -1.6, h = 25.4, half = r * Math.tan(PI / 8);
  parts.at(b, { x: 0, y: 0, z: 37.6, ry: PI }, () => {
    for (const [a, k] of [[-1, 1], [0, 1], [1, 1], [-2, 0], [2, 0]] as const) parts.at(b, { x: -r * Math.sin((a * PI) / 4), y: base, z: -r * Math.cos((a * PI) / 4), ry: (a * PI) / 4 }, () => wall(b, parts, { len: half * 2, h: h - base, windows: k ? [{ x: 0, y: 9.4, w: 2.4, h: 4.6 }, { x: 0, y: 17.4, w: 2.4, h: 4.8 }] : [] }));
    const rim = Array.from({ length: 6 }, (_, i): Vec2 => { const a = -PI * 0.625 + (i * PI) / 4, R = r / Math.cos(PI / 8); return [R * Math.sin(a), -R * Math.cos(a)]; });
    moulding(b, rim.slice().reverse(), h - 0.7, 1, undefined, false);
    b.at(0, h - 0.1, 0, () => leadDome(b, { r: r + 0.6, rise: 5.2, half: true, alem: 0 }));
  });
  b.collideCylinder(7.4, h, { z: 37.6 });
}
