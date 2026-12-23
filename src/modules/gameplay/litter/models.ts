import type { ModelBuilderApi } from '@contracts';

/** Simple shapes for things the prop library does not have. Standing on y = 0. */
export type Draw = (b: ModelBuilderApi) => void;

function crumpled(b: ModelBuilderApi): void {
  b.mat('paper', '#e9e2d3');
  for (let i = 0; i < 4; i++) b.at({ x: b.random(-0.012, 0.012), y: i * 0.008, z: b.random(-0.012, 0.012), rx: b.random(-1, 1), ry: b.random(0, 3), rz: b.random(-1, 1) }, (c) => c.box(0.045, 0.04, 0.05, { taper: 0.6 }));
}

/** A tied rubbish bag: slack body, folds towards the knot, two ears. */
export function rubbishBag(tint: string, size = 1): Draw {
  return (b) => b.at({ s: size }, (c) => {
    c.mat('plastic', tint);
    c.at({ y: 0 }, (d) => d.lathe([[0.02, 0], [0.19, 0.01], [0.255, 0.07], [0.27, 0.17], [0.235, 0.28], [0.15, 0.37], [0.06, 0.43], [0.028, 0.455]], { segments: 11 }));
    // Bulges, so that no two sides look the same.
    c.at(0.13, 0.05, -0.08, (d) => d.sphere(0.13, { segments: 8, squash: 0.9 }));
    c.at(-0.12, 0.09, 0.07, (d) => d.sphere(0.14, { segments: 8, squash: 0.9 }));
    c.at(0, 0.44, 0, (d) => {
      d.torus(0.026, 0.012, { segments: 8 });
      for (const side of [-1, 1]) d.at({ y: 0.015, rz: side * 0.75, ry: 0.4 }, (e) => e.cone(0.05, 0.11, { segments: 5 }));
    });
  });
}

/** Banknotes with a rubber band. */
function money(b: ModelBuilderApi): void {
  b.mat('paper', '#7fae8b').box(0.15, 0.018, 0.072);
  b.mat('paper', '#c9b27a').at({ y: 0.018, ry: 0.16 }, (c) => c.box(0.15, 0.006, 0.072));
  b.mat('rubber', '#b0452f').box(0.014, 0.027, 0.076, { x: 0.02 });
}

function crumb(b: ModelBuilderApi): void {
  b.mat('food', '#b9702c').at({ rx: 0.3 }, (c) => c.box(0.035, 0.024, 0.028, { bevel: 0.006, taper: 0.75 }));
  b.mat('food', '#f0dfb8').box(0.026, 0.014, 0.021, { y: 0.008, z: -0.006 });
}

export const OWN_MODELS: Readonly<Record<string, Draw>> = {
  money,
  crumb,
  'garbage-bag': rubbishBag('#1d1f22', 0.85),
  trash: crumpled,
  parcel: (b) => b.mat('paper', '#b08a5a').box(0.2, 0.12, 0.14, { bevel: 0.004 }),
};
