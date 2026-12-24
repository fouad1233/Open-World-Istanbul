/** What a neighbourhood motorcycle carries behind its saddle. */
import type { ModelBuilderApi } from '@contracts';
import { carrier, pod } from '@kit/vehicle/index.ts';

export const LOADS = ['su', 'tup', 'ekmek'] as const;

/** A 19 litre water jug, standing. */
function damacana(b: ModelBuilderApi): void {
  const seg = b.lod === 0 ? 18 : 7;
  if (b.lod === 2) return void b.mat('plastic', '#4f9fd6').cylinder(0.128, 0.42, { segments: 6 });
  b.mat('plastic', '#4f9fd6').ao(1).lathe([[0, 0], [0.118, 0], [0.13, 0.02], [0.128, 0.11], [0.12, 0.125], [0.13, 0.14], [0.128, 0.25], [0.12, 0.265], [0.13, 0.28], [0.125, 0.33], [0.05, 0.4], [0.033, 0.41], [0.033, 0.44], [0, 0.44]], { segments: seg });
  if (b.lod < 2) b.mat('plastic', '#f4f6f8').cylinder(0.038, 0.025, { y: 0.435, segments: seg }).lathe([[0.131, 0.155], [0.131, 0.235]], { segments: seg, caps: false });
}

/** A 12 kilogram gas cylinder with its collar. */
function tup(b: ModelBuilderApi): void {
  const seg = b.lod === 0 ? 20 : 7;
  if (b.lod === 2) return void b.mat('metal-painted', '#1f62b8').cylinder(0.143, 0.45, { segments: 6 });
  b.mat('metal-painted', '#1f62b8').ao(1).lathe([[0, 0], [0.11, 0], [0.11, 0.025], [0.14, 0.06], [0.145, 0.09], [0.145, 0.36], [0.12, 0.41], [0.06, 0.44], [0, 0.445]], { segments: seg });
  b.lathe([[0.085, 0.43], [0.085, 0.5]], { segments: seg, caps: false }).lathe([[0.079, 0.5], [0.079, 0.43]], { segments: seg, caps: false });
  b.mat('gold').cylinder(0.02, 0.06, { y: 0.44, segments: 8 }).mat('white').lathe([[0.146, 0.2], [0.146, 0.27]], { segments: seg, caps: false });
}

/** Open plastic crate full of round loaves. */
function ekmek(b: ModelBuilderApi): void {
  const near = b.lod === 0;
  if (b.lod === 2) return void b.mat('plastic', '#d9b21c').box(0.44, 0.19, 0.34);
  b.mat('plastic', '#d9b21c').ao(1).box(0.44, 0.03, 0.34);
  b.mirrorX((c) => c.box(0.02, 0.04, 0.34, { x: 0.21, y: 0.13 }));
  for (const z of [-0.16, 0.16]) b.box(0.44, 0.04, 0.02, { y: 0.13, z });
  for (const x of near ? [-0.21, -0.07, 0.07, 0.21] : [-0.21, 0.21]) for (const z of [-0.16, 0.16]) b.box(0.022, 0.15, 0.022, { x, y: 0.02, z });
  for (const x of [-0.13, 0, 0.13]) for (const [z, y] of [[-0.075, 0.075], [0.075, 0.08], [0, 0.155]] as const) {
    b.mat('plaster', '#c58a43').at({ x, y, z, ry: x * 2 + z }, (c) => pod(c, [{ at: -0.085, w: 0, h: 0 }, { at: -0.055, w: 0.09, h: 0.07 }, { at: 0.02, w: 0.115, h: 0.095 }, { at: 0.085, w: 0, h: 0 }], { segments: 10 }));
  }
}

/** The carrier and whatever this delivery brings. */
export function load(b: ModelBuilderApi, what: string): void {
  carrier(b, 0.79, 0.52, 0.97, 0.3, [0.09, 0.66, 0.56]);
  b.at(0, 0.8, 0.79, (c) => {
    if (what === 'tup') tup(c);
    else if (what === 'ekmek') ekmek(c);
    else damacana(c);
  });
}
