import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { arcade, courtyardWall, gate, graveyard, leadDome, moulding, Parts, polygonOutline, rectOutline, tomb } from '@kit/ottoman/index.ts';
import { cypress } from '@kit/plants/index.ts';

/**
 * Burial ground behind the qibla wall: tomb of Süleyman with its colonnade (1566), tomb of Hürrem Sultan (1558),
 * two keepers' rooms, old headstones. Origin: middle of Süleyman's tomb; −Z looks to the mosque (north-west).
 */
export default {
  build(b) {
    const parts = new Parts();
    parts.at(b, { x: 0, z: 0, ry: -Math.PI / 2 }, () => sultanTomb(b, parts));
    parts.at(b, { x: 18, z: 21.5, ry: -Math.PI / 2 }, () => {
      steps(b, 6.2, 8);
      parts.at(b, { x: 0, y: 0.35, z: 0 }, () => tomb(b, { r: 5, h: 7.4 }, parts));
    });
    keeper(b, 23, -2, 7.8, 9.6);
    keeper(b, 1, 36.5, 11.4, 8.6);
    for (const [x, z, width, depth, count] of [[-22, 17, 21, 42, 72], [1, 20, 16, 17, 26], [23.5, 34.5, 18, 9, 16]] as const) parts.at(b, { x, z }, () => graveyard(b, { width, depth, count, wall: false }, parts));
    fence(b, parts);
    const trees = [[-35, 6], [-14, 30], [-31, 33], [9, 12], [33, 14], [12, 42]] as const;
    if (b.lod < 2) b.instances(trees.map(([x, z], i) => ({ x, z, ry: i * 1.3, s: 0.8 + (i % 3) * 0.12 })), (p) => cypress(p, { variant: 1 }));
    parts.flush(b);
    b.anchor('photo.1', [-13, 0, -8], -0.9);
  },
} satisfies LandmarkBuilder;

function steps(b: ModelBuilderApi, r: number, sides: number): void {
  b.mat('marble-grey').cylinder(r + 0.5, 0.18, { segments: sides, flat: true }).cylinder(r, 0.18, { y: 0.17, segments: sides, flat: true }).collideCylinder(r, 0.35);
}

/** Octagon in an octagonal colonnade under a lean-to lead roof, the plan of the Dome of the Rock on a small scale. */
function sultanTomb(b: ModelBuilderApi, parts: Parts): void {
  const inner = 5.1, outer = 7.6, half = outer * Math.tan(Math.PI / 8), eave = outer + 0.5;
  steps(b, outer / Math.cos(Math.PI / 8) + 0.4, 8);
  parts.at(b, { x: 0, y: 0.35, z: 0 }, () => {
    tomb(b, { r: inner, h: 10.2, portico: false }, parts);
    parts.ring(b, 8, outer, () => {
      arcade(b, { bays: 3, bay: (half * 2) / 3, columnH: 3.1, top: 4.7, depth: 0.4 }, parts);
      const o = eave * Math.tan(Math.PI / 8), i = inner * Math.tan(Math.PI / 8), depth = outer - inner;
      b.mat('lead').quad([o, 4.75, -0.5], [-o, 4.75, -0.5], [-i, 6.2, depth], [i, 6.2, depth]);
      if (b.lod < 2) b.mat('wood-dark').quad([-o, 4.68, -0.5], [o, 4.68, -0.5], [i, 6.1, depth], [-i, 6.1, depth]);
    });
    b.mat('limestone-pale');
    moulding(b, polygonOutline(8, outer + 0.2), 4.3, 0.4);
    // Entrance porch between two panels of tiles.
    b.at(0, 0, -outer - 1.1, () => {
      b.mat('lead').box(3.4, 0.16, 2.6, { y: 5.1, z: 0.3 });
      b.mat('marble').box(3.1, 0.7, 2.2, { y: 4.4, z: 0.3 });
      for (const s of [1, -1]) b.cylinder(0.17, 4.4, { x: s * 1.35, z: -0.6, segments: 10, caps: false });
    });
  });
  b.light([0, 3, -outer - 3], { color: '#ffd9a0', intensity: 130, range: 14, when: 'night' });
}

/** Low domed room of a tomb keeper or Koran reader. */
function keeper(b: ModelBuilderApi, x: number, z: number, w: number, d: number): void {
  b.at(x, 0, z, () => {
    b.mat('limestone').box(w, 4.4, d, { skip: 'b' }).collideBox(w, 4.4, d);
    moulding(b, rectOutline(w, d), 4, 0.6);
    b.mat('lead').box(w - 0.2, 0.15, d - 0.2, { y: 4.4, skip: 'b' });
    const n = w > d ? 2 : 1, r = Math.min(w / n, d) * 0.4;
    for (let i = 0; i < n; i++) b.at((i - (n - 1) / 2) * (w / n), 4.5, 0, () => leadDome(b, { r, rise: r * 0.78, segments: 24 }));
    if (b.lod === 2) return;
    b.mat('marble').box(1.3, 2.3, 0.1, { z: -d / 2 - 0.02, skip: 'b' }).mat('wood-dark').box(1, 2.05, 0.1, { z: -d / 2 - 0.06, skip: 'b' });
    for (const s of [1, -1]) b.mat('marble').box(1.1, 1.6, 0.1, { x: s * w * 0.3, y: 1, z: -d / 2 - 0.02 }).mat('window', '#4d5a60').box(0.85, 1.35, 0.1, { x: s * w * 0.3, y: 1.12, z: -d / 2 - 0.05 });
  });
}

/** Grilled wall between the mosque and the graves; the other sides belong to the outer court. */
function fence(b: ModelBuilderApi, parts: Parts): void {
  for (const [x, length] of [[-20.5, 35], [22.5, 39]] as const) parts.at(b, { x, z: -11 }, () => courtyardWall(b, { length, h: 2.3 }, parts));
  b.at(0, 0, -11.2, () => gate(b, { w: 4, h: 3.8 }));
  parts.at(b, { x: -38, z: 10, ry: Math.PI / 2 }, () => courtyardWall(b, { length: 42, h: 2.3 }, parts));
  parts.at(b, { x: 42, z: 11, ry: -Math.PI / 2 }, () => courtyardWall(b, { length: 44, h: 2.3 }, parts));
}
