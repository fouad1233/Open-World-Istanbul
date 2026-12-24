/** Crates of fruit and vegetables, melons and the price written on cardboard. */
import type { ModelBuilderApi } from '@contracts';
import { lettering, pod } from '@kit/vehicle/index.ts';

interface Bed {
  z0: number;
  z1: number;
  y: number;
}

/** One round fruit, centre at x, y, z. */
function fruit(b: ModelBuilderApi, x: number, y: number, z: number, r: number, squash = 1): void {
  b.sphere(r, { x, y: y - r * squash, z, squash, segments: 8 });
}

/** Wooden crate, 46 x 36 cm, heaped with one kind of produce. */
function crate(b: ModelBuilderApi, color: string, r: number, squash = 1): void {
  const w = 0.5, d = 0.38, h = 0.2;
  if (b.lod > 0) {
    b.mat('wood-light').ao(0.9).box(w, h, d);
    b.mat('plastic', color).ao(1).box(w - 0.06, 0.07, d - 0.06, { y: h - 0.02, bevel: 0.03 });
    return;
  }
  b.mat('wood-light', '#c99b62').ao(0.85).box(w - 0.03, 0.02, d - 0.03);
  for (const y of [0.03, 0.12]) {
    for (const z of [-d / 2, d / 2]) b.box(w, 0.06, 0.014, { y, z });
    for (const x of [-w / 2, w / 2]) b.box(0.014, 0.06, d, { x, y });
  }
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) b.box(0.028, h, 0.028, { x, z });
  b.mat('plastic', color).ao(1);
  const nx = Math.floor((w - 0.04) / (r * 2)), nz = Math.floor((d - 0.04) / (r * 2));
  // Two layers that show: the lower one is only a flat bed of colour.
  b.box(w - 0.05, 0.13, d - 0.05, { y: 0.02, skip: 'b' });
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) fruit(b, (i - (nx - 1) / 2) * r * 2.02 + b.random(-0.008, 0.008), 0.165 + b.random(0, 0.012), (k - (nz - 1) / 2) * r * 2.02 + b.random(-0.008, 0.008), r, squash);
  for (let i = 0; i < nx - 1; i++) for (let k = 0; k < nz - 1; k++) if ((i + k) % 2 === 0) fruit(b, (i - (nx - 2) / 2) * r * 2.02, 0.165 + r * 1.25, (k - (nz - 2) / 2) * r * 2.02, r, squash);
}

function melon(b: ModelBuilderApi, x: number, y: number, z: number, ry: number): void {
  b.at({ x, y, z, ry }, (c) => {
    pod(c.mat('plastic', '#2f6b2a').ao(1), [{ at: -0.17, w: 0.04, h: 0.04 }, { at: -0.13, y: 0, w: 0.18, h: 0.18, n: 2 }, { at: 0, w: 0.25, h: 0.25, n: 2 }, { at: 0.13, w: 0.18, h: 0.18, n: 2 }, { at: 0.17, w: 0.04, h: 0.04 }], { segments: 14 });
    if (b.lod > 0) return;
    c.mat('plastic', '#173f16');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      c.tube([-0.155, -0.09, 0, 0.09, 0.155].map((t): [number, number, number] => {
        const r = 0.126 * Math.sqrt(Math.max(0, 1 - (t / 0.172) ** 2));
        return [Math.cos(a) * r, Math.sin(a) * r, t];
      }), 0.008, { segments: 3 });
    }
  });
}

/** A card stuck into the goods with their price. */
function price(b: ModelBuilderApi, text: string, x: number, y: number, z: number): void {
  if (!b.detail) return;
  for (const ry of [Math.PI, 0]) b.at({ x, y, z, ry }, (c) => {
    c.mat('plaster', '#d8b778').ao(1).box(0.44, 0.12, 0.004, { z: 0.003 });
    c.at({ y: 0.028 }, (d) => void lettering(d.mat('black'), text, 0.05, { align: 'centre' }));
  });
}

/** `bos` = empty bed, after the market. */
export function cargo(b: ModelBuilderApi, bed: Bed, livery: string | undefined): void {
  if (livery === 'bos') return;
  // An upturned board lifts the goods so that they show over the sides.
  const floor = bed.y + 0.11;
  b.mat('wood-light').ao(0.7).box(1.1, 0.11, bed.z1 - bed.z0 - 0.04, { y: floor, z: (bed.z0 + bed.z1) / 2 });
  const front = bed.z0 + 0.22, back = bed.z1 - 0.22, mid = bed.z0 + 0.62;
  b.at({ x: -0.27, y: floor, z: front }, (c) => crate(c, '#f08a12', 0.047));
  b.at({ x: 0.27, y: floor, z: front }, (c) => crate(c, '#c9261c', 0.043, 0.85));
  b.at({ x: -0.27, y: floor, z: mid + 0.03 }, (c) => crate(c, '#f2cf1d', 0.038, 1.25));
  b.at({ x: 0.27, y: floor, z: mid + 0.03 }, (c) => crate(c, '#8fbf2f', 0.046));
  // A second floor on the front pair.
  b.at({ x: -0.27, y: floor + 0.21, z: front, ry: 0.08 }, (c) => crate(c, '#f08a12', 0.047));
  if (b.lod === 2) return;
  melon(b, -0.33, floor + 0.125, back - 0.02, 0.3);
  melon(b, -0.05, floor + 0.125, back + 0.04, 1.4);
  melon(b, 0.3, floor + 0.125, back - 0.05, -0.2);
  melon(b, -0.19, floor + 0.33, back, 0.9);
  melon(b, 0.15, floor + 0.32, back - 0.02, 1.7);
  price(b, 'PORTAKAL 40 TL', -0.3, floor + 0.47, front + 0.1);
  price(b, 'DOMATES 35 TL', 0.3, floor + 0.23, front);
}
