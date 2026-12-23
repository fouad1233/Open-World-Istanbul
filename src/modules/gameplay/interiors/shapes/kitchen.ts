import type { ModelBuilderApi, Vec2 } from '@contracts';

const ENAMEL = '#f1efe8';
/** Top of the hob, and of every worktop next to it. */
export const WORKTOP = 0.88;
/** Burner under the teapot and burner for the pan, in the frame of the cooker. */
export const TEA_BURNER: Vec2 = [0.14, -0.44], PAN_BURNER: Vec2 = [-0.14, -0.2];
/** Shelf in the oven where the tray stands: low, so that one sees into the tray from above through the glass. */
export const OVEN_SHELF = { y: 0.345, z: -0.3 };

/** Free-standing cooker, 0.6 m: a real cavity behind a glass door, four gas burners, the double teapot. */
export function cooker(b: ModelBuilderApi, id: string): void {
  const [w, d] = [0.6, 0.6];
  b.mat('white', ENAMEL);
  // Shell around the cavity: base, sides, back, top.
  b.box(w, 0.26, d, { z: -d / 2, bevel: 0.006 });
  b.box(0.07, 0.42, d - 0.03, { x: -0.265, y: 0.26, z: -d / 2 + 0.015 }).box(0.07, 0.42, d - 0.03, { x: 0.265, y: 0.26, z: -d / 2 + 0.015 });
  b.box(w, 0.16, d, { y: 0.68, z: -d / 2, bevel: 0.006 });
  b.mat('iron-black', '#1c1b1c').ao(0.5);
  b.box(0.46, 0.42, 0.02, { y: 0.26, z: -0.12 });
  b.quad([-0.23, 0.262, -d], [-0.23, 0.262, -0.12], [0.23, 0.262, -0.12], [0.23, 0.262, -d]);
  b.at({ x: -0.23, y: 0.26, z: -0.35, ry: -Math.PI / 2 }, (c) => c.box(0.46, 0.42, 0.004)).at({ x: 0.23, y: 0.26, z: -0.35, ry: Math.PI / 2 }, (c) => c.box(0.46, 0.42, 0.004));
  b.box(0.46, 0.004, 0.46, { y: 0.674, z: -0.35 });
  b.ao(0.8).mat('chrome');
  for (const y of [0.338, 0.55]) for (let i = 0; i < 9; i++) b.box(0.44, 0.005, 0.005, { y, z: -0.16 - i * 0.045 });
  b.node(`${id}/glow`, [0, 0, 0], (c) => c.mat('led-amber', '#ff6a1c').tube([[-0.19, 0.645, -0.52], [-0.19, 0.645, -0.2], [-0.06, 0.645, -0.2], [-0.06, 0.645, -0.52], [0.06, 0.645, -0.52], [0.06, 0.645, -0.2], [0.19, 0.645, -0.2], [0.19, 0.645, -0.52]], 0.006, { segments: 5 }));
  b.ao(1);

  b.node(`${id}/door`, [0, 0.265, -d - 0.002], (c) => {
    c.mat('white', ENAMEL);
    c.box(0.58, 0.07, 0.035, { z: -0.018, bevel: 0.005 }).box(0.58, 0.09, 0.035, { y: 0.315, z: -0.018, bevel: 0.005 });
    c.box(0.075, 0.245, 0.035, { x: -0.2525, y: 0.07, z: -0.018 }).box(0.075, 0.245, 0.035, { x: 0.2525, y: 0.07, z: -0.018 });
    c.mat('chrome').tube([[-0.23, 0.36, -0.035], [-0.23, 0.36, -0.075], [0.23, 0.36, -0.075], [0.23, 0.36, -0.035]], 0.008, { segments: 8 });
    c.mat('glass', '#6b6257').box(0.44, 0.25, 0.006, { y: 0.068, z: -0.024, skip: 'lrtbk' });
  });

  // Control panel, knobs, clock.
  b.mat('steel').box(0.585, 0.1, 0.012, { y: 0.71, z: -d - 0.006 });
  for (const x of [-0.24, -0.17, -0.1, 0.1, 0.17, 0.24]) b.at({ x, y: 0.76, z: -d - 0.012, rx: -Math.PI / 2 }, (c) => c.mat('iron-black').cylinder(0.021, 0.022, { segments: 16, top: 0.018 }).mat('white').box(0.004, 0.003, 0.016, { y: 0.022, z: -0.006 }));
  b.mat('black').box(0.075, 0.034, 0.006, { y: 0.742, z: -d - 0.014 }).mat('led-red', '#ff3b22');
  for (const x of [0.022, 0.008, -0.01, -0.024]) b.box(0.008, 0.016, 0.002, { x, y: 0.751, z: -d - 0.018 });

  // Hob: black enamel, cast-iron grids, glass lid leaning on the wall.
  b.mat('iron-black', '#191a1c').box(0.57, 0.018, 0.53, { y: 0.84, z: -0.31, bevel: 0.004 });
  for (const [x, z, r] of [[-0.14, -0.2, 0.05], [0.14, -0.2, 0.038], [-0.14, -0.44, 0.03], [0.14, -0.44, 0.042]] as const) {
    b.mat('steel').cylinder(r, 0.012, { x, y: 0.858, z, segments: 18 }).mat('iron-black').cylinder(r * 0.75, 0.008, { x, y: 0.87, z, segments: 18 });
    for (let k = 0; k < 4; k++) b.at({ x, y: 0.878, z, ry: (k * Math.PI) / 2 + Math.PI / 4 }, (c) => c.box(0.075, 0.009, 0.007, { x: 0.068 }).box(0.007, 0.022, 0.007, { x: 0.1, y: -0.02 }));
  }
  for (const [part, [x, z], r] of [['flame-tea', TEA_BURNER, 0.045], ['flame-pan', PAN_BURNER, 0.053]] as const) {
    b.node(`${id}/${part}`, [x, 0.872, z], (c) => c.mat('led-blue', '#3d7bff').ring(14, r, (k) => k.at({ rx: 0.5 }, (f) => f.cone(0.005, 0.02, { segments: 4 }))));
  }
  b.at({ x: TEA_BURNER[0], y: WORKTOP + 0.007, z: TEA_BURNER[1], ry: 0.5 }, teapot);
  b.collideBox(w, 0.9, d, { z: -d / 2 });
}

