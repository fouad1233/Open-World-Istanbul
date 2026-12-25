import type { ModelBuilderApi } from '@contracts';
import type { CollectibleKind } from '@contracts/ext/collectibles.ts';
import { AdditiveBlending, Sprite, SpriteNodeMaterial } from 'three/webgpu';
import { color, length, smoothstep, time, uv } from 'three/tsl';

/** Nazar: eye of blue glass on a cord, as large as a hand, so that it is seen from across a street. */
export function bead(b: ModelBuilderApi): void {
  b.at({ rx: Math.PI / 2 }, (c) => {
    c.mat('plastic', '#1236b0').lathe([[0.001, -0.022], [0.09, -0.02], [0.125, 0], [0.09, 0.02], [0.001, 0.022]], { segments: 28 });
    for (const side of [1, -1]) for (const [r, mat, tint, y] of [[0.078, 'white', '#ffffff', 0.0215], [0.054, 'led-blue', '#5cc3ff', 0.0235], [0.028, 'black', '#05070d', 0.0255]] as const) {
      c.at({ rx: side > 0 ? 0 : Math.PI }, (d) => d.mat(mat, tint).cylinder(r, 0.002, { y, segments: 24 }));
    }
  });
  b.mat('gold').at({ y: 0.135, rx: Math.PI / 2 }, (c) => c.torus(0.018, 0.005, { segments: 14 }));
  b.mat('fabric', '#1b4fa8').tube([[0, 0.15, 0], [0.012, 0.21, 0], [-0.008, 0.28, 0]], 0.005);
}

/** A tape with a hand-written label. */
export function cassette(b: ModelBuilderApi): void {
  b.at({ rx: -0.25 }, (c) => {
    c.mat('plastic', '#25282d').box(0.3, 0.19, 0.035, { bevel: 0.006 });
    c.mat('paper', '#f3ead2').box(0.26, 0.12, 0.004, { y: 0.055, z: 0.018 }).box(0.26, 0.12, 0.004, { y: 0.055, z: -0.018 });
    for (const side of [1, -1]) {
      c.mat('plastic', '#ec6aa8').box(0.26, 0.018, 0.002, { y: 0.15, z: side * 0.021 });
      c.mat('plastic', '#3a3f46').box(0.15, 0.05, 0.002, { y: 0.075, z: side * 0.021 });
      for (const x of [-0.05, 0.05]) c.mat('white').at({ x, y: 0.1, z: side * 0.0225, rx: side > 0 ? Math.PI / 2 : -Math.PI / 2 }, (d) => d.cylinder(0.016, 0.002, { segments: 12 }));
    }
  });
}

/** Two shoe prints and a camera on the pavement: stand here. */
function view(b: ModelBuilderApi): void {
  b.at({ y: 0.012 }, (c) => {
    c.mat('line-yellow').torus(0.52, 0.018, { segments: 36 });
    c.mirrorX((d) => d.at({ x: 0.13, z: 0.1, ry: -0.12 }, (e) => e.extrude([[-0.05, -0.16], [0.05, -0.16], [0.06, -0.05], [0.035, 0.02], [-0.035, 0.02], [-0.055, -0.05]], 0.006).extrude([[-0.035, 0.05], [0.035, 0.05], [0.03, 0.13], [-0.03, 0.13]], 0.006)));
  });
  b.mat('line-white').at({ y: 0.012, z: -0.3 }, (c) => c.box(0.2, 0.006, 0.12).box(0.07, 0.006, 0.03, { z: -0.07 }));
  b.mat('black').cylinder(0.035, 0.009, { y: 0.012, z: -0.3, segments: 16 });
}

export const DRAW: Readonly<Record<CollectibleKind, (b: ModelBuilderApi) => void>> = { bead, cassette, photo: view };

/** A soft breath of light round the thing. */
export function glow(kind: CollectibleKind): Sprite {
  const m = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  const fade = smoothstep(0.5, 0, length(uv().sub(0.5)));
  m.colorNode = color(kind === 'bead' ? '#4aa8ff' : '#ffb257');
  m.opacityNode = fade.mul(fade).mul(time.mul(1.8).sin().mul(0.16).add(0.5));
  const s = new Sprite(m);
  s.scale.setScalar(kind === 'bead' ? 1.5 : 1.1);
  return s;
}
