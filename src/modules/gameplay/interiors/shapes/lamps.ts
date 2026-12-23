import type { ModelBuilderApi } from '@contracts';

/** Warm bulb light; also the colour of a lit lampshade. */
const WARM = '#ffc98a';

/** Shade in two copies: linen while the lamp is off, glowing while it is on. */
function shade(b: ModelBuilderApi, id: string, r0: number, r1: number, h: number, y: number, z: number): void {
  b.mat('fabric', '#ead9b8').lathe([[r0, 0], [r1, h]], { y, z, segments: 22, caps: false }).lathe([[r1 - 0.004, h], [r0 - 0.004, 0]], { y, z, segments: 22, caps: false });
  b.node(`${id}/lit`, [0, y, z], (c) => c.mat('led-white', '#b8763a').lathe([[r0 + 0.002, 0.002], [r1 + 0.002, h - 0.002]], { segments: 22, caps: false }).mat('led-white', WARM).sphere(0.035, { y: h * 0.35, segments: 10 }));
}

export function floorLamp(b: ModelBuilderApi, id: string): void {
  b.mat('brass').cylinder(0.14, 0.02, { z: -0.2, segments: 24 }).cylinder(0.012, 1.4, { y: 0.02, z: -0.2, segments: 10 });
  shade(b, id, 0.22, 0.13, 0.26, 1.33, -0.2);
  b.collideCylinder(0.12, 1.5, { z: -0.2 });
}

export function tableLamp(b: ModelBuilderApi, id: string): void {
  b.mat('iznik', '#ffffff').lathe([[0.05, 0], [0.075, 0.03], [0.085, 0.09], [0.05, 0.16], [0.022, 0.19], [0.018, 0.22]], { segments: 22 });
  shade(b, id, 0.14, 0.08, 0.16, 0.21, 0);
}

/** Origin at the ceiling: cord, brass ring and three glass cups. */
export function ceilingLamp(b: ModelBuilderApi, id: string): void {
  b.mat('brass').at({ rx: Math.PI }, (c) => c.dome(0.06, { rise: 0.04, segments: 16 })).cylinder(0.006, 0.55, { y: -0.57, segments: 6 }).sphere(0.03, { y: -0.62, segments: 12 });
  const cups = (c: ModelBuilderApi, fn: (k: ModelBuilderApi) => void): void => void c.ring(3, 0.19, (k) => k.at(0, -0.68, 0, fn));
  b.ring(3, 0, (k) => k.tube([[0, -0.6, 0], [0, -0.55, -0.1], [0, -0.6, -0.19]], 0.007, { segments: 6 }));
  cups(b, (k) => k.mat('brass').cylinder(0.022, 0.03, { y: 0.055, segments: 10 }).mat('white', '#f3e8d2').lathe([[0.075, -0.06], [0.07, -0.02], [0.045, 0.03], [0.02, 0.06]], { segments: 16, caps: false }).lathe([[0.02, 0.058], [0.043, 0.028], [0.067, -0.02], [0.072, -0.06]], { segments: 16, caps: false }));
  b.node(`${id}/lit`, [0, 0, 0], (c) => cups(c, (k) => k.mat('led-white', '#c08a52').lathe([[0.0765, -0.058], [0.0715, -0.018], [0.0465, 0.03]], { segments: 16, caps: false }).mat('led-white', WARM).sphere(0.03, { y: -0.04, segments: 10 })));
}

export function wallLamp(b: ModelBuilderApi, id: string): void {
  b.mat('brass').at({ rx: -Math.PI / 2 }, (c) => c.cylinder(0.045, 0.012, { segments: 16 })).tube([[0, 0, -0.01], [0, -0.03, -0.07], [0, 0.02, -0.12]], 0.007, { segments: 6 });
  shade(b, id, 0.085, 0.055, 0.12, 0.02, -0.12);
}

export function switchPlate(b: ModelBuilderApi): void {
  b.mat('plastic', '#f2eee2').box(0.08, 0.08, 0.008, { y: -0.04, z: -0.004, bevel: 0.003 }).box(0.045, 0.045, 0.008, { y: -0.0225, z: -0.01, bevel: 0.003 });
}