/** Çaydanlık: water below, tea above. */
export function teapot(b: ModelBuilderApi): void {
  const pot = (c: ModelBuilderApi, k: number, lid: boolean): void => {
    c.mat('steel', '#cfd3d6').lathe([[0.062 * k, 0], [0.078 * k, 0.012], [0.082 * k, 0.05 * k], [0.066 * k, 0.095 * k], [0.05 * k, 0.108 * k]], { segments: 24 });
    // Spout to -Z, handle to the side.
    c.tube([[0, 0.035 * k, -0.075 * k], [0, 0.055 * k, -0.115 * k], [0, 0.1 * k, -0.135 * k]], 0.011 * k, { segments: 8 });
    c.mat('wood-dark', '#3a2116').tube([[0.074 * k, 0.09 * k, 0], [0.125 * k, 0.092 * k, 0], [0.13 * k, 0.05 * k, 0], [0.082 * k, 0.025 * k, 0]], 0.009, { segments: 7 });
    if (lid) c.mat('steel', '#cfd3d6').dome(0.05 * k, { y: 0.107 * k, rise: 0.02, segments: 20 }).mat('wood-dark', '#3a2116').sphere(0.011, { y: 0.125 * k, segments: 10 });
  };
  pot(b, 1.15, false);
  b.at(0, 0.124, 0, (c) => pot(c, 0.82, true));
}

