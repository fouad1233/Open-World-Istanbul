/** The few things the scenes bring along. Ground at y = 0, front towards -Z. */
import type { ModelBuilder } from '@kit/model/index.ts';

const wheel = (b: ModelBuilder, x: number, z: number, r: number): void => {
  b.at({ x, y: r, z, rz: Math.PI / 2 }, () => b.mat('rubber').cylinder(r, 0.05, { segments: 12 }));
};

/** Red flag on a short pole. */
export function flag(b: ModelBuilder): void {
  b.mat('steel').at(0, 0.45, 0, () => b.box(0.025, 0.9, 0.025));
  b.mat('fabric', '#d4142a').at(0.3, 0.72, 0, () => b.box(0.56, 0.36, 0.012));
}

/** Chestnut cart: red box on wheels, a roasting tray and a small chimney. */
export function chestnutCart(b: ModelBuilder): void {
  b.mat('metal-painted', '#a3231c').at(0, 0.62, 0, () => b.box(1.25, 0.5, 0.7, { bevel: 0.03 }));
  b.mat('black').at(0, 0.89, 0, () => b.box(1.1, 0.04, 0.6));
  for (let i = 0; i < 34; i++) b.mat('wood-dark', '#5a2d16').at(-0.45 + (i % 9) * 0.1, 0.94, -0.18 + Math.floor(i / 9) * 0.11, () => b.sphere(0.045, { segments: 6, squash: 0.8 }));
  b.mat('steel').at(0.48, 1.18, 0.18, () => b.cylinder(0.055, 0.55, { segments: 10 }));
  for (const x of [-0.45, 0.45]) for (const z of [-0.38, 0.38]) wheel(b, x, z, 0.19);
  b.mat('fabric', '#e8d9b0').at(-0.05, 1.82, 0, () => b.box(1.5, 0.05, 0.95));
  for (const x of [-0.6, 0.55]) b.mat('steel').at(x, 1.35, 0.3, () => b.box(0.03, 0.92, 0.03));
}

/** Market stall: trestle, crates of fruit and a striped awning. */
export function stall(b: ModelBuilder, cloth: string, fruit: readonly string[]): void {
  b.mat('wood-light').at(0, 0.8, 0, () => b.box(2.2, 0.06, 1));
  for (const x of [-1, 1]) for (const z of [-0.42, 0.42]) b.mat('wood-dark').at(x, 0.39, z, () => b.box(0.06, 0.78, 0.06));
  fruit.forEach((colour, k) => {
    const x = -0.72 + k * 0.72;
    b.mat('wood-light').at(x, 0.89, 0, () => b.box(0.66, 0.12, 0.85));
    for (let i = 0; i < 30; i++) b.mat('plastic', colour).at(x - 0.25 + (i % 5) * 0.125, 0.97 + (i % 3) * 0.012, -0.33 + Math.floor(i / 5) * 0.132, () => b.sphere(0.062, { segments: 6 }));
  });
  for (const x of [-1.12, 1.12]) for (const z of [-0.5, 0.55]) b.mat('steel').at(x, 1.1, z, () => b.box(0.035, 2.2, 0.035));
  for (let i = 0; i < 8; i++) b.mat('fabric', i % 2 ? '#f1ece0' : cloth).at({ x: -1.05 + i * 0.3, y: 2.22, z: 0, rx: -0.14 }, () => b.box(0.3, 0.03, 1.45));
}

/** Film camera on its tripod. */
export function camera(b: ModelBuilder): void {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.mat('black').tube([[Math.sin(a) * 0.45, 0, Math.cos(a) * 0.45], [0, 1.35, 0]], 0.022, { segments: 6 });
  }
  b.mat('black').at(0, 1.52, 0, () => b.box(0.24, 0.3, 0.5, { bevel: 0.02 }));
  b.mat('steel').at({ y: 1.52, z: -0.36, rx: Math.PI / 2 }, () => b.cylinder(0.09, 0.22, { segments: 14 }));
  for (const z of [-0.08, 0.2]) b.mat('black').at({ y: 1.82, z, rz: Math.PI / 2 }, () => b.cylinder(0.14, 0.09, { segments: 16 }));
}

/** Lamp head on a stand, lit face towards -Z. */
export function filmLamp(b: ModelBuilder): void {
  b.mat('black').at(0, 1.2, 0, () => b.box(0.04, 2.4, 0.04));
  for (let i = 0; i < 3; i++) b.mat('black').tube([[Math.sin(i * 2.09) * 0.5, 0, Math.cos(i * 2.09) * 0.5], [0, 0.5, 0]], 0.018, { segments: 5 });
  b.mat('metal-painted', '#1d1d1f').at(0, 2.5, 0, () => b.box(0.55, 0.42, 0.22, { bevel: 0.03 }));
  b.mat('lamp').at(0, 2.5, -0.116, () => b.box(0.47, 0.34, 0.01));
}

/** A folding screen that throws light: the silver reflector of every film crew. */
export function reflector(b: ModelBuilder): void {
  b.mat('chrome').at({ y: 1, rx: -0.2 }, () => b.box(0.9, 1.2, 0.03));
  b.mat('black').at(0, 0.3, 0.12, () => b.box(0.04, 0.6, 0.04));
}

/** A ring of red roses and candles on the ground. */
export function proposal(b: ModelBuilder): void {
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, x = Math.sin(a) * 1.25, z = Math.cos(a) * 1.25;
    if (i % 2) b.mat('plastic', '#b80f2c').at(x, 0.07, z, () => b.sphere(0.09, { segments: 7, squash: 0.7 }));
    else {
      b.mat('white').at(x, 0.08, z, () => b.cylinder(0.04, 0.16, { segments: 8 }));
      b.mat('lamp', '#ffb347').at(x, 0.19, z, () => b.sphere(0.022, { segments: 6 }));
    }
  }
}
