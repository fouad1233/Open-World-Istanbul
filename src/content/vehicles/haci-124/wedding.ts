/** What turns the car into a wedding car: ribbons, flowers, bows. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { skin, type Panels } from '@kit/vehicle/index.ts';

/** White ribbons from the middle of the nose to the feet of the windscreen; for `decor`, which mirrors them. */
export function ribbons(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2 || (p.zone !== 'bonnet' && p.zone !== 'all')) return;
  const w = 0.055, band: Vec2[] = [[0, -1.88], [w * 1.6, -1.88], [0.56, -0.86], [0.56 - w * 2, -0.86], [0, -1.73]];
  b.mat('fabric', '#f6f3ee').ao(1);
  skin(b, p.car.deck, band, { offset: 0.005, step: 0.12 });
}

/** A bow of two loops and two tails, about 0.2 m wide, lying on y = 0. */
export function bow(b: ModelBuilderApi, size = 1, tint = '#f6f3ee'): void {
  b.at({ s: size }, (c) => {
    c.mat('fabric', tint).box(0.035, 0.035, 0.035, { bevel: 0.008 });
    for (const s of [-1, 1]) {
      c.at({ x: s * 0.058, y: 0.004, rz: s * 0.35, ry: s * 0.2 }, (d) => d.box(0.09, 0.028, 0.06, { bevel: 0.011 }));
      c.at({ x: s * 0.05, z: 0.075, ry: s * 0.45 }, (d) => d.box(0.035, 0.006, 0.12));
    }
  });
}

/** Bouquet in the middle of the bonnet, for `bonnetExtra`. */
export function bouquet(b: ModelBuilderApi, p: Panels, z = -1.5): void {
  const y = p.car.deck.height(0, z), tints = ['#f4efe8', '#c4202f', '#f1b7c4', '#f4efe8', '#c4202f'];
  b.at(0, y, z, (c) => {
    c.mat('fabric', '#2f5d34').lathe([[0.2, 0], [0.17, 0.035], [0, 0.05]], { segments: 14, caps: false });
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, r = 0.045 * Math.sqrt(i), size = 0.036 + 0.01 * b.random();
      c.mat('fabric', tints[i % tints.length]).at({ x: Math.cos(a) * r, y: 0.055 - r * 0.12, z: Math.sin(a) * r }, (d) => d.lathe([[size * 0.7, -0.01], [size, size * 0.4], [size * 0.8, size], [size * 0.45, size * 0.8], [0, size * 0.95]], { segments: 7, caps: false }));
    }
    c.at({ z: 0.24, y: 0.012 }, (d) => bow(d, 1.7));
  });
}