/** Round-shouldered fridge, 0.62 m, 1.72 m high, with food on the shelves behind the door. */
export function fridge(b: ModelBuilderApi, id: string): void {
  const [w, h, d, tone] = [0.62, 1.68, 0.6, '#e9e2cd'];
  b.mat('white', tone);
  const t = 0.05;
  b.box(w, 0.09, d, { y: 0.03, z: -d / 2 }).box(w, 0.07, d, { y: h - 0.04, z: -d / 2, bevel: 0.03 });
  b.box(t, h - 0.13, d, { x: -w / 2 + t / 2, y: 0.12, z: -d / 2 }).box(t, h - 0.13, d, { x: w / 2 - t / 2, y: 0.12, z: -d / 2 });
  b.mat('iron-black').box(w - 0.08, 0.03, d - 0.08, { z: -d / 2 });
  b.mat('white', '#f4f6f7').box(w - 2 * t, h - 0.14, 0.03, { y: 0.12, z: -0.03 });
  for (const s of [-1, 1]) b.box(0.006, h - 0.14, d - 0.05, { x: s * (w / 2 - t - 0.002), y: 0.12, z: -d / 2 });
  b.mat('led-white', '#fff6df').box(0.2, 0.012, 0.05, { y: h - 0.052, z: -0.3 });
  const food = [['#d8402f', 0.034], ['#e9b63a', 0.045], ['#7d9a3d', 0.04], ['#f0ece0', 0.05], ['#8c3b2c', 0.036], ['#5b7fae', 0.04]] as const;
  for (const y of [0.42, 0.74, 1.04, 1.32]) {
    b.mat('steel').box(w - 2 * t, 0.006, d - 0.12, { y, z: -0.28 });
    for (let x = -0.2; x < 0.21; x += 0.085) {
      const [color, r] = food[Math.floor(b.random(0, food.length - 0.001))]!;
      const z = b.random(-0.4, -0.2), tall = b.random(0.06, 0.2);
      b.mat('plastic', color);
      if (b.random() < 0.55) b.cylinder(r * 0.9, tall, { x, y: y + 0.006, z, segments: 14, top: r * (tall > 0.13 ? 0.4 : 0.85) });
      else b.box(r * 1.9, tall * 0.6, 0.12, { x, y: y + 0.006, z, bevel: 0.006 });
    }
  }
  b.mat('plastic', '#dfe9ea').box(w - 2 * t - 0.03, 0.2, 0.36, { y: 0.14, z: -0.3, bevel: 0.01 });

  // Hinged at its left edge as seen from the front (+x).
  b.node(`${id}/door`, [w / 2, 0.1, -d], (c) => {
    c.at(-w / 2, 0, 0, (k) => {
      k.mat('white', tone).box(w, h - 0.11, 0.055, { z: -0.0285, bevel: 0.02 });
      k.mat('chrome').tube([[-0.24, 1.02, -0.055], [-0.24, 1.02, -0.095], [-0.24, 0.72, -0.095], [-0.24, 0.72, -0.055]], 0.01, { segments: 8 });
      k.box(0.16, 0.02, 0.006, { x: 0.17, y: 1.36, z: -0.058 });
      // Magnets, a postcard and the shopping list.
      k.mat('paper', '#fbf6e6').at({ x: 0.03, y: 1.0, z: -0.058, rz: 0.05 }, (p) => p.box(0.1, 0.15, 0.002)).mat('paper', '#7fb0c9').at({ x: 0.17, y: 1.07, z: -0.058, rz: -0.08 }, (p) => p.box(0.13, 0.09, 0.002)).mat('paper', '#d98b54').box(0.13, 0.035, 0.0025, { x: 0.17, y: 1.066, z: -0.0585 });
      k.mat('plastic', '#1f55b5').at({ x: 0.03, y: 1.145, z: -0.059, rx: -Math.PI / 2 }, (p) => p.cylinder(0.014, 0.006, { segments: 14 }).mat('white').cylinder(0.008, 0.007, { segments: 12 }).mat('black').cylinder(0.004, 0.008, { segments: 8 }));
      k.mat('plastic', '#c5342c').at({ x: 0.17, y: 1.15, z: -0.059, rx: -Math.PI / 2 }, (p) => p.cylinder(0.011, 0.006, { segments: 12 }));
      // Shelves on the inside.
      k.mat('white', '#f4f6f7').box(w - 0.12, h - 0.2, 0.02, { y: 0.05, z: 0.008 });
      for (const y of [0.2, 0.6, 1.0]) {
        k.mat('plastic', '#dfe9ea').box(w - 0.16, 0.06, 0.08, { y, z: 0.055 });
        for (let x = -0.16; x < 0.17; x += 0.08) k.mat('plastic', ['#5d7f3a', '#eef0ea', '#b8412f', '#d9a441'][Math.floor(k.random(0, 3.99))]).cylinder(0.028, k.random(0.14, 0.24), { x, y: y + 0.02, z: 0.055, segments: 12, top: 0.014 });
      }
    });
  });
  b.collideBox(w, h, d + 0.05, { z: -d / 2 });
}

