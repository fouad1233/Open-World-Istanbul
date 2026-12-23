import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { pointed } from './domes.ts';
import { type Parts, withParts } from './parts.ts';
import { moulding, muqarnas } from './shapes.ts';

/** Size of a monumental portal and its door. */
export interface PortalOptions {
  /** Outer width, height and depth of the block. */
  w: number;
  h: number;
  d: number;
  door?: { w: number; h: number };
  /** `true` leaves a passage through the block, `false` closes it with a wooden door. */
  open?: boolean;
  /** Row of palmettes on top. Default true. */
  crest?: boolean;
  stone?: string;
  /** Anchor name at the threshold. */
  anchor?: string;
}

/** Monumental portal with a stalactite hood, corner colonnettes, inscription and crest; front on z = 0, depth towards +Z. */
export function portal(b: ModelBuilderApi, o: PortalOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { w, h, d } = o, stone = o.stone ?? 'marble', half = w / 2;
    const nw = w * 0.52, nd = Math.min(nw * 0.42, d * 0.55), door = o.door ?? { w: Math.min(nw * 0.55, 3), h: Math.min(h * 0.36, 4.4) };
    const spring = Math.max(door.h + 0.9, h * 0.5), crown = Math.min(h * 0.86, spring + nw * 1.05);
    b.at(0, 0, 0, () => {
      const pier = (w - door.w) / 2;
      for (const s of [1, -1]) b.collideBox(pier, h, d, { x: s * (door.w + pier) / 2, z: d / 2 });
      b.collideBox(door.w, h - door.h, d, { y: door.h, z: d / 2 });
      if (!o.open) b.collideBox(door.w, door.h, 0.4, { z: nd + 0.3 });
      if (o.anchor) b.anchor(o.anchor, [0, 0, -0.6]);
      b.mat(stone);
      if (b.lod > 0) {
        b.box(w, h, d, { z: d / 2, skip: 'b' });
        b.mat('black', '#4d463b').polygon(pointed(nw, crown, 4).map(([x, y]): Vec3 => [x, y, -0.04]));
        return;
      }
      const tiers = 8;
      const hood: Vec2[] = Array.from({ length: tiers + 1 }, (_, i): Vec2 => [i === tiers ? 0 : (nw / 2) * (1 - (i / tiers) ** 1.35), spring + ((crown - spring) * i) / tiers]);
      // Front with the niche cut out, then flanks, top and back.
      b.polygon(([[half, 0], [nw / 2, 0], ...hood, ...hood.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [-nw / 2, 0], [-half, 0], [-half, h], [half, h]] as Vec2[]).map(([x, y]): Vec3 => [x, y, 0]));
      b.quad([half, 0, d], [half, 0, 0], [half, h, 0], [half, h, d]).quad([-half, 0, 0], [-half, 0, d], [-half, h, d], [-half, h, 0]);
      b.mat('lead').quad([half, h, 0], [-half, h, 0], [-half, h, d], [half, h, d]).mat(stone);
      b.at({ z: d, ry: Math.PI }, () => void b.wall(w, h, 0.4, [{ x: half, y: 0, w: door.w, h: door.h, shape: 'segmental' }], { glass: 'none', frame: 'none', reveal: 0.4 }));
      // Niche.
      b.ao(0.85).quad([nw / 2, 0, 0], [nw / 2, 0, nd], [nw / 2, spring, nd], [nw / 2, spring, 0]).quad([-nw / 2, 0, nd], [-nw / 2, 0, 0], [-nw / 2, spring, 0], [-nw / 2, spring, nd]);
      b.at({ z: nd }, () => void b.wall(nw, spring, d - nd, [{ x: nw / 2, y: 0, w: door.w, h: door.h, shape: 'segmental' }], { glass: 'none', frame: 'none', reveal: d - nd - 0.4 }));
      const oval = Array.from({ length: 13 }, (_, i): Vec3 => [(nw / 2) * Math.cos((Math.PI * i) / 12), spring, nd * Math.sin((Math.PI * i) / 12)]);
      b.ao(0.6).polygon([...oval.slice(0, 7), [0, spring, nd], [nw / 2, spring, nd]] as Vec3[]).polygon([[-nw / 2, spring, nd], [0, spring, nd], ...oval.slice(6)] as Vec3[]).ao(1);
      b.at({ s: [1, 1, nd / (nw / 2)] }, () => muqarnas(b, { rings: hood, cells: 12, start: Math.PI, sweep: Math.PI, inward: true }));
      if (!o.open) woodenDoor(b, door.w, door.h, nd + 0.3);

      // Frame bands, colonnettes, inscription.
      for (const [inset, wide] of [[0.12, 0.16], [0.5, 0.1]] as const) for (const s of [1, -1]) b.box(wide * w * 0.12 + 0.08, h - 0.9 - inset * 2, 0.09, { x: s * (half - inset - 0.1), z: -0.03, skip: 'kb' });
      b.box(w - 0.3, 0.2, 0.1, { y: h - 1.2, z: -0.03, skip: 'k' });
      for (const s of [1, -1]) b.at(s * (nw / 2 + 0.02), 0, 0, () => b.lathe([[0.2, 0], [0.2, 0.25], [0.12, 0.4], [0.12, spring - 0.6], [0.2, spring - 0.3], [0.2, spring]], { segments: 8, caps: false }));
      inscription(b, nw * 0.72, Math.min(0.8, (spring - door.h) * 0.6), { y: door.h + (spring - door.h) * 0.25, z: nd - 0.05 });
      inscription(b, w * 0.5, 0.5, { y: Math.min(h - 1.95, crown + 0.15), z: -0.03 });
      moulding(b, [[half, d], [half, 0], [-half, 0], [-half, d]], h - 0.55, 0.85, undefined, false);
      if (o.crest !== false) {
        const n = Math.round(w / 0.55), pitch = w / n;
        for (let i = 0; i < n; i++) parts.add(`crest${pitch.toFixed(2)}`, { x: (i - (n - 1) / 2) * pitch, y: h, z: 0.12 }, (p) => {
          const q: Vec2[] = [[0.46, 0], [-0.46, 0], [-0.4, 0.35], [-0.16, 0.7], [0, 1.15], [0.16, 0.7], [0.4, 0.35]];
          p.mat(stone).polygon(q.map(([x, y]): Vec3 => [x * pitch, y * pitch, -0.1])).polygon(q.map(([x, y]): Vec3 => [-x * pitch, y * pitch, 0.02]));
        });
      }
    });
  });
}

