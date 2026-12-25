import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { bottleGlassDome, chimney, drum, moulding, Parts, portico, portal, rectOutline } from '@kit/ottoman/index.ts';
import { row, wall } from './parts/walls.ts';

/**
 * Bath of Haseki Hürrem by Sinan, 1556: two baths of the same plan back to back on one axis, 75 m long, men in the north,
 * women in the south. Origin: the middle; −Z = the porch of the men that looks to Hagia Sophia. Walls of cut stone with two courses of brick.
 */
const STONE = '#ddcdae', BRICK_COURSE = '#bb7c64';

function block(b: ModelBuilderApi, parts: Parts, o: { w: number; d: number; h: number; z: number; windows?: number; open?: boolean }): void {
  const y = -1.2, tall = o.h - y;
  parts.at(b, { x: 0, y, z: o.z }, () => {
    for (const [len, off, ry] of [[o.w, o.d / 2, 0], [o.d, o.w / 2, Math.PI / 2], [o.w, o.d / 2, Math.PI], [o.d, o.w / 2, -Math.PI / 2]] as const) {
      const side = Math.abs(Math.sin(ry)) > 0.5, n = Math.round((o.windows ?? 0) * (side ? 1 : 0.67));
      parts.at(b, { x: -off * Math.sin(ry), z: -off * Math.cos(ry), ry }, () => wall(b, parts, { len, h: tall, mat: 'limestone', tint: STONE, deep: 0.35, windows: n ? row(n, len / n, tall * 0.62, 1.1, 1.9) : [] }));
    }
    if (b.detail) for (let q = 1.6; q < tall - 1; q += 0.92) {
      b.mat('brick-byzantine', BRICK_COURSE);
      // Courses stop where the windows are.
      if (o.windows && q > tall * 0.62 - 0.3 && q < tall * 0.62 + 2.1) continue;
      b.box(o.w + 0.05, 0.3, o.d + 0.05, { y: q, skip: 'tb' });
    }
    b.mat('limestone', '#d5c7ab');
    moulding(b, rectOutline(o.w, o.d), tall - 0.55, 0.85);
    b.mat('lead').at({ y: tall }, () => b.roof('hip', o.w, o.d, 0.9, { overhang: 0.3 }));
    b.collideBox(o.w, tall, o.d);
  });
}

export default {
  build(b) {
    const parts = new Parts();
    for (const s of [-1, 1]) {
      block(b, parts, { w: 17.6, d: 17, h: 10.2, z: s * 25.6, windows: 3 });
      parts.at(b, { x: 0, y: 10.4, z: s * 25.6 }, () => {
        b.mat('limestone', STONE).cylinder(8.2, 1, { segments: 8, flat: true, caps: false });
        parts.at(b, { x: 0, y: 0.9, z: 0 }, () => drum(b, { r: 7.4, h: 1.9, windows: 16, buttresses: false }, parts));
        b.at(0, 2.75, 0, () => bottleGlassDome(b, { r: 7.6, rise: 5.6 }));
        if (b.lod === 2) b.mat('lead').cone(1.3, 2.9, { y: 8.2, segments: 4, caps: false });
      });
      block(b, parts, { w: 17.6, d: 5, h: 6.4, z: s * 14.6 });
      for (const x of [-5.6, 0, 5.6]) b.at(x, 6.9, s * 14.6, () => bottleGlassDome(b, { r: x ? 1.9 : 2.3, lantern: false }));
      block(b, parts, { w: 21.6, d: 11.9, h: 7, z: s * 6.1 });
      parts.at(b, { x: 0, y: 7.4, z: s * 6.1 }, () => {
        b.mat('limestone', STONE).cylinder(4.7, 1.1, { segments: 8, flat: true, caps: false });
        b.at(0, 1.05, 0, () => bottleGlassDome(b, { r: 4.6, rise: 3.5 }));
        for (const x of [-7.8, 7.8]) for (const z of [-3.1, 3.1]) b.at(x, 0.1, z, () => bottleGlassDome(b, { r: 1.8, lantern: false }));
      });
    }
    for (const x of [-9.2, 9.2]) b.at(x, 7, 0, () => chimney(b, { h: 4.6, r: 0.55 }));
    // Porch of five domed bays; the high gate stands in the middle.
    parts.at(b, { x: 0, y: 0.15, z: -38 }, () => portico(b, { bays: 5, bay: 3.4, depth: 3.8, columnH: 3.4, top: 6 }, parts));
    b.mat('marble-grey').box(18.4, 1.35, 5, { y: -1.2, z: -36.2, skip: 'b' });
    parts.at(b, { x: 0, z: -34.3 }, () => portal(b, { w: 3.6, h: 5.6, d: 0.7, crest: false, anchor: 'door.main' }, parts));
    // The women enter from the park side, without a porch: discretion was part of the design.
    parts.at(b, { x: -8.9, z: 25.6, ry: Math.PI / 2 }, () => portal(b, { w: 3.6, h: 6.4, d: 0.7, crest: false }, parts));
    parts.flush(b);
    b.anchor('photo.1', [-14, 0, -58], Math.PI * 0.9);
  },
} satisfies LandmarkBuilder;