/** Cupboard with a steel sink, tap and plate rack, 1 m. */
export function sink(b: ModelBuilderApi, _id = '', wood = '#7f9a92'): void {
  const [w, d] = [1, 0.58];
  b.mat('white', wood).box(w, 0.74, d - 0.04, { y: 0.1, z: -d / 2 + 0.02, skip: 'tb' }).mat('iron-black').box(w - 0.02, 0.1, d - 0.1, { z: -d / 2 + 0.05, skip: 'tb' });
  cupboardDoors(b, w, 2, wood, -d);
  // Worktop with a hole for the bowl.
  b.mat('marble', '#e4e0d6').extrude([[-w / 2, 0], [w / 2, 0], [w / 2, -d - 0.02], [-w / 2, -d - 0.02]], 0.04, { y: WORKTOP - 0.04, holes: [[[-0.05, -0.12], [0.41, -0.12], [0.41, -0.48], [-0.05, -0.48]]], bevel: 0.004 });
  b.mat('steel').ao(0.75);
  const [x0, x1, z0, z1, y0, y1] = [-0.05, 0.41, -0.48, -0.12, 0.7, WORKTOP - 0.003];
  b.quad([x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1]);
  b.quad([x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]).quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]);
  b.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]).quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z1], [x1, y1, z1]);
  b.ao(1).mat('chrome').cylinder(0.022, 0.02, { x: 0.18, y: WORKTOP, z: -0.07, segments: 14 });
  b.tube([[0.18, WORKTOP, -0.07], [0.18, WORKTOP + 0.24, -0.07], [0.18, WORKTOP + 0.29, -0.11], [0.18, WORKTOP + 0.29, -0.2], [0.18, WORKTOP + 0.25, -0.24]], 0.011, { segments: 9 });
  b.box(0.05, 0.012, 0.012, { x: 0.215, y: WORKTOP + 0.05, z: -0.07 });
  // Plates drying, sponge, washing-up liquid.
  b.mat('steel').box(0.36, 0.012, 0.3, { x: -0.28, y: WORKTOP + 0.012, z: -0.28 });
  for (let i = 0; i < 6; i++) b.mat('white', i % 3 ? '#f4f2ea' : '#c9dbe6').at({ x: -0.42 + i * 0.05, y: WORKTOP + 0.125, z: -0.28, rz: Math.PI / 2 - 0.18 }, (c) => c.cylinder(0.055, 0.012, { segments: 20, top: 0.105 }));
  b.mat('plastic', '#e8c93a').box(0.08, 0.03, 0.05, { x: 0.36, y: WORKTOP, z: -0.07, bevel: 0.006 }).mat('plastic', '#5aa05c').cylinder(0.026, 0.15, { x: 0.29, y: WORKTOP, z: -0.065, segments: 12, top: 0.02 }).mat('white').cylinder(0.009, 0.03, { x: 0.29, y: WORKTOP + 0.15, z: -0.065, segments: 8 });
  b.collideBox(w, 0.9, d, { z: -d / 2 });
}

/** Door fronts of a kitchen cupboard, drawn on a body whose front lies at `z`. */
export function cupboardDoors(b: ModelBuilderApi, w: number, n: number, color: string, z: number, y = 0.12, h = 0.7): void {
  const each = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + each * (i + 0.5);
    b.mat('white', color).box(each - 0.012, h, 0.018, { x, y, z: z + 0.009, bevel: 0.003 });
    // Raised frame.
    for (const s of [-1, 1]) b.box(0.05, h, 0.008, { x: x + s * (each / 2 - 0.031), y, z: z - 0.004 }).box(each - 0.11, 0.05, 0.008, { x, y: s > 0 ? y + h - 0.05 : y, z: z - 0.004 });
    b.mat('brass').at({ x: x + (i % 2 ? -1 : 1) * (each / 2 - 0.032), y: y + h * 0.8, z: z - 0.008, rx: -Math.PI / 2 }, (c) => c.cylinder(0.006, 0.014, { segments: 8 }).sphere(0.013, { y: 0.01, segments: 10 }));
  }
}

/** Bin with a bag that grows out of it; the bag is a node. */
export function bin(b: ModelBuilderApi, id: string): void {
  b.mat('plastic', '#3f5f73').lathe([[0.125, 0], [0.155, 0.36], [0.165, 0.38]], { z: -0.18, segments: 20 }).mat('plastic', '#1f3140').cylinder(0.15, 0.004, { y: 0.33, z: -0.18, segments: 20 });
  b.node(`${id}/bag`, [0, 0.3, -0.18], (c) => {
    c.mat('plastic', '#25272c');
    c.lathe([[0.12, 0], [0.162, 0.06], [0.172, 0.085], [0.165, 0.1], [0.15, 0.13], [0.09, 0.19], [0.03, 0.215], [0.028, 0.25], [0.05, 0.275]], { segments: 13, flat: true });
    c.mat('paper', '#d9c08a').at({ x: 0.06, y: 0.12, z: -0.06, rz: 0.5 }, (k) => k.box(0.09, 0.07, 0.07)).mat('plastic', '#c3452f').at({ x: -0.07, y: 0.13, z: 0.03, rz: -0.7 }, (k) => k.cylinder(0.026, 0.09, { segments: 10 }));
  });
  b.collideCylinder(0.17, 0.4, { z: -0.18 });
}