/** Double door of dark wood with brass studs and rings, centred, looking to -Z. */
export function woodenDoor(b: ModelBuilderApi, w: number, h: number, z = 0): void {
  b.at({ z }, () => {
    b.mat('wood-dark').box(w, h, 0.12, { skip: 'bk' });
    if (!b.detail) return;
    for (const s of [1, -1]) {
      for (const [y, k] of [[0.08, 0.26], [0.4, 0.34], [0.78, 0.14]] as const) b.mat('wood-dark', '#6d4a31').box(w * 0.38, h * k, 0.05, { x: s * w * 0.25, y: h * y, z: -0.07, skip: 'k' });
      b.mat('brass').at({ x: s * 0.16, y: 1.15, z: -0.12, rx: Math.PI / 2 }, () => b.torus(0.1, 0.014, { segments: 10 }));
    }
    b.mat('wood-dark', '#4a3020').box(0.1, h, 0.08, { z: -0.08, skip: 'bk' });
  });
}

/** Stone panel with gilded calligraphy-like strokes on dark green, looking to -Z. */
export function inscription(b: ModelBuilderApi, w: number, h: number, at: { x?: number; y?: number; z?: number } = {}, ground = '#1f4436'): void {
  if (b.lod === 2) return;
  b.at(at, () => {
    b.mat('gold').box(w + 0.1, h + 0.1, 0.05, { y: -0.05, skip: 'k' });
    b.mat('marble', ground).quad([w / 2, 0, -0.04], [-w / 2, 0, -0.04], [-w / 2, h, -0.04], [w / 2, h, -0.04]);
    if (!b.detail) return;
    b.mat('gold');
    // Tall hastae, sweeping bowls and dots: reads as sülüs script from a few metres.
    const n = Math.max(4, Math.round((w / h) * 2.2)), pitch = (w * 0.94) / n;
    for (let i = 0; i < n; i++) {
      const x = w * 0.47 - (i + 0.5) * pitch, k = (i * 7 + 3) % 5, tall = h * (k % 2 ? 0.78 : 0.5), t = h * 0.055;
      b.quad([x + t, h * 0.16, -0.05], [x - t, h * 0.16, -0.05], [x - t * 0.6, h * 0.12 + tall, -0.05], [x + t, h * 0.12 + tall, -0.05]);
      b.quad([x + pitch * 0.5, h * 0.2, -0.051], [x - pitch * 0.5, h * (k > 2 ? 0.34 : 0.14), -0.051], [x - pitch * 0.5, h * (k > 2 ? 0.46 : 0.24), -0.051], [x + pitch * 0.4, h * 0.33, -0.051]);
      if (k !== 1) b.quad([x - pitch * 0.3 + t, h * 0.62, -0.05], [x - pitch * 0.3, h * 0.56, -0.05], [x - pitch * 0.3 - t, h * 0.62, -0.05], [x - pitch * 0.3, h * 0.68, -0.05]);
    }
  });
}

