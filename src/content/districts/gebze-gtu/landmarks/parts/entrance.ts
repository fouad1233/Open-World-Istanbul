/** Porches, doors and names over them. Everything stands on the ground in front of a wall; the wall lies at z = 0, -Z looks out. */
import type { ModelBuilderApi } from '@contracts';
import type { Front, Skin } from './front.ts';
import { BLACK } from './skins.ts';

export interface Doorway {
  /** Middle of the door along the wall. */
  u?: number;
  /** Size of the glass front with the doors. */
  w: number;
  h: number;
  /** How far behind (-) or in front (+) of the wall the glass stands. */
  d?: number;
  steps?: number;
  name?: string;
  /** Size of the letters, height of their foot and depth of the plane they stand on. */
  letters?: readonly [size: number, y: number, d: number];
  ink?: Skin;
  /** The one people use: gets the anchor and a light. */
  main?: boolean;
}

/** Lit glass front with double doors, steps before it and raised letters. */
export function doorway(f: Front, o: Doorway): void {
  const { w, h, d = 0.12, steps = 0, name, letters = [0.42, h + 0.5, 0.06], ink = ['metal-painted', '#22314e'] } = o, u = o.u ?? f.w / 2, foot = steps * 0.15;
  if (f.b.lod < 2) {
    f.b.mat('glass-lit', '#ffe0ad');
    f.rect(u - w / 2, foot, u + w / 2, foot + h, d);
    f.skin(BLACK);
    const n = Math.max(2, Math.round(w / 1.1));
    if (f.b.detail) {
      for (let i = 0; i <= n; i++) f.block(u - w / 2 + (w * i) / n - 0.04, foot, u - w / 2 + (w * i) / n + 0.04, foot + h, d + 0.08, d, false);
      f.rect(u - w / 2, foot + 2.2, u + w / 2, foot + 2.32, d + 0.07).rect(u - w / 2, foot + h - 0.1, u + w / 2, foot + h, d + 0.07);
    }
  }
  if (steps) f.stand(u, 0, (b) => {
    b.solid(() => b.mat('granite', '#a29c94').box(w + 2.4, foot, Math.max(0.3, 2.2 - d), { z: -Math.max(0.3, 2.2 - d) / 2 }));
    if (b.lod < 2) b.mat('granite', '#b0aaa2').stairs(w + 2.4, 0.15, 0.32, steps, { z: -2.2 - steps * 0.32 });
  }, d);
  if (name && f.b.lod < 2) {
    const [size, y, out] = letters;
    f.stand(u, y, (b) => (b.detail ? b.mat(...ink).text(name, size, { depth: 0.05 }) : undefined), out);
  }
  if (o.main) f.stand(u, 0, (b) => b.light([0, h + foot - 0.4, -1.6], { color: '#ffe6bd', intensity: 110, range: 15, when: 'night' }).anchor('door.main', [0, foot, -1.4], 0), Math.max(d, 0));
}

/** Row of columns: `at` along the wall, `d` in front of it. Round when `r` is given, else square. */
export function columns(f: Front, at: readonly number[], h: number, o: { d: number; size: number; round?: boolean; skin: Skin; y?: number }): void {
  if (f.b.lod === 2) return;
  for (const u of at) f.stand(u, o.y ?? 0, (b) => {
    b.mat(...o.skin);
    if (o.round) b.cylinder(o.size / 2, h, { segments: 14, caps: false });
    else b.box(o.size, h, o.size, { skip: 'tb' });
    b.collideBox(o.size, h, o.size);
  }, o.d);
}

/** Bench-high planter box with a clipped hedge. */
export function hedge(b: ModelBuilderApi, w: number, d: number, at: { x: number; z: number; ry?: number }, h = 0.9): void {
  if (b.lod < 2) b.mat('hedge').box(w, h, d, { ...at, round: 0.12 });
}
