import type { ModelBuilderApi } from '@contracts';

/** What a flying thing looks like, centred, nose to -Z. */
export const SHAPES: Readonly<Partial<Record<string, (b: ModelBuilderApi) => void>>> = {
  tomato: (b) => {
    b.mat('food', '#c9281c').at({ y: -0.035 }, (c) => c.sphere(0.042, { segments: 10, squash: 0.86 }));
    b.mat('food', '#4d7a2c').at({ y: 0.034 }, (c) => c.cone(0.022, 0.012, { segments: 5 }));
  },
  shoe: (b) => {
    b.mat('rubber', '#2a2320').box(0.095, 0.022, 0.28, { y: -0.04, bevel: 0.01 });
    b.mat('leather', '#5a3420').at({ y: -0.02, z: -0.055 }, (c) => c.box(0.088, 0.05, 0.16, { bevel: 0.022, taper: 0.8 }));
    b.at({ y: -0.02, z: 0.07 }, (c) => c.box(0.086, 0.1, 0.13, { bevel: 0.018, taper: 0.85 }));
  },
  firecracker: (b) => {
    b.mat('paper', '#c22a22').cylinder(0.017, 0.1, { y: -0.05 });
    b.mat('paper', '#e8c23a').cylinder(0.0176, 0.018, { y: -0.03 });
    b.mat('paper', '#e9e2d3').cylinder(0.003, 0.03, { y: 0.05 });
  },
  molotov: (b) => {
    b.mat('glass', '#7a5a20').cylinder(0.034, 0.15, { y: -0.12 });
    b.at({ y: 0.03 }, (c) => c.cone(0.034, 0.09, { segments: 10 }));
    b.mat('fabric', '#e9dcc0').box(0.03, 0.07, 0.02, { y: 0.09 });
  },
  rocket: (b) => {
    b.mat('metal-painted', '#4f5a3f').at({ rx: -Math.PI / 2 }, (c) => {
      c.cylinder(0.042, 0.42, { y: -0.2 });
      c.at({ y: 0.22 }, (d) => d.cone(0.042, 0.16, { segments: 10 }));
    });
    b.mat('metal-painted', '#2c2f2a').box(0.2, 0.006, 0.09, { z: 0.17 }).box(0.006, 0.2, 0.09, { y: -0.1, z: 0.17 });
  },
};