/** Garden gate: rounded arch in a tall stone block with a small pitched cap; passage along z, centred. */
export function gate(b: ModelBuilderApi, o: { w?: number; h?: number; depth?: number; style?: 'classical' | 'baroque'; leaves?: boolean } = {}): void {
  const w = o.w ?? 3, h = o.h ?? 4, d = o.depth ?? 1.2, top = 1.4, pier = 1;
  b.at(0, 0, 0, () => {
    b.mat('limestone-pale').arch(w, h, d, { shape: o.style === 'baroque' ? 'round' : 'pointed', pier, top });
    for (const s of [1, -1]) b.collideBox(pier, h + top, d, { x: s * (w + pier) / 2 });
    const W = w + pier * 2;
    b.at(0, h + top, 0, () => {
      moulding(b, [[W / 2, d / 2], [W / 2, -d / 2], [-W / 2, -d / 2], [-W / 2, d / 2]], -0.4, 0.6);
      if (o.style === 'baroque') {
        const hump = Array.from({ length: 11 }, (_, i): Vec2 => [(W / 2) * (1 - i / 5), Math.sin((Math.PI * i) / 10) * W * 0.17 + 0.1]);
        for (const z of [-d / 2, d / 2]) b.polygon((z < 0 ? [[W / 2, 0], [-W / 2, 0], ...hump.slice().reverse()] as Vec2[] : [[-W / 2, 0], [W / 2, 0], ...hump] as Vec2[]).map(([x, y]): Vec3 => [x, y, z]));
        b.mat('lead');
        hump.slice(0, -1).forEach(([x, y], i) => b.quad([x, y, -d / 2 - 0.1], [hump[i + 1]![0], hump[i + 1]![1], -d / 2 - 0.1], [hump[i + 1]![0], hump[i + 1]![1], d / 2 + 0.1], [x, y, d / 2 + 0.1]));
      } else b.mat('lead').roof('hip', W, d, 0.7, { overhang: 0.35 });
    });
    if (!b.detail) return;
    inscription(b, w * 0.7, 0.55, { y: h + 0.3, z: -d / 2 - 0.02 });
    if (o.leaves !== false) for (const s of [1, -1]) b.at({ x: s * w / 2, z: 0.1, ry: s * 1.25 }, () => {
      b.mat('iron-black').box(w / 2, 0.06, 0.05, { x: -s * w / 4, y: 0.2 }).box(w / 2, 0.06, 0.05, { x: -s * w / 4, y: h * 0.6 });
      for (let i = 0; i <= 7; i++) b.box(0.035, h * 0.66, 0.035, { x: -s * (w / 2) * (i / 7), y: 0.08, skip: 'b' });
    });
  });
}
